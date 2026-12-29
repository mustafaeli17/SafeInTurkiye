import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeEach, expect, it, vi } from 'vitest'
import TravelApp from '../TravelApp'
import {searchPage} from '../lib/searchPages'

const state = vi.hoisted(() => {
  // Both the lazy page import and the access hook read the build flag.
  vi.stubEnv('VITE_SAFE_AI_PILOT','true')
  return { location: '/tr', access: null as null | boolean }
})
afterAll(() => { vi.unstubAllEnvs() })
vi.mock('../hooks/useSafeAiPilotAccess', async importOriginal => ({
  ...await importOriginal<typeof import('../hooks/useSafeAiPilotAccess')>(),
  useSafeAiPilotAccess: () => state.access,
}))
vi.mock('../lib/browserNavigation', async importOriginal => ({
  ...await importOriginal<typeof import('../lib/browserNavigation')>(),
  useBrowserLocation: () => state.location,
}))

beforeEach(() => {
  state.location = '/tr'
  state.access = null
})

it('gives the indexed guide a Safe AI title in the public build', () => {
  expect(searchPage('/guides', 'tr').title).toMatch(/^Safe AI · Seyahat soruları/)
})
it('shows the guide first to visitors even while signed out or restoring a session, keeping header 112', () => {
  for (const access of [null, false, true]) {
    state.access = access
    const home = renderToStaticMarkup(<TravelApp/>)
    expect(home).not.toContain('Sık Sorulan Sorular')
    const shortcuts = home.split('class="home-shortcuts">')[1].split('</div>')[0]
    expect(shortcuts).toMatch(/^<a href="\/tr\/safe-ai"/)
    expect(shortcuts.match(/href="[^"]+"/g)).toEqual([
      'href="/tr/safe-ai"','href="/tr/taxi"','href="/tr/exchange"',
      'href="/tr/transport"','href="/tr/near-me"','href="/tr/safety"',
    ])
    expect(home.match(/href="tel:112"/g)).toHaveLength(1)
  }
})

it.each(['/de/safe-ai','/de/guides'])('serves the same guide on %s and ignores questions in URLs', path => {
  state.location = path+'?q=private-text'
  for (const access of [null, false, true]) {
    state.access = access
    const html = renderToStaticMarkup(<TravelApp/>)
    expect(html).toContain('href="tel:112"')
    expect(html).toContain('Safe ')
    expect(html).not.toContain('Reisefragen')
    expect(html).not.toContain('private-text')
  }
})
