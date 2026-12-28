import { readFileSync } from 'node:fs'
import type { ViteDevServer } from 'vite'
import { expect, it, vi } from 'vitest'
import { safeAiHtml } from '../../server/safeAiHtml.js'
import * as pages from '../lib/searchPages'

const template = readFileSync('index.html', 'utf8')
const origin = 'https://www.safeinturkiye.com'
const languages = ['en', 'tr', 'de', 'fr', 'es', 'ar', 'ru', 'zh']

function request(url: string, method = 'GET') {
  const use = vi.fn()
  safeAiHtml().configureServer.call({} as never, { middlewares: { use } } as unknown as ViteDevServer)
  const response = { writeHead: vi.fn(), end: vi.fn() }
  const next = vi.fn()
  use.mock.calls[0][0]({ url, method }, response, next)
  return { ...response, next }
}

it.each([
  ['/guides', '/safe-ai'],
  ['/tr/guides/?city=izmir&q=A+B%26C', '/tr/safe-ai?city=izmir&q=A+B%26C'],
  ['/ar/guides?city=istanbul', '/ar/safe-ai?city=istanbul'],
])('redirects old local bookmark %s without dropping its query', (url, target) => {
  const response = request(url)
  expect(response.writeHead).toHaveBeenCalledWith(302, expect.objectContaining({ Location: target }))
  expect(response.end).toHaveBeenCalledOnce()
  expect(response.next).not.toHaveBeenCalled()
})

it('does not redirect the guide itself, unrelated paths, or POST requests', () => {
  for (const path of ['/safe-ai', '/tr/safe-ai/', '/api/safe-ai', '/guides/other', '/xx/guides']) {
    expect(request(path).next).toHaveBeenCalledOnce()
  }
  expect(request('/guides', 'POST').next).toHaveBeenCalledOnce()
})

const server = { ssrLoadModule: async () => pages } as unknown as ViteDevServer
function render(originalUrl: string) {
  return safeAiHtml().transformIndexHtml.call({} as never, template, { path: '/index.html', filename: 'index.html', originalUrl, server })
}

it('keeps the home head intact and reuses the initial schema for later navigation', async () => {
  const html = await render('/?q=/safe-ai')
  expect(html).toContain('rel="canonical" href="' + origin + '/"')
  expect(html).toContain('id="public-page-schema"')
  expect(html).not.toContain('hreflang=')
})

it.each(languages)('localizes a single guide head before hydration in %s', async lang => {
  const path = lang === 'en' ? '/safe-ai' : '/' + lang + '/safe-ai'
  const html = await render(path + '/?q=private-query&city=bursa')
  expect(html).toContain('<html lang="' + lang + '" dir="' + (lang === 'ar' ? 'rtl' : 'ltr') + '"')
  expect(html).not.toContain('private-query')
  expect(html.match(/rel="canonical"/g)).toHaveLength(1)
  expect(html).toContain('rel="canonical" href="' + origin + path + '"')
  expect(html).toContain('property="og:url" content="' + origin + path + '"')
  expect(html.match(/hreflang=/g)).toHaveLength(9)
  expect(html).toContain('hreflang="x-default" href="' + origin + '/safe-ai"')
  for (const other of languages) {
    const prefix = other === 'en' ? '' : '/' + other
    expect(html).toContain('hreflang="' + other + '" href="' + origin + prefix + '/safe-ai"')
  }
  expect(html.match(/application\/ld\+json/g)).toHaveLength(1)
  const schema = JSON.parse(html.match(/<script id="public-page-schema" type="application\/ld\+json">(.*?)<\/script>/s)![1])
  expect(schema).toMatchObject({ '@type': 'WebPage', url: origin + path, inLanguage: lang })
  expect(html).toContain('<title>' + schema.name.replaceAll('&', '&amp;') + '</title>')
  expect(html).toContain('name="description" content="' + schema.description.replaceAll('&', '&amp;').replaceAll('"', '&quot;') + '"')
})
