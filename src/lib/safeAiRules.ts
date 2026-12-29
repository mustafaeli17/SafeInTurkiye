import type { SearchLanguage } from './searchLocales.js'
import { hasPrivateData, localTopic } from '../services/safeGuide.js'

export const pilotTopics = ['taxi','transit','currency','pharmacy','visit','dining','stay','tours','nearby','discover'] as const
export type PilotTopic = typeof pilotTopics[number]
export type PilotAnswer = {topic:PilotTopic;answer:string;language:SearchLanguage}

// Critical topics always stay with the reviewed guide. This is a conservative
// additional filter for the private pilot, not automatic anonymization.
// The Spanish verb "revisa" is common in advice about what to check before a trip.
const restricted = /(?:emergen|ambulanc|earthquake|chest pain|diagnos|prescrib|antibiot|dosage|medicine to take|medical|injured|bleeding|symptom|suicid|heart attack|first aid|police|accident|fire brigade|surgery|pregnan|acil|deprem|ilk yard[ıi]m|göğüs ağr|hastay|teşhis|tedavi|intihar|yaralan|kanama|hamiley|doktor|ilaç|antibiyotik|notfall|schmerz|erdbeben|arzt|behandlung|medikament einnehmen|urgenc|médic|douleur|séisme|traitement|dolor|tratamiento|terremoto|emergencia|врач|диагноз|лечен|боль|помощ|землетряс|полици|طوارئ|إسعاف|زلزال|علاج|ألم|تشخيص|جرعة|الشرطة|救护|地震|报警|急救|疼|治疗|吃药|剂量|(?<!\bre)visa\b|legal advice|guarantee|garanti|garantiz|гарант|ضمان|保证|officially confirmed|confirmed reservation|kesin fiyat|confirmed booking|open now|opens at|closes at|stündlich|abierto ahora|şu an açık|مفتوح الآن|营业时间)/iu
const unsafe = /[\p{Cc}\u202a-\u202e\u2066-\u2069]|(?:https?:|www\.|[\p{L}\d-]+\.(?:com|net|org|io|app|gov|tr)\b|@|[<>{}\x60]|sk-|bearer\s|password|passwort|contraseña|şifrem|密钥|كلمة المرور)/iu

// These complete words contain the Turkish emergency or Russian/Arabic pain
// stems. Keep testing the surrounding text and all other safety rules intact.
const travelWords = /(?<![\p{L}\p{M}])(?:facile?|facilement|faciliter|facilities|facility|небольшое|ألمانيا)(?![\p{L}\p{M}])/giu
function restrictedTopic(text:string) {
  return restricted.test(text.replace(travelWords, ' '))
}

export function pilotQuestionAllowed(text:string) {
  const clean = text.normalize('NFKC').trim()
  const topic = localTopic(clean)
  return clean.length >= 3 && clean.length <= 300 && !hasPrivateData(clean) && !unsafe.test(clean)
    // The verified guide owns confirmation policy. A model must never infer that
    // a request was enough, or that a restaurant has confirmed a reservation.
    && !restrictedTopic(clean) && (!topic || !['emergency','earthquake','lostCard','bookingLink','booking'].includes(topic))
}

const script:Record<SearchLanguage,RegExp> = {
  en:/\p{Script=Latin}/u, tr:/\p{Script=Latin}/u, es:/\p{Script=Latin}/u,
  de:/\p{Script=Latin}/u, fr:/\p{Script=Latin}/u, ru:/\p{Script=Cyrillic}/u,
  ar:/\p{Script=Arabic}/u, zh:/\p{Script=Han}/u,
}
// Reject clear mismatches even if a model echoed the requested language tag.
// Proper nouns in another script are common. This is not a language detector.
const markers = {
  en:'the and with your then before where from check choose you',
  tr:'bir için veya sonra önce yakın hangi göre aynı gidebilirsin seç',
  de:'und für die der das eine einen danach mit von sie',
  fr:'les avec pour une dans vous votre avant puis après choisissez',
  es:'los las para una después elige puedes mismo con antes busca',
}
function matchesLanguage(text:string, language:SearchLanguage) {
  const letters = text.match(/\p{L}/gu) ?? []
  if(letters.length<4 || letters.filter(ch=>script[language]?.test(ch)).length*2 < letters.length)return false
  if(language==='ar'||language==='zh'||language==='ru')return true
  const words = new Set(text.toLowerCase().match(/\p{L}+/gu) ?? [])
  const score = (list:string)=>list.split(' ').filter(token=>words.has(token)).length
  const own = score(markers[language])
  return !Object.entries(markers).some(([lang,list])=>lang!==language && score(list)>=own+3)
}

