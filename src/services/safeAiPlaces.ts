import { localizePath, type SearchLanguage } from '../lib/searchLocales'
import { sectionPath } from '../lib/sectionNavigation'

type Topic = 'stay' | 'dining' | 'visit'
type District = 'Taksim' | 'Şişli'
type EditorialPlace = { name: string; description: string; source: string }
type Listing = { district: District; name: string; source: string; description: Record<SearchLanguage, string> }

const sections = { stay: 'stay', dining: 'food', visit: 'experiences' } as const
const terms: Record<SearchLanguage, Record<Topic, string>> = {
  en: { stay: 'hotels', dining: 'restaurants', visit: 'attractions' },
  tr: { stay: 'oteller', dining: 'restoranlar', visit: 'gezilecek yerler' },
  de: { stay: 'Hotels', dining: 'Restaurants', visit: 'Sehenswürdigkeiten' },
  fr: { stay: 'hôtels', dining: 'restaurants', visit: 'lieux à visiter' },
  es: { stay: 'hoteles', dining: 'restaurantes', visit: 'atracciones turísticas' },
  ar: { stay: 'فنادق', dining: 'مطاعم', visit: 'معالم سياحية' },
  ru: { stay: 'отели', dining: 'рестораны', visit: 'достопримечательности' },
  zh: { stay: '酒店', dining: '餐厅', visit: '景点' },
}

