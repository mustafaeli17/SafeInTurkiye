import { expect, it } from 'vitest'
import { visitorConsent } from '../data/safeAiPilotCopy'
import { searchLanguages, type SearchLanguage } from '../lib/searchLocales'

const scope: Record<SearchLanguage, RegExp[]> = {
  tr: [/bu sekme/i, /bir saat/i, /sonraki/i, /otomatik/i, /dil/i, /kişisel/i],
  en: [/this tab/i, /one hour/i, /later|subsequent|future/i, /automatically/i, /language/i, /personal/i],
  de: [/diesem Tab/i, /eine Stunde/i, /weitere|folgende/i, /automatisch/i, /Sprache/i, /persönlich/i],
  fr: [/cet onglet/i, /une heure/i, /suivantes/i, /automatiquement/i, /langue/i, /personnelles/i],
  es: [/esta pestaña/i, /una hora/i, /siguientes|posteriores/i, /automáticamente/i, /idioma/i, /personales/i],
  ru: [/этой вкладке/i, /час/i, /следующ/i, /автоматически/i, /язык/i, /личн/i],
  ar: [/علامة التبويب هذه/, /ساعة/, /اللاحقة|التالية/, /تلقائي/, /لغ/, /شخصية/],
  zh: [/标签页/, /一小时|1 小时/, /后续|之后/, /自动/, /语言/, /个人/],
}

const singleQuestion = /yalnız bu soruyu|only this question|nur diese Frage|uniquement cette question|solo esta pregunta|только этот вопрос|هذا السؤال ولغته فقط|仅将此问题/i

const noHistory: Record<SearchLanguage, RegExp> = {
  tr: /geçmişini paylaşmayız/i,
  en: /won[’']t share your chat history/i,
  de: /Chatverlauf teilen wir nicht/i,
  fr: /ne transmettons pas l[’']historique/i,
  es: /no compartimos tu historial/i,
  ru: /историю чата не переда[её]м/i,
  ar: /لا نشارك سجل المحادثة/,
  zh: /不会发送聊天记录/,
}

const context: Record<SearchLanguage, RegExp[]> = {
  tr: [/son iki uygun soru/i, /yanıt/i, /sayfanın belle/i, /kaydedilmez/i],
  en: [/up to two/i, /recent eligible questions/i, /answers/i, /page[’']s memory/i, /don[’']t save/i],
  de: [/bis zu zwei/i, /letzten geeigneten Fragen/i, /Antworten/i, /Speicher dieser Seite/i, /speichert sie nicht/i],
  fr: [/jusqu[’']à deux/i, /dernières questions admissibles/i, /réponses/i, /mémoire/i, /ne les enregistre pas/i],
  es: [/hasta dos/i, /últimas preguntas/i, /respuestas/i, /memoria de esta página/i, /no las almacena/i],
  ru: [/до двух последних/i, /вопросов/i, /ответами/i, /памяти этой страницы/i, /не сохраняет/i],
  ar: [/آخر سؤالين/, /إجابتيهما/, /ذاكرة هذه الصفحة/, /لا يحفظها الموقع/],
  zh: [/最多/, /最近两组/, /问答/, /页面的内存/, /网站不会保存/],
}

it.each(searchLanguages)('discloses limited follow-up context and how to clear it in %s', lang => {
  const { notice, clear, remembering, cleared } = visitorConsent[lang]
  expect(notice).not.toMatch(noHistory[lang])
  for (const term of context[lang]) expect(notice).toMatch(term)
  const labels = [clear, remembering, cleared]
  for (const text of labels) expect(text).toEqual(expect.stringMatching(/\S/))
  expect(new Set(labels).size).toBe(labels.length)
})

it.each(searchLanguages)('explains tab consent and offers distinct sharing and guide controls in %s', lang => {
  const copy = visitorConsent?.[lang]
  expect(copy).toBeDefined()
  expect(copy.notice).toContain('OpenAI')
  for (const term of scope[lang]) expect(copy.notice).toMatch(term)
  expect(copy.active).toContain('OpenAI')
  expect(copy.reconsider).toEqual(expect.stringContaining('OpenAI'))
  const labels = [copy.allow, copy.active, copy.revoke, copy.decline, copy.reconsider]
  for (const text of [copy.notice, ...labels]) {
    expect(text).toMatch(/\S/)
    expect(text).not.toMatch(singleQuestion)
  }
  expect(new Set(labels).size).toBe(labels.length)
})
