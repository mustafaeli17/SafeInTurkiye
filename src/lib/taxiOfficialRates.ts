// Municipal tables and signed decisions. A copy has a shorter review window. This review
// never changes a CMS verification date. A new decision invalidates its predecessor.
type Meter = {
  vehicle: 'YELLOW' | 'TURQUOISE' | 'BLACK'
  districts?: string[]
  openingFare: number
  perKm: number
  minimumFare: number
  waitingFare: number // TRY/hour, not an automatic addition to a distance quote
  effectiveFrom: string
}

type Table = { sourceUrl: string; sourceName: string; lastVerified: string; signedCopy?: boolean; rates: Meter[] }

function districtRate(districts: string, openingFare: number, perKm: number, minimumFare: number,
  waitingFare: number, effectiveFrom: string): Meter {
  return { vehicle: 'YELLOW', districts: districts.split('|'), openingFare, perKm, minimumFare, waitingFare, effectiveFrom }
}

export const officialTaxiTables: Record<string, Table> = {
  İstanbul: {
    sourceUrl: 'https://tuhim.ibb.gov.tr/media/27494/taksi-ta%C5%9F%C4%B1mac%C4%B1l%C4%B1%C4%9F%C4%B1-%C3%BCcret-tarifesi.pdf',
    sourceName: 'İBB TUHİM — Meclis 17.07.2026 / 813',
    lastVerified: '2026-12-28',
    rates: [
      { vehicle: 'YELLOW', openingFare: 71.94, perKm: 47.92, minimumFare: 230, waitingFare: 598.90, effectiveFrom: '2026-07-20' },
      { vehicle: 'TURQUOISE', openingFare: 82.73, perKm: 55.10, minimumFare: 265, waitingFare: 688.72, effectiveFrom: '2026-07-20' },
      { vehicle: 'BLACK', openingFare: 122.30, perKm: 81.46, minimumFare: 400, waitingFare: 1018.12, effectiveFrom: '2026-07-20' },
    ],
  },
  Antalya: {
    sourceUrl: 'https://antalyaeksprescomtr.teimg.com/antalyaekspres-com-tr/uploads/2026/09/h-s0-n7oo-x-a-a-a-s0x-b.jpg',
    sourceName: 'Antalya Büyükşehir Belediyesi — Meclis 13.03.2026 / 254 (karar sureti)',
    lastVerified: '2026-12-29',
    signedCopy: true,
    // The adopted table on p. 2 corrects the commission's central per-km figure on p. 1.
    rates: [
      districtRate('Muratpaşa|Kepez|Konyaaltı|Döşemealtı|Aksu', 40, 50, 200, 240, '2026-03-23'),
      districtRate('Gazipaşa|Alanya|Manavgat|Serik|Akseki|Gündoğmuş|İbradı|Korkuteli|Kemer|Kumluca|Elmalı|Finike|Kaş|Demre',
        60, 70, 250, 240, '2026-03-23'),
    ],
  },
  İzmir: {
    sourceUrl: 'https://tuhim.izmir.bel.tr/YuklenenDosyalar/TasitlarDosya/29042026_110652_2026_524_MECL%C4%B0S_KARARI.pdf',
    sourceName: 'İzmir Büyükşehir Belediyesi — Meclis 17.04.2026 / 524',
    lastVerified: '2026-12-28',
    // Pages 1–8, approved standard taxi column and printed application dates.
    // The decision lists separate terms for interprovincial trips, VIP and luxury taxis.
    rates: [
      districtRate('Balçova|Bayraklı|Bornova|Buca|Çiğli|Gaziemir|Güzelbahçe|Karabağlar|Karşıyaka|Konak|Narlıdere|Aliağa|Bayındır|Foça|Kemalpaşa|Menderes|Menemen|Seferihisar|Torbalı|Urla',
        40, 54, 210, 240, '2026-04-01'),
      districtRate('Çeşme|Selçuk', 64, 68, 310, 240, '2026-04-01'),
      districtRate('Karaburun', 64, 68, 280, 240, '2026-04-01'),
      districtRate('Tire|Ödemiş|Kiraz', 64, 68, 210, 240, '2026-04-01'),
      districtRate('Beydağ', 64, 68, 210, 240, '2025-09-12'),
      districtRate('Bergama|Kınık|Dikili', 55.20, 62, 280, 207, '2025-09-12'),
    ],
  },
}

// The 30-day editorial reminder remains. Only these direct municipal tables
// have a bounded second review window. Neither date is a municipal end date.
export const OFFICIAL_TAXI_MAX_DAYS = 60
export const TAXI_RECHECK_DAYS = 30

export function hasDistrictTariffs(city: string) {
  return Object.hasOwn(officialTaxiTables, city) && officialTaxiTables[city].rates.some(rate => rate.districts)
}

// Match only the full structured pickup district, never part of a free-text address.
const districtKey = (name:string) => name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').toLowerCase()
export function matchesTaxiDistrict(names:string[] | undefined, district:string | undefined) {
  if (!names || typeof district !== 'string' || !district) return false
  const key = districtKey(district)
  return names.some(name => districtKey(name) === key)
}

export function currentOfficialTable(city: string, now: number) {
  if (!Object.hasOwn(officialTaxiTables, city) || !Number.isFinite(now)) return null
  const table = officialTaxiTables[city]
  const reviewed = Date.parse(table.lastVerified + 'T00:00:00+03:00')
  const days = table.signedCopy ? TAXI_RECHECK_DAYS : OFFICIAL_TAXI_MAX_DAYS
  if (!(now >= reviewed && now < reviewed + days * 86_400_000)) return null
  return table
}

export function officialTaxiRate(city: string, vehicle: string, district: string | undefined, now: number) {
  const table = currentOfficialTable(city, now)
  if (!table) return null
  const rate = table.rates.find(row => row.vehicle === vehicle &&
    (!row.districts || matchesTaxiDistrict(row.districts, district)))
  if (!rate || !(Date.parse(rate.effectiveFrom + 'T00:00:00+03:00') <= now)) return null
  const { openingFare, perKm, minimumFare, waitingFare, effectiveFrom } = rate
  const { sourceName, sourceUrl, lastVerified } = table
  return { openingFare, perKm, minimumFare, waitingFare, effectiveFrom, sourceName, sourceUrl, lastVerified }
}
