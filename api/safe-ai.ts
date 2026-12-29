import { pilotHandler, type PilotRequest } from '../server/safeAiPilot.js'
import { visitorHandler } from '../server/safeAiVisitor.js'

const run = pilotHandler(process.env, fetch)
// The paid API is never a fallback for the guide. The visitor key is distinct
// from the owner key. Only the non-secret org/project identifiers are shared.
const runVisitor = visitorHandler({
  ...process.env,
  SAFE_AI_VISITOR_ORG:process.env.SAFE_AI_PILOT_ORG,
  SAFE_AI_VISITOR_PROJECT:process.env.SAFE_AI_PILOT_PROJECT,
},fetch)
type Reply = {setHeader(k:string,v:string):void;status(n:number):Reply;json(body:unknown):void}

export default async function handler(req:PilotRequest & {url?:string},res:Reply) {
  res.setHeader('Cache-Control','private, no-store, max-age=0')
  res.setHeader('Vary','Authorization, Origin, Cookie, X-Safe-AI-Consent')
  res.setHeader('X-Robots-Tag','noindex, nofollow')
  if(req.url?.split('?')[1]==='visitor=1'){
    const result=await runVisitor(req)
    if(result.cookie)res.setHeader('Set-Cookie',result.cookie)
    res.status(result.status).json(result.body)
    return
  }
  const {status,body}=await run(req)
  res.status(status).json(body)
}
