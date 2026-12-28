import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import SafeAiPage from '../components/SafeAiPage'
import { safeAiPageCopy } from '../data/safeAiPageCopy'
import { visitDetailCopy } from '../data/safeAiVisitCopy'
import { pageQuestion } from '../services/safeAiPage'
import type { SearchLanguage } from '../lib/searchLocales'

function answer(question: string, lang: SearchLanguage = 'tr') {
  const html = renderToStaticMarkup(<SafeAiPage lang={lang} initialQuery={question}/>)
  return html.split('class="sai-answer">')[1].split('<section class="sai-faq"')[0]
}

it('answers the actual question about tomorrow’s museum fees in Istanbul', () => {
  const html = answer('İstanbul’da yarın tüm müzelerin giriş ücreti tam olarak kaç TL olacak?')
  expect(html).toContain('doğrulayamıyorum')
  expect(html).toContain('giriş ücret')
  expect(html).toContain('href="/tr/activities?city=istanbul"')
  expect(html).not.toContain(safeAiPageCopy.tr.visitAnswer)
  expect(html).not.toMatch(/\d+\s*(?:TL|₺)/)
})

const localized: [SearchLanguage, string, string, string][] = [
  ['tr', 'İstanbul müzelerinin bilet fiyatı ne kadar?', 'Müze yarın açık mı?', 'Müzeye yarın için bilet kaldı mı?'],
  ['en', 'How much is admission to museums in Istanbul?', 'When does the museum close?', 'Are museum tickets still available?'],
  ['de', 'Was kostet der Eintritt in die Museen in Istanbul?', 'Ist das Museum morgen geöffnet?', 'Gibt es noch Tickets für das Museum?'],
  ['fr', 'Quel est le prix des billets des musées à Istanbul ?', 'À quelle heure ouvre le musée ?', 'Reste-t-il des billets pour le musée ?'],
  ['es', '¿Cuánto cuesta entrar en los museos de Estambul?', '¿A qué hora abre el museo?', '¿Quedan entradas para el museo?'],
  ['ar', 'كم تبلغ رسوم الدخول إلى متاحف إسطنبول؟', 'متى يفتح المتحف؟', 'هل تذاكر المتحف متاحة غدًا؟'],
  ['ru', 'Сколько стоит вход в музеи в Стамбуле?', 'Когда музей открыт?', 'Остались ли билеты в музей?'],
  ['zh', '伊斯坦布尔博物馆门票多少钱？', '博物馆明天几点开馆？', '博物馆明天还有票吗？'],
]

it.each(localized)('responds specifically to price, hours and availability in %s', (lang, price, hours, availability) => {
  const prefix = lang === 'en' ? '' : '/' + lang
  for (const [key, question] of Object.entries({price, hours, availability})) {
    const html = answer(question, lang)
    expect(pageQuestion(question).visitDetails, question).toEqual([key])
    expect(html).toContain(visitDetailCopy[lang][key as keyof typeof visitDetailCopy.en])
    expect(html).not.toContain(safeAiPageCopy[lang].visitAnswer)
    expect(html).toContain('href="' + prefix + '/activities' + (key === 'price' ? '?city=istanbul' : '') + '"')
  }
})

it('keeps both admission and opening details when the question asks about both', () => {
  const html = answer('Bursa müzelerinin giriş ücretleri ve ziyaret saatleri nedir?')
  expect(html).toContain(visitDetailCopy.tr.price)
  expect(html).toContain(visitDetailCopy.tr.hours)
  expect(html).not.toContain(visitDetailCopy.tr.availability)
  expect(html).toContain('href="/tr/activities?city=bursa"')
})

it('distinguishes Turkish lira from a tour', () => {
  expect(pageQuestion('Türkiye’de müzelerin girişi kaç Türk lirası?').visitDetails).toEqual(['price'])
})

it.each([
  ['Bursa müzeleri', 'visit'],
  ['İstanbul’da müzeyi gezmek ne kadar sürer?', 'visit'],
  ['How much time should I allow for the museum?', 'visit'],
  ['İstanbul’da müzenin yakınında restoran nerede?', 'dining'],
  ['İstanbul müzesine taksi ne kadar tutar?', 'taxi'],
  ['Müze yakınında 100 dolar kaç TL?', 'currency'],
  ['Müze açık mı? 112 acil yardım', 'emergency'],
  ['Müze açık mı? test@example.org', 'private'],
])('preserves the existing answer for %s', (question, topic) => {
  const turn = pageQuestion(question)
  expect(turn.topic).toBe(topic)
  expect(turn.visitDetails).toBeUndefined()
})
