import { ArrowUpRight } from 'lucide-react'
import type { SearchLanguage } from '../lib/searchLocales'
import { safeDiningIntent, waterfrontFirst } from '../services/safeAiDining'

// Sources are the venues' own pages. Requests leave the site and never create an internal booking.
const copy: Record<SearchLanguage, [heading: string, shore: string, view: string, source: string, request: string, note: string]> = {
  tr: ['SafeInTürkiye editör seçkisi', 'Boğaz kıyısında, mevsimlik Türk yemekleri için iyi bir seçenek.',
    'Çatı terasından Boğaz ve Tarihi Yarımada görünüyor. Mutfakta canlı ateş öne çıkıyor.',
    'Resmî site', 'Rezervasyon talebi', 'Güncel fiyatları, saatleri ve masa durumunu restorana sor. Rezervasyon ancak işletme onayıyla kesinleşir.'],
  en: ['SafeInTürkiye editorial picks', 'Right on the Bosphorus waterfront, with seasonal Turkish cooking.',
    'The rooftop terrace overlooks the Bosphorus and the historic peninsula. The kitchen cooks over live fire.',
    'Official site', 'Request a table', 'Check prices, hours and available tables with the restaurant. Only the restaurant can confirm a booking.'],
  de: ['Empfehlungen der SafeInTürkiye-Redaktion', 'Direkt am Ufer des Bosporus mit saisonaler türkischer Küche.',
    'Die Dachterrasse bietet einen Blick auf den Bosporus und die historische Halbinsel. Gekocht wird über offenem Feuer.',
    'Offizielle Website', 'Tisch anfragen', 'Preise, Öffnungszeiten und freie Tische direkt erfragen. Erst die Bestätigung des Restaurants macht die Reservierung verbindlich.'],
  fr: ['Sélection de la rédaction de SafeInTürkiye', 'Au bord du Bosphore, pour une cuisine turque de saison.',
    'La terrasse sur le toit donne sur le Bosphore et la péninsule historique. La cuisine se fait au feu de bois.',
    'Site officiel', 'Demander une table', 'Vérifiez les tarifs, les horaires et les places auprès du restaurant. La réservation dépend de sa confirmation.'],
  es: ['Selección editorial de SafeInTürkiye', 'A orillas del Bósforo, con cocina turca de temporada.',
    'La terraza de la azotea tiene vistas al Bósforo y a la península histórica. Destaca la cocina a fuego vivo.',
    'Sitio oficial', 'Solicitar una mesa', 'Consulta precios, horarios y disponibilidad con el restaurante. Solo el restaurante puede confirmar la reserva.'],
  ar: ['اختيارات فريق تحرير SafeInTürkiye', 'على ضفة البوسفور مباشرةً، مع أطباق تركية موسمية.',
    'تطل شرفة السطح على البوسفور وشبه الجزيرة التاريخية، ويُطهى الطعام على نار مفتوحة.',
    'الموقع الرسمي', 'طلب حجز طاولة', 'استفسر من المطعم عن الأسعار وساعات العمل وتوافر الطاولات. لا يكتمل الحجز إلا بتأكيد المطعم.'],
  ru: ['Выбор редакции SafeInTürkiye', 'На самом берегу Босфора, с сезонными блюдами турецкой кухни.',
    'С террасы на крыше видны Босфор и исторический полуостров. Блюда готовят на открытом огне.',
    'Официальный сайт', 'Запросить столик', 'Уточните цены, часы работы и наличие мест в ресторане. Бронь действительна только после подтверждения рестораном.'],
  zh: ['SafeInTürkiye 编辑推荐', '餐厅就在博斯普鲁斯海峡岸边，主打时令土耳其菜。',
    '屋顶露台可俯瞰博斯普鲁斯海峡和历史半岛，特色是明火烹饪。',
    '官方网站', '申请订位', '请向餐厅查询最新价格、营业时间和空位。订位须经餐厅确认才生效。'],
}

/** Render after safeDiningQuery has checked the resolved city, including city-only follow-ups. */
export function SafeAiDining({ lang, question }: { lang: SearchLanguage; question: string }) {
  if (!safeDiningIntent(question)) return null
  const [heading, shore, view, source, request, note] = copy[lang]
  const murverSite = 'https://www.murverrestaurant.com/' + (lang === 'tr' ? 'tr/' : '')
  const venues = [
    { name: 'Lokanta Feriye', district: 'Ortaköy', reason: shore, site: 'https://feriye.com/', booking: 'https://feriye.com/rezervasyon/' },
    { name: 'Mürver', district: 'Karaköy', reason: view, site: murverSite, booking: murverSite + 'reservation/' },
  ]
  if (!waterfrontFirst(question)) venues.reverse()
  return <section className="sai-direct" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
    <h3 className="sai-trial-note">{heading}</h3>
    <ul className="divide-y divide-sky-100">
      {venues.map(venue => <li key={venue.name} className="py-2">
        <strong><bdi>{venue.name} · {venue.district}</bdi></strong>
        <p>{venue.reason}</p>
        <div className="flex flex-wrap gap-x-5">
          {[[source, venue.site], [request, venue.booking]].map(([label, url]) =>
            <a key={url} className="sai-action" href={url} target="_blank" rel="noopener noreferrer"
              aria-label={label + ' · ' + venue.name}>{label}<ArrowUpRight size={16} aria-hidden="true"/></a>)}
        </div>
      </li>)}
    </ul>
    <p className="text-sm text-slate-600">{note}</p>
  </section>
}
