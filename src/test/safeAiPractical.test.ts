import { describe, expect, it } from 'vitest'
import { searchLanguages, type SearchLanguage } from '../lib/searchLocales'
import { practicalAnswer } from '../services/safeAiPractical'

const questions: Record<SearchLanguage, [string, string, string, string]> = {
  tr: [
    'İstanbul’da reçetemle ilacımı nereden alabilirim?',
    'Taksim’den Sultanahmet’e hangi hatla gidebilirim?',
    'Antalya’da yüz avro bugün kaç lira eder?',
    'Kapadokya’da rüzgâr kuvvetliyse balon turu iptal olur mu?',
  ],
  en: [
    'Where can I get my prescription filled in Istanbul?',
    'How do I get from Taksim to Sultanahmet by public transport?',
    'How much is €100 in Turkish lira today in Antalya?',
    'Can strong winds cancel my sunrise balloon flight in Cappadocia?',
  ],
  de: [
    'Wo in Istanbul kann ich ein Rezept für ein Medikament einlösen?',
    'Wie komme ich von Taksim nach Sultanahmet?',
    'Wie viel Lira bekomme ich heute in Antalya für 100 Euro?',
    'Kann eine Ballonfahrt in Kappadokien wegen Wind ausfallen?',
  ],
  fr: [
    'Dans quelle pharmacie à Istanbul puis-je présenter mon ordonnance ?',
    'Quelle ligne prendre de Taksim à Sultanahmet ?',
    'À Antalya, combien de livres turques valent cent euros ?',
    'Le vol en montgolfière en Cappadoce peut-il être annulé à cause du vent ?',
  ],
  es: [
    '¿En qué farmacia de Estambul puedo canjear mi receta?',
    'En Estambul, ¿qué línea me lleva de Taksim a Sultanahmet y dónde hago transbordo?',
    '¿Cuántas liras turcas son cien euros hoy en Antalya?',
    '¿Se cancela el vuelo en globo en Capadocia si hay mucho viento?',
  ],
  ar: [
    'أين أصرف وصفة طبية في إسطنبول؟',
    'كيف أصل من تقسيم إلى السلطان أحمد؟',
    'أنا في أنطاليا، كيف أعرف كم ليرة تركية تساوي مئة يورو اليوم؟',
    'هل تلغى رحلات المنطاد في كابادوكيا بسبب الرياح؟',
  ],
  ru: [
    'Где в Стамбуле можно получить лекарство по рецепту?',
    'Как добраться от Таксима до Султанахмета?',
    'Сколько лир сегодня дают за сто евро в Анталии?',
    'Могут ли отменить полёт на воздушном шаре в Каппадокии из-за ветра?',
  ],
  zh: [
    '在伊斯坦布尔哪里可以凭处方取药？',
    '从塔克西姆广场到苏丹艾哈迈德怎么换乘？',
    '在安塔利亚，今天100欧元能换多少土耳其里拉？',
    '在卡帕多奇亚，风太大时，清晨乘气球升空的行程会取消吗？',
  ],
}

describe.each(searchLanguages)('practical guidance in %s', lang => {
  const [prescription, route, rate, flight] = questions[lang]
  it('points to a pharmacy and the local duty list', () => {
    expect(practicalAnswer(prescription, lang)).toMatchObject({
      topic: 'pharmacy', city: 'istanbul', answer: expect.stringMatching(/eczane/i),
      source: 'https://www.istanbuleczaciodasi.org.tr/nobetci-eczane/',
    })
  })
  it('gives the correct interchange, direction and stop with the operator as source', () => {
    expect(practicalAnswer(route, lang)).toMatchObject({
      topic: 'transit', city: 'istanbul',
      answer: expect.stringMatching(/F1.*Kabataş.*(?:T1.*Bağcılar|Bağcılar.*T1).*Sultanahmet.*Metro İstanbul/),
      source: 'https://www.metro.istanbul/en/Hatlarimiz/HatDetay?hat=T1',
    })
  })
  it('explains the converter with no fabricated amount', () => {
    const result = practicalAnswer(rate, lang)
    expect(result).toMatchObject({ topic: 'currency', city: 'antalya', answer: expect.stringMatching(/100.*EUR.*TRY/) })
    expect(result?.answer.match(/\p{N}+/gu)).toEqual(['100'])
  })
  it('links weather guidance to the Cappadocia slot centre', () => {
    expect(practicalAnswer(flight, lang)).toMatchObject({
      topic: 'balloons', city: 'cappadocia', answer: expect.stringMatching(/iptal|cancel|ausfallen|annul|تُلغى|отмен|取消/),
      source: 'https://shmkapadokya.kapadokya.edu.tr/',
    })
  })
})

