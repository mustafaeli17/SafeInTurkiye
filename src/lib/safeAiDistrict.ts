import { normalizeSearchText, searchCityMentions } from '../services/searchCities.js'

export type District = 'Taksim'|'Şişli'
export function districtOf(text:string):District|undefined {
  const q=normalizeSearchText(text).replace(/[\u064b-\u065f]/gu,'')
  const taksim=/\btaksim(?:de|da|den|e)?\b|таксим|تقسيم|塔克西姆/u.test(q)
  const sisli=/\bsisli(?:de|den|ye)?\b|шишли|شيشلي|希什利|希什里/u.test(q)
  if (taksim===sisli || searchCityMentions(q).some(city=>city!=='istanbul')) return
  return taksim?'Taksim':'Şişli'
}

// These are search phrases, not arbitrary instructions or questions about
// a named property's live availability. Only the server supplies the facts.
export function isSquareHotelSearch(text:string) {
  const q=normalizeSearchText(text).replace(/[\u064b-\u065f]/gu,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
  return districtOf(text)==='Taksim' && /hotel|otel|住宿|酒店|отел|فندق|فنادق/.test(q) &&
    !q.replace(/\b(?:istanbul|estambul|taksim(?:de|da)?|de|da|hotels?|otelleri?|otel|in|am|a|at|en|near|square|around|the|plaza|find|me|an?|show)\b|塔克西姆|酒店|住宿|伊斯坦布尔|отел[ьи]|таксим|стамбул|فندق|فنادق|تقسيم|في|اسطنبول|إسطنبول|\s+/gu,'')
}
