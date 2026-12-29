import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CurrencyAnswer, SafeAiCurrency } from '../components/SafeAiCurrency'
import { searchLanguages } from '../lib/searchLocales'
import { readCurrencyQuote, safeAiCurrencyQuery } from '../services/safeAiCurrency'

describe('currency questions', () => {
  it.each([
    ['100 dolar kaç TL?', 100, 'USD', 'TRY'],
    ['100 ABD doları kaç Türk lirası eder?', 100, 'USD', 'TRY'],
    ['1.250,75 avro kaç lira eder?', 1250.75, 'EUR', 'TRY'],
    ['£25.50 in euros?', 25.5, 'GBP', 'EUR'],
    ['How many Turkish lira is $100?', 100, 'USD', 'TRY'],
    ['In Antalya, 1,200.50 USD to CHF?', 1200.5, 'USD', 'CHF'],
    ['Wie viele Lira bekomme ich für 125 US-Dollar?', 125, 'USD', 'TRY'],
    ['Combien valent 1 200,50 francs suisses en livres turques ?', 1200.5, 'CHF', 'TRY'],
    ['¿Cuántas liras turcas son 50 dólares?', 50, 'USD', 'TRY'],
    ['أنا في أنطاليا، كيف أعرف كم ليرة تركية تساوي مئة يورو اليوم؟', 100, 'EUR', 'TRY'],
    ['كم تساوي 100 دولار بالليرة التركية؟', 100, 'USD', 'TRY'],
    ['كم تساوي ١٠٠ دولار أمريكي باللّيرة التركية؟', 100, 'USD', 'TRY'],
    ['حوِّل ١٠٠ يورو إلى الليرة التركية', 100, 'EUR', 'TRY'],
    ['كم تساوي ١٠٠ ليرة تركية بالدولار؟', 100, 'TRY', 'USD'],
    ['كم ليرة تساوي ١٬٠٠٠٫٥٠ دولار؟', 1000.5, 'USD', 'TRY'],
    ['كم يورو يساوي ۲۵۰ ريال سعودي؟', 250, 'SAR', 'EUR'],
    ['Сколько лир за 2 000,50 долларов?', 2000.5, 'USD', 'TRY'],
    ['今天１００美元等于多少土耳其里拉？', 100, 'USD', 'TRY'],
    ['一百欧元能换多少里拉？', 100, 'EUR', 'TRY'],
    ['500人民币能换多少美元？', 500, 'CNY', 'USD'],
    ['250 AED → SAR', 250, 'AED', 'SAR'],
    ['CNY 80 in USD', 80, 'CNY', 'USD'],
    ['100 TL kaç dolar?', 100, 'TRY', 'USD'],
    ['₺250 in EUR', 250, 'TRY', 'EUR'],
    ['75,25€ in dollars', 75.25, 'EUR', 'USD'],
  ])('binds the amount to the source in %s', (text, amount, from, to) => {
    expect(safeAiCurrencyQuery(text)).toEqual({ amount, from, to })
  })

  it.each([
    'Nerede döviz bozdurabilirim?', '100 TL', 'كم تساوي ١٠٠ دولار بالليرة اللبنانية؟', 'كم تساوي 100 دولار بالليرة السورية؟', 'USD to TRY', '100 USD to GBP and EUR',
    '100 EUR plus 20 USD in lira', '100 EUR to euros', '0 € in TRY', '-50 dollars in TRY',
    '1.23.45 USD to TL', '1,200,50 EUR in TRY', '2 50 € to TL', '.50 USD to TRY',
    '100 yen in lira', '¥100 to EUR', '100 Canadian dollars to TRY', '100 dollars tomorrow in lira',
    'İki yüz dolar kaç TL?', 'How much is one thousand dollars in lira?', '一千一百美元多少里拉？',
    '100 USD to TL, call 112', 'Acil! 100 dolar kaç TL?', '100 EUR to TRY, test@example.com',
    'Name and number 123456789, 200 EUR to USD', '100 USD to TRY ' + 'x'.repeat(301),
  ])('defers unsupported or sensitive input %s', text => {
    expect(safeAiCurrencyQuery(text)).toBeUndefined()
  })
})

const query = { amount: 100, from: 'USD', to: 'TRY' } as const
const checkedAt = new Date('2026-07-14T22:30:00Z')
const rates = (date = '2026-07-14') => Object.entries({USD: 1.25, GBP: .84, CHF: .9, TRY: 50, AED: 4, SAR: 4, CNY: 8})
  .map(([quote, rate]) => ({ base: 'EUR', quote, rate, date }))