it.each([
  ['Where do I redeem my Rx in Istanbul?', 'pharmacy'],
  ['Wo löse ich mein Rezept in Istanbul ein?', 'pharmacy'],
  ['Taksimden Sultanahmete nasıl gidilir?', 'transit'],
  ['Which line from Taksim Square to Sultanahmet?', 'transit'],
  ['كم ليرة تساوي ١٠٠ يورو؟', 'currency'],
  ['كم ليرة تساوي مائة يورو؟', 'currency'],
  ['How many lira is one hundred euros?', 'currency'],
  ['卡帕多奇亚热气球遇到大风会停飞吗？', 'balloons'],
])('also understands %s', (text, topic) => {
  expect(practicalAnswer(text, 'en')?.topic).toBe(topic)
})

it.each([
  'Emergency! Where can I fill my prescription in Istanbul?',
  '112 Taksim’den Sultanahmet’e nasıl giderim?',
  'Erdbeben in Istanbul, wo kann ich mein Rezept einlösen?',
  'İstanbul’da reçetemi nasıl alırım? Telefonum 555 123 45 67',
  'Where can I fill my prescription in Istanbul? test@example.org',
  'Where can I fill my prescription in Ankara?',
  'Where in Istanbul can I buy this without a prescription?',
  'Which dose should I take on my prescription from a pharmacy in Istanbul?',
  'Wo kann ich in Istanbul ein Rezept für Baklava finden?',
  'How do I get from Sultanahmet to Taksim?',
  'How do I get to Taksim from Sultanahmet?',
  'Taksim’e Sultanahmet’ten nasıl gidebilirim?',
  'من السلطان أحمد إلى تقسيم كيف أصل؟',
  'Which bus goes from Taksim to Sultanahmet?',
  'How can I get from Taksim to Sultanahmet without the funicular?',
  'Is there another route from Taksim to Sultanahmet?',
  'F1 kullanmadan Taksim’den Sultanahmet’e nasıl giderim?',
  'How do I travel from Taksim to Sultanahmet by taxi?',
  'How do I get from Taksim to Sultanahmet on foot?',
  'Taksim’den Sultanahmet’e otobüsle nasıl gidebilirim?',
  'From Taksim to Sultanahmet with a wheelchair, which line?',
  'What is the last tram from Taksim to Sultanahmet?',
  'How do I get from Taksim to Sultanahmet via Eminönü?',
  'How do I get from Taksim to Sultanahmet and back to Taksim?',
  'How do I get from Taksim to Sultanahmet in Izmir?',
  'How much is 100 Turkish lira in euros?',
  'How much is 1,100 euros in lira?',
  'How many TL for 100.50 EUR?',
  'İki yüz avro kaç lira?',
  'كم ليرة تساوي ٢٠٠ يورو؟',
  'What is 100 USD in TRY?',
  '100 euros to lira in Antalya or Istanbul?',
  'How much is a balloon flight in Cappadocia?',
  'Will the wind cancel our balloon flight in Pamukkale?',
  'Will the wind cancel our flight to Cappadocia?',
])('defers sensitive, ambiguous or different requests such as %s', text => {
  expect(practicalAnswer(text, 'en')).toBeUndefined()
})
