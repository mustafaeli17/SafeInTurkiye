import { safeAiPageCopy, type Tip } from '../data/safeAiPageCopy'
import { publicCities } from '../lib/publicRoutes'
import { searchDestinations } from '../lib/searchDestinations'
import { searchLanguages, type SearchLanguage } from '../lib/searchLocales'
import { getGuideRows } from '../data/travelFaqRows'
import { distanceInMeters } from './nearbyPlaces'
import { hasPrivateData, localTopic, type SafeTopic } from './safeGuide'
import { searchCityMentions, normalizeSearchText } from './searchCities'
import { safeDiningIntent } from './safeAiDining'
import { districtOf, type District } from '../lib/safeAiDistrict'
import { museumDetails } from './safeAiVisit'
import type { VisitDetail } from '../data/safeAiVisitCopy'

export const suggestions = ['taxi', 'transit', 'exchange', 'pharmacy', 'visit', 'dining', 'stay', 'tours', 'discover', 'urgent'] as const
export type GuideTurn = {
  text: string
  district?: District
  outing?: boolean
  coastFollowUp?: boolean
  visitDetails?: VisitDetail[]
  museumMeal?: boolean
  tip?: Tip
  topic: SafeTopic | 'ferry' | 'exchange' | 'unknown' | 'private' | 'visit' | 'dining' | 'stay' | 'tours' | 'discover'
  city: string
}

const normalize = (q: string) => normalizeSearchText(q).replace(/[^\p{N}\p{L}]/gu, '')
const examples = new Map<string, GuideTurn['topic']>()
const faqTopics = ['istanbulCard','ankaraCard','izmirCard','antalyaCard','departures','meter',
  'currency','location','booking',null,'openingHours','sights','balloons','availability',
  'emergency','earthquake','lostCard','bookingLink','accessibility','offline'] as const
for (const language of searchLanguages) {
  getGuideRows(language).forEach((row, index) => {
    const key = faqTopics[index]
    if (key) examples.set(normalize(row[language === 'tr' ? 0 : 1]), key)
  })
}
for (const copy of Object.values(safeAiPageCopy)) {
  examples.set(normalize(copy.example), 'ferry')
  for (const key of suggestions) examples.set(normalize(copy[key]), key === 'urgent' ? 'emergency' : key)
}

const citiesByTopic: Partial<Record<SafeTopic, string>> = {
  istanbulCard: 'istanbul', ankaraCard: 'ankara', izmirCard: 'izmir', antalyaCard: 'antalya', balloons: 'cappadocia',
}

const localTools = new Set<GuideTurn['topic']>(['taxi','transit','exchange','pharmacy','visit','dining','stay','tours','discover','nearby'])
export const usesCity = (turn: GuideTurn) => localTools.has(turn.topic)
export const needsCity = (turn: GuideTurn) => !turn.tip && !turn.city && !turn.visitDetails?.length && usesCity(turn)

// An incidental hotel mention can be a landmark, a pickup point or a destination.
function tripConstraint(text:string):Pick<GuideTurn,'topic'|'tip'> | undefined {
  const q=normalizeSearchText(text).normalize('NFC').replace(/[أإآ]/gu,'ا').replace(/[\u064b-\u065f]/gu,'').replace(/[^\p{L}]+/gu,' ').trim()
  const hotel=/\b(?:hotel\w*|otel\w*|unterkunft|alojamiento|hebergement|check in)\b|отел|гостиниц|فندق|酒店/.test(q)
  if (/\b(?:kafe\w*|cafe\w*|coffee shop|kaffeehaus)\b|кафе|مقهى|مقاهي|咖啡/.test(q)
    && /yakin|yaninda|konum|\bnear|location|nearby|standort|nahe|quartier|pres de|geolocalisation|cerca|ubicacion|рядом|поблизости|геолокац|ближай|قريب|بجوار|بالقرب|موقع|附近|定位/.test(q)
    && !/\b(?:hotel|otel)\w* (?:near|next to|close to|cerca|pres de)|kafe\w* (?:yakin|yaninda)\w* (?:bir )?otel|отел\p{L}* рядом с кафе/u.test(q)){
    return {topic:'nearby',tip:'findCafe'}
  }
  if (!/\b(?:airport|private|hotel) transfers?\b/.test(q)
    && /aktarma|\btransfers?\b|\bchanges\b|umsteigen|umstieg|correspondance|transbord|пересад|تبديل|تغيير الخط|换乘/.test(q)
    && /az aktarma|aktarmasiz|fewer|fewest|avoid|minimi|less|wenig|selten|vermeid|eviter|moins|evitar|menos|меньше|миним|без пересад|اقل|تجنب|少|避免|不想/.test(q)){
    return {topic:'transit',tip:'fewTransfers'}
  }
  if (/\b(?:turu?|turlar\w*|tours?|excursi\w*|ausflug|visite guidee)\b|экскурс|جولة|الجولات|一日游|旅行团/.test(q)
    && /otelden|bulusma|merkezden uzak|pick ?up|meeting point|far from|abhol|treffpunkt|rendez vous|prise en charge|recogida|punto de encuentro|lejos del centro|забер|мест[ао] встреч|اصطحاب|نقطة اللقاء|接送|集合|酒店接/.test(q)){
    return {topic:'tours',tip:'tourPickup'}
  }
  if (hotel && /\b(?:gec|gece|late|spat\w*|tard|tardive|tarde|noche)\b|поздн|ночью|متاخر|ليلا|深夜|很晚|晚到/.test(q)
    && /giris|varacag|ulasacag|check ?in|arriv|komme|anreis|eincheck|lleg|приед|заезд|засел|وصول|اصل|الدخول|入住|到/.test(q)
    && !/check ?out|cikis|выезд|退房/.test(q)){
    return {topic:'stay',tip:'lateArrival'}
  }
}

