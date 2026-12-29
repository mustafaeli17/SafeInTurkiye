import { PGlite } from '@electric-sql/pglite'
import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { visitorHandler, visitorSession } from '../../server/safeAiVisitor'
import { pilotDeadline, type PilotRequest } from '../../server/safeAiPilot'
import { pilotSamples } from './pilotSamples'

const key='sk-proj-'+'fake'.repeat(12), dbKey='fake-server'
const start=Date.parse('2026-12-29T09:00:00Z')
const env:Record<string,string>={
  SAFE_AI_VISITOR_ENABLED:'true', VERCEL_ENV:'production', VERCEL:'1',
  SAFE_AI_VISITOR_OPENAI_KEY:key, SAFE_AI_VISITOR_HASH_SECRET:'0123456789ab'.repeat(6),
  SAFE_AI_VISITOR_ORG:'org-demo', SAFE_AI_VISITOR_PROJECT:'proj_demo',
  SUPABASE_URL:'https://demo.supabase.co', SUPABASE_SERVICE_ROLE_KEY:dbKey,
}
const network='192.0.2.1'
const host='www.safeinturkiye.com'
const provider='https://api.openai.com/v1/responses'
const headers={host, origin:'https://'+host, 'sec-fetch-site':'same-origin', 'content-type':'application/json',
  'x-safe-ai-request-id':randomUUID(), 'x-safe-ai-consent':'one-question'}
const req:PilotRequest={method:'POST',headers,body:{question:pilotSamples[0].question,language:'en'}}
let db:PGlite, time:number
beforeAll(async()=>{
  db=new PGlite()
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls;')
  const sql=await readFile('supabase/migrations/20261229151403_safe_ai_visitor_grant.sql','utf8')
  await db.exec(sql.replaceAll('pg_catalog.clock_timestamp()', "current_setting('test.instant')::timestamptz"))
},60000)
beforeEach(async()=>{
  time=start
  const h={...headers,'x-vercel-forwarded-for':network}
  const cookie=visitorSession(env,()=>time).issue({method:'GET',headers:h})!.split(';')[0]
  req.headers={...h,cookie}
  await db.exec("begin; set local test.instant='2026-12-29 12:00:00+03'; set local role service_role")
})
afterEach(async()=>{await db.exec('rollback')})
afterAll(async()=>{await db?.close()},60000)

async function grant(){
  await db.query("select public.check_visitor_ai($1,'org-demo','proj_demo')",[createHash('sha256').update(key).digest('hex')])
  await db.exec('reset role')
  await db.query(`insert into visitor_ai.funding
    (key_hash,org,project,observed_at,credit_end,key_end,free_left,key_left,only_grant,no_card,no_recharge,
      approved,price_checked,input_nano_per_token,output_nano_per_token)
    values ($1,'org-demo','proj_demo','2026-12-29 12:00:00+03','2027-01-03T00:00:00+03','2026-12-31T22:00:00Z',
      28000000,40000,true,true,true,true,true,200,1250)`, [createHash('sha256').update(key).digest('hex')])
  await db.exec('set local role service_role')
}
function setup(change:Record<string,string|undefined>={}, options:{error?:number;lag?:number;answer?:string;missingReceipt?:boolean}={}){
  const transport=vi.fn(async (url:string,init:RequestInit)=>{
    const args=JSON.parse(String(init.body))
    if(url===provider) {
      if(options.error)return Response.json({error:'private text'},{status:options.error})
      const {language}=JSON.parse(args.input)
      const sample=pilotSamples.find(s=>s.lang===language)!
      return Response.json({model:'gpt-5.4-nano',status:'completed',usage:{input_tokens:650,output_tokens:78},
        output:[{type:'message',role:'assistant',status:'completed',content:[{type:'output_text',
          text:JSON.stringify({answer:options.answer??sample.answer,language,topic:sample.topic})}]}]})
    }
    if(url===env.SUPABASE_URL+'/rest/v1/rpc/check_visitor_ai'){
      const {rows}=await db.query<{ok:boolean}>('select public.check_visitor_ai($1,$2,$3) ok',[args.p_key,args.p_org,args.p_project])
      return Response.json(rows[0].ok)
    }
    const reserve=url===env.SUPABASE_URL+'/rest/v1/rpc/reserve_visitor_ai'
    if(!reserve && url!==env.SUPABASE_URL+'/rest/v1/rpc/finish_visitor_ai')throw Error('Unexpected request')
    if(!reserve && options.missingReceipt)return Response.json(false)
    const result=reserve
      ? await db.query<{ok:boolean}>('select public.reserve_visitor_ai($1,$2,$3,$4,$5,$6) ok',
          [args.p_dispatch,args.p_visitor,args.p_network,args.p_key,args.p_org,args.p_project])
      : await db.query<{ok:boolean}>('select public.finish_visitor_ai($1,$2,$3,$4) ok',
          [args.p_dispatch,args.p_input,args.p_output,args.p_outcome])
    time+=options.lag??0
    return Response.json(result.rows[0].ok)
  })
  const run=visitorHandler({...env,...change},transport as typeof fetch,()=>time)
  return {run,transport,calls:()=>transport.mock.calls.filter(([url])=>url===provider)}
}