function mockProxy(rows: unknown, status = 200) {
  vi.useFakeTimers()
  vi.setSystemTime(checkedAt)
  const fetcher = vi.fn(async () => Response.json(rows, {status}))
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Safe AI reference conversion', () => {
  it('sends only the shared public request and computes a cross rate locally', async () => {
    const fetcher = mockProxy(rates())
    const quote = await readCurrencyQuote(query, new AbortController().signal)
    expect(fetcher).toHaveBeenCalledExactlyOnceWith('/api/reference-rates', {
      headers: { Accept: 'application/json' }, signal: expect.any(AbortSignal),
    })
    expect(quote).toEqual({ checkedAt, date: '2026-07-14', converted: 4000,
      source: 'TCMB / Frankfurter', sourceUrl: 'https://frankfurter.dev/' })
    const html = renderToStaticMarkup(<CurrencyAnswer query={query} quote={quote} lang="tr"/>)
    expect(html).toContain('100 USD ≈ 4.000,00 TL')
    expect(html).toContain('Yaklaşık')
    expect(html).toContain('14 Tem 2026')
    expect(html).toContain('01:30')
    expect(html).toContain('TCMB / Frankfurter')
    expect(html).toContain('href="/tr/exchange"')
  })

  it('does not send anything during server rendering and preserves a city-specific tool link', () => {
    const fetcher = mockProxy(rates())
    const html = renderToStaticMarkup(<SafeAiCurrency question="أنا في أنطاليا، كم ليرة تساوي مئة يورو؟" lang="ar"/>)
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('100 EUR')
    expect(html).toContain('href="/ar/exchange?city=antalya"')
    expect(html).not.toContain('≈')
    expect(renderToStaticMarkup(<SafeAiCurrency question="112 acil yardım" lang="tr"/>)).toBe('')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it.each(searchLanguages)('renders the estimate, date, time and tool without guessing an unavailable rate in %s', lang => {
    const quote = { checkedAt, date: '2026-07-14', converted: 4000,
      source: 'TCMB / Frankfurter', sourceUrl: 'https://frankfurter.dev/' } as const
    const html = renderToStaticMarkup(<CurrencyAnswer query={query} quote={quote} lang={lang}/>)
    expect(html).toContain('≈')
    expect(html).toContain('href="https://frankfurter.dev/"')
    expect(html).toContain('href="' + (lang === 'en' ? '' : '/' + lang) + '/exchange"')
    expect(html.match(/<time /g)).toHaveLength(2)
    const error = renderToStaticMarkup(<CurrencyAnswer query={query} quote="unavailable" lang={lang}/>)
    expect(error).toContain('role="status"')
    expect(error).not.toContain('≈')
    expect(error).not.toContain('<time')
  })

  it('withholds rates older than seven Istanbul calendar days but shows the real publication date', async () => {
    mockProxy(rates('2026-07-07'))
    const quote = await readCurrencyQuote(query, new AbortController().signal)
    expect(quote.converted).toBeNull()
    const html = renderToStaticMarkup(<CurrencyAnswer query={query} quote={quote} lang="en"/>)
    expect(html).toContain('seven days old')
    expect(html).toContain('2026-07-07')
    expect(html).not.toContain('≈')
    mockProxy(rates('2026-07-08'))
    await expect(readCurrencyQuote(query, new AbortController().signal)).resolves.toMatchObject({ converted: 4000 })
  })

  it.each([
    { payload: [], status: 503 }, { payload: rates().slice(1), status: 200 },
    { payload: rates('2026-07-16'), status: 200 },
    { payload: [...rates().slice(1), rates('2026-07-13')[0]], status: 200 },
  ])('rejects unavailable, incomplete, future and mixed dates (case %#)', async ({ payload, status }) => {
    mockProxy(payload, status)
    await expect(readCurrencyQuote(query, new AbortController().signal)).rejects.toThrow()
  })

  it('cancels the request when the active question changes', async () => {
    const fetcher = mockProxy(rates())
    const controller = new AbortController()
    controller.abort()
    await expect(readCurrencyQuote(query, controller.signal)).rejects.toThrow()
    expect(fetcher).not.toHaveBeenCalled()
  })
})
