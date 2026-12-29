import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto'
import { isIP } from 'node:net'
import { pilotDeadline, safeAiProtocol, type PilotRequest } from './safeAiPilot.js'
import type { PilotAnswer } from '../src/lib/safeAiRules.js'
import { recentConsent, validContext } from '../src/lib/safeAiContext.js'

// Only the server can verify session and network.
type VerifiedVisitor = Readonly<{ sessionId:string; network:string }>
type Result = {status:number;body:PilotAnswer|{enabled:false}|{enabled:true;canRequest:true};cookie?:string}
type Env = Record<string,string|undefined>
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
const dayInTurkey=(time:number)=>Math.floor((time+3*3600000)/86400000)
const guide=(status=503):Result=>({status,body:{enabled:false}})

// Only usable directly behind Vercel. Do not trust X-Forwarded-For or a
// caller-supplied identifier. A fresh cookie cannot bypass the network cap.
export function visitorSession(env:Env,now:()=>number=Date.now) {
  const prefix='__Host-safe-ai='
  const secret=env.SAFE_AI_VISITOR_HASH_SECRET
  const sign=(host:string,token:string)=>createHmac('sha256',secret!).update('cookie:'+host+':'+token).digest()
  function ingress(req:PilotRequest) {
    const address=req.headers['x-vercel-forwarded-for']
    if(env.VERCEL!=='1'||env.VERCEL_ENV!=='production'||env.SAFE_AI_VISITOR_ENABLED!=='true'||
      !secret||!/^[a-f0-9]{64,128}$/.test(secret)||!safeAiProtocol.siteAllowed(req,env)||
      req.headers['x-safe-ai-consent']!=='one-question'||typeof address!=='string'||!isIP(address)||address.includes('%'))return
    return isIP(address)===6 ? new URL('http://['+address+']/').hostname.slice(1,-1) : address
  }
  function read(req:PilotRequest):VerifiedVisitor|undefined {
    const network=ingress(req)
    const raw=req.headers.cookie
    if(!network||typeof raw!=='string'||raw.length>8192)return
    const cookies=raw.split(';').map(s=>s.trim()).filter(s=>s.startsWith(prefix))
    if(cookies.length!==1)return
    const [sessionId,issued,mac,...rest]=cookies[0].slice(prefix.length).split('.')
    if(rest.length||!uuid.test(sessionId)||!/^\d{13}$/.test(issued)||!/^[a-f0-9]{64}$/.test(mac))return
    const t=now()
    if(!Number.isSafeInteger(t)||t<Number(issued)||t-Number(issued)>=3600000||dayInTurkey(t)!==dayInTurkey(Number(issued))||
      t+30000>=pilotDeadline||!timingSafeEqual(Buffer.from(mac,'hex'),sign(String(req.headers.host),sessionId+'.'+issued)))return
    return {sessionId,network}
  }
  function issue(req:PilotRequest) {
    const t=now()
    if(req.method!=='GET'||!Number.isSafeInteger(t)||!ingress(req)||read(req))return null
    const untilMidnight=(dayInTurkey(t)+1)*86400000-10800000
    const seconds=Math.floor(Math.min(3600000,untilMidnight-t,pilotDeadline-t-30000)/1000)
    if(seconds<10)return null
    const token=randomUUID()+'.'+t
    return prefix+token+'.'+sign(String(req.headers.host),token).toString('hex')+
      '; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+seconds
  }
  return {issue,read}
}

function visitorInput(body:unknown, consent:unknown) {
  try {
    if(typeof body==='string' && Buffer.byteLength(body)>6144)return null
    const data=typeof body==='string'?JSON.parse(body):body
    if (!data || typeof data!=='object' || Array.isArray(data))return null
    const {context,...current}=data
    const question=safeAiProtocol.parse(current)
    if(!question)return null
    if(!Object.hasOwn(data,'context'))return {question,context:undefined}
    if(consent!==recentConsent||!validContext(context,question.language))return null
    return {question,context}
  } catch {return null}
}

