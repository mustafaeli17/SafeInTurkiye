import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, beforeEach, expect, it, vi } from 'vitest'
import TravelApp from '../TravelApp'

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

it('keeps the existing FAQ and emergency links until access is approved', () => {
  for (const access of [null, false]) {
    state.access = access
    const home = renderToStaticMarkup(<TravelApp/>)
    expect(home).toContain('Sık Sorulan Sorular')
    expect(home).not.toContain('/safe-ai')
    expect(home.match(/href="tel:112"/g)).toHaveLength(2)
  }
  state.access = true
  const home = renderToStaticMarkup(<TravelApp/>)
  expect(home).toContain('href="/tr/safe-ai"')
  expect(home).not.toContain('Sık Sorulan Sorular')
  expect(home.match(/href="tel:112"/g)).toHaveLength(1)
})

it('keeps a private URL inside the site shell without displaying a URL question', () => {
  state.location = '/de/safe-ai?q=private-text'
  for (const access of [null, false, true]) {
    state.access = access
    const html = renderToStaticMarkup(<TravelApp/>)
    expect(html).toContain('href="tel:112"')
    expect(html).toContain(access ? 'Safe AI' : 'Reisefragen')
    expect(html).not.toContain('private-text')
  }
})
