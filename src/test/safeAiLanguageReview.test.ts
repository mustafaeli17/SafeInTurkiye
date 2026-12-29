import { expect, it } from 'vitest'
import { needsCity, pageQuestion } from '../services/safeAiPage'

it.each([
  ['Nerede para bozdurabilirim?', 'exchange'],
  ['Wo finde ich eine Wechselstube in der Nähe?', 'exchange'],
  ['附近哪里可以换钱？', 'exchange'],
  ['Bugün nereleri gezsem?', 'visit'],
  ['Welche Sehenswürdigkeiten kannst du empfehlen?', 'visit'],
  ['有哪些值得去的景点？', 'visit'],
  ['Wo kann ich günstig übernachten?', 'stay'],
  ['住在哪儿比较方便？', 'stay'],
] as const)('asks for a city before a local recommendation in %s', (text, topic) => {
  const first = pageQuestion(text)
  expect(first).toMatchObject({ topic, city:'' })
  expect(needsCity(first)).toBe(true)
  expect(pageQuestion('Antalya', '', first)).toEqual({ ...first, city:'antalya' })
})

it.each([
  ['Antalyada nerede yemek yiyebilirim?', 'antalya', 'dining'],
  ['Izmirde nerede doviz bozdurabilirim?', 'izmir', 'exchange'],
  ['Wo kann ich in Bursa Geld wechseln?', 'bursa', 'exchange'],
  ['在安卡拉哪里可以换钱？', 'ankara', 'exchange'],
  ['Was kann ich in Antalya besichtigen?', 'antalya', 'visit'],
  ['在布尔萨有什么值得去的景点？', 'bursa', 'visit'],
] as const)('does not reuse a selected Istanbul when the question specifies another city in %s', (text, city, topic) => {
  expect(pageQuestion(text, 'istanbul')).toMatchObject({ topic, city })
})

it('keeps rate questions distinct from physical exchange offices', () => {
  for (const text of ['Bugün döviz kuru nedir?', 'Wie ist der Wechselkurs?', '今天汇率是多少？']) {
    expect(pageQuestion(text).topic).toBe('currency')
    expect(needsCity(pageQuestion(text))).toBe(false)
  }
})
