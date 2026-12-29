import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { pilotHandler } from '../../server/safeAiPilot.js'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'

const owner = '00000000-0000-4000-8000-000000000001'
const other = '00000000-0000-4000-8000-000000000002'
const at = '2026-12-28T15:00:00Z'
const rpc = 'public.reserve_safe_ai_pilot(uuid,integer,text,text,text,uuid)'
const org = 'org-TestOnly1'
const project = 'proj_TestOnly1'
const offlineKey='sk-proj-'+'test'.repeat(10)
const digest = createHash('sha256').update(offlineKey).digest('hex')
const localDigest = createHash('sha256').update('offline local fixture').digest('hex')
let db: PGlite
let definition: string

beforeAll(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
  `)
  await db.exec(await readFile('supabase/migrations/20261228212848_safe_ai_owner_trial_meter.sql', 'utf8'))
  await db.exec(await readFile('supabase/migrations/20261229000726_safe_ai_usage_outcomes.sql', 'utf8'))
  await db.exec(await readFile('supabase/migrations/20261229003819_safe_ai_owner_four_rechecks.sql', 'utf8'))
  const { rows } = await db.query<{ sql: string }>(
    'select pg_get_functiondef($1::regprocedure) as sql', [rpc],
  )
  definition = rows[0].sql
}, 60_000)
beforeEach(async () => { await db.exec('begin') })
afterEach(async () => { await db.exec('rollback') })
afterAll(async () => { await db?.close() }, 60_000)

async function reserve(
  id: string | null = owner, cost: number | null = 5000,
  organization: string | null = org, projectId: string | null = project, fingerprint: string | null = digest, dispatch: string = randomUUID(),
) {
  const { rows } = await db.query<{ allowed: boolean }>(
    `select public.reserve_safe_ai_pilot(p_owner => $1, p_cost_micro_usd => $2,
       p_org => $3, p_project => $4, p_key_fingerprint => $5, p_dispatch => $6) as allowed`,
    [id, cost, organization, projectId, fingerprint, dispatch],
  )
  return rows[0].allowed
}

// Only this in-memory database gets a frozen clock. The reviewed SQL has no
// caller-supplied time or session override and remains testable past the cutoff.
async function fixture(now = at) {
  expect(definition).toContain('pg_catalog.clock_timestamp()')
  await db.exec(definition.replace('pg_catalog.clock_timestamp()', `timestamptz '${now}'`))
  await db.query(`
    insert into safe_ai_private.pilot_proof (
      singleton, owner_id, org, project, key_fingerprint, new_dedicated_production_key_verified,
      environment, model, production_approved,
      approved_calls, approved_micro_usd, approval_ends_at,
      business_free_only, card_charges_blocked, auto_recharge_disabled,
      paid_renewal_disabled, fees_blocked, provider_key_hard_cap_verified, provider_key_hard_cap_micro_usd,
      verified_cost_with_margin_micro_usd, free_credit_micro_usd,
      credit_ends_at, verified_at, proof_expires_at
    ) values (
      true, $1, $3, $4, $5, true, 'production', 'gpt-5.4-nano', true, 1, 5000, '2027-01-02T21:00:00Z',
      true, true, true, true, true, true, 5000, 4500, 5000, '2027-01-02T21:00:00Z',
      $2::timestamptz, $2::timestamptz + interval '15 seconds'
    )`, [owner, now, org, project, digest])
}

it('exposes exactly one required six-parameter RPC with no unbound overload', async () => {
  const { rows } = await db.query(`
    select proargnames as names, pronargdefaults as defaults, oid = $1::regprocedure as signature
    from pg_proc where pronamespace = 'public'::regnamespace and proname = 'reserve_safe_ai_pilot'`, [rpc])
  expect(rows).toEqual([{
    names: ['p_owner', 'p_cost_micro_usd', 'p_org', 'p_project', 'p_key_fingerprint', 'p_dispatch'],
    defaults: 0, signature: true,
  }])
})

it('denies a real-clock RPC with no externally verified proof', async () => {
  await db.exec('set local role service_role')
  expect(await reserve()).toBe(false)
})

it('binds two simulated function workers to one real SQL hold without storing the question or credentials',async()=>{
  await fixture()
  await db.exec('set local role service_role')
  const env = {
    VERCEL_ENV:'production', SAFE_AI_PILOT_OWNER_ID:owner, SAFE_AI_PILOT_ACTIVE:'true',
    SAFE_AI_PILOT_ANSWERS:'true', SAFE_AI_PILOT_OPENAI_KEY:offlineKey, SAFE_AI_PILOT_ORG:org,
    SAFE_AI_PILOT_PROJECT:project, SUPABASE_URL:'https://demo.supabase.co', SUPABASE_SERVICE_ROLE_KEY:'fake-db',
  }
  const host='www.safeinturkiye.com'
  const input={language:'es',question:'¿Cómo puedo planear una tarde tranquila en Estambul?'}
  const request = {method:'POST', headers:{authorization:'Bearer fake.user.token',host,origin:'https://'+host,
    'sec-fetch-site':'same-origin','content-type':'application/json','x-safe-ai-consent':'one-question'}, body:input}
  const reply={topic:'visit',language:'es',answer:'Elige un museo y después busca un restaurante en el mismo barrio para reducir los desplazamientos.'}
  let dispatches=0
  const transport:typeof fetch=async (url,options)=>{
    if(String(url).endsWith('/auth/v1/user'))return Response.json({id:owner,email_confirmed_at:'confirmed'})
    if(String(url).includes('/profiles?'))return Response.json([{role:'admin'}])
    const body=JSON.parse(String(options?.body))
    if(String(url).endsWith('/rpc/reserve_safe_ai_pilot')){
      expect(Object.keys(body).sort()).toEqual(['p_cost_micro_usd','p_dispatch','p_key_fingerprint','p_org','p_owner','p_project'])
      return Response.json(await reserve(body.p_owner,body.p_cost_micro_usd,body.p_org,body.p_project,body.p_key_fingerprint,body.p_dispatch))
    }
    if(String(url).endsWith('/rpc/finish_safe_ai_pilot')){
      return Response.json(await finish(body.p_dispatch,body.p_input_tokens,body.p_output_tokens,body.p_outcome))
    }
    expect(url).toBe('https://api.openai.com/v1/responses')
    expect(JSON.parse(body.input)).toEqual(input)
    dispatches++
    return Response.json({model:'gpt-5.4-nano',status:'completed',usage:{input_tokens:300,output_tokens:55},
      output:[{type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text:JSON.stringify(reply)}]}]})
  }
  const results=await Promise.all([1,2].map(()=>pilotHandler(env,transport,()=>Date.parse(at))(request)))
  expect(results.find(r=>r.status===200)?.body).toEqual(reply)
  expect(results.find(r=>r.status===503)?.body).toEqual({enabled:false})
  expect(dispatches).toBe(1)
  await db.exec('reset role')
  const hold=await db.query<Record<string, unknown>>('select * from safe_ai_private.pilot_hold')
  expect(hold.rows).toHaveLength(1)
  expect(Object.keys(hold.rows[0]).sort()).toEqual(['dispatch_id','micro_usd','reserved_at','slot'])
})

it.each(['anon', 'authenticated'])('blocks %s even with legacy default grants', async role => {
  const { rows } = await db.query(`
    select has_schema_privilege($1, 'safe_ai_private', 'USAGE') as internal,
           has_function_privilege($1, $2, 'EXECUTE') as rpc`, [role, rpc])
  expect(rows).toEqual([{ internal: false, rpc: false }])
  await db.exec(`set local role ${role}`)
  await expect(reserve()).rejects.toMatchObject({ code: '42501' })
})

it('keeps all metering RPCs and the one-way binding off client roles',async()=>{
  const {rows}=await db.query(`select count(*)::int as permitted from pg_proc p
    where p.pronamespace='public'::regnamespace and p.proname in
    ('check_safe_ai_pilot','reserve_safe_ai_pilot','finish_safe_ai_pilot')
    and (has_function_privilege('anon',p.oid,'execute') or has_function_privilege('authenticated',p.oid,'execute'))`)
  expect(rows).toEqual([{permitted:0}])
  const perms=await db.query(`select has_table_privilege('service_role','safe_ai_private.pilot_binding',
    'UPDATE,DELETE,TRUNCATE,TRIGGER') as can_change`)
  expect(perms.rows).toEqual([{can_change:false}])
})

it('allows neither arming nor a reset from the server role, including TRUNCATE', async () => {
  const { rows } = await db.query(`
    select has_function_privilege('service_role', $1, 'EXECUTE') as rpc,
           has_schema_privilege('service_role', 'safe_ai_private', 'CREATE') as can_create,
           has_table_privilege('service_role', 'safe_ai_private.pilot_proof',
             'INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER') as can_arm,
           has_table_privilege('service_role', 'safe_ai_private.pilot_hold',
             'UPDATE,DELETE,TRUNCATE,TRIGGER') as can_reset`, [rpc])
  expect(rows).toEqual([{ rpc: true, can_create: false, can_arm: false, can_reset: false }])
  await db.exec('set local role service_role')
  await expect(db.exec('truncate safe_ai_private.pilot_hold')).rejects.toMatchObject({ code: '42501' })
})

it('rejects unknown balance and missing billing evidence at the storage boundary', async () => {
  await fixture()
  for (const column of ['free_credit_micro_usd', 'verified_at', 'card_charges_blocked',
    'provider_key_hard_cap_verified', 'org', 'project', 'key_fingerprint', 'provider_key_hard_cap_micro_usd']) {
    await db.exec('savepoint invalid')
    await expect(db.exec(`update safe_ai_private.pilot_proof set ${column} = null`))
      .rejects.toMatchObject({ code: '23502' })
    await db.exec('rollback to invalid')
  }
})

it('rejects invalid identifier syntax and noncanonical fingerprints in the proof', async () => {
  await fixture()
  for (const [column, value] of [
    ['org', 'org-'], ['org', 'org-ü'], ['org', 'org-' + 'a'.repeat(129)],
    ['project', 'proj-X'], ['project', 'proj_ a'], ['project', 'proj_a\n'],
    ['key_fingerprint', digest.toUpperCase()], ['key_fingerprint', digest.slice(1)],
    ['key_fingerprint', 'z'.repeat(64)], ['key_fingerprint', digest + '\n'],
  ]) {
    await db.exec('savepoint invalid')
    await expect(db.query(`update safe_ai_private.pilot_proof set ${column} = $1`, [value]))
      .rejects.toMatchObject({ code: '23514' })
    await db.exec('rollback to invalid')
  }
})

it('fails closed for missing or different org, project and key without consuming a valid slot', async () => {
  await fixture()
  await db.exec('set local role service_role')
  for (const wrong of [null, '', org.toLowerCase(), 'org-Other']) {
    expect(await reserve(owner, 5000, wrong)).toBe(false)
  }
  for (const wrong of [null, '', project.toLowerCase(), 'proj_Other']) {
    expect(await reserve(owner, 5000, org, wrong)).toBe(false)
  }
  for (const wrong of [null, '', localDigest, digest.toUpperCase(), digest + ' ']) {
    expect(await reserve(owner, 5000, org, project, wrong)).toBe(false)
  }
  expect(await reserve()).toBe(true)
})

it.each([
  "environment = 'preview'", "model = 'other'", 'production_approved = false',
  'approved_calls = 0', 'approved_calls = 2', 'approved_micro_usd = 4999', 'approved_micro_usd = 5001',
  'business_free_only = false', 'card_charges_blocked = false', 'auto_recharge_disabled = false',
  'paid_renewal_disabled = false', 'fees_blocked = false', 'provider_key_hard_cap_verified = false',
  'new_dedicated_production_key_verified = false',
  'provider_key_hard_cap_micro_usd = 4499', 'provider_key_hard_cap_micro_usd = 5001',
  'verified_cost_with_margin_micro_usd = 0', 'verified_cost_with_margin_micro_usd = 4495',
  'verified_cost_with_margin_micro_usd = 5001',
  'free_credit_micro_usd = 0', 'free_credit_micro_usd = 4999',
  "approval_ends_at = verified_at + interval '15 seconds'", "approval_ends_at = '2027-01-02T21:00:01Z'",
  "credit_ends_at = verified_at", "credit_ends_at = '2027-01-02T21:00:01Z'",
  "verified_at = verified_at + interval '1 second'", "proof_expires_at = verified_at",
  "proof_expires_at = verified_at + interval '15.001 seconds'",
  "verified_at = verified_at - interval '12 seconds', proof_expires_at = verified_at + interval '3 seconds'",
  "verified_at = verified_at - interval '16 seconds', proof_expires_at = verified_at - interval '1 second'",
])('fails closed for %s', async invalid => {
  await fixture()
  await db.exec(`update safe_ai_private.pilot_proof set ${invalid}; set local role service_role`)
  expect(await reserve()).toBe(false)
})

it.each(['2027-01-02T20:59:45Z', '2027-01-02T21:00:00Z', '2027-01-03T00:00:00Z'])(
  'blocks the cutoff and insufficient dispatch time at %s even with fresh proof', async now => {
    await fixture(now)
    await db.exec('set local role service_role')
    expect(await reserve()).toBe(false)
  },
)

it('requires the approved owner and exact full hold, without spending a slot on invalid input', async () => {
  await fixture()
  await db.exec('set local role service_role')
  expect(await reserve(null)).toBe(false)
  expect(await reserve(other)).toBe(false)
  for (const cost of [null, 0, -1, 1, 4999, 5001]) expect(await reserve(owner, cost)).toBe(false)
  expect(await reserve()).toBe(true)
})

async function finish(dispatch:string, input=500, output=64, outcome='accepted') {
  const {rows}=await db.query<{ok:boolean}>('select public.finish_safe_ai_pilot($1,$2,$3,$4) as ok',[dispatch,input,output,outcome])
  return rows[0].ok
}

async function batch() {
  await fixture()
  await db.exec(`update safe_ai_private.pilot_proof set approved_calls=8,approved_micro_usd=40000,
    provider_key_hard_cap_micro_usd=40000,free_credit_micro_usd=28000000; set local role service_role`)
}

async function advance() {
  // Advance only the test ledger to simulate the rate interval with a fresh proof.
  await db.exec("reset role; update safe_ai_private.pilot_hold set reserved_at=reserved_at-interval '16 seconds'; set local role service_role")
}

it('blocks all workers after an ambiguous provider outcome, even after the cooldown',async()=>{
  await batch()
  const id=randomUUID()
  expect(await reserve(owner,5000,org,project,digest,id)).toBe(true)
  await advance()
  expect(await finish(randomUUID())).toBe(false)
  expect(await finish(id,16385)).toBe(false)
  expect(await finish(id,300,257)).toBe(false)
  expect(await reserve()).toBe(false)
})

it('distinguishes content rejection from missing usage without refunds or reclassification',async()=>{
  await batch()
  const id=randomUUID()
  expect(await reserve(owner,5000,org,project,digest,id)).toBe(true)
  expect(await finish(id,410,67,'unknown')).toBe(false)
  expect(await finish(id,410,67,'content_rejected')).toBe(true)
  expect(await finish(id)).toBe(false)
  expect(await reserve()).toBe(false)
  await advance()
  expect(await reserve()).toBe(true)
  const {rows}=await db.query('select h.slot,r.outcome,r.input_tokens from safe_ai_private.pilot_hold h left join safe_ai_private.pilot_receipt r using(dispatch_id) order by slot')
  expect(rows).toEqual([{slot:1,outcome:'content_rejected',input_tokens:410},{slot:2,outcome:null,input_tokens:null}])
})
it('keeps owner-only usage reconciliation separate and disallows app writes or fake receipts',async()=>{
  const {rows}=await db.query(`select has_table_privilege('service_role','safe_ai_private.pilot_reconciliation','INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER') as can_change`)
  expect(rows).toEqual([{can_change:false}])
  await batch()
  const id=randomUUID()
  expect(await reserve(owner,5000,org,project,digest,id)).toBe(true)
  await advance()
  expect(await reserve()).toBe(false)
  await db.exec('reset role')
  await db.query("insert into safe_ai_private.pilot_reconciliation(dispatch_id, reviewed_at) values ($1, $2)",[id,at])
  await db.exec('set local role service_role')
  expect(await reserve()).toBe(false)
  expect(await finish(id)).toBe(false)
  await db.exec(`reset role;update safe_ai_private.pilot_reconciliation set reviewed_at=reviewed_at-interval '1 second';set local role service_role`)
  expect(await reserve()).toBe(true)
  expect((await db.query('select count(*)::int as n from safe_ai_private.pilot_receipt')).rows).toEqual([{n:0}])
  await advance()
  expect(await reserve()).toBe(false)
})

it('only records an opaque server binding on preflight and never treats it as funding proof',async()=>{
  const check=await db.query<{sql:string}>("select pg_get_functiondef('public.check_safe_ai_pilot(uuid,integer,text,text,text)'::regprocedure) as sql")
  await db.exec(check.rows[0].sql.replaceAll('pg_catalog.clock_timestamp()', `timestamptz '${at}'`))
  await db.exec('set local role service_role')
  for (const fp of [digest,localDigest]) {
    const {rows}=await db.query('select public.check_safe_ai_pilot($1,5000,$2,$3,$4) as ok',[owner,org,project,fp])
    expect(rows).toEqual([{ok:false}])
  }
  expect(await reserve()).toBe(false)
  await db.exec('reset role')
  const {rows}=await db.query(`select key_fingerprint=$1 as bound,
    (select count(*)::int from safe_ai_private.pilot_hold) as used,
    (select count(*)::int from safe_ai_private.pilot_proof) as proofs
    from safe_ai_private.pilot_binding`,[digest])
  expect(rows).toEqual([{bound:true,used:0,proofs:0}])
})

it('requires a new independent observation for a later hold with a lower remaining provider cap',async()=>{
  await batch()
  const id=randomUUID()
  expect(await reserve(owner,5000,org,project,digest,id)).toBe(true)
  expect(await finish(id)).toBe(true)
  await db.exec('reset role')
  const after='2026-12-28T15:00:20Z'
  await db.exec(definition.replace('pg_catalog.clock_timestamp()', `timestamptz '${after}'`))
  await db.exec('set local role service_role')
  expect(await reserve()).toBe(false)
  await db.exec(`reset role; update safe_ai_private.pilot_proof set verified_at='${after}',
    proof_expires_at=timestamptz '${after}'+interval '15 seconds', provider_key_hard_cap_micro_usd=30000;
    set local role service_role`)
  expect(await reserve()).toBe(false)
  await db.exec('reset role; update safe_ai_private.pilot_proof set provider_key_hard_cap_micro_usd=35000; set local role service_role')
  expect(await reserve()).toBe(true)
})

it('counts eight distinct successful dispatches globally with no refunds, replay or burst',async()=>{
  await batch()
  for(let i=0;i<8;i++){
    const id=randomUUID()
    expect(await reserve(owner,5000,org,project,digest,id)).toBe(true)
    expect(await finish(id)).toBe(true)
    expect(await finish(id)).toBe(false)
    expect(await reserve()).toBe(false)
    await advance()
    expect(await reserve(owner,5000,org,project,digest,id)).toBe(false)
  }
  expect(await reserve()).toBe(false)
  const {rows}=await db.query('select sum(micro_usd)::int as capped from safe_ai_private.pilot_hold')
  expect(rows).toEqual([{capped:40000}])
})

it('retains the full cost of a historical loss and stops at eight across mixed outcomes', async()=>{
  await batch()
  for(let i=1;i<=8;i++){
    const id=randomUUID()
    expect(await reserve(owner,5000,org,project,digest,id)).toBe(true)
    if(i===3){
      await db.exec('reset role')
      await db.query("insert into safe_ai_private.pilot_reconciliation(dispatch_id,reviewed_at) values ($1,$2::timestamptz-interval '1 second')",[id,at])
      await db.exec('set local role service_role')
    }else{
      expect(await finish(id,450,50,i===5?'content_rejected':'accepted')).toBe(true)
    }
    await advance()
  }
  expect(await reserve()).toBe(false)
  const {rows}=await db.query(await readFile('docs/safe-ai/pilot-quota.sql','utf8'))
  expect(rows).toMatchObject([{attempts:8,accepted:6,content_rejected:1,unverified_at_full_cap:1,pending:0,reserved_micro_usd:40000}])
})
it('rechecks four languages one at a time without increasing the key cap or resetting old holds',async()=>{
  await batch()
  for(let n=1;n<=8;n++){
    const id=randomUUID()
    expect(await reserve(owner,5000,org,project,digest,id)).toBe(true)
    if(n===3){
      await db.exec('reset role')
      await db.query("insert into safe_ai_private.pilot_reconciliation(dispatch_id,reviewed_at) values ($1,$2::timestamptz-interval '1 second')",[id,at])
      await db.exec('set local role service_role')
    }else expect(await finish(id)).toBe(true)
    await advance()
  }
  const approve=async(n:number,cap=5000)=>{
    await db.exec('reset role')
    await db.query('update safe_ai_private.pilot_proof set approved_calls=$1, approved_micro_usd=$2, provider_key_hard_cap_micro_usd=$3',[n,n*5000,cap])
    await db.exec('set local role service_role')
  }
  expect(await reserve()).toBe(false)
  await approve(12,20000)
  expect(await reserve()).toBe(false)
  for(let n=9;n<=12;n++){
    for(const cap of [4999,40001]){
      await approve(n,cap)
      expect(await reserve()).toBe(false)
    }
    await approve(n)
    expect(await reserve(other)).toBe(false)
    const id=randomUUID()
    expect(await reserve(owner,5000,org,project,digest,id)).toBe(true)
    expect(await finish(id)).toBe(true)
    await advance()
    expect(await reserve()).toBe(false)
  }
  await approve(13)
  expect(await reserve()).toBe(false)
  expect((await db.query(await readFile('docs/safe-ai/pilot-quota.sql','utf8'))).rows)
    .toMatchObject([{attempts:12,accepted:11,unverified_at_full_cap:1,pending:0,reserved_micro_usd:60000}])
})
it('never accepts a new unacknowledged hold as the historic incident',async()=>{
  await batch()
  const id=randomUUID()
  expect(await reserve(owner,5000,org,project,digest,id)).toBe(true)
  await db.exec(`reset role; update safe_ai_private.pilot_hold set reserved_at='2026-12-29T00:01:00Z';`)
  await db.query("insert into safe_ai_private.pilot_reconciliation(dispatch_id,reviewed_at) values ($1,'2026-12-29T00:02:00Z')",[id])
  const {rows}=await db.query(`update safe_ai_private.pilot_proof set verified_at='2026-12-29T00:03:00Z', proof_expires_at='2026-12-29T00:03:15Z' returning verified_at`)
  expect(rows).toHaveLength(1)
  await db.exec(definition.replace('pg_catalog.clock_timestamp()', "timestamptz '2026-12-29T00:03:00Z'"))
  await db.exec('set local role service_role')
  expect(await reserve()).toBe(false)
})

it.each(['approved_calls=9,approved_micro_usd=45000','free_credit_micro_usd=39999',
  'provider_key_hard_cap_micro_usd=40001','paid_renewal_disabled=false'])('rejects invalid batch %s',async invalid=>{
  await batch()
  await db.exec('reset role; update safe_ai_private.pilot_proof set '+invalid+'; set local role service_role')
  expect(await reserve()).toBe(false)
})

it('allows a single hold across queued retries, failure and a changed owner', async () => {
  await fixture()
  await db.exec('set local role service_role')
  // PGlite serializes these on one connection. The global primary key enforces
  // the same invariant for independent workers on a shared PostgreSQL database.
  const attempts = await Promise.all(Array.from({ length: 10 }, () => reserve()))
  expect(attempts.filter(Boolean)).toHaveLength(1)
  // Simulate a failed upstream call. Even replacing proof cannot revive the slot.
  expect(await reserve()).toBe(false)
  await db.exec('reset role')
  await db.query('update safe_ai_private.pilot_proof set owner_id = $1', [other])
  await db.exec('set local role service_role')
  expect(await reserve(other)).toBe(false)
  await db.exec('reset role')
  expect((await db.query('select micro_usd from safe_ai_private.pilot_hold')).rows).toEqual([{ micro_usd: 5000 }])
})