// Keep only the active request. A city-only clarification can complete it once.
export function pageQuestion(value: string, selected = '', pending?: GuideTurn): GuideTurn {
  const text = value.trim().slice(0, 300)
  const topic = localTopic(text)
  const sensitive = hasPrivateData(text)
  if (topic === 'emergency' || topic === 'earthquake') return { topic, text: sensitive ? '' : text, city: selected }
  if (sensitive) return { text: '', topic: 'private', city: selected }
  const normalized = normalize(text)
  const example = examples.get(normalized)
  // Keep the original words and also match Turkish locatives typed without an apostrophe.
  const mentions = searchCityMentions(normalizeSearchText(text).replace(/\b([a-z]{3,})[dt][ae]\b/g, '$& $1'))
  const district = districtOf(text)
  const city = (topic && citiesByTopic[topic]) || (mentions.length > 1 ? '' : mentions[0] || (district ? 'istanbul' : selected))
  const detail = city==='istanbul' && district ? {district} : {}
  const query = normalizeSearchText(text)
  if (!topic && city==='istanbul' && pending?.city==='istanbul' && pending.topic==='dining' &&
    (pending.coastFollowUp || safeDiningIntent(pending.text)) &&
    /^(?:(?:peki|ya|and|what about|how about|et|und|y|а|وماذا عن|那)\s*)?(?:(?:a |the )?(?:sea view|view|rooftop|waterfront|by the sea|seaside)|(?:deniz )?manzarali|deniz kenarinda|sahilde|avec vue|en bord de mer|mit meerblick|con vistas|с видом|у моря|مع اطلالة|على البحر|海景|海边)(?: one| instead|呢)?[?？.! ]*$/u.test(query) &&
    safeDiningIntent('restaurant '+text)) return {text,topic:'dining',city,coastFollowUp:true}
  if (!topic && pending && needsCity(pending) && (pending.topic==='stay' || pending.topic==='dining' || pending.topic==='visit')
    && district && /^(?:(?:i am in|i['’]m in|in|istanbul)\s+)?(?:sisli|taksim|шишли|таксим|تقسيم|شيشلي|塔克西姆|希什利)(?:[,\s]+istanbul)?[.! ]*$/u.test(query)) {
    return {text,topic:pending.topic,outing:pending.outing,city,...detail}
  }
  if ((!topic || topic==='nearby' || topic==='sights') &&
    /\bbored\b|canim sikil|langweilig|je m['’]ennuie|me aburro|скучно|اشعر بالملل|أشعر بالملل|无聊/.test(query) &&
    !/emergency|police|lost|cancel|pay|taxi|airport|sick|illness|passport|safety|train|medicine|scam|refund|taksi|kayip|iptal|hastay|pasaport|kaza/.test(query)) {
    return {text,topic:'visit',outing:true,city,...detail}
  }
  if (example === 'ferry' || ((!topic || topic === 'transit') &&
    /^(?:istanbul)?eminonu(?:nden|den|ndan)?kadikoy(?:e|a)?(?:vapur(?:u|la)?|nasilgid(?:erim|ilir|ebilirim)|ferry)?$/.test(normalized))) {
    return { text, topic: 'ferry', city: 'istanbul' }
  }
  if (example) return { text, topic: example, city }
  if (safeDiningIntent(text)) return {text, topic:'dining', city}
  if ((!topic || topic==='nearby' || topic==='location' || topic==='transit') && mentions.length<=1) {
    const tip=tripConstraint(text)
    if(tip)return {text,city,...tip}
  }
  if (!topic || topic === 'nearby' || topic === 'sights' || topic === 'openingHours' || topic === 'availability') {
    const visitDetails = museumDetails(text)
    if (visitDetails.length) return { text, topic: 'visit', city, visitDetails }
  }
  if (!topic || topic === 'nearby' || topic === 'sights') {
    const q = normalizeSearchText(text)
    // A meal plus a museum is one outing. A search for a restaurant near a
    // museum, on the other hand, should still go directly to dining.
    if (/\b(?:muze\w*|museum\w*|museo\w*|musee\w*)\b|музе|متحف|博物馆/.test(q)
      && /\b(?:yemek|kahvalti|lunch|dinner|meal|eat|essen|mittagessen|abendessen|dejeuner|diner|manger|comer|almorzar|cenar)\b|поесть|пообедать|поужинать|الغداء|العشاء|تناول الطعام|吃(?:饭|午饭|晚饭)|午餐|晚餐/.test(q)
      && !/\b(?:hotel\w*|otel\w*|taxi|taksi|metro|restaurant\w*|restoran\w*)\b|餐厅|مطعم|ресторан/.test(q)) {
      return {text, topic:'visit', city, museumMeal:true}
    }
    if (/\b(?:hotel\w*|otel\w*|konakla\w*|kalabilirim|hostels?|stay|alojamiento|unterkunft|ubernachten|hebergement)\b|отел|гостиниц|فندق|فنادق|酒店|住宿|住在?哪[里儿个]/.test(q)) return {text, topic:'stay', city,...detail}
    if (/\b(?:restoran\w*|restaurant\w*|lokanta\w*|yemek|yiyebil\w*|kahvalti|eat|dining|comer|essen|manger)\b|ресторан|поесть|مطعم|مطاعم|餐厅|吃饭/.test(q)) return {text, topic:'dining', city,...detail}
    if (/\b(?:turlar\w*|tur|turu|tours?|excursi\w*|fuhrungen|visites? guidees?)\b|экскурс|جولات|جولة|旅行团|一日游/.test(q)) return {text, topic:'tours', city}
    if (/sehir rehberi|kesfedebil|city guide|stadtfuhrer|guide de la ville|guia de la ciudad|гид по городу|دليل المدينة|城市指南/.test(q)) return {text, topic:'discover', city}
    if (/\b(?:muze\w*|museum\w*|museo\w*|musee\w*|aktivite\w*|activities|sehenswurdigkeit\w*|besichtigen)\b|gezilecek yer|nere(?:yi|leri) gez|музе|متحف|متاحف|博物馆|景点/.test(q)) return {text, topic:'visit', city,...detail}
  }
  if ((!topic || topic === 'nearby' || topic === 'currency') &&
    /(?:doviz(?:ci|buro|bozdur)|parabozdur|exchange(?:money|bureau|office)|wechselstube|geldwechseln|bureaudechange|casadecambio|обменник|صرافة|兑换点|换钱)/.test(normalized)) {
    return { text, topic: 'exchange', city }
  }
  if (!topic && /hangihat|nasilgide|nasilulasi|howdoigetfrom|whichline|whatline/.test(normalized)) {
    return { text, topic: 'transit', city }
  }
  if (!topic && pending && needsCity(pending) && mentions.length === 1) return { ...pending, city }
  return { text, topic: topic ?? 'unknown', city }
}

export function closestGuideCity(lat: number, lng: number): string | undefined {
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return
  // Only suggest a nearby guide. Never silently pick a distant destination.
  let limit = 60_000
  let nearest: string | undefined
  for (const city of publicCities) {
    const center = searchDestinations[city.name as keyof typeof searchDestinations]
    if (!center) continue
    const meters = distanceInMeters({ lat, lng }, center)
    if (meters < limit) {
      nearest = city.slug
      limit = meters
    }
  }
  return nearest
}

export function ferrySchedule(lang: SearchLanguage) {
  return 'https://sehirhatlari.istanbul/' + (lang === 'tr' ? 'tr' : 'en') +
    '/seferler/ic-hatlar/istanbul-ici-hatlar/kadikoy-karakoy-eminonu-163'
}
