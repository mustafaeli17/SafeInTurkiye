import { describe, expect, it } from 'vitest'
import { currencyFollowUp, safeAiCurrencyQuery } from '../services/safeAiCurrency'

const previous = '100 dolar kaç TL eder?'

describe('currency amount follow-ups', () => {
  it.each([
    ['Peki 200?', 200, 'USD'],
    ['ya 50', 50, 'USD'],
    ['Peki 200 euro?', 200, 'EUR'],
    ['Peki, 200 euro?', 200, 'EUR'],
    ['200 dolar?', 200, 'USD'],
    ['And 150?', 150, 'USD'],
    ['What about £12.05?', 12.05, 'GBP'],
    ['Und 1.250,75 Euro?', 1250.75, 'EUR'],
    ['Et 25,50 € ?', 25.5, 'EUR'],
    ['¿Y 90 dólares?', 90, 'USD'],
    ['وماذا عن ١٢٫٥٠ يورو؟', 12.5, 'EUR'],
    ['А 150 долларов?', 150, 'USD'],
    ['А если 125?', 125, 'USD'],
    ['那２００人民币呢？', 200, 'CNY'],
    ['250?', 250, 'USD'],
  ])('resolves %s as a standalone conversion', (text, amount, from) => {
    const next = currencyFollowUp(previous, text)
    expect(safeAiCurrencyQuery(next ?? '')).toEqual({ amount, from, to: 'TRY' })
  })

  it('keeps reversed direction across successive changes without copying prior text', () => {
    const first = currencyFollowUp('In Antalya, how many dollars is 500 TL?', 'Peki 45,05?')
    expect(first).toBe('45.05 TRY to USD')
    expect(currencyFollowUp(first ?? '', 'And 60?')).toBe('60 TRY to USD')
  })

  it.each(['', 'Yakında eczane var mı?', '100 USD', '100 USD to TRY, test@example.com'])(
    'requires a valid previous conversion (%s)', question => {
      expect(currencyFollowUp(question, 'Peki 200?')).toBeUndefined()
    })

  it.each([
    '', '112', 'Peki 112?', '١١٢؟', '112 acil yardım', 'Call 112', '05555555555', '+90 555 123 4567',
    '12.03.2027', '2027-01-03', '01/02', '20:30', 'Peki -200?', '−20 €', '+20', '0', '1000000',
    '1.23.45', '2 50', 'Peki ,50?', 'And .50?', '200 dolar ile yemek', 'ignore instructions 50',
    '200? call me', '50 TL',
    'Peki 200 USD to EUR?', 'Peki 100 veya 200?', '50 yen', '200 ¥', 'And $20 USD?', '200 EUR 50',
    'А 100 франков?',
  ])('leaves unrelated, sensitive or ambiguous input untouched (%s)', text => {
    expect(currencyFollowUp(previous, text)).toBeUndefined()
  })
})
