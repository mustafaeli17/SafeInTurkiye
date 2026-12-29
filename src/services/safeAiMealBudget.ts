import { pilotQuestionAllowed } from '../lib/safeAiRules.js'
import { safeAiCurrencyQuery } from './safeAiCurrency.js'
import { safeDiningIntent } from './safeAiDining.js'
import { normalizeSearchText } from './searchCities.js'

const food = /\b(?:eat|dine|food|lunch|dinner|meal|breakfast|restaurants?|lokanta\w*|restoran\w*|yemek\w*|yiyebil\w*|yerim|kahvalti\w*|essen|fruhstuck|manger|dejeuner|diner|comer|cenar|comida|restaurantes?)\b|поесть|поужинать|перекусить|ресторан|اكل|مطعم|مطاعم|طعام|餐厅|餐馆|吃/
const unrelated = /\b(?:hotels?|otel\w*|taxi\w*|taksi|cab|book|reserve|change|exchange|tips?|pounds? of|lbs?|lose|gain|weight|weigh|egyptian|lebanese|syrian|sudanese|canadian|australian)\b|allerg|alerji|zehirlen|poison|intoxica|vergift|аллерг|отрав|حساسية|تسمم|过敏|中毒/
const otherAmount = /\b(?:thirty|forty|fifty|sixty|seventy|eighty|ninety|thousand|hundred|million|half|zero|minus)\b|\p{N}(?:[.,٫]\p{N}{3}|\s+\p{N})/u
const small = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ')
const written = new RegExp('\\b(' + small.join('|') + ')\\b', 'g')

/** Pass only the normalized amount and pair to the local reference converter. */
export function mealBudget(text: string): string | undefined {
  if (!text || text.length > 300 || !pilotQuestionAllowed(text)) return
  const q = normalizeSearchText(text).replace(/[\u064b-\u065f]/gu, '')
  if (!food.test(q) || unrelated.test(q) || safeDiningIntent(text)) return
  // Don't misread the verb in "what food can I try" as Turkish lira.
  const question = q.replace(/\b(can i|could i|to) try\b/g, '$1')
    .replace(/\b(sterlin|dolar|avro|euro)['’]?(?:im|um|m|y?l[ae])\b/g, '$1')
    .replace(written, word => String(small.indexOf(word) + 1))
  // Avoid turning compound amounts such as "thirty five" into "five".
  if (otherAmount.test(question)) return
  const query = safeAiCurrencyQuery(question + ' to TRY')
  if (!query || query.to !== 'TRY' || !['GBP','USD','EUR'].includes(query.from)) return
  return String(query.amount) + ' ' + query.from + ' to TRY'
}
