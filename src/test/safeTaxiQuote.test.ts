import {describe,expect,it,vi} from 'vitest'
import {priceTaxiTrip,loadTaxiTrip,routeFromOsrm} from '../services/taxiTrip'
import {taxiExamples} from '../services/safeTaxiPlaces'
import {routeSpan} from '../lib/taxiQuoteFormat'
const now=Date.parse('2026-12-28T15:00:00Z')
const route=(distance:number)=>({distance,duration:540,geometry:{coordinates:[[28.92,41.01],[28.93,41.02]] as [number,number][]}})
describe('one metered estimate across the taxi page and Safe AI',()=>{
 it('matches the distance and duration labels to all routes used for pricing',()=>{
   const road=routeFromOsrm({routes:[route(49915),{...route(44620),duration:1200}]})
   expect(routeSpan(road.distances,'tr')).toBe('44,6–49,9')
   expect(routeSpan(road.durations,'en')).toBe('9–20')
   expect(routeSpan([10,10.01],'tr')).toBe('10')
 })
 it('uses the real route lengths and an explicit stationary scenario, never the driving time',()=>{
   const quote=priceTaxiTrip('İstanbul','İstanbul','YELLOW',[10,12],undefined,[],now)
   expect(quote).toMatchObject({amount:551.14,upper:696.89,minimumFare:230,verified:true,waitMinutes:5})
   expect(quote?.sourceUrls?.[0]).toContain('tuhim.ibb.gov.tr')
   expect(priceTaxiTrip('İstanbul','İstanbul','YELLOW',[0.1],undefined,[],now)).toMatchObject({amount:230,upper:230,hasRange:false})
 })
 it('limits tariff scope by origin, destination, class and verification window',()=>{
   expect(priceTaxiTrip('İstanbul','İzmir','YELLOW',[25],undefined,[],now)).toBeNull()
   expect(priceTaxiTrip('İzmir','İzmir','YELLOW',[10],'Gaziemir',[],now)).toMatchObject({amount:580,upper:600})
   expect(priceTaxiTrip('İzmir','İzmir','YELLOW',[10],'Çeşme',[],now)).toMatchObject({amount:744,upper:764})
   expect(priceTaxiTrip('İzmir','İzmir','BLACK',[10],'Konak',[],now)).toBeNull()
   expect(priceTaxiTrip('İstanbul','İstanbul','BLACK',[10],undefined,[],now)?.amount).toBe(936.9)
   expect(priceTaxiTrip('İstanbul','İstanbul','YELLOW',[10],undefined,[],Date.parse('2028-07-01'))).toBeNull()
 })
 it('rejects broken roads and ignores corrupt alternatives',()=>{
   expect(()=>routeFromOsrm({routes:[]})).toThrow()
   expect(()=>routeFromOsrm({routes:[route(-1)]})).toThrow()
   expect(()=>routeFromOsrm({routes:[{...route(1),geometry:{coordinates:[[1,2]]}}]})).toThrow()
   expect(routeFromOsrm({routes:[route(10000),route(-10),route(12000)]}).distances).toEqual([10,12])
 })
 it('sends only public route coordinates to OSRM and tolerates a failed CMS lookup', async()=>{
   const send=vi.fn(async()=>Response.json({code:'Ok',routes:[route(10000)]}))
   const {origin,destination}=taxiExamples[0]
   const {quote}=await loadTaxiTrip(origin,destination,'YELLOW',new AbortController().signal,send,async()=>{throw Error('offline')},()=>now)
   expect(quote?.amount).toBe(551.14)
   expect(send).toHaveBeenCalledTimes(1)
   expect(String(send.mock.calls[0])).not.toContain('Havalimanı')
 })
})
