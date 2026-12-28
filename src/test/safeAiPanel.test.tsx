import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TravelFaq from '../components/TravelFaq'
import SafeAiPanel, { GuideAnswer } from '../components/SafeAiPanel'
import { getGuideRows } from '../data/travelFaqRows'
import { guideCopy } from '../data/safeAiCopy'
import { localTopic, safeTopics } from '../services/safeGuide'
import { askGuide } from '../services/askGuide'
import { searchLanguages } from '../lib/searchLocales'

describe('guide preview', () => {
  it.each(searchLanguages)('keeps the existing FAQ and search in %s', lang => {
    const html = renderToStaticMarkup(<TravelFaq lang={lang}/>)
    expect(html.match(/<details/g)).toHaveLength(19)
    expect(html).toContain('aria-pressed="false"')
    if (import.meta.env.MODE !== 'safe-ai') expect(html).not.toContain('safe-ai-panel')
  })
  it('uses the existing localized FAQ data for the Istanbul card instead of generating claims', () => {
    const row = getGuideRows('tr')[0]
    expect(row[4]).toBe('https://istanbulkart.istanbul/')
    expect(renderToStaticMarkup(<TravelFaq lang="tr"/>)).toContain(row[2])
  })
})

afterEach(() => vi.unstubAllGlobals())

it.each(searchLanguages)('renders localized answers and valid tool links in %s', lang => {
  const prefix = lang === 'en' ? '' : '/' + lang
  const render = (topic: typeof safeTopics[number]) => renderToStaticMarkup(<GuideAnswer lang={lang} topic={topic}/>)
  const panel = renderToStaticMarkup(<SafeAiPanel lang={lang}/>)
  expect(panel).toContain('Safe AI')
  expect(panel).toContain('maxLength="300"')
  expect(panel).toContain('href="tel:112"')
  if (lang === 'ar') expect(panel).toContain('dir="rtl"')
  const rows = getGuideRows(lang)
  for (const [i, topic] of safeTopics.entries()) {
    const result = render(topic)
    if (i < 19) {
      const answer = rows[i < 9 ? i : i + 1][lang === 'tr' ? 2 : 3]
      expect(result).toContain(renderToStaticMarkup(<p>{answer}</p>))
    }
    expect(result).not.toContain('undefined')
    expect(result).toContain('href="' + prefix + '/')
  }
  expect(render('emergency')).toContain('href="tel:112"')
  expect(render('earthquake')).toContain('112')
  expect(render('istanbulCard')).toContain('https://istanbulkart.istanbul/')
  expect(render('pharmacy')).toContain(prefix + '/near-me?category=pharmacy')
  expect(render('taxi')).toContain(prefix + '/taxi')
  expect(render('currency')).toContain(prefix + '/exchange')
})

it('keeps recognized, private and emergency requests local even when model use is allowed', async () => {
  const post = vi.fn()
  vi.stubGlobal('fetch', post)
  const ask = (text:string, online=true) => askGuide(text,'tr',online,new AbortController().signal)
  expect(await ask('Ambulans çağırın, 0555 555 55 55')).toBe('emergency')
  expect(await ask('İstanbulkart nasıl alabilirim?')).toBe('istanbulCard')
  expect(await ask('Mail adresim test@example.org')).toBe('private')
  expect(await ask('x'.repeat(301))).toBe('unknown')
  expect(await ask('unmatched text',false)).toBe('unknown')
  expect(post).not.toHaveBeenCalled()
})

it('only sends an explicit question and its locale, and never renders arbitrary provider text', async () => {
  const post = vi.fn()
    .mockResolvedValueOnce(Response.json({topic:'meter'}))
    .mockResolvedValueOnce(Response.json({topic:'<script>unsafe</script>'}))
    .mockResolvedValueOnce(Response.json({topic:null},{status:429}))
    .mockRejectedValueOnce(new Error('offline'))
  vi.stubGlobal('fetch',post)
  const ask = () => askGuide('Why the extra charge?','en',true,new AbortController().signal)
  expect(await ask()).toBe('meter')
  const [url, options] = post.mock.calls[0]
  expect(url).toBe('/api/safe-ai')
  expect(options.credentials).toBe('omit')
  expect(JSON.parse(options.body)).toEqual({question:'Why the extra charge?',language:'en'})
  expect(await ask()).toBe('unknown')
  expect(await ask()).toBe('unavailable')
  expect(await ask()).toBe('unavailable')
})

it('reports an incomplete Windows confirmation without automatically sending a second request', async () => {
  const post = vi.fn().mockResolvedValue(Response.json({code:'review_incomplete',topic:null},{status:503}))
  vi.stubGlobal('fetch',post)
  expect(await askGuide('Why the extra charge?', 'en', true, new AbortController().signal)).toBe('review_incomplete')
  expect(post).toHaveBeenCalledTimes(1)
})

it.each([429,503])('recognizes the local-only credit gate on %s', async status => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({code:'budget_blocked',topic:null},{status})))
  expect(await askGuide('Why the extra charge?', 'en', true, new AbortController().signal)).toBe('budget_blocked')
})

it.each(searchLanguages)('finds the suggested question when visitors type it in %s', lang => {
  expect(localTopic(guideCopy[lang].hint)).toBe('istanbulCard')
  expect(guideCopy[lang].examples.map(localTopic)).toEqual(['istanbulCard', 'pharmacy', 'taxi'])
})
