import { hasPrivateData, localTopic } from './safeGuide.js'
import { normalizeSearchText } from './searchCities.js'
import {
  convertReferenceAmount, getReferenceRates, referencePublicationAge, type CurrencyCode,
} from './travelDataService.js'

export type CurrencyQuery = { amount: number; from: CurrencyCode; to: CurrencyCode }

// Keep the names local to this parser. An ambiguous symbol such as ¥ needs CNY or 元.
const aliases: Record<CurrencyCode, RegExp> = {
  USD: /usd|(?:abd |amerikan |us[ -]?|u s |american )?dollars?|(?:abd |amerikan )?dolar(?:es|i|a|dan)?|доллар(?:а|ов|ы|ах)?|دولار(?:ات|ا)?/,
  EUR: /eur|euros?|avro|евро|يورو/,
  TRY: /try|tl|(?:turk(?:ish|ische[nr]?|isk) )?lira(?:s|si|ya|dan|yla|yi)?|lires?|livres? turques?|лир(?:а|ы|ах|у)?|لير(?:ة|ات|ه)/,
  GBP: /gbp|sterlin(?:g|i)?|(?:british )?pounds?(?: sterling)?|pfund|livres? sterling|libras?(?: esterlinas?)?|фунт(?:ов|а|ы)?|جنيه(?:ات)? استرليني/,
  CHF: /chf|isvicre frangi|swiss francs?|schweizer franken|francs? suisses?|francos? suizos?|швейцарских франков|فرنك سويسري/,
  AED: /aed|(?:bae |uae )dirham(?:s)?|bae dirhemi?|дирхам(?:ов|а)? оаэ|درهم اماراتي/,
  SAR: /sar|suudi riyali?|saudi riyals?|саудовских риалов|ريال سعودي/,
  CNY: /cny|rmb|(?:cin |chinese )?yuan(?:s|i|es)?|renminbi|юан(?:ь|ей|я)|يوان/,
}
const currencies = Object.entries(aliases).map(([code, names]) => ({
  code: code as CurrencyCode,
  // Allow amounts touching currency names. Don't count 'try' in 'country', etc.
  regex: new RegExp('(?<![a-zа-яء-ي])(?:' + names.source + ')(?![a-zа-яء-ي])', 'gu'),
}))
const signs: Record<string, CurrencyCode> = {
  '$': 'USD', '€': 'EUR', '£': 'GBP', '₺': 'TRY',
  美元: 'USD', 美金: 'USD', 欧元: 'EUR', 里拉: 'TRY', 英镑: 'GBP', 瑞士法郎: 'CHF',
  阿联酋迪拉姆: 'AED', 沙特里亚尔: 'SAR', 人民币: 'CNY', 元: 'CNY',
}

