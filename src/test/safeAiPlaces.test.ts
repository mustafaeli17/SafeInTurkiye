import { describe, expect, it } from 'vitest'
import { discoveryCity } from '../lib/discoveryNavigation'
import { parseLocalePath, searchLanguages } from '../lib/searchLocales'
import { sectionFromPath } from '../lib/sectionNavigation'
import { safeAiPlaces } from '../services/safeAiPlaces'

describe('Safe AI district links', () => {
  it.each([
    ['stay', 'Taksim', 'stay', 'hotels', 'Sofitel Istanbul Taksim', 'Gezi Hotel Bosphorus'],
    ['dining', 'Taksim', 'food', 'restaurants', 'Kızılkayalar Taksim', 'Kızılkayalar Taksim Pide'],
    ['visit', 'Şişli', 'experiences', 'attractions', 'Paribu Cineverse Cevahir', 'Harbiye Muhsin Ertuğrul Sahnesi'],
  ] as const)('opens %s in the correct city with the area and category in an active lookup', (topic, district, section, category, first, second) => {
    const { href, items } = safeAiPlaces(topic, district, 'en')
    const url = new URL(href, 'https://www.safeinturkiye.com')
    expect(sectionFromPath(url.pathname)).toBe(section)
    expect(discoveryCity(url.search, 'Antalya')).toBe('İstanbul')
    expect(url.searchParams.get('lookup')).toBe('1')
    expect(url.searchParams.get('q')).toBe([district, 'İstanbul', category].join(' '))
    expect([...url.searchParams.keys()].sort()).toEqual(['city', 'lookup', 'q'])
    expect(items.map(item => item.name)).toEqual([first, second])
  })

  it.each(searchLanguages)('keeps the language and matched official sources in %s', lang => {
    for (const [topic, district, hosts] of [
      ['stay', 'Taksim', ['sofitel.accor.com', 'www.marriott.com']],
      ['dining', 'Taksim', ['kizilkayalar.com.tr', 'kizilkayalar.com.tr']],
      ['visit', 'Şişli', ['istanbulcevahir.com', 'sehirtiyatrolari.ibb.istanbul']],
    ] as const) {
      const { href, items } = safeAiPlaces(topic, district, lang)
      const route = parseLocalePath(href)
      expect(route.lang).toBe(lang)
      expect(items.map(item => new URL(item.source).hostname)).toEqual(hosts)
      for (const { description, source } of items) {
        expect(source).toMatch(/^https:\/\//)
        expect(description.trim()).not.toBe('')
        expect(description).not.toMatch(/[0-9£$₺]/)
      }
    }
  })

  it('does not present a choice in the wrong district or return it as a different type of business', () => {
    expect(safeAiPlaces('visit', 'Taksim', 'tr').items).toEqual([])
    expect(safeAiPlaces('dining', 'Şişli', 'en').items).toEqual([])
    expect(safeAiPlaces('stay', 'Şişli', 'en').items).toEqual([])
  })
})
