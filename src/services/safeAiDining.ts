import { pilotQuestionAllowed } from '../lib/safeAiRules'
import { localTopic } from './safeGuide'
import { normalizeSearchText, searchCityMentions } from './searchCities'

const dining = /\b(?:restoran\w*|restaurant\w*|lokanta\w*|yemek\w*|yemegi\w*|yiyebil\w*|balikci\w*|eat|dine|dinner|dining|food|meal|essen|manger|diner|comer|cenar)\b|ресторан|поесть|поужинать|مطعم|مطاعم|تناول الطعام|餐厅|餐馆|吃饭|用餐/
const shore = /deniz(?:in)? (?:kenar|kiyi|dib)|denize sifir|su kenar|sahil|kiyisinda|bogaz(?:in)? (?:kenar|kiyi)|waterfront|seaside|(?:by|near) the (?:sea|water|bosphorus)|on the (?:shore|water|bosphorus)|am (?:meer|wasser|ufer)|bord (?:de (?:mer|la mer|l eau)|du bosphore)|junto al mar|al lado del mar|frente al mar|у моря|на берегу|على (?:البحر|الساحل)|海边|海岸|临海/
const view = /manzara|panoram|rooftop|\bviews?\b|meerblick|aussicht|\bblick\b|\bvue\b|\bvistas?\b|с видом|اطلال|منظر|海景|观景|景观/
const unrelated = /hotel|otel|zehirlen|poison|allerg|alerji|vergift|intoxica|отрав|аллерг|تسمم|حساسية|中毒|过敏|hastane|hospital|ambulans|imdat|yangin|help me|yardim edin/
const otherCoast = /\b(?:cesme|alacati|marmaris|fethiye|mersin|canakkale|samsun|ayvalik|kas|kalkan|alanya|kemer|rize|sinop|ordu|kocaeli|yalova|london|paris|rome|dubai)\b/

function normalize(question: string) {
  return normalizeSearchText(question).replace(/[\u064b-\u065f]/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ')
}

export function waterfrontFirst(question: string) {
  return shore.test(normalize(question))
}

/** Match intent before the city follow-up. Never infer Istanbul from a waterfront request. */
export function safeDiningIntent(question: string): boolean {
  if (!pilotQuestionAllowed(question)) return false
  const topic = localTopic(question)
  if (topic && topic !== 'nearby') return false
  const text = normalize(question)
  // Turkish place names are often typed without the apostrophe before the locative suffix.
  const places = text.replace(/\b([a-z]{3,})[dt][ae]\b/g, '$& $1')
  return dining.test(text) && (shore.test(text) || view.test(text))
    && !unrelated.test(text) && !otherCoast.test(places)
    && !searchCityMentions(places).some(city => city !== 'istanbul')
}

export function safeDiningQuery(question: string, citySlug: string): boolean {
  return citySlug === 'istanbul' && safeDiningIntent(question)
}