export function visitorHandler(env:Env, request:typeof fetch, now:()=>number=Date.now) {
  const session=visitorSession(env,now)
  return async(req:PilotRequest):Promise<Result>=>{
    try {
      const visitor=session.read(req)
      const key=env.SAFE_AI_VISITOR_OPENAI_KEY, org=env.SAFE_AI_VISITOR_ORG, project=env.SAFE_AI_VISITOR_PROJECT
      const secret=env.SAFE_AI_VISITOR_HASH_SECRET, dbKey=env.SUPABASE_SERVICE_ROLE_KEY
      const url=env.SUPABASE_URL?.replace(/\/$/,'')
      const start=now()
      if(env.SAFE_AI_VISITOR_ENABLED!=='true'||env.VERCEL_ENV!=='production'||env.VERCEL!=='1'||
        !Number.isSafeInteger(start)||start<0||start+30000>=pilotDeadline||
        !key||!/^sk-proj-[a-zA-Z0-9_-]{30,500}$/.test(key)||key===env.SAFE_AI_PILOT_OPENAI_KEY||key===env.OPENAI_API_KEY||
        !org||!/^org-[a-zA-Z0-9]+$/.test(org)||!project||!/^proj_[a-zA-Z0-9]+$/.test(project)||
        !secret||!/^[a-f0-9]{64,128}$/.test(secret)||!dbKey||!url||!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||
        !safeAiProtocol.siteAllowed(req,env))return guide(403)
      const binding={p_key:createHash('sha256').update(key).digest('hex'),p_org:org,p_project:project}
      async function rpc(name:'check'|'reserve'|'finish',params:Record<string,string|number>){
        const res=await request(url+'/rest/v1/rpc/'+name+'_visitor_ai',{
          method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(3000),
          headers:{apikey:dbKey!,Authorization:'Bearer '+dbKey,'Content-Type':'application/json'},
          body:JSON.stringify(params),
        })
        return res.status===200 && await res.json()===true
      }
      if(req.method==='GET'){
        const consenting=req.headers['x-safe-ai-consent']==='one-question'
        const cookie=consenting && !visitor ? session.issue(req) : null
        if(consenting&&!visitor&&!cookie)return guide(403)
        if(!await rpc('check',binding))return guide(200)
        return {status:200,body:{enabled:true,canRequest:true},...(cookie?{cookie}:{})}
      }
      if(req.method!=='POST')return guide(405)
      if(!visitor)return guide(403)
      const id=req.headers['x-safe-ai-request-id']
      const parsedInput=visitorInput(req.body,req.headers['x-safe-ai-context'])
      const input=parsedInput?.question
      if(!input||typeof id!=='string'||!uuid.test(id)||req.headers['x-safe-ai-consent']!=='one-question'||
        !/^application\/json(?:;\s*charset=utf-8)?$/i.test(String(req.headers['content-type']??''))||
        /[\p{N}\p{Sc}]/u.test(input.question))return guide(400)
      const payload=safeAiProtocol.prompt(input,parsedInput.context)
      const day=dayInTurkey(start)
      const digest=(...fields:(string|number)[])=>createHmac('sha256',secret).update(JSON.stringify(fields)).digest('hex')
      // A retry of the same request stays the same dispatch, independent of the
      // process and calendar day. The database never receives the browser's ID.
      const hash=digest('dispatch',visitor.sessionId,id)
      const p_dispatch=[hash.slice(0,8),hash.slice(8,12),hash.slice(12,16),hash.slice(16,20),hash.slice(20,32)].join('-')
      // The GET status cannot authorize a dispatch. Recheck the approved grant
      // and reserve its budget atomically. The service role cannot approve it.
      if(!await rpc('reserve',{
        p_visitor:digest('session',day,visitor.sessionId),p_network:digest('network',day,visitor.network),
        p_dispatch,...binding,
      }))return guide()
      const send=now()
      if(!Number.isSafeInteger(send)||send<start||send-start>=3000||send+30000>=pilotDeadline||dayInTurkey(send)!==day)return guide()
      const res=await request(safeAiProtocol.provider,{
        method:'POST',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000),body:payload,
        headers:{Authorization:'Bearer '+key,'OpenAI-Organization':org,'OpenAI-Project':project,'Content-Type':'application/json'},
      })
      const parsed=await safeAiProtocol.parseResponse(res,input)
      // No automatic re-dispatch, refund or paid fallback, even on 429.
      if(!parsed||!await rpc('finish',{
        p_dispatch,p_input:parsed.inputTokens,p_output:parsed.outputTokens,p_outcome:parsed.answer?'accepted':'content_rejected',
      }))return guide()
      // The request finished and its use was accounted for. A rejected
      // answer is not an outage. Never include the rejected text or retry.
      if(!parsed.answer)return guide(422)
      return {status:200,body:parsed.answer}
    } catch {return guide()}
  }
}
