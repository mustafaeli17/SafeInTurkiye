import type { SearchLanguage } from '../lib/searchLocales'
import { pilotTopics, safePilotText, type PilotAnswer } from '../lib/safeAiRules'

export const pilotBuild = import.meta.env.VITE_SAFE_AI_PILOT === 'true'
  && import.meta.env.MODE !== 'safe-ai'

async function request(signal: AbortSignal, payload?: {question:string;language:SearchLanguage}) {
  if (!pilotBuild || signal.aborted) return null
  const {supabase} = await import('../lib/supabase')
  const session = await supabase?.auth.getSession()
  const token = session?.data.session?.access_token
  if (!token || session?.error || signal.aborted) return null
  const res = await fetch('/api/safe-ai', {
    method: payload ? 'POST' : 'GET', redirect:'error', credentials:'omit', cache:'no-store',
    referrerPolicy:'strict-origin', mode:'same-origin', signal,
    headers: {
      Authorization: 'Bearer '+token,
      ...(payload ? {'Content-Type':'application/json','X-Safe-AI-Consent':'one-question'} : {}),
    },
    body: payload ? JSON.stringify(payload) : undefined,
  })
  return res.ok ? await res.json() : null
}

export async function pilotAccess(signal = AbortSignal.timeout(9000)) {
  const status = await request(signal).catch(()=>null)
  return { enabled:status?.enabled===true, canRequest:status?.enabled===true && status?.canRequest===true }
}

export async function canUseSafeAiPilot(): Promise<boolean> {
  return (await pilotAccess()).canRequest
}

export async function requestPilotAnswer(question:string,language:SearchLanguage,signal:AbortSignal):Promise<PilotAnswer|null>{
  const response = await request(AbortSignal.any([signal,AbortSignal.timeout(20000)]),{question,language}).catch(()=>null)
  if(signal.aborted || response?.language!==language || !pilotTopics.includes(response.topic)
    || !safePilotText(response.answer,language)) return null
  return {topic:response.topic,answer:response.answer,language}
}