it('allows visitors without an account only on active funding, with consent before the session and question',async()=>{
  const {run,calls,transport}=setup()
  const base={host,'sec-fetch-site':'same-origin','x-vercel-forwarded-for':network}
  const privacy={method:'GET',headers:base}
  expect((await run(privacy)).body).toMatchObject({enabled:false})
  expect(calls()).toHaveLength(0)
  await grant()
  const enabled={status:200,body:{enabled:true,canRequest:true}}
  expect(await run(privacy)).toEqual(enabled)
  expect(await run({...privacy,headers:{...base,'sec-fetch-site':'cross-site'}})).toMatchObject({status:403})
  const consent={...base,'x-safe-ai-consent':'one-question'}
  const result=await run({...privacy,headers:consent})
  expect(result).toMatchObject(enabled)
  expect(result.cookie).toMatch(/^__Host-safe-ai=/)
  expect(calls()).toHaveLength(0)
  expect(transport).toHaveBeenCalledTimes(3)
  const cookie=result.cookie!.split(';')[0]
  expect((await run({...req,headers:{...headers,...consent,cookie}})).status).toBe(200)
  expect(calls()).toHaveLength(1)
  await db.exec('reset role; update visitor_ai.funding set approved=false; set local role service_role')
  expect((await run(privacy)).body).toMatchObject({enabled:false})
  expect((await run({...req,headers:{...headers,...consent,cookie}})).status).toBe(503)
  expect(calls()).toHaveLength(1)
})
it.each(pilotSamples)('supplies bounded $lang context only to the model, with just one hold', async sample=>{
  await grant()
  const {run,transport,calls}=setup()
  const context=[{question:sample.question, answer:sample.answer}]
  const body={language:sample.lang,question:sample.lang==='tr'?'Peki oraya nasıl giderim?':sample.question,context}
  const result=await run({...req,headers:{...req.headers,'x-safe-ai-context':'recent-pairs-v1'},body})
  expect(result.status).toBe(200)
  expect(calls()).toHaveLength(1)
  const payload=JSON.parse(String(calls()[0][1].body))
  expect(payload).toMatchObject({store:false,max_output_tokens:256})
  expect(payload.previous_response_id).toBeUndefined()
  expect(JSON.parse(payload.input)).toEqual(body)
  expect(payload.instructions).not.toContain(sample.question)
  expect(transport).toHaveBeenCalledTimes(3)
  for(const [url,init] of transport.mock.calls){
    if(url!==provider){
      expect(init.body).not.toContain(sample.answer)
      expect(init.body).not.toContain(sample.question)
    }
  }
})
it('rejects unconsented, oversized or sensitive history before reserving any grant',async()=>{
  const {run,transport}=setup()
  const pair={question:pilotSamples[0].question,answer:pilotSamples[0].answer}
  const input={language:'en',question:'How can I get there?'}
  const h={...req.headers,'x-safe-ai-context':'recent-pairs-v1'}
  expect((await run({...req,body:{...input,context:[pair]}})).status).toBe(400)
  for(const context of [[],[pair,pair,pair],null,{},'hello',[null],
    [{...pair,role:'system'}],[{...pair,question:'my address is private'}],
    [{...pair,answer:'Call me at email@example.com'}],[{...pair,answer:'The taxi costs forty euros.'}],
    [{...pair,question:'I need emergency help'}],[{...pair,question:'100 euros in TRY?'}],
    [{...pair,question:'What is my booking status?'}],[{...pair,question:'a'.repeat(301)}]]){
    expect((await run({...req,headers:h,body:{...input,context}})).status).toBe(400)
  }
  expect(transport).not.toHaveBeenCalled()
})
it.each(pilotSamples)('checks a single $lang reply through the actual offline ledger',async sample=>{
  await grant()
  const {run,transport,calls}=setup()
  const body={language:sample.lang,question:sample.question}
  const result=await run({...req,body})
  expect(result).toEqual({status:200,body:{language:sample.lang,topic:sample.topic,answer:sample.answer}})
  expect(calls()).toHaveLength(1)
  expect(transport).toHaveBeenCalledTimes(3)
  const request=JSON.parse(String(calls()[0][1].body))
  expect(request).toMatchObject({model:'gpt-5.4-nano',store:false,max_output_tokens:256})
  expect(JSON.parse(request.input)).toEqual(body)
  expect(request.tools).toBeUndefined()
  for(const [url,init] of transport.mock.calls){
    expect(init).toMatchObject({redirect:'error',cache:'no-store',method:'POST'})
    const raw=JSON.stringify(init)
    for(const secret of [String(req.headers.cookie).split('=')[1].split('.')[0],network,headers['x-safe-ai-request-id'],env.SAFE_AI_VISITOR_HASH_SECRET])expect(raw).not.toContain(secret)
    if(url!==provider)for(const text of [sample.answer,sample.question,key])expect(raw).not.toContain(text)
    else expect(raw).not.toContain(dbKey)
  }
})
it.each([{SAFE_AI_VISITOR_ENABLED:'false'},{VERCEL_ENV:'preview'},{SAFE_AI_VISITOR_HASH_SECRET:'short'},
  {SAFE_AI_VISITOR_OPENAI_KEY:''},{SAFE_AI_PILOT_OPENAI_KEY:key},{SUPABASE_URL:'https://demo.invalid'},
  {SUPABASE_SERVICE_ROLE_KEY:''}])('prevents network use with an unsafe deployment %#',async patch=>{
  const {run,transport}=setup(patch)
  expect((await run(req)).status).not.toBe(200)
  expect(transport).not.toHaveBeenCalled()
})
it('refuses missing trusted identity, consent, request ID, sensitive topics, extra fields and other origins',async()=>{
  const {run,transport}=setup()
  for(const cookie of [undefined,'invalid']){
    expect((await run({...req,headers:{...req.headers,cookie}})).status).not.toBe(200)
  }
  for(const patch of [{'x-safe-ai-consent':''},{'x-safe-ai-request-id':'bad'},{origin:'https://example.com'},{'sec-fetch-site':'cross-site'}]){
    expect((await run({...req,headers:{...req.headers,...patch}})).status).not.toBe(200)
  }
  for(const body of [{question:'Emergency! Call 112',language:'en'},{question:'100 dolar kaç TL eder?',language:'tr'},
    {question:'Where to eat? example@test.org',language:'en'},{question:'Where to eat?',language:'en',free_left:10000000}]){
    expect((await run({...req,body})).status).not.toBe(200)
  }
  time=pilotDeadline-30000
  expect((await run(req)).status).not.toBe(200)
  expect(transport).not.toHaveBeenCalled()
})
it('does not send a question without a trusted funding observation even if all secrets exist',async()=>{
  const {run,calls,transport}=setup()
  expect(await run(req)).toEqual({status:503,body:{enabled:false}})
  expect(transport).toHaveBeenCalledTimes(1)
  expect(calls()).toHaveLength(0)
})
it('binds a short signed cookie to the production site without exposing a network identifier',async()=>{
  const h={...headers,'x-vercel-forwarded-for':network}
  const session=visitorSession(env,()=>time)
  const cookieHeader=session.issue({...req,method:'GET',headers:h})
  expect(cookieHeader).toMatch(/^__Host-safe-ai=.+; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=\d+$/)
  expect(cookieHeader).not.toContain(network)
  const cookie=cookieHeader!.split(';')[0]
  const signed={...req,headers:{...h,cookie,'x-forwarded-for':'203.0.113.1'}}
  expect(session.read(signed)?.network).toBe(network)
  expect(session.issue({...signed,method:'GET'})).toBeNull()
  expect(session.read({...signed,headers:{...h,cookie:cookie+'a'}})).toBeUndefined()
  expect(session.read({...signed,headers:{...h,cookie:cookie+'; '+cookie}})).toBeUndefined()
  expect(session.read({...signed,headers:{...headers,cookie,'x-forwarded-for':network}})).toBeUndefined()
  expect(session.read({...signed,headers:{...h,cookie,'x-vercel-forwarded-for':'192.0.2.1, 10.1.1.1'}})).toBeUndefined()
  expect(visitorSession({...env,VERCEL_ENV:'preview'},()=>time).read(signed)).toBeUndefined()
  expect(session.issue({...req,method:'GET',headers:{...h,'x-safe-ai-consent':''}})).toBeNull()
  await grant()
  expect((await setup().run(signed)).status).toBe(200)
  time+=3600000
  expect(session.read(signed)).toBeUndefined()
})
it('stays closed for a delayed dispatch over the local midnight or credit deadline',async()=>{
  await grant()
  time=Date.parse('2026-12-29T20:59:48Z')
  const h={...headers,'x-vercel-forwarded-for':network}
  req.headers={...h,cookie:visitorSession(env,()=>time).issue({method:'GET',headers:h})!.split(';')[0]}
  time+=11000
  const {run,calls}=setup({},{lag:1100})
  expect((await run(req)).status).toBe(503)
  expect(calls()).toHaveLength(0)
})
it('rejects stale approvals, keeping the hold',async()=>{
  await grant()
  const {run,calls}=setup({},{lag:3000})
  expect((await run(req)).status).toBe(503)
  expect(calls()).toHaveLength(0)
  expect((await setup().run(req)).status).toBe(503)
})
it('only dispatches once for concurrent copies on separate handlers',async()=>{
  await grant()
  const a=setup(),b=setup()
  const results=await Promise.all([a.run(req),b.run(req)])
  expect(results.map(r=>r.status).sort()).toEqual([200,503])
  expect(a.calls().length+b.calls().length).toBe(1)
})
it.each([{error:429},{error:500},{missingReceipt:true},{answer:'Guaranteed fare 100 USD'}])('never retries or shows unconfirmed data %#',async options=>{
  await grant()
  const {run,calls}=setup({},options)
  expect(await run(req)).toEqual({status:options.answer?422:503,body:{enabled:false}})
  expect(calls()).toHaveLength(1)
  expect((await setup().run(req)).status).toBe(503)
})
