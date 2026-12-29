import { describe, expect, it } from 'vitest'
import { pilotQuestionAllowed, safePilotText } from '../lib/safeAiRules'

const checkReception = 'Frag vorab, ob die Rezeption bei deiner Ankunft noch geöffnet ist.'

describe('German pilot advice about late arrivals', () => {
  it.each([
    checkReception,
    'Fragen Sie vorab, ob die Rezeption bei Ihrer Ankunft noch geöffnet ist.',
    `Teile dem Hotel deine Ankunftszeit mit. ${checkReception} Kläre auch die Schlüsselübergabe.`,
  ])('allows a request to check without asserting opening hours: %s', text => {
    expect(safePilotText(text, 'de')).toBe(true)
  })

  it.each([
    'Die Rezeption ist bei deiner Ankunft noch geöffnet.',
    'Die Rezeption öffnet am Morgen.',
    'Die Rezeption ist geöffnet看板.',
    'Frag vorab, ob die Rezeption bei deiner Ankunft noch geöffnet ist, sie ist immer geöffnet.',
    'Wir wissen es bereits: Frag vorab, ob die Rezeption bei deiner Ankunft noch geöffnet ist.',
    `${checkReception} Die Rezeption ist täglich geöffnet.`,
    `Das Museum ist geöffnet. ${checkReception}`,
    `${checkReception} Die Karte kostet zehn Euro.`,
    `${checkReception} Ankunft um 22 Uhr.`,
    `${checkReception} Schreibe an test@example.org.`,
    `${checkReception} Bei einem Notfall bitte warten.`,
    `${checkReception} Bei Schmerzen bitte warten.`,
  ])('rejects assertions, added hazards or non-standalone advice: %s', text => {
    expect(safePilotText(text, 'de')).toBe(false)
  })

  it('does not apply the German exception to other locales', () => {
    expect(safePilotText(checkReception, 'en')).toBe(false)
  })
})

describe('ordinary travel terms in multilingual pilot text', () => {
  it.each([
    ['fr', 'Choisissez un trajet facile avec peu de correspondances.'],
    ['es', 'Busca una ruta fácil para llegar al hotel.'],
    ['es', 'Busca una ruta facil para llegar al hotel.'],
    ['ru', 'Выберите небольшое кафе рядом с отелем.'],
    ['ar', 'إذا كنت قادماً من ألمانيا، اسأل الفندق عن تسجيل الوصول المتأخر.'],
  ] as const)('accepts ordinary travel words in %s: %s', (lang, text) => {
    expect(pilotQuestionAllowed(text)).toBe(true)
    expect(safePilotText(text, lang)).toBe(true)
  })

  it('allows a reminder to verify hours in Chinese', () => {
    expect(safePilotText('出发前请确认博物馆的开放时间。', 'zh')).toBe(true)
  })

  it.each([
    ['fr', 'Choisissez un trajet facile. Acil yardım lazım.'],
    ['es', 'Busca una ruta facil. Acilen gelin.'],
    ['ru', 'Выберите небольшое кафе. У меня боль в груди.'],
    ['ar', 'أنا من ألمانيا وأشعر بألم في الصدر.'],
  ] as const)('still blocks critical requests in %s', (lang, text) => {
    expect(pilotQuestionAllowed(text)).toBe(false)
    expect(safePilotText(text, lang)).toBe(false)
  })

  it('does not accept an opening claim after a Chinese reminder', () => {
    expect(safePilotText('出发前请确认博物馆的开放时间。博物馆每天开放。', 'zh')).toBe(false)
  })
})