// Editorial examples verified against the linked venue pages on 2026-12-29.
// Neither live directory results nor endorsements of a price, opening time or availability.
const listings: Record<Topic, Listing[]> = {
  stay: [
    { district: 'Taksim', name: 'Sofitel Istanbul Taksim', source: 'https://sofitel.accor.com/en/hotels/B656.html',
      description: {
        en: 'By Taksim Square, close to the shops on İstiklal Avenue.',
        tr: 'Taksim Meydanı’nda, İstiklal Caddesi’ndeki mağazalara yakın.',
        de: 'Am Taksim-Platz, nahe den Geschäften der İstiklal Caddesi.',
        fr: 'Près de la place Taksim et des boutiques de l’avenue İstiklal.',
        es: 'Junto a la plaza Taksim y las tiendas de la avenida İstiklal.',
        ar: 'بجوار ميدان تقسيم وقريب من متاجر شارع الاستقلال.',
        ru: 'У площади Таксим, рядом с магазинами на улице Истикляль.',
        zh: '靠近塔克西姆广场和独立大街的商店。',
      } },
    { district: 'Taksim', name: 'Gezi Hotel Bosphorus',
      source: 'https://www.marriott.com/en-us/hotels/ISTDS-gezi-hotel-bosphorus-istanbul-a-member-of-design-hotels/overview/',
      description: {
        en: 'Opposite Gezi Park, a short walk from the square.',
        tr: 'Gezi Parkı’nın karşısında, meydana kısa bir yürüyüş mesafesinde.',
        de: 'Gegenüber dem Gezi-Park, nur wenige Schritte vom Platz entfernt.',
        fr: 'En face du parc Gezi, à quelques pas de la place.',
        es: 'Frente al parque Gezi, a pocos pasos de la plaza.',
        ar: 'مقابل حديقة غيزي وعلى بُعد مسافة قصيرة سيرًا من الميدان.',
        ru: 'Напротив парка Гези, в нескольких минутах ходьбы от площади.',
        zh: '就在盖齐公园对面，从广场步行片刻即可到达。',
      } },
  ],
  dining: [
    // Product description: https://kizilkayalar.com.tr/islak-hamburger/
    { district: 'Taksim', name: 'Kızılkayalar Taksim', source: 'https://kizilkayalar.com.tr/taksim-detayli-sayfasi/',
      description: {
        en: 'Try an ıslak hamburger, a small burger with a sauce-soaked bun.',
        tr: 'Hızlı bir atıştırmalık için ıslak hamburgeri deneyebilirsin.',
        de: 'Probier einen ıslak hamburger, einen kleinen Burger mit in Soße getränktem Brötchen.',
        fr: 'Goûte un ıslak hamburger, un petit burger au pain imbibé de sauce.',
        es: 'Prueba el ıslak hamburger, una hamburguesa pequeña con el pan empapado en salsa.',
        ar: 'جرّب إسلاك هامبرغر، وهو برغر صغير بخبز مشبع بالصلصة.',
        ru: 'Попробуй ıslak hamburger — небольшой бургер с пропитанной соусом булочкой.',
        zh: '可以尝尝酱汁浸润面包的小汉堡（ıslak hamburger）。',
      } },
    { district: 'Taksim', name: 'Kızılkayalar Taksim Pide', source: 'https://kizilkayalar.com.tr/taksim-pide/',
      description: {
        en: 'Ask about stone-baked pide or the day’s stews.',
        tr: 'Taş fırın pidelerini veya günün sulu yemeklerini sorabilirsin.',
        de: 'Frag nach Pide aus dem Steinofen oder den Eintöpfen des Tages.',
        fr: 'Demande les pides cuits au four en pierre ou les plats mijotés du jour.',
        es: 'Pregunta por el pide al horno de piedra o los guisos del día.',
        ar: 'اسأل عن فطائر البيدا المخبوزة في فرن حجري أو أطباق اليخنة اليومية.',
        ru: 'Спроси про пиде из каменной печи или тушёные блюда дня.',
        zh: '可以问问石炉烤饼（pide）或当天的炖菜。',
      } },
  ],
  visit: [
    { district: 'Şişli', name: 'Paribu Cineverse Cevahir', source: 'https://istanbulcevahir.com/en/cinema/',
      description: {
        en: 'Catch a film at Cevahir mall. Check showtimes and subtitles first.',
        tr: 'Cevahir’de film izleyebilirsin. Önce seans ve altyazı bilgisine bak.',
        de: 'Geh im Einkaufszentrum Cevahir ins Kino. Prüfe vorab Spielzeiten und Untertitel.',
        fr: 'Va voir un film au centre commercial Cevahir. Vérifie les séances et les sous-titres.',
        es: 'Ve al cine en el centro comercial Cevahir. Consulta los horarios y los subtítulos.',
        ar: 'شاهد فيلمًا في مركز جواهر التجاري بعد التحقق من مواعيد العرض والترجمة.',
        ru: 'Сходи в кино в торговом центре Cevahir. Заранее проверь сеансы и субтитры.',
        zh: '可以到 Cevahir 商场看电影，出发前先确认场次和字幕。',
      } },
    { district: 'Şişli', name: 'Harbiye Muhsin Ertuğrul Sahnesi', source: 'https://sehirtiyatrolari.ibb.istanbul/sahne/harbiye-muhsin-ertugrul-sahnesi',
      description: {
        en: 'For live theatre in Harbiye, check the programme and performance language.',
        tr: 'Harbiye’de bir oyun izlemek için programa ve gösterim diline bak.',
        de: 'Für einen Theaterabend in Harbiye prüfe Spielplan und Aufführungssprache.',
        fr: 'Pour une soirée théâtre à Harbiye, consulte le programme et la langue du spectacle.',
        es: 'Para ir al teatro en Harbiye, consulta la cartelera y el idioma de la obra.',
        ar: 'لمشاهدة مسرحية في حربية تحقّق من البرنامج ولغة العرض.',
        ru: 'Если хочется в театр в районе Харбие, проверь афишу и язык спектакля.',
        zh: '想在 Harbiye 看现场戏剧，可以先查看剧目和演出语言。',
      } },
  ],
}

export function safeAiPlaces(topic: Topic, district: District, lang: SearchLanguage) {
  const q = [district, 'İstanbul', terms[lang][topic]].join(' ')
  const params = new URLSearchParams({ city: 'istanbul', q, lookup: '1' })
  const href = localizePath(sectionPath(sections[topic]) + '?' + params, lang)
  const items: EditorialPlace[] = listings[topic]
    .filter(item => item.district === district)
    .map(({ name, description, source }) => ({ name, description: description[lang], source }))
  return { href, items }
}
