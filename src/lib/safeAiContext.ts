import { pilotQuestionAllowed, safePilotText } from './safeAiRules.js'
import type { SearchLanguage } from './searchLocales.js'

// No chat IDs, roles, coordinates or database records. Context is untrusted
// input, checked in the UI and again at the server boundary before a hold.
export type RecentPair = {question:string; answer:string}
export const recentConsent = 'recent-pairs-v1'
const pairLimit = 2
const byteLimit = 2600

function isPair(value:unknown, lang:SearchLanguage):value is RecentPair {
  if (!value || typeof value!=='object' || Array.isArray(value) ||
      Object.keys(value).length!==2 || !Object.hasOwn(value,'question') || !Object.hasOwn(value,'answer')) return false
  const {question,answer}=value as RecentPair
  return typeof question==='string' && question.length<=300 && !/[\p{N}\p{Sc}]/u.test(question) &&
    pilotQuestionAllowed(question) && safePilotText(answer,lang)
}

export function validContext(value:unknown,lang:SearchLanguage):value is RecentPair[] {
  return Array.isArray(value) && value.length>0 && value.length<=pairLimit &&
    value.every(item=>isPair(item,lang)) && new TextEncoder().encode(JSON.stringify(value)).length<=byteLimit
}

export function rememberPair(previous:RecentPair[],pair:RecentPair,lang:SearchLanguage):RecentPair[] {
  const recent=[...previous,pair].slice(-pairLimit)
  if(validContext(recent,lang))return recent
  return validContext([pair],lang)?[pair]:[]
}
