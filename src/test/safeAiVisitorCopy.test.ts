import { expect, it } from 'vitest'
import { visitorConsent } from '../data/safeAiPilotCopy'
import { searchLanguages, type SearchLanguage } from '../lib/searchLocales'

const scope: Record<SearchLanguage, RegExp[]> = {
  tr: [/bu sekme/i, /bir saat/i, /sonraki/i, /otomatik/i, /dil/i, /geçmiş/i, /kişisel/i],
  en: [/this tab/i, /one hour/i, /later|subsequent|future/i, /automatically/i, /language/i, /history/i, /personal/i],
  de: [/diesem Tab/i, /eine Stunde/i, /weitere|folgende/i, /automatisch/i, /Sprache/i, /Verlauf/i, /persönlich/i],
  fr: [/cet onglet/i, /une heure/i, /suivantes/i, /automatiquement/i, /langue/i, /historique/i, /personnelles/i],
  es: [/esta pestaña/i, /una hora/i, /siguientes|posteriores/i, /automáticamente/i, /idioma/i, /historial/i, /personales/i],
  ru: [/этой вкладке/i, /час/i, /следующ/i, /автоматически/i, /язык/i, /истори/i, /личн/i],
  ar: [/علامة التبويب هذه/, /ساعة/, /اللاحقة|التالية/, /تلقائي/, /لغ/, /سجل/, /شخصية/],
  zh: [/标签页/, /一小时|1 小时/, /后续|之后/, /自动/, /语言/, /历史|记录/, /个人/],
}

const singleQuestion = /yalnız bu soruyu|only this question|nur diese Frage|uniquement cette question|solo esta pregunta|только этот вопрос|هذا السؤال ولغته فقط|仅将此问题/i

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
