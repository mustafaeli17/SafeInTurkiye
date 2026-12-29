import { routeFareRange } from '../lib/taxiCalculation'
import { taxiBudgetRange } from '../lib/taxiBudget'
import { hasDistrictTariffs, officialTaxiRate } from '../lib/taxiOfficialRates'
import type { TaxiTariffRecord } from '../repositories/tariffRepository'

type Point={lat:number;lng:number;city:string;district?:string}
type Meter=Pick<TaxiTariffRecord,'openingFare'|'perKm'|'minimumFare'|'waitingFare'|'sourceName'|'sourceUrl'|'lastVerified'|'effectiveFrom'>
export type TaxiQuote = {
  amount:number;upper:number;hasRange:boolean;source:string;sourceUrls:string[]
  verified:boolean;minimumFare?:number;waitMinutes:number;meter?:Meter
}
const round=(v:number)=>Math.round(v*100)/100
export function priceTaxiTrip(city:string,destinationCity:string,vehicle:string,distances:number[],district:string|undefined,
  tariffs:TaxiTariffRecord[],now:number):TaxiQuote|null{
  if(!city||city!==destinationCity||!distances.length||distances.some(km=>!Number.isFinite(km)||km<=0))return null
  const official=officialTaxiRate(city,vehicle,district,now)
  const cms=tariffs.find(t=>t.city===city && t.vehicleClass===vehicle)
  // Prefer a newer verified local decision to an older CMS snapshot. A generic
  // province-wide row must never override a district-specific municipal table.
  const regional=hasDistrictTariffs(city)
  const meter=regional?official:cms && (!official||cms.effectiveFrom>official.effectiveFrom)?cms:official??cms
  if(!meter){
    const sample=taxiBudgetRange(city,distances,vehicle,now,district)
    return sample?{...sample,verified:false,waitMinutes:0}:null
  }
  const {openingFare,perKm,minimumFare,waitingFare}=meter
  const range=routeFareRange(distances,openingFare,perKm,minimumFare)
  // Scenario only. Do not apply a waiting charge to the full driving time.
  // Minimum fare is a floor on the meter including the stationary period.
  const waitMinutes=waitingFare>0?5:0
  const upper=round(Math.max(minimumFare,openingFare+Math.max(...distances)*perKm+waitMinutes*waitingFare/60))
  return {amount:range.amount,upper,hasRange:upper-range.amount>=1,minimumFare,waitMinutes,meter,
    verified:true,sourceUrls:[meter.sourceUrl],
    source:[city,regional&&district,meter.sourceName,meter.effectiveFrom].filter(Boolean).join(' · ')}
}

type Road={distance:number;duration:number;geometry?:{coordinates?:[number,number][]}}
export function routeFromOsrm(data:{code?:string;routes?:Road[]}) {
  if(!data || (data.code && data.code!=='Ok') || !Array.isArray(data.routes)|| !data.routes.length)throw Error('NO_ROUTE')
  const primary=data.routes[0], coordinates=primary?.geometry?.coordinates
  const valid=(r:Road)=>Number.isFinite(r?.distance)&&r.distance>0&&Number.isFinite(r.duration)&&r.duration>=0
  if(!valid(primary)||!Array.isArray(coordinates)||coordinates.length<2||
    coordinates.some(pair=>!Array.isArray(pair)||!Number.isFinite(pair[0])||!Number.isFinite(pair[1])||
      Math.abs(pair[0])>180||Math.abs(pair[1])>90)) throw Error('INVALID_ROUTE')
  return {
    distanceKm:primary.distance/1000,durationMinutes:Math.max(1,Math.round(primary.duration/60)),
    distances:data.routes.filter(valid).map(r=>r.distance/1000),
    durations:data.routes.filter(valid).map(r=>Math.max(1,Math.round(r.duration/60))),
    geometry:coordinates.map(([lng,lat])=>({lat,lng})),source:'OpenStreetMap / OSRM Driving Engine',
  }
}

async function tariffLookup(city:string,signal:AbortSignal){
  return (await import('../repositories/tariffRepository')).getCurrentTaxiTariffs(city,signal)
}
export async function loadTaxiTrip(origin:Point,destination:Point,vehicle:string,signal:AbortSignal,
  transport:typeof fetch=fetch,lookup=tariffLookup,clock=Date.now){
  signal.throwIfAborted()
  const points=[origin,destination]
  if(points.some(p=>!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||p.lat<35||p.lat>43||p.lng<25||p.lng>45))throw Error('INVALID_ROUTE')
  const path=points.map(p=>p.lng+','+p.lat).join(';')
  const url='https://router.project-osrm.org/route/v1/driving/'+path+'?overview=full&geometries=geojson&alternatives=true'
  const headers={signal:AbortSignal.any([signal,AbortSignal.timeout(12000)]),referrerPolicy:'strict-origin' as const}
  const [response,tariffs]=await Promise.all([
    transport(url,headers),
    origin.city && origin.city===destination.city
      ? lookup(origin.city,AbortSignal.any([signal,AbortSignal.timeout(3800)])).catch(()=>[]) : [],
  ])
  signal.throwIfAborted()
  if(!response.ok)throw Error('ROUTE_FAILED')
  const road=routeFromOsrm(await response.json())
  const quote=priceTaxiTrip(origin.city,destination.city,vehicle,road.distances,origin.district,tariffs,clock())
  return {road,quote}
}
