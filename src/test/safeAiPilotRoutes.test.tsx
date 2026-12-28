import { renderToStaticMarkup } from 'react-dom/server'
import { existsSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import TravelHome from '../components/TravelHome'
import { pilotGuidePath, sectionFromPath, sectionPath } from '../lib/sectionNavigation'
import { searchPagePaths, searchPageSchema } from '../lib/searchPages'
import { searchLanguages } from '../lib/searchLocales'

it('recognizes the private route only with the pilot flag and keeps public links on guides', () => {
  expect(sectionFromPath('/safe-ai')).toBeUndefined()
  expect(sectionFromPath('/safe-ai', true)).toBe('assistant')
  expect(sectionFromPath('/safe-ai/', true)).toBe('assistant')
  expect(sectionFromPath('/safe-ai/private', true)).toBeUndefined()
  expect(sectionFromPath('/guides', true)).toBe('assistant')
  expect(sectionPath('assistant')).toBe('/guides')
  expect(sectionPath('assistant', true)).toBe('/safe-ai')
  expect(sectionPath('safety', true)).toBe('/safety')
  expect(searchPagePaths).toContain('/guides')
  expect(searchPagePaths).not.toContain('/safe-ai')
})

it('preserves public guide search and retains only a known city when switching routes', () => {
  expect(pilotGuidePath('/guides', false)).toBeUndefined()
  expect(pilotGuidePath('/safe-ai', null)).toBeUndefined()
  expect(pilotGuidePath('/safe-ai', false)).toBe('/guides')
  expect(pilotGuidePath('/safe-ai/', false, 'izmir')).toBe('/guides?city=izmir')
  expect(pilotGuidePath('/guides', true, 'bursa')).toBe('/safe-ai?city=bursa')
  expect(pilotGuidePath('/safe-ai', true)).toBe('/safe-ai')
})

const props = { cities: [], onSearch: () => {}, onCategory: () => {}, onCity: () => {}, onNavigate: () => {} }
it.skipIf(!existsSync('dist/sitemap.xml') && process.env.VITE_SAFE_AI_PILOT !== 'true')('keeps pilot fallbacks out of the sitemap and attaches noindex only to private URLs', () => {
  expect(readFileSync('dist/sitemap.xml', 'utf8')).not.toContain('/safe-ai')
  const pilot = process.env.VITE_SAFE_AI_PILOT === undefined
    ? existsSync('dist/safe-ai/index.html') : process.env.VITE_SAFE_AI_PILOT === 'true'
  const manifest = Object.keys(JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8')))
  expect(manifest.includes('src/components/SafeAiPage.tsx')).toBe(pilot)
  expect(manifest.some(path => path.startsWith('src/assets/safe-ai/'))).toBe(pilot)
  for (const lang of searchLanguages) {
    const prefix = lang === 'en' ? '' : '/' + lang
    const dir = 'dist' + prefix
    const guide = readFileSync(dir + '/guides/index.html', 'utf8')
    expect(guide).not.toContain('name="robots" content="noindex"')
    expect(guide).not.toContain('/safe-ai')
    const target = dir + '/safe-ai/index.html'
    expect(existsSync(target)).toBe(pilot)
    if (!pilot) continue
    const page = readFileSync(target, 'utf8')
    expect(page.match(/name="robots" content="noindex"/g)).toHaveLength(1)
    expect(page.match(/rel="canonical"/g)).toHaveLength(1)
    expect(page).toContain('rel="canonical" href="https://www.safeinturkiye.com' + prefix + '/guides"')
    expect(page.match(/hreflang=/g)).toHaveLength(9)
    expect(page).not.toContain('/safe-ai')
  }
})

const links = (html: string) => {
  const shortcuts = html.split('<div class="home-shortcuts">')[1].split('</div>')[0]
  return Array.from(shortcuts.matchAll(/href="([^"]+)"/g), match => match[1])
}

it.each(searchLanguages)('limits the new shortcut to the approved shell and keeps six links in %s', lang => {
  const prefix = lang === 'en' ? '' : '/' + lang
  const shared = ['/taxi', '/exchange', '/transport', '/near-me', '/safety'].map(path => prefix + path)
  const publicHome = renderToStaticMarkup(<TravelHome lang={lang} {...props}/>)
  expect(links(publicHome)).toEqual([...shared, 'tel:112'])
  expect(publicHome).not.toContain('/safe-ai')
  expect(publicHome).toContain('href="' + prefix + '/guides"')
  const ownerHome = renderToStaticMarkup(<TravelHome lang={lang} assistantMark="/Safe-AI-Marti.svg" {...props}/>)
  expect(links(ownerHome)).toEqual([prefix + '/safe-ai', ...shared])
  expect(ownerHome).toContain('src="/Safe-AI-Marti.svg"')
  expect(ownerHome).not.toContain('href="' + prefix + '/guides"')
  expect(searchPageSchema('/guides', lang)).toMatchObject({
    url: 'https://www.safeinturkiye.com' + prefix + '/guides', inLanguage: lang,
  })
})