// Only the source-backed guide can give specific operational information.
// A leading JS word boundary misses "öffnet" because ö is not an ASCII word character.
const unverified = /(?:\b(?:is open|opens|closes|open every|open daily|rooms available|seats available|has availability|costs?|priced at|charges? a fee|runs every)\b|(?:her gün|saat|sabah|akşam).{0,32}(?:açık|açıl|kapan)|oda var|yer mevcut|fiyatı|tutarı|öffnet\b|\b(?:kostet|schließt|abre|cierra|cuesta|disponible hoy|ouvre|ferme à|coûte)\b|открыт|закрывается|стоит |يفتح|يغلق|التكلفة|متاح اليوم|开放|开门|关门|票价|有空房|价格为)/iu

// Exact, standalone reminders to check hours are not operational claims.
// Only skip them for this check. Validate the entire original reply below.
function hasUnverifiedClaim(text:string, language:SearchLanguage) {
  if(language==='de') {
    text = text.replace(/(?:^|(?<=[.!?] ))(?:frag|fragen sie) vorab, ob die rezeption bei (?:deiner|ihrer) ankunft noch geöffnet ist\.(?= |$)/giu, '.')
  } else if(language==='zh') {
    text = text.replace(/(?:^|(?<=[。！？]))出发前请确认博物馆的开放时间。/gu, '。')
  }
  return unverified.test(text)
}

export function safePilotText(value:unknown, language:SearchLanguage):value is string {
  if(typeof value !== 'string'||value.trim().length<12||value.length>580) return false
  const text = value.normalize('NFKC')
  // In English, “Try a …” is a suggestion, not a quoted lira amount.
  // Never strip a number, symbol, uppercase ISO code or any other claim.
  const checked=language==='en' ? text.replace(/\b[Tt]ry (?=(?:an?|the|asking|looking|walking|checking|comparing|visiting)\b)/g,'') : text
  return matchesLanguage(text,language) && !hasUnverifiedClaim(text,language) && pilotQuestionAllowedAnswer(checked)
}
// A reply cannot promise a future action or claim tool access.
const unsupportedOffer = /\b(?:tell me|share (?:your|the)|i(?:['’]ll| can) (?:help|estimate|calculate|suggest|book)|bana (?:söyle|yaz)|hesaplayabilirim|sag mir|ich kann dir|dites-moi|je peux|dime (?:dónde|tu)|puedo (?:calcular|ayudarte))\b|(?:если (?:дадите|скажете|укажете|пришл[её]те)|подскажу|я (?:могу|рассчитаю))|(?:أخبرني|سأحسب|يمكنني أن)|(?:告诉我|我(?:就)?(?:能|可以|会)帮|我来(?:帮|算)|我可以(?:估算|计算))/iu
function pilotQuestionAllowedAnswer(text:string) {
  if (unsafe.test(text)||unsupportedOffer.test(text)||restrictedTopic(text)||hasPrivateData(text))return false
  if (/[\p{N}\p{Sc}*#|[\]\\]|(?:\b(?:eur|usd|try|tl|liras?|euros?|dollars?|pounds?|midnight|noon)\b|里拉|ريال|ليرة)/iu.test(text))return false
  const topic = localTopic(text)
  return topic !== 'emergency' && topic !== 'earthquake'
}
