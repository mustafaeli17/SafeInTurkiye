import { PGlite } from '@electric-sql/pglite'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'

let db:PGlite
const key='a'.repeat(64), session='b'.repeat(64), network='c'.repeat(64)
const day="2026-12-29 12:00:00+03"
beforeAll(async()=>{
  const sql=await readFile('supabase/migrations/20261229151403_safe_ai_visitor_grant.sql','utf8')
  db = new PGlite()
  await db.exec('create role anon; create role authenticated; create role service_role bypassrls;')
  // Only test code can replace the server clock. There is no client-supplied time.
  await db.exec(sql.replaceAll('pg_catalog.clock_timestamp()', "current_setting('test.instant')::timestamptz"))
},60000)
beforeEach(async()=>{await db.exec(`begin;set local test.instant='${day}'`)})
afterEach(async()=>{await db.exec('rollback')})
afterAll(async()=>{await db?.close()},60000)

async function check(fingerprint=key,org='org-demo',project='proj_demo'){
  const {rows}=await db.query<{ok:boolean}>('select public.check_visitor_ai($1,$2,$3) ok',[fingerprint,org,project])
  return rows[0].ok
}
async function proof() {
  await db.exec('set local role service_role')
  expect(await check()).toBe(false)
  await db.exec('reset role')
  await db.exec(`insert into visitor_ai.funding
    (key_hash,org,project,observed_at,credit_end,key_end,free_left,key_left,only_grant,no_card,no_recharge,
      approved,price_checked,input_nano_per_token,output_nano_per_token)
    values ('${key}','org-demo','proj_demo','${day}','2027-01-03T00:00:00+03','2027-01-01T22:00:00Z',
      28000000,28000000,true,true,true,true,true,200,1250)`)
}
async function reserve(id:string=randomUUID(),who=session,ip=network,fingerprint=key) {
  const {rows}=await db.query<{ok:boolean}>('select public.reserve_visitor_ai($1,$2,$3,$4,$5,$6) ok',[id,who,ip,fingerprint,'org-demo','proj_demo'])
  return rows[0].ok
}
async function finish(id:string,input=548,output=101,outcome='accepted'){
  return (await db.query<{ok:boolean}>('select public.finish_visitor_ai($1,$2,$3,$4) ok',[id,input,output,outcome])).rows[0].ok
}
async function refresh(instant:string,fields='') {
  await db.exec(`reset role; set local test.instant='${instant}';
    update visitor_ai.funding set observed_at='${instant}'${fields ? ','+fields : ''};
    set local role service_role`)
}
async function fixture(n:number,minutes:number) {
  await db.exec(`insert into visitor_ai.holds(dispatch,visitor_hash,network_hash,held_at)
    select gen_random_uuid(),'${session}','${network}',timestamptz '${day}' - interval '${minutes} minutes'
    from generate_series(1,${n});
    insert into visitor_ai.receipts(dispatch,finished_at,input_tokens,output_tokens,outcome)
    select dispatch,held_at,500,50,'accepted' from visitor_ai.holds;`)
}
it('only stages the first valid binding and never activates it automatically',async()=>{
  await db.exec('set local role service_role')
  expect(await check('invalid')).toBe(false)
  expect(await check(key,'unrelated')).toBe(false)
  expect(await check(key,'org-demo','bad')).toBe(false)
  expect(await check()).toBe(false)
  expect(await check('d'.repeat(64),'org-another','proj_another')).toBe(false)
  expect(await reserve()).toBe(false)
  await db.exec('reset role')
  expect((await db.query('select key_hash,org,project from visitor_ai.candidate')).rows)
    .toEqual([{key_hash:key,org:'org-demo',project:'proj_demo'}])
  expect((await db.query('select * from visitor_ai.funding')).rows).toEqual([])
})
it('enables just the approved tuple, check does not debit, and operator revocation blocks new holds',async()=>{
  await proof()
  await db.exec('set local role service_role')
  expect(await check()).toBe(true)
  expect(await check(network)).toBe(false)
  expect(await check(key,'org-other')).toBe(false)
  expect(await check(key,'org-demo','proj_other')).toBe(false)
  await db.exec('reset role')
  expect((await db.query('select * from visitor_ai.holds')).rows).toEqual([])
  await refresh(day,'approved=false')
  expect(await check()).toBe(false)
  expect(await reserve()).toBe(false)
})
it('defaults to unavailable without operator activation',async()=>{
  await db.exec('set local role service_role')
  expect(await reserve()).toBe(false)
})
it('cannot recreate a missing lifetime allowance from a fresh proof',async()=>{
  await proof()
  await db.exec('delete from visitor_ai.allowance; set local role service_role')
  expect(await reserve()).toBe(false)
})
it.each(['free_left=null','free_left=0','free_left=10000','free_left=28000001','key_left=4999','no_card=false','no_card=null','no_recharge=false','only_grant=null','credit_end=null','key_end=null',
  'only_grant=false','no_recharge=null','approved=false','price_checked=false',
  'input_nano_per_token=null','output_nano_per_token=0','input_nano_per_token=225','output_nano_per_token=2826',
  "observed_at='2026-12-26 11:59:48+03'","observed_at='2026-12-29 12:00:01+03'",
  "credit_end='2026-12-29 12:00:05+03'","key_end='2026-12-28 12:00:00+03'"])('denies %s',async field=>{
  await proof()
  await db.exec('update visitor_ai.funding set '+field+';set local role service_role')
  expect(await check()).toBe(false)
  expect(await reserve()).toBe(false)
})
it('prevents anonymous reservations and keeps proof writes away from the service role',async()=>{
  for(const role of ['anon','authenticated','service_role']){
    const {rows}=await db.query(`select has_function_privilege('${role}','public.reserve_visitor_ai(uuid,text,text,text,text,text)','execute') as reserve,
      has_function_privilege('${role}','public.check_visitor_ai(text,text,text)','execute') as probe,
      has_function_privilege('${role}','public.finish_visitor_ai(uuid,integer,integer,text)','execute') as finish,
      has_table_privilege('${role}','visitor_ai.candidate','insert') as stage,
      has_table_privilege('${role}','visitor_ai.funding','update') as edit,
      has_table_privilege('${role}','visitor_ai.holds','insert') as direct,
      has_table_privilege('${role}','visitor_ai.allowance','update') as refill`)
    expect(rows[0]).toEqual({reserve:role==='service_role',probe:role==='service_role',finish:role==='service_role',stage:false,edit:false,direct:false,refill:false})
  }
})
it('keeps security-definer functions outside the public schema and tables locked down',async()=>{
  const {rows}=await db.query("select proname from pg_proc where pronamespace='public'::regnamespace and prosecdef and proname like '%visitor_ai'")
  expect(rows).toEqual([])
  expect((await db.query("select relname from pg_class where relnamespace='visitor_ai'::regnamespace and relkind='r' and not relrowsecurity")).rows).toEqual([])
})
it('cannot spend in the cutoff guard period even if the account received a new grant',async()=>{
  await proof()
  await db.exec(`set local test.instant='2027-01-02T20:59:30Z';
    update visitor_ai.funding set observed_at='2027-01-02T20:59:30Z',
      credit_end='2027-02-01T00:00:00Z',key_end='2027-02-01T00:00:00Z';
    set local role service_role`)
  expect(await reserve()).toBe(false)
})
it('retains the operator authorization during this grant, but blocks any unresolved call',async()=>{
  await proof()
  await db.exec('set local role service_role')
  const first=randomUUID()
  expect(await reserve(first)).toBe(true)
  expect(await finish(first)).toBe(true)
  await db.exec("set local test.instant='2026-12-30 12:00:07+03'")
  const other='9'.repeat(64)
  expect(await check()).toBe(true)
  expect(await reserve(randomUUID(),other)).toBe(true)
  await db.exec("set local test.instant='2026-12-30 12:05:07+03'")
  expect(await check()).toBe(false)
  expect(await reserve()).toBe(false)
})
it('keeps only one in flight across visitors and rejects invalid or duplicate receipts',async()=>{
  await proof()
  await db.exec('set local role service_role')
  expect(await reserve(randomUUID(),session,network,network)).toBe(false)
  const ids=Array.from({length:6},()=>randomUUID())
  // PGlite serializes these on one connection. This checks pending holds, not multi-session locks.
  const results=await Promise.all(ids.map((id,i)=>reserve(id,String(i).repeat(64))))
  expect(results.filter(Boolean)).toHaveLength(1)
  const id=ids[results.indexOf(true)]
  expect(await finish(id,16385)).toBe(false)
  expect(await finish(id,200,257)).toBe(false)
  expect(await reserve()).toBe(false)
  expect(await finish(id)).toBe(true)
  expect(await finish(id)).toBe(false)
  expect(await reserve(id)).toBe(false)
})
it.each(['free_left=15000','key_left=5000'])('cannot reuse %s after a fresh timestamp or a larger allowance',async field=>{
  await proof()
  await refresh(day,field)
  const id=randomUUID()
  expect(await reserve(id)).toBe(true)
  expect(await finish(id,16384,256,'content_rejected')).toBe(true)
  await refresh('2026-12-29 12:00:07+03')
  expect(await reserve(randomUUID(),'d'.repeat(64))).toBe(false)
  await refresh('2027-01-01 12:00:00+03','free_left=28000000,key_left=28000000')
  expect(await check()).toBe(false)
  expect(await reserve()).toBe(false)
})
it('ratchets down after a lower attestation and never refunds completed holds',async()=>{
  await proof()
  await refresh(day)
  const first=randomUUID(),second=randomUUID()
  expect(await reserve(first)).toBe(true)
  expect(await finish(first)).toBe(true)
  await refresh('2026-12-29 12:01:30+03','free_left=19999')
  expect(await reserve(second)).toBe(true)
  expect(await finish(second)).toBe(true)
  await refresh('2026-12-29 12:03:00+03','free_left=28000000')
  expect(await reserve()).toBe(false)
})
it('allows exactly the upper cost with 25% headroom within the approved grant window',async()=>{
  await proof()
  await refresh(day,'output_nano_per_token=2825')
  await db.exec("set local test.instant='2026-12-29 12:00:25+03'")
  expect(await reserve()).toBe(true)
})
it.each(['free_left=0','key_left=0'])('cannot restart after verified exhaustion of %s',async field=>{
  await proof()
  await refresh(day,field)
  expect(await reserve()).toBe(false)
  await refresh('2026-12-29 12:00:07+03','free_left=28000000,key_left=5000000')
  expect(await reserve()).toBe(false)
})
it('does not let a cancellation, a late receipt or a new day clear an unresolved dispatch',async()=>{
  await proof()
  await refresh(day)
  const id=randomUUID()
  expect(await reserve(id)).toBe(true)
  expect(await finish(id,1,1,'cancelled')).toBe(false)
  await refresh('2026-12-29 12:00:20+03')
  expect(await finish(id)).toBe(false)
  await refresh('2026-12-30 12:00:00+03')
  expect(await reserve(id)).toBe(false)
  expect(await reserve(randomUUID(),'d'.repeat(64))).toBe(false)
})
it('keeps duplicate dispatches from consuming the final allowance',async()=>{
  await proof()
  await refresh(day,'key_left=10000')
  const id=randomUUID()
  expect(await reserve(id)).toBe(true)
  expect(await finish(id)).toBe(true)
  await refresh('2026-12-29 12:01:30+03')
  expect(await reserve(id)).toBe(false)
  expect(await reserve()).toBe(true)
})
it.each([[5598,120],[5598,1440],[1,0],[30,120],[90,120]] as const)('caps %d prior holds %d minutes ago',async(n,age)=>{
  await proof()
  await fixture(n,age)
  await db.exec('set local role service_role')
  const other='e'.repeat(64)
  expect(await reserve(randomUUID(),n>=90?other:session,n>=5598?other:network)).toBe(false)
})
it.each([[5597,120],[5597,1440]] as const)('admits only the last dispatch after %d prior holds',async(n,age)=>{
  await proof()
  await fixture(n,age)
  await refresh(day,'key_left=28000000')
  const id=randomUUID(),other='e'.repeat(64)
  expect(await reserve(id,other,other)).toBe(true)
  expect(await finish(id)).toBe(true)
  await refresh('2026-12-29 12:01:30+03')
  expect(await reserve(randomUUID(),other,other)).toBe(false)
})
it('permits a different visitor immediately and retains a five-second per-session cooldown',async()=>{
  await proof()
  await db.exec('set local role service_role')
  const first=randomUUID(),second=randomUUID()
  expect(await reserve(first)).toBe(true)
  expect(await finish(first)).toBe(true)
  expect(await reserve(second,'e'.repeat(64))).toBe(true)
  expect(await finish(second)).toBe(true)
  await db.exec("set local test.instant='2026-12-29 12:00:04.999+03'")
  expect(await reserve()).toBe(false)
  await db.exec("set local test.instant='2026-12-29 12:00:05+03'")
  expect(await reserve()).toBe(true)
})
it('allows a new session within budget on the next local day, but rejects replay',async()=>{
  await proof()
  await fixture(5,1440)
  const {rows}=await db.query<{dispatch:string}>('select dispatch from visitor_ai.holds limit 1')
  await db.exec('set local role service_role')
  expect(await reserve(rows[0].dispatch)).toBe(false)
  expect(await reserve()).toBe(true)
})
