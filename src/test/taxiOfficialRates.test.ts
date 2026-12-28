import { expect, it } from 'vitest'
import { officialTaxiRate } from '../lib/taxiOfficialRates'
import { taxiBudgetFor, taxiBudgetRange } from '../lib/taxiBudget'
import { distanceFare } from '../lib/taxiCalculation'
import { eligibleTariffs, type TaxiTariffRow } from '../repositories/tariffRepository'

const now = Date.parse('2026-12-28T15:00:00Z')
const reviewed = Date.parse('2026-12-28T00:00:00+03:00')
const reminder = Date.parse('2027-01-27T00:00:00+03:00')
const cutoff = Date.parse('2027-02-26T00:00:00+03:00')

it.each([
  ['YELLOW', 71.94, 47.92, 230, 598.90, 551.14],
  ['TURQUOISE', 82.73, 55.10, 265, 688.72, 633.73],
  ['BLACK', 122.30, 81.46, 400, 1018.12, 936.90],
] as const)('uses the exact 20 July municipal %s tariff, excluding idle time from distance', (
  vehicle, openingFare, perKm, minimumFare, waitingFare, tenKm,
) => {
  const rate = officialTaxiRate('İstanbul', vehicle, undefined, now)!
  expect(rate).toMatchObject({ openingFare, perKm, minimumFare, waitingFare,
    effectiveFrom: '2026-07-20', lastVerified: '2026-12-28' })
  expect(rate.sourceUrl).toContain('https://tuhim.ibb.gov.tr/media/27494/')
  expect(distanceFare(10, rate.openingFare, rate.perKm, rate.minimumFare)).toBe(tenKm)
  expect(distanceFare(0.1, rate.openingFare, rate.perKm, rate.minimumFare)).toBe(minimumFare)
})

it.each([
  ['Gaziemir', 40, 54, 210, 240], ['Konak', 40, 54, 210, 240], ['Bayındır', 40, 54, 210, 240],
  ['Çeşme', 64, 68, 310, 240], ['Selçuk', 64, 68, 310, 240], ['Karaburun', 64, 68, 280, 240],
  ['Tire', 64, 68, 210, 240], ['Beydağ', 64, 68, 210, 240], ['Kınık', 55.20, 62, 280, 207],
] as const)('uses the standard pickup district table in İzmir / %s', (district, openingFare, perKm, minimumFare, waitingFare) => {
  const rate = officialTaxiRate('İzmir', 'YELLOW', district, now)!
  expect(rate).toMatchObject({ openingFare, perKm, minimumFare, waitingFare, lastVerified: '2026-12-28' })
  expect(rate.sourceUrl).toContain('https://tuhim.izmir.bel.tr/')
  expect(taxiBudgetRange('İzmir', [0.2], 'YELLOW', now, district)?.amount).toBe(minimumFare)
})

it('keeps a regional planning range distinct from an unverified single meter', () => {
  for (const district of [undefined, 'unknown', 'Fatih']) {
    expect(officialTaxiRate('İzmir', 'YELLOW', district, now)).toBeNull()
  }
  expect(taxiBudgetRange('İzmir', [10], 'YELLOW', now)).toMatchObject({ amount: 580, upper: 750, hasRange: true })
  expect(officialTaxiRate('İzmir', 'BLACK', 'Konak', now)).toBeNull()
  expect(officialTaxiRate('İstanbul', '8+1', undefined, now)).toBeNull()
  for (const city of ['Kayseri', 'Ankara', '__proto__', 'constructor', '']) {
    expect(officialTaxiRate(city, 'YELLOW', undefined, now)).toBeNull()
  }
})

it('does not renew arbitrary records or confuse an editorial review with the hard cutoff', () => {
  for (const instant of [reviewed - 1, cutoff, NaN, Infinity]) {
    expect(officialTaxiRate('İstanbul', 'YELLOW', undefined, instant)).toBeNull()
    expect(taxiBudgetFor('İstanbul', instant)).toBeNull()
  }
  for (const instant of [reviewed, reminder - 1, reminder, cutoff - 1]) {
    expect(officialTaxiRate('İstanbul', 'YELLOW', undefined, instant)?.minimumFare).toBe(230)
    expect(taxiBudgetFor('İzmir', instant)?.reviewedAt).toBe('2026-12-28')
  }
  expect(taxiBudgetFor('Ankara', now)).toBeNull()
  expect(taxiBudgetRange('Kayseri', [1], 'YELLOW', now)).toMatchObject({ amount: 225 })
  expect(taxiBudgetFor('Kayseri', reminder)).toBeNull()
})

it('accepts a stale CMS row only on an exact active municipal match and preserves the original review date', () => {
  const rate = officialTaxiRate('İstanbul', 'YELLOW', undefined, now)!
  const row: TaxiTariffRow = {
    cities: { name: 'İstanbul' }, vehicle_class: 'YELLOW', opening_fare: '71.94', per_km: '47.92',
    minimum_fare: '230', waiting_fare: '598.90', effective_from: '2026-07-20', effective_to: null,
    data_sources: { name: rate.sourceName, url: rate.sourceUrl, verification_status: 'VERIFIED' },
    last_verified_at: '2026-09-29T00:00:00Z',
  }
  expect(eligibleTariffs([row], 'İstanbul', now)).toEqual([row])
  expect(row.last_verified_at).toBe('2026-09-29T00:00:00Z')
  expect(eligibleTariffs([row], 'İstanbul', cutoff)).toEqual([])
  const invalid: Partial<TaxiTariffRow>[] = [
    { opening_fare: 70 }, { per_km: 48 }, { minimum_fare: 231 }, { waiting_fare: 9.98 },
    { vehicle_class: 'TURQUOISE' }, { effective_from: '2026-07-19' }, { effective_to: '2026-12-27' },
    { last_verified_at: null }, { last_verified_at: '2027-01-01T00:00:00Z' },
    { data_sources: { ...row.data_sources!, url: 'https://example.test/other.pdf' } },
    { data_sources: { ...row.data_sources!, verification_status: 'REJECTED' } },
  ]
  for (const changes of invalid) expect(eligibleTariffs([{ ...row, ...changes }], 'İstanbul', now)).toEqual([])
})
