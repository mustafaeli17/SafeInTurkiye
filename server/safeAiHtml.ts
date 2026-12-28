import type { Plugin } from 'vite'
import { localizePath, parseLocalePath, searchLanguages } from '../src/lib/searchLocales.js'

const guide = '/safe-ai'
const origin = 'https://www.safeinturkiye.com'
const alternates = [...searchLanguages, 'x-default'].map(lang =>
  '<link rel="alternate" hreflang="' + lang + '" href="' + origin + localizePath(guide, lang === 'x-default' ? 'en' : lang) + '">'
).join('')

function escapeHtml(text: string) {
  return text.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

export function safeAiHtml() {
  return {
    name: 'safe-ai-local-guides',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url || (req.method !== 'GET' && req.method !== 'HEAD')) return next()
        const pathname = req.url.split('?', 1)[0]
        const { path, lang } = parseLocalePath(pathname)
        if (path !== '/guides' && path !== '/guides/') return next()
        const target = localizePath(guide, lang) + req.url.slice(pathname.length)
        res.writeHead(302, { Location: target, 'Cache-Control': 'no-store' })
        res.end()
      })
    },
    async transformIndexHtml(html, context) {
      if (!context.server) return html
      const { path, lang } = parseLocalePath((context.originalUrl ?? context.path).split('?', 1)[0])
      // Reuse the initial script on client-side navigation from any preview page.
      const shell = html.replace('<script type="application/ld+json">', '<script id="public-page-schema" type="application/ld+json">')
      if (path !== guide && path !== guide + '/') return shell

      // Read the same mode-aware copy and schema as the browser and the static page builder.
      const { searchPageSchema } = await context.server.ssrLoadModule('/src/lib/searchPages.ts')
      const schema = searchPageSchema(guide, lang)
      const title = escapeHtml(schema.name)
      const description = escapeHtml(schema.description)
      return shell
        .replace(/<html lang="[^"]*">/, '<html lang="' + lang + '" dir="' + (lang === 'ar' ? 'rtl' : 'ltr') + '">')
        .replace(/<title>.*?<\/title>/, () => '<title>' + title + '</title>')
        .replace(/(<meta (?:name="description"|property="og:description"|name="twitter:description") content=")[^"]*/g, (_, tag) => tag + description)
        .replace(/(<meta (?:property="og:title"|name="twitter:title") content=")[^"]*/g, (_, tag) => tag + title)
        .replace(/(<link rel="canonical" href="|<meta property="og:url" content=")[^"]*/g, (_, tag) => tag + schema.url)
        .replace(/(<script id="public-page-schema" type="application\/ld\+json">).*?<\/script>/s,
          (_, tag) => tag + JSON.stringify(schema).replaceAll('<', '\\u003c') + '</script>')
        .replace('</head>', alternates + '</head>')
    },
  } satisfies Plugin
}