function parseAmount(raw: string) {
  if (/^\d+(?:[.,٫]\d{1,2})?$/.test(raw)) return Number(raw.replace(/[,٫]/, '.'))
  // Either decimal convention is fine, but all thousands groups must agree.
  const grouped = /^(\d{1,3}([.,٬ '])\d{3}(?:\2\d{3})*)(?:([.,٫])(\d{1,2}))?$/.exec(raw)
  if (!grouped || grouped[2] === grouped[3] || grouped[1].startsWith('0')) return
  return Number(grouped[1].replaceAll(grouped[2], '') + '.' + (grouped[4] ?? '0'))
}

function currencyMarks(q: string) {
  const marks: { code: CurrencyCode; start: number; end: number }[] = []
  for (const {code, regex} of currencies) {
    for (const m of q.matchAll(regex)) marks.push({ code, start: m.index, end: m.index + m[0].length })
  }
  for (const m of q.matchAll(/[$€£₺]|美元|美金|欧元|里拉|英镑|瑞士法郎|阿联酋迪拉姆|沙特里亚尔|人民币|元/g)) {
    marks.push({ code: signs[m[0]], start: m.index, end: m.index + m[0].length })
  }
  return marks.sort((a, b) => a.start - b.start)
}

function normalizeCurrencyText(text: string) {
  return normalizeSearchText(text)
    .replace(/[\p{Cf}\u0640]|[\u064b-\u065f]/gu, '')
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
    // Arabic joins prepositions and the definite article to the currency noun.
    .replace(/(?<!\p{L})(?:بال|لل|ال)(?=لير(?:ة|ات|ه)|دولار|يورو|جنيه|ريال|درهم|فرنك|يوان)/gu, '')
    .normalize('NFC').replace(/\s+/g, ' ').replace(/us\$/g, '$').trim()
}

/** Only explicit conversions with one amount and two unambiguous currencies. */
export function safeAiCurrencyQuery(text: string): CurrencyQuery | undefined {
  if (!text || text.length > 300 || hasPrivateData(text)) return
  const topic = localTopic(text)
  if (topic && topic !== 'currency') return
  const q = normalizeCurrencyText(text)
  if (/لير(?:ة|ات|ه) (?:ال)?(?:سوري|لبناني)|دولار (?:ال)?(?:كندي|استرالي|نيوزيلندي)/u.test(q)) return
  // Neither the latest reference series nor its publication date can answer these.
  if (/\b(?:dun|yarin|tahmin|yesterday|tomorrow|forecast|gestern|morgen|hier|demain|ayer|manana|canadian|australian|cad|aud|jpy|yen|egp)\b|вчера|завтра|امس|غدا|昨天|明天|日元|加元|澳元|[¥%٪]/.test(q)) return
  if (/[-+−] *[$€£₺]? *\d|(?:^|[\s$€£₺])[.,٫]\d/.test(q)) return
  if (/\b(?:iki|uc|dort|bes|alti|yedi|sekiz|dokuz) yuz\b|\b(?:deux|trois|quatre|cinq|six|sept|huit|neuf) cent\b/.test(q)) return
  const amounts = [...q.matchAll(/\d+(?:[.,٫٬' ]\d+)*|\b(?:one hundred|a hundred|yuz|einhundert|hundert|cent|cien)\b|(?<!\p{L})(?:сто|مية|ماية)(?!\p{L})|(?<![零一二三四五六七八九十百千万])一百/gu)]
  if (amounts.length !== 1) return
  const raw = amounts[0][0]
  const amount = /^\d/.test(raw) ? parseAmount(raw) : 100
  if (amount === undefined || !Number.isFinite(amount) || amount <= 0 || amount >= 1_000_000) return
  const start = amounts[0].index
  const end = start + raw.length
  const marks = currencyMarks(q)
  if (marks.length !== 2 || marks[0].code === marks[1].code) return
  // The number binds to its adjacent unit, even in “How many TL is 50 USD?”.
  const adjacent = marks.filter(m =>
    (m.start >= end && !q.slice(end, m.start).trim()) ||
    (m.end <= start && !q.slice(m.end, start).trim()))
  if (adjacent.length !== 1) return
  const from = adjacent[0].code
  const to = marks[0].code === from ? marks[1].code : marks[0].code
  return { amount, from, to }
}

/** Reuse only the currency pair for a short new amount, optionally with its own source. */
export function currencyFollowUp(previous: string, text: string): string | undefined {
  if (!text || text.length > 64 || hasPrivateData(text)) return
  const pair = safeAiCurrencyQuery(previous)
  if (!pair) return
  const q = normalizeCurrencyText(text)
    .replace(/^¿ */, '')
    .replace(/^(?:(?:peki|ya|and|what about|how about|und|et|y|а(?: если)?|و?ماذا عن|طيب)[,،]?\s|و|那么?)/u, '')
    .replace(/ *[?؟]$/, '').replace(/呢$/, '').trim()
  const [unit, extra] = currencyMarks(q)
  if (extra || (unit && unit.start !== 0 && unit.end !== q.length)) return
  const raw = unit ? q.slice(0, unit.start) + q.slice(unit.end) : q
  const amount = parseAmount(raw.trim())
  if (amount === undefined) return
  const next = `${amount} ${unit?.code ?? pair.from} to ${pair.to}`
  return safeAiCurrencyQuery(next) ? next : undefined
}

export async function readCurrencyQuote(query: CurrencyQuery, signal: AbortSignal) {
  // The existing same-origin proxy only receives a GET. No question, city or amount.
  const rates = await getReferenceRates(signal)
  const checkedAt = new Date()
  const age = referencePublicationAge(rates.date, checkedAt)
  const converted = convertReferenceAmount(query.amount, query.from, query.to, rates)
  if (age < 0 || !Number.isFinite(age) || converted === null || converted <= 0) throw new Error('Invalid reference rate')
  return { checkedAt, date: rates.date, source: rates.source, sourceUrl: rates.sourceUrl,
    converted: age > 7 ? null : converted }
}

export type CurrencyQuote = Awaited<ReturnType<typeof readCurrencyQuote>>
