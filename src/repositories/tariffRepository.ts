import { requireSupabase } from '../lib/supabase'
import { turkiyeCalendarDate } from '../lib/turkiyeCalendarDate'
import { officialTaxiRate } from '../lib/taxiOfficialRates'
import { safeWebsite } from '../services/nearbyPlaces'

export interface TaxiTariffRecord {
  city: string
  vehicleClass: string
  openingFare: number
  perKm: number
  minimumFare: number
  waitingFare: number
  effectiveFrom: string
  effectiveTo: string | null
  sourceUrl: string
  sourceName: string
  lastVerified: string
}

export interface TaxiTariffRow {
  vehicle_class: string
  opening_fare: number | string
  per_km: number | string
  minimum_fare: number | string
  waiting_fare: number | string
  effective_from: string
  effective_to: string | null
  cities: { name: string } | { name: string }[]
  last_verified_at: string | null
  data_sources: {name:string;url:string|null;verification_status:string} | null
}

// Conservative recheck window, not a claim about municipal tariff validity.
// A newer official effective date must still be verified by an editor.
export const TARIFF_RECHECK_DAYS = 30;

// An older CMS row can use a separate, bounded municipal review only if it is
// the same city-wide tariff. A district-specific table never proves a city row.
function matchesMunicipalReview(row: TaxiTariffRow, city: string, now: number) {
 const rate = officialTaxiRate(city, row.vehicle_class, undefined, now)
 return rate && row.data_sources?.url === rate.sourceUrl && row.effective_from === rate.effectiveFrom &&
   Number(row.opening_fare) === rate.openingFare && Number(row.per_km) === rate.perKm &&
   Number(row.minimum_fare) === rate.minimumFare && Number(row.waiting_fare) === rate.waitingFare
}

export function eligibleTariffs(rows:TaxiTariffRow[],city:string,now=Date.now()):TaxiTariffRow[]{
 if (!Number.isFinite(now)) return [];
 const today=turkiyeCalendarDate(now);
 const seen=new Set<string>();
 return [...rows].sort((a,b)=>b.effective_from.localeCompare(a.effective_from)).filter(row=>{
  const rowCity=Array.isArray(row.cities)?row.cities[0]?.name:row.cities?.name;
  const verified=Date.parse(row.last_verified_at??'');
  const validDate=(s:string)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
  if(!city||rowCity!==city||!['YELLOW','TURQUOISE','BLACK'].includes(row.vehicle_class)||seen.has(row.vehicle_class))return false;
  if(!validDate(row.effective_from)||row.effective_from>today||!Number.isFinite(verified)||verified>now)return false;
  if(row.effective_to!==null&&(!validDate(row.effective_to)||row.effective_to<today||row.effective_to<row.effective_from))return false;
  if(row.data_sources?.verification_status!=='VERIFIED'||!row.data_sources.name?.trim()||!safeWebsite(row.data_sources.url))return false;
  if(Number(row.per_km)<=0||![row.opening_fare,row.per_km,row.minimum_fare,row.waiting_fare].every(v=>v!==null&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0))return false;
  if(now-verified>TARIFF_RECHECK_DAYS*86400000&&!matchesMunicipalReview(row,city,now))return false;
  seen.add(row.vehicle_class);return true;
 });
}

export async function getCurrentTaxiTariffs(city: string, signal?:AbortSignal): Promise<TaxiTariffRecord[]> {
  const today = turkiyeCalendarDate()
  const { data, error } = await requireSupabase()
    .from('taxi_tariffs')
    .select('vehicle_class, opening_fare, per_km, minimum_fare, waiting_fare, effective_from, effective_to, last_verified_at, data_sources(name,url,verification_status), cities!inner(name)')
    .eq('active', true).eq('verification_status', 'VERIFIED')
    .eq('cities.name', city)
    .lte('effective_from', today)
    .or(`effective_to.is.null,effective_to.gte.${today}`)
    .order('effective_from', { ascending: false })
    .abortSignal(signal ? AbortSignal.any([signal,AbortSignal.timeout(12000)]) : AbortSignal.timeout(12000))
  if (error) throw error
  return eligibleTariffs((data??[]) as unknown as TaxiTariffRow[],city).map((row) => ({
    sourceUrl:row.data_sources!.url!,sourceName:row.data_sources!.name,lastVerified:row.last_verified_at!,
    city: Array.isArray(row.cities) ? row.cities[0]?.name ?? city : row.cities.name, vehicleClass: row.vehicle_class, openingFare: Number(row.opening_fare),
    perKm: Number(row.per_km), minimumFare: Number(row.minimum_fare), waitingFare: Number(row.waiting_fare),
    effectiveFrom: row.effective_from, effectiveTo: row.effective_to,
  }))
}
