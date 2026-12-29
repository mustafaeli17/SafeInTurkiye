import { arrivalAirports, type ArrivalAirport } from '../lib/arrivalAirports'
import { searchDestinations } from '../lib/searchDestinations'
import { guideStations, type GuideStation } from './transitGuide'
import { normalizeSearchText } from './searchCities'
import { hasPrivateData, localTopic } from './safeGuide'

export type SafeTaxiPoint = { name: string; city: string; district?: string; lat: number; lng: number }
type Trip = { origin: SafeTaxiPoint; destination: SafeTaxiPoint }

function airport(code: ArrivalAirport) {
  const { name, tariffCity: city, district, point } = arrivalAirports[code]
  return { code, name: code === 'IST' ? name : name + ' Havalimanı', city, district, ...point }
}
function station(id: GuideStation['id'], district: string): SafeTaxiPoint {
  const { name, lat, lng } = guideStations.find(item => item.id === id)!
  return { name, city: 'İstanbul', district, lat, lng }
}

// Named reference points only. A square or station does not identify a particular hotel or address.
const ist = airport('IST')
const adb = airport('ADB')
const sultanahmet = station('sultanahmet', 'Fatih')
// Konak Square, clock tower: https://mapcarta.com/32123936
const konak = { name: 'Konak Meydanı', city: 'İzmir', district: 'Konak', lat: 38.41885, lng: 27.12872 }
const ayt = airport('AYT')
// Hadrian's Gate, Kaleiçi: https://www.openstreetmap.org/way/91728341
const kaleici = { name:'Kaleiçi (Hadrian Kapısı)', city:'Antalya', district:'Muratpaşa', lat:36.88527, lng:30.70855 }
export const taxiExamples = [
  { origin: ist, destination: sultanahmet },
  { origin: adb, destination: konak },
  { origin: ayt, destination: kaleici },
]

const places: [SafeTaxiPoint, RegExp][] = [
  [airport('SAW'), /saw|(?:istanbul )?sabiha gokcen(?: havalimani| havaalani| airport)?|аэропорт[а]? сабих[аи] гекчен|(?:مطار )?صبيحة جوكشن|萨比哈格克琴机场/],
  [ist, /ist|istanbul (?:havalimani|havaalani|airport)|flughafen istanbul|aeroport d istanbul|aeropuerto de estambul|аэропорта? стамбула?|مطار اسطنبول|伊斯坦布尔机场/],
  [station('taksim','Beyoğlu'), /taksim(?: meydani| square| platz)?|(?:площади? )?таксима?|(?:ميدان )?تقسيم|塔克西姆(?:广场)?/],
  [sultanahmet, /sultan ?ahmet(?: meydani| square)?|султанахмета?|(?:ال)?سلطان ?احمد|苏丹艾哈迈德/],
  // Kadıköy Square: https://www.openstreetmap.org/node/6458152384
  [{name:'Kadıköy Meydanı', city:'İstanbul', district:'Kadıköy', lat:40.99125, lng:29.0216}, /kadikoy(?: meydani| square)?|кадык[её]й|كاديكوي|卡德柯伊/],
  [station('kabatas','Beyoğlu'), /kabatas/],
  [station('karakoy','Beyoğlu'), /karakoy/],
  [station('eminonu','Fatih'), /eminonu/],
  [station('sirkeci','Fatih'), /sirkeci/],
  [adb, /adb|(?:izmir )?adnan menderes(?: havalimani| havaalani| airport)?|izmir (?:havalimani|havaalani|airport)|flughafen izmir|aeroport d izmir|aeropuerto de (?:izmir|esmirna)|аэропорта? измира?|مطار ازمير|伊兹密尔机场/],
  [konak, /konak(?: meydani| square| saat kulesi)?|конака?|كوناك|科纳克/],
  // Alsancak Gar: https://www.openstreetmap.org/node/671804831
  [{name:'Alsancak Gar', city:'İzmir', district:'Konak', lat:38.43974, lng:27.14794}, /alsancak(?: gar[ıi]?| station)?/],
  [{name:'Çeşme', city:'İzmir', district:'Çeşme', ...searchDestinations.Çeşme}, /cesme/],
  [{name:'Alaçatı', city:'İzmir', district:'Çeşme', ...searchDestinations.Alaçatı}, /alacati/],
  [airport('ESB'), /esb|(?:ankara )?esenboga(?: havalimani| airport)?|ankara airport/],
  // Kızılay: https://mapcarta.com/28200394
  [{name:'Kızılay', city:'Ankara', district:'Çankaya', lat:39.92155, lng:32.85172}, /kizilay/],
  [ayt, /ayt|antalya (?:havalimani|airport)/],
  [kaleici, /kaleici|hadrian kapisi|hadrians gate/],
  [airport('BJV'), /bjv|(?:milas )?bodrum (?:havalimani|airport)/],
  [{name:'Bodrum Merkez', city:'Muğla', district:'Bodrum', ...searchDestinations.Bodrum}, /bodrum(?: merkez[ie]?| center)?/],
]

