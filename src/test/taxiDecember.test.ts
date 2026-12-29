import { expect, it } from 'vitest'
import { taxiBudgetFor, taxiBudgetRange } from '../lib/taxiBudget'
import { officialTaxiRate } from '../lib/taxiOfficialRates'
import { priceTaxiTrip } from '../services/taxiTrip'
import { safeTaxiTrip } from '../services/safeTaxiPlaces'

const now = Date.parse('2026-12-29T12:00:00+03:00')
const cutoff = Date.parse('2027-01-28T00:00:00+03:00')
const quote = (city:string, km:number, district?:string) =>
  priceTaxiTrip(city, city, 'YELLOW', [km], district, [], now)

it.each([
  ['Muratpaşa|Kepez|Konyaaltı|Döşemealtı|Aksu', 40, 50, 200],
  ['Gazipaşa|Alanya|Manavgat|Serik|Akseki|Gündoğmuş|İbradı|Korkuteli|Kemer|Kumluca|Elmalı|Finike|Kaş|Demre', 60, 70, 250],
] as const)('uses Antalya 254 as adopted for %s', (areas, openingFare, perKm, minimumFare) => {
  for (const district of areas.split('|')) {
    const meter = officialTaxiRate('Antalya', 'YELLOW', district, now)
    expect(meter).toMatchObject({ openingFare, perKm, minimumFare, waitingFare:240, effectiveFrom:'2026-03-23' })
    expect(quote('Antalya', 1, district)).toMatchObject({ amount:minimumFare, upper:minimumFare })
    const amount = openingFare + perKm * 10
    expect(quote('Antalya', 10, district)).toMatchObject({ amount, upper:amount+20, waitMinutes:5 })
  }
})

it('keeps the airport example, guide and taxi calculator on the pickup tariff', () => {
  const trip = safeTaxiTrip('AYT → Kaleiçi')!
  expect(trip.origin.district).toBe('Muratpaşa')
  const city = trip.origin.city
  const generic = { city, vehicleClass:'YELLOW', openingFare:1, perKm:1, minimumFare:1,
    waitingFare:0, effectiveFrom:'2026-12-01', effectiveTo:null, lastVerified:'2026-12-29',
    sourceUrl:'https://example.org', sourceName:'fixture' }
  const calculate = (district?:string) =>
    priceTaxiTrip(city, trip.destination.city, 'YELLOW', [10], district, [generic], now)
  expect(calculate(trip.origin.district)).toMatchObject({ amount:540, upper:560, verified:true })
  expect(calculate()).toMatchObject({ amount:540, upper:760, verified:false, waitMinutes:0 })
  expect(priceTaxiTrip(city,'Muğla','YELLOW',[10],'Kaş',[],now)).toBeNull()
  expect(priceTaxiTrip(city,city,'BLACK',[10],'Aksu',[],now)).toBeNull()
})

it('matches observed Konya city calculator trips, keeping planning estimates separate from metered ranges', () => {
  expect(quote('Konya',1.27,'Selçuklu')).toMatchObject({ amount:200, upper:200, verified:false })
  expect(quote('Konya',6.3,'Meram')).toMatchObject({ amount:370, upper:370, verified:false })
  expect(quote('Konya',6.3,'Karatay')?.sourceUrls[0]).toBe('https://www.konya.bel.tr/taksi/')
  expect(quote('Gaziantep',1,'Şehitkamil')?.amount).toBe(200)
  expect(quote('Gaziantep',10,'Şahinbey')).toMatchObject({ amount:550, verified:false })
})

it('matches only whole administrative district names with or without Turkish diacritics', () => {
  expect(quote('Antalya',10,' MURATPASA ')).toMatchObject({amount:540,upper:560})
  expect(quote('Gaziantep',10,'Sehitkamil')?.amount).toBe(550)
  expect(quote('Konya',10,'Selcuklu')?.amount).toBe(560)
  expect(quote('Konya',10,'Selçuklu Mahallesi')).toBeNull()
})

it.each([['Konya','Akşehir'], ['Gaziantep','Oğuzeli']])('does not extrapolate %s city rates', (city, other) => {
  for (const district of [undefined, other, '']) expect(quote(city,10,district)).toBeNull()
})

it.each([['Konya','Selçuklu'],['Antalya','Kepez'],['Gaziantep','Şahinbey']])('expires %s at local midnight after 30 days', (city,district) => {
  expect(taxiBudgetRange(city,[1],'YELLOW',cutoff-1,district)?.amount).toBe(200)
  expect(taxiBudgetRange(city,[1],'YELLOW',cutoff,district)).toBeNull()
  expect(priceTaxiTrip(city,city,'YELLOW',[10],district,[],cutoff)).toBeNull()
})

it('keeps conflicting or missing evidence out of the estimator', () => {
  for (const city of ['Bursa','Ankara','Muğla','Aydın','Denizli','Trabzon','Nevşehir']) {
    expect(taxiBudgetFor(city,now)).toBeNull()
    expect(quote(city,10)).toBeNull()
  }
})
