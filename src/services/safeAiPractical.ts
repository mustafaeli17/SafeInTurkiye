import { practicalCopy, type PracticalTopic } from '../data/safeAiPracticalCopy.js'
import type { SearchLanguage } from '../lib/searchLocales.js'
import { hasPrivateData, localTopic } from './safeGuide.js'
import { normalizeSearchText, searchCityMentions } from './searchCities.js'

export type PracticalAnswer = { topic: PracticalTopic; city: string; answer: string; source?: string }

function isPrescriptionPickup(q: string) {
  const prescription = /\b(?:recete\w*|prescriptions?|rx|rezept\w*|ordonnance|receta)\b|рецепт|وصف[ةت]|处方/.test(q)
  const unrelated = /yazdir|recetesiz|without (?:a )?prescription|ohne rezept|sans ordonnance|sin receta|без рецепта|بدون وصفة|非处方|开处方|dosage|dose|dosierung|dosis|\bdoz|доз|جرع|剂量/.test(q)
  if (!prescription || unrelated) return false
  return /eczane|ilac|karsila|nereden? al|bozdur|\b(?:fill|filled|redeem|collect|pharmacy|pick up|einlosen|apotheke|abholen|pharmacie|medicaments?|farmacia|medicamentos?|surtir|canjear)\b|lose .+ ein\b|аптек|лекарств|صيدلي|دواء|صرف|配药|取药|买药|药店|药房/.test(q)
}

function isOutboundRoute(q: string) {
  // Both the direction and the mode matter. Two place names alone are ambiguous.
  const outbound = /\btaksim(?: square)? (?:to|a|hasta|vers|nach|bis zu[rm]?|→) sultanahmet\b|\btaksim ?den sultanahmet ?e\b/.test(q)
    || /таксима? (?:до|в|к) султанахмет|تقسيم (?:الي|الى|ل) ?(?:ال)?سلطان احمد|塔克西姆(?:广场)?(?:到|去|前往)苏丹艾哈迈德/.test(q)
  if (!outbound || (q.match(/taksim|таксим|تقسيم|塔克西姆/g) ?? []).length !== 1) return false
  const alternative = /\b(?:taksi\w*yle|taksi|taxi\w*|bus\w*|otobus\w*|autobus|ferry|vapur\w*|walk\w*|yuruy\w*|foot|fuss|pied|pie|bike|bicycle|bisiklet\w*|car|araba\w*)\b/.test(q)
    || /\b(?:via|yerine|baska|kullanmadan|binmeden|haric|without|avoid\w*|instead|other|another|not|cannot|can t|no|alternative\w*|alternatif\w*|ohne|statt|sans|sin|aktarmasiz|direkt|direct|closed|kapali)\b/.test(q)
    || /\b(?:ucret\w*|fare|cost|price|time|minute\w*|dakika|airport|havalimani)\b/.test(q)
    || /такси(?!м)|автобус|пешком|без |другой|تكسي|تاكسي|حافل|مشيا|بدون|出租车|打车|公交车|步行|直达|不坐|票价/.test(q)
  if (alternative) return false
  return /ulas|gid|hangi hat|aktarma|\b(?:get|go|travel|line|transit|transport\w*|tram\w*|metro|route|change|transfer|linie|komme|fahre|umsteigen|aller|ligne|correspondance|llegar|llego|ir|linea|transbordo)\b|доехать|добраться|пересад|اصل|خط|انتقل|怎么|换乘|乘坐/.test(q)
}

function isHundredEuros(q: string) {
  // Accept one exact amount in euros. Never substitute it for another amount or direction.
  const amount = /(?:\b100|(?:^| )(?:one hundred|a hundred|yuz|hundert|einhundert|cent|cien|сто|مية|ماية)) *(?:eur(?:os?)?\b|€|avro\b|евро|يورو)|€ *100\b|(?:100|一百)欧元/u
  const start = q.search(amount)
  if (start < 0 || /\d|usd|gbp|dollar|dolar|美元|دولار/.test(q.replace(amount, ''))) return false
  if (/\b(?:iki|uc|dort|bes|alti|yedi|sekiz|dokuz) yuz\b|\b(?:deux|trois|quatre|cinq|six|sept|huit|neuf) cent\b/.test(q)) return false
  const lira = q.search(/\b(?:try|tl|lira\w*|lires?|livres?)\b|лир|لير|里拉/)
  if (lira < 0 || (lira < start && !/how many|wie viel|combien|cuantas|сколько|كم|多少/.test(q))) return false
  if (/换成(?:100|一百)|buy |acheter |comprar |kaufen|купить|اشتري|شراء/.test(q)) return false
  return /\b(?:kac|hesapla\w*|how|worth|convert\w*|much|to|in|wie|umrechnen|combien|vaut|cuantas|cuanto|equivalen)\b|сколько|перевести|كم|تساوي|احسب|多少|换算/.test(q)
}

function isBalloonWeather(q: string) {
  const flight = /balon|balloon|ballon|montgolfier|globo|воздушн\p{L}* шар|مناطيد|منطاد|气球/u.test(q)
  const weather = /ruzgar|hava kosul|hava sart|hava kotu|wind|weather|wetter|\bvent\b|meteo|viento|clima|вет[ер]|погод|رياح|الريح|الطقس|风|天气/.test(q)
  return flight && weather && /iptal|ucar|ucus|kalk|cancel|fly|flight|ausfall|ausfallen|fallt|abgesagt|stattfinden|annul|voler|suspend|volar|отмен|летат|الغاء|تلغ|يطير|取消|起飞|升空|停飞/.test(q)
}

/** Bounded local guidance only. Defer private, urgent, ambiguous and unrelated requests. */
export function practicalAnswer(text: string, lang: SearchLanguage): PracticalAnswer | undefined {
  if (!text || text.length > 300 || hasPrivateData(text)) return
  const topic = localTopic(text)
  if (topic && !['pharmacy', 'transit', 'currency', 'balloons', 'nearby'].includes(topic)) return
  const cities = searchCityMentions(text)
  if (cities.length > 1) return
  const city = cities[0] ?? ''
  const q = normalizeSearchText(text)
    .replace(/[\p{Cf}\u0640]|[\u064b-\u065f]/gu, '')
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15))
    .normalize('NFC').replace(/[^\p{L}\p{N}€→]+/gu, ' ').trim()
  const copy = practicalCopy[lang]
  if (city === 'istanbul' && isPrescriptionPickup(q)) {
    return { topic: 'pharmacy', city, answer: copy.pharmacy, source: 'https://www.istanbuleczaciodasi.org.tr/nobetci-eczane/' }
  }
  if ((!city || city === 'istanbul') && isOutboundRoute(q)) {
    // The operator's T1 page lists Sultanahmet and the F1 connection at Kabataş.
    return { topic: 'transit', city: 'istanbul', answer: copy.transit, source: 'https://www.metro.istanbul/en/Hatlarimiz/HatDetay?hat=T1' }
  }
  if (city === 'cappadocia' && isBalloonWeather(q)) {
    return { topic: 'balloons', city, answer: copy.balloons, source: 'https://shmkapadokya.kapadokya.edu.tr/' }
  }
  if ((!topic || topic === 'currency') && isHundredEuros(q)) {
    return { topic: 'currency', city, answer: copy.currency }
  }
}
