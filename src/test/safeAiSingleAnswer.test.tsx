import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, expect, it, vi } from 'vitest'
import SafeAiPage from '../components/SafeAiPage'
import { pilotCopy } from '../data/safeAiPilotCopy'
import { safeAiPageCopy } from '../data/safeAiPageCopy'
import { pilotSamples } from './pilotSamples'
import type { PilotAnswer } from '../lib/safeAiRules'

// The suite has no DOM. Render the real page with the pilot request at each
// lifecycle stage, without mounting effects or contacting a provider.
const pilot = vi.hoisted(() => {
  vi.stubEnv('VITE_SAFE_AI_PILOT', 'true')
  return { state: 'guide' as 'guide' | 'offer' | 'pending' | 'blocked' | PilotAnswer }
})
vi.mock('react', async importOriginal => {
  const react = await importOriginal<typeof import('react')>()
  return { ...react, useState: (initial: unknown) => react.useState(initial === 'guide' ? pilot.state : initial) }
})
afterAll(() => vi.unstubAllEnvs())

const question = 'İstanbul’da bir müze gezip sonra yemek yemek istiyorum. Yolda az zaman geçirmek için nasıl bir plan yapayım?'
const result: PilotAnswer = { language: 'tr', topic: 'visit', answer: 'Önce müzeyi seç. Sonra aynı semtte yürüyerek ulaşabileceğin bir lokanta bul.' }

it('replaces the first guide answer and its action with one attributed answer for the chosen city', () => {
  pilot.state = result
  const html = renderToStaticMarkup(<SafeAiPage lang="tr" initialQuery={question}/>)
  expect(html).toContain(result.answer)
  expect(html).toContain(pilotCopy.tr.generated)
  expect(html).toContain('href="/tr/activities?city=istanbul"')
  expect(html).not.toContain(safeAiPageCopy.tr.museumMeal)
  expect(html).not.toContain('href="/tr/restaurants?city=istanbul"')
  expect(html).not.toContain(pilotCopy.tr.guide)
  expect(html).not.toContain(pilotCopy.tr.consent)
})

it.each(['guide', 'offer', 'pending', 'blocked'] as const)('uses the right message during %s without losing the fallback', state => {
  pilot.state = state
  const html = renderToStaticMarkup(<SafeAiPage lang="tr" initialQuery={question}/>)
  expect(html.includes('yürüyerek')).toBe(state !== 'pending')
  expect(html.includes(pilotCopy.tr.consent)).toBe(state === 'offer')
  expect(html.includes(pilotCopy.tr.blocked)).toBe(state === 'blocked')
  expect(html).not.toContain(pilotCopy.tr.generated)
  if (state !== 'pending') expect(html).toContain(pilotCopy.tr.guide)
})

it('retains the official transport card source with a single pilot answer', () => {
  pilot.state = {language:'en',topic:'transit',answer:'Ask for an Istanbulkart at a ticket machine, then load some credit before boarding.'}
  const html = renderToStaticMarkup(<SafeAiPage lang="en" initialQuery="How do I get an Istanbul transport card?"/>)
  expect(html).toContain(pilot.state.answer)
  expect(html).not.toContain('Find İstanbulkart sales')
  expect(html).toContain('href="https://istanbulkart.istanbul/"')
  expect(html.match(/href="\/transport\?city=istanbul"/g)).toHaveLength(1)
})

it('keeps Arabic right-to-left and drops the stale no-match text after a valid answer', () => {
  pilot.state = {language:'ar',topic:'visit',answer:'ابدأ بزيارة المتحف ثم اختر مكانًا قريبًا لتناول الغداء.'}
  const html = renderToStaticMarkup(<SafeAiPage lang="ar" initialQuery="كيف أنظم يومي؟"/>)
  expect(html).toContain('dir="rtl"')
  expect(html).toContain(pilot.state.answer)
  expect(html).not.toContain(safeAiPageCopy.ar.noMatch)
  expect(html).not.toContain(pilotCopy.ar.guide)
})

it('never offers an external request on a protected turn', () => {
  pilot.state = 'offer'
  const html = renderToStaticMarkup(<SafeAiPage lang="tr" initialQuery="112 acil yardım"/>)
  expect(html).toContain('href="tel:112"')
  expect(html).toContain(pilotCopy.tr.guide)
  expect(html).not.toContain(pilotCopy.tr.consent)
})

it.each(pilotSamples)('offers a single opt-in answer for a typical $lang question in $city', ({lang,city,topic,question,answer})=>{
  pilot.state='offer'
  const html=renderToStaticMarkup(<SafeAiPage lang={lang} initialQuery={question}/>)
  expect(html).toContain(pilotCopy[lang].consent)
  expect(html).toContain(pilotCopy[lang].guide)
  pilot.state={language:lang,topic,answer}
  const result=renderToStaticMarkup(<SafeAiPage lang={lang} initialQuery={question}/>)
  expect(result).toContain(pilotCopy[lang].generated)
  expect(result).toContain(answer)
  expect(result).toContain('city='+city)
  expect(result).not.toContain(pilotCopy[lang].guide)
  expect(result).not.toContain(pilotCopy[lang].consent)
})

it.each([
  ['tr',question,'yürüyerek'],
  ['en','How can I fit in a museum and lunch in Istanbul?','walk'],
  ['de','Ich möchte in Istanbul ein Museum besuchen und danach essen.','Fuß'],
  ['es','Quiero visitar un museo y después comer en Estambul.','a pie'],
  ['fr','Je souhaite visiter un musée puis déjeuner à Istanbul.','à pied'],
  ['ru','Хочу посетить музей и пообедать в Стамбуле.','пешком'],
  ['ar','كيف أزور متحفاً وأتناول الغداء في إسطنبول؟','سيرًا'],
  ['zh','想在伊斯坦布尔参观博物馆，然后去吃午饭。','步行'],
] as const)('helps plan a museum and a meal in one local $0 answer', (lang,question,walk)=>{
  pilot.state='guide'
  const html=renderToStaticMarkup(<SafeAiPage lang={lang} initialQuery={question}/>)
  expect(html).toContain(walk)
  expect(html).toContain('/activities?city=istanbul')
  expect(html).toContain('/restaurants?city=istanbul')
  expect(html).not.toContain(pilotCopy[lang].generated)
})

it('preserves a specific dining search near a museum',()=>{
  pilot.state='guide'
  const html=renderToStaticMarkup(<SafeAiPage lang="tr" initialQuery="İstanbul’da müzenin yakınında restoran nerede?"/>)
  expect(html).toContain(safeAiPageCopy.tr.diningAnswer)
  expect(html).not.toContain('/activities?city=istanbul')
})