// Capture the Turkish ablative and dative before removing any other words.
const matchers = places.map(([, names]) => new RegExp(
  '(?<![a-zа-яء-ي])(?:' + names.source + ')(n?[dt][ae]n|[ny]?[ae])?(?![a-zа-яء-ي])', 'gu'))

// Accept only fare-related words around the two endpoints. An unknown address, extra stop,
// different city or mode must not be silently reduced to a trip between two known points.
const fareWords = [
  /^(?:taksi(?:yle|si|nin|ye|de|ler)?|sari|araba(?:yla)?|ucreti?|fiyati?|tutari?|yol|parasi|ne|kadara?|kac|tl|turk|lira(?:si)?|yazar|eder|oderim|olur|mal|yaklasik|tahmini|hesapla|lutfen|merhaba|bir|gitmek|gitsem|gidersem|gelir|acaba)$/,
  /^(?:taxi(?:fahrt|kosten|preis|s)?|cab|yellow|a|the|is|it|how|much|does|would|will|i|pay|for|costs?|fare|price|ride|estimate|please|in|wie|viel|kostet|teuer|ist|ein|eine|der|das|mit|dem|was)$/,
  /^(?:combien|coute|un|une|le|la|en|prix|du|trajet|cuanto|cuesta|vale|el|precio|de|сколько|стоит|такси|на|поездка|цена|كم|تكلفة|سعر|اجرة|تاكسي|تكسي|التاكسي|سيارة|يكلف|في)$/,
]

function direction(route: string): 'forward' | 'reverse' | null {
  if (route === '@d @a') return 'forward'
  if (route === '@a @d') return 'reverse'
  if (/^(?:(?:from|von|vom|de|del|desde|desde el|de l|от|из|с|من|从) )?@ (?:to|nach|zum|zur|a|al|hasta|vers|до|в|الى|الي|到|至|→) @$/.test(route)) return 'forward'
  if (/^(?:to|nach|zum|zur|a|vers|до|الى|الي) @ (?:from|von|vom|de|del|desde|от|из|من) @$/.test(route)) return 'reverse'
  return null
}

export function safeTaxiTrip(question: string): Trip | null {
  if (!question || question.length > 300 || hasPrivateData(question) || /[\p{N}@#]/u.test(question)) return null
  const topic = localTopic(question)
  if (topic && topic !== 'taxi') return null
  let text = normalizeSearchText(question)
    .replace(/[\p{Cf}\u0640]|[\u064b-\u065f]/gu, '').normalize('NFC')
    .replace(/\b([dl])['’]/g, '$1 ').replace(/['’]/g, '').replace(/->/g, '→')
    .replace(/[^\p{L}→]+/gu, ' ').trim()
    .replace(/\bwie (teuer|viel) ist /g, 'wie $1 ')
  matchers.forEach((matcher, i) => {
    text = text.replace(matcher, (_, ending: string) => ' #' + i + (ending ? ending.endsWith('n') ? 'd' : 'a' : '') + ' ')
  })
  const hits = [...text.matchAll(/#(\d+)/g)]
  if (hits.length !== 2 || hits[0][1] === hits[1][1]) return null
  const [first, second] = hits.map(hit => places[Number(hit[1])][0])
  if (first.city !== second.city) return null
  const city = normalizeSearchText(first.city)
  const words = text.replace(/#\d+/g, '@').replace(/打车|出租车|多少钱|费用|需要|坐|乘|大概|车费|要|多少|钱|的/g, ' ')
    .trim().split(/\s+/)
  const start = words.findIndex(word => word.startsWith('@'))
  const end = words.findLastIndex(word => word.startsWith('@'))
  const filler = (word: string) => fareWords.some(words => words.test(word)) || word === city || word === city + 'da' || word === city + 'de'
  if (words.slice(end + 1).some(word => !filler(word))) return null
  for (let i = 0; i <= start; i++) {
    const order = direction(words.slice(i, end + 1).join(' '))
    if (order) return order === 'forward' ? {origin:first, destination:second} : {origin:second, destination:first}
    if (!filler(words[i])) break
  }
  return null
}
