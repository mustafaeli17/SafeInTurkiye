import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { SafeAiDining } from '../components/SafeAiDining'
import { safeDiningIntent, safeDiningQuery } from '../services/safeAiDining'
import { needsCity, pageQuestion } from '../services/safeAiPage'

it.each([
  ['tr', 'İstanbul’da deniz kenarında nerede yemek yiyebilirim?', 'Rezervasyon talebi'],
  ['en', 'Where can I eat by the sea in Istanbul?', 'Request a table'],
  ['de', 'Gibt es ein Restaurant am Wasser in Istanbul?', 'Tisch anfragen'],
  ['fr', 'Un restaurant au bord de la mer à Istanbul ?', 'Demander une table'],
  ['fr', 'Où manger en bord de mer à Istanbul ?', 'Demander une table'],
  ['fr', 'Où dîner au bord du Bosphore à Istanbul ?', 'Demander une table'],
  ['en', 'Where can I eat on the Bosphorus in Istanbul?', 'Request a table'],
  ['es', '¿Dónde comer al lado del mar en Estambul?', 'Solicitar una mesa'],
  ['es', '¿Dónde comer junto al mar en Estambul?', 'Solicitar una mesa'],
  ['ru', 'Где поесть у моря в Стамбуле?', 'Запросить столик'],
  ['ar', 'أين أجد مطعماً على البحر في إسطنبول؟', 'طلب حجز طاولة'],
  ['zh', '在伊斯坦布尔哪里有海边餐厅？', '申请订位'],
] as const)('shows two sourced options with the waterfront first in %s', (lang, question, action) => {
  expect(safeDiningQuery(question, 'istanbul')).toBe(true)
  const html = renderToStaticMarkup(<SafeAiDining lang={lang} question={question}/>)
  expect(html).toContain('SafeInTürkiye')
  expect(html).toContain('Ortaköy')
  expect(html).toContain('Karaköy')
  expect(html.indexOf('Lokanta Feriye')).toBeLessThan(html.indexOf('Mürver'))
  expect(html).toContain(action)
  expect(html).toContain('href="https://feriye.com/rezervasyon/"')
  expect(html).toContain('href="https://www.murverrestaurant.com/' + (lang === 'tr' ? 'tr/' : '') + 'reservation/"')
  expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(4)
  expect(html).not.toContain(question)
})

it('waits for a city and keeps the original dining preference after clarification', () => {
  const question = 'Manzaralı bir restoran önerir misin?'
  const start = pageQuestion(question)
  expect(safeDiningIntent(question)).toBe(true)
  expect(needsCity(start)).toBe(true)
  expect(safeDiningQuery(start.text, start.city)).toBe(false)
  const resolved = pageQuestion('İstanbul', '', start)
  expect(safeDiningQuery(resolved.text, resolved.city)).toBe(true)
  const html = renderToStaticMarkup(<SafeAiDining lang="tr" question={resolved.text}/>)
  expect(html.indexOf('Mürver')).toBeLessThan(html.indexOf('Lokanta Feriye'))
  expect(html).toContain('Boğaz kıyısında')
  expect(html).toContain('Tarihi Yarımada')
})

it.each(['A restaurant with a view', 'Restaurant mit Meerblick', 'Un restaurant avec vue',
  'Un restaurante con vistas', 'Ресторан с видом', 'مطعم بإطلالة', '海景餐厅',
  'İstanbulda denize sıfır bir lokanta', 'Boğaz manzaralı yemek', 'İstanbul kıyısında akşam yemeği',
  'Food with a view in Istanbul', 'Where can I eat near the sea?'])(
  'recognizes a scenic dining choice after Istanbul is selected • %s', question => {
    expect(safeDiningQuery(question, 'istanbul')).toBe(true)
    expect(safeDiningQuery(question, 'antalya')).toBe(false)
  })

it.each(['İstanbul’da deniz kenarında otel', 'İstanbul’da restoran öner', 'İstanbul manzaralı evler',
  'İzmir’de deniz kenarında yemek', 'İstanbul ve Bodrum deniz manzaralı yemek', 'Antalya seaside dinner',
  'İstanbul manzaralı restoran 112 acil yardım', 'Istanbul restaurant with a view emergency',
  'Deniz kenarında yemek, adım Hasan', 'İstanbul deniz manzaralı restoran a@example.com',
  'İstanbul sahil restoranı 0532 123 45 67', 'İstanbul sahil restoranına taksi ne kadar?',
  'İstanbul deniz kenarı restoranda zehirlendim', 'Marmaris sahil restoranı',
  'İzmirde deniz kenarında nerede yemek yiyebilirim?', 'Antalyada deniz manzaralı restoran'])(
  'does not show unrelated or sensitive recommendations • %s', question => {
    expect(safeDiningQuery(question, 'istanbul')).toBe(false)
    expect(renderToStaticMarkup(<SafeAiDining lang="tr" question={question}/>)).toBe('')
  })
