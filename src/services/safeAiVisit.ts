import type { VisitDetail } from '../data/safeAiVisitCopy'
import { normalizeSearchText } from './searchCities'

// Keep a request for admission details separate from a request for sightseeing ideas.
// “A restaurant near the museum” must stay with the restaurant guide.
const museum = /\b(?:muze(?!kart)\w*|museum\w*|museen|musees?|museos?|topkapi (?:sarayi\w*|palace))\b|музе|متحف|متاحف|博物馆/
const otherVenue = /restoran|restaurant|lokanta|\b(?:hotel|otel|hostel|cafe|kafe|taxi|taksi|yemek|otobus|metro|ulasim)\w*\b|\b(?:tur|turu|turlari|tours?)\b|ресторан|отел|гостиниц|такси|مطعم|مطاعم|فندق|تاكسي|餐厅|酒店|出租车/

const requests: [VisitDetail, RegExp][] = [
  ['price', /ucret|fiyat|kac (?:tl|(?:turk )?lira)|ne kadar|price|cost|\bfees?\b|how much|free (?:entry|admission)|eintrittspreis|eintrittsgeld|kostet|kosten|prix|tarif|coute|combien|precio|cuesta|cuanto|стоимост|стоит|цена|цены|سعر|اسعار|رسوم|تكلفة|ثمن|票价|价格|多少钱|免费/],
  ['hours', /saat|acik mi|kapali mi|acil(?:ir|iyor|acak)|kapan(?:ir|iyor|acak)|\b(?:opens?|opening|close[sd]?|closing|hours|last admission)\b|offnungszeit|offne[nt]|geoffnet|geschlossen|schliess|horaire|ouvr|ferme|hora\b|horario|abr[eir]|cierr|часы работы|откр|закр|работает|مواعيد|مفتوح|يفتح|يغلق|اوقات|开放|开馆|闭馆|开门|关门|营业/],
  ['availability', /musait|kontenjan|bilet\w* (?:kal|var|bul|tuken)|yer (?:kal|var)|availab|tickets? (?:still )?left|sold out|booked up|verfugbar|ausverkauft|noch (?:tickets|karten)|disponib|reste t il|reste des|complet\b|quedan|agotad|остал|есть ли билеты|наличие|распродан|متوفر|متاح(?:ة|ه)|بقي|تبق|نفد|余票|还有票|有票吗|售罄|订满/],
]

export function museumDetails(text: string): VisitDetail[] {
  const q = normalizeSearchText(text).replace(/[\u064b-\u065f]/gu, '').normalize('NFC')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/ne kadar (?:sur|zaman|vakit)|kac saat\b|how much time|how many hours|combien de temps|cuanto tiempo/g, ' ')
  if (!museum.test(q) || otherVenue.test(q)) return []
  return requests.filter(([, pattern]) => pattern.test(q)).map(([detail]) => detail)
}
