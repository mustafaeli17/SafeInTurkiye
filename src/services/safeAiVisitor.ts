import type { SearchLanguage } from '../lib/searchLocales'
import { pilotQuestionAllowed, pilotTopics, safePilotText, type PilotAnswer } from '../lib/safeAiRules'
import { pilotBuild } from './safeAiPilot'

export const visitorBuild = pilotBuild && import.meta.env.VITE_SAFE_AI_VISITORS === 'true'
const endpoint = '/api/safe-ai?visitor=1'
// A tab permission authorizes separate, single-question requests. The server
// still validates and reserves each one independently, without a chat history.
const consent = { 'X-Safe-AI-Consent': 'one-question' }
const common = {
  credentials:'same-origin', mode:'same-origin', redirect:'error', cache:'no-store',
  referrerPolicy:'strict-origin',
} as const

export function visitorQuestionAllowed(question:string) {
  return visitorBuild && question.length<=300 && !/[\p{N}\p{Sc}]/u.test(question) && pilotQuestionAllowed(question)
}

// A page-load status check never carries a question or the visitor's consent.
// Only an approved, explicitly submitted question may start a signed session.
async function status(signal:AbortSignal, accepted:boolean) {
  if(!visitorBuild || signal.aborted)return false
  const res=await fetch(endpoint,{...common,method:'GET',signal,headers:accepted?consent:undefined})
  const access=res.ok?await res.json():null
  return !signal.aborted && access?.enabled===true && access?.canRequest===true
}

export function visitorAvailable(signal:AbortSignal) {
  return status(signal,false).catch(()=>false)
}

export async function requestVisitorAnswer(question:string,language:SearchLanguage,lifetime:AbortSignal):Promise<PilotAnswer|null>{
  if(!visitorQuestionAllowed(question)||lifetime.aborted)return null
  try {
    const signal=AbortSignal.any([lifetime,AbortSignal.timeout(20000)])
    if(!await status(signal,true)||signal.aborted)return null
    const res=await fetch(endpoint,{...common,signal,method:'POST',
      headers:{...consent,'Content-Type':'application/json','X-Safe-AI-Request-Id':crypto.randomUUID()},
      body:JSON.stringify({question,language}),
    })
    const response=res.ok?await res.json():null
    if(signal.aborted || response?.language!==language || !pilotTopics.includes(response.topic)
      || !safePilotText(response.answer,language))return null
    return {answer:response.answer,topic:response.topic,language}
  } catch {return null}
}
