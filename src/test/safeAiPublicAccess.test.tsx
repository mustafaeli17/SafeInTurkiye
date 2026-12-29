import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, afterEach, expect, it, vi } from 'vitest'
import SafeAiPage from '../components/SafeAiPage'
import { pilotCopy, visitorConsent, visitorNotice } from '../data/safeAiPilotCopy'
import { pilotSamples } from './pilotSamples'
import { visitorAvailable, requestVisitorAnswer } from '../services/safeAiVisitor'
import type { PilotAnswer } from '../lib/safeAiRules'

const turn = vi.hoisted(()=>{
  vi.stubEnv('VITE_SAFE_AI_PILOT','true')
  vi.stubEnv('VITE_SAFE_AI_VISITORS','true')
  return {state:'offer' as 'offer'|'blocked'|PilotAnswer}
})
vi.mock('react', async importOriginal => {
  const react = await importOriginal<typeof import('react')>()
  return { ...react, useState: (initial: unknown) => react.useState(initial === 'guide' ? turn.state : initial) }
})
afterEach(()=>{turn.state='offer';vi.unstubAllGlobals()})
afterAll(()=>vi.unstubAllEnvs())
const status={enabled:true,canRequest:true}
const sample=pilotSamples[0]
const signal=()=>new AbortController().signal

it.each(pilotSamples)('an anonymous $lang visitor can consent and see a single attributed answer',({lang,question,topic,answer})=>{
  const render=()=>renderToStaticMarkup(<SafeAiPage lang={lang} initialQuery={question}/>)
  const offer=render()
  expect(offer).not.toContain(pilotCopy[lang].consent)
  expect(offer).toContain(visitorConsent[lang].notice)
  expect(offer).toContain(visitorNotice[lang])
  expect(offer).toContain(visitorConsent[lang].allow)
  expect(offer).toContain(visitorConsent[lang].decline)
  expect(offer).not.toContain(pilotCopy[lang].generated)
  turn.state={language:lang,topic,answer}
  const generated=render()
  expect(generated).toContain(pilotCopy[lang].generated)
  expect(generated).not.toContain(pilotCopy[lang].guide)
  expect(generated).not.toContain(pilotCopy[lang].consent)
  turn.state='blocked'
  const fallback=render()
  expect(fallback).toContain(pilotCopy[lang].guide)
  expect(fallback).toContain(pilotCopy[lang].blocked)
  expect(fallback).not.toContain(pilotCopy[lang].generated)
})

it.each(pilotSamples.filter(q=>['de','fr','ru','es'].includes(q.lang)))('resolves the $lang action from a specific trip constraint even if the answer is broadly labelled visit',({lang,question,topic,answer})=>{
  const render=()=>renderToStaticMarkup(<SafeAiPage lang={lang} initialQuery={question}/>)
  turn.state={language:lang,topic,answer}
  const actual=render()
  turn.state={language:lang,topic:'visit',answer}
  expect(render()).toBe(actual)
})

it('shows verified options and the same district search with or without a generated introduction',()=>{
  const render=()=>renderToStaticMarkup(<SafeAiPage lang="en" initialQuery="Taksim hotel"/>)
  for(const state of ['offer',{language:'en',topic:'stay',answer:'Pick Taksim Square for the shops, or Gezi Park for a walk.'}] as const) {
    turn.state=state
    const html=render()
    expect(html).toContain('Sofitel Istanbul Taksim')
    expect(html).toContain('Gezi Hotel Bosphorus')
    expect(html).toContain('/hotels?city=istanbul&amp;q=Taksim')
    expect(html).not.toContain('Explore hotels in your preferred area')
    if(state!=='offer')expect(html).toContain(pilotCopy.en.generated)
  }
})
it.each([
  ['Hello','How can I help you explore Türkiye?'],
  ['I’m in my hotel and bored. What can I do?', 'Where are you staying?'],
  ['I have only ten pounds, what can I eat in Taksim?', '/restaurants?city=istanbul&amp;q=Taksim'],
  ['I’m bored at my hotel in Sisli', 'Cevahir'],
])('resolves %s from the guide, without sending to a model', (initialQuery,expected)=>{
  const html=renderToStaticMarkup(<SafeAiPage lang="en" initialQuery={initialQuery}/>)
  expect(html).toContain(expected)
  expect(html).not.toContain(visitorConsent.en.allow)
  expect(html).not.toContain(pilotCopy.en.blocked)
  if(initialQuery.includes('ten pounds')){
    expect(html).toContain('Kızılkayalar')
    expect(html).toContain('GBP')
  }
})

it.each(['Acil yardım','Deprem anında ne yapmalıyım?','112','100 dolar kaç TL eder?',
  'İstanbul’da nerede döviz bozdurabilirim?', 'İstanbul’da müzenin bilet fiyatı 30 lira mı?',
  'İstanbul’da deniz kenarında nerede yemek yiyebilirim?', 'example@example.com',
  'Antalya Havalimanı’ndan Kaleiçi’ne taksi ne kadar?', 'Eminönü Kadıköy vapur'])('keeps %s in the guide',question=>{
  const html=renderToStaticMarkup(<SafeAiPage lang="tr" initialQuery={question}/>)
  expect(html).toContain(pilotCopy.tr.guide)
  expect(html).not.toContain(pilotCopy.tr.consent)
  expect(html).not.toContain(visitorNotice.tr)
})
it('sends no question or consent on availability checks, then creates a session and posts only the approved question', async()=>{
  const {lang,question,topic,answer}=sample
  const response={language:lang,topic,answer}
  const fetcher=vi.fn(async(_url:string,options:RequestInit)=>Response.json(options.method==='POST'?response:status))
  vi.stubGlobal('fetch',fetcher)
  expect(await visitorAvailable(signal())).toBe(true)
  expect(fetcher).toHaveBeenCalledTimes(1)
  expect(await requestVisitorAnswer(question,lang,signal())).toEqual(response)
  expect(fetcher.mock.calls.map(([,init])=>init.method)).toEqual(['GET','GET','POST'])
  fetcher.mock.calls.forEach(([url,init],i)=>{
    expect(url).toBe('/api/safe-ai?visitor=1')
    expect(init).toMatchObject({credentials:'same-origin',mode:'same-origin',cache:'no-store',redirect:'error'})
    const headers=new Headers(init.headers)
    expect(headers.get('authorization')).toBeNull()
    expect(headers.get('x-safe-ai-consent')).toBe(i===0?null:'one-question')
    if(i===2){
      expect(headers.get('x-safe-ai-request-id')).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/)
      expect(JSON.parse(String(init.body))).toEqual({language:lang,question})
    }else expect(init.body).toBeUndefined()
  })
})
it.each([{}, {enabled:false,canRequest:true},{enabled:true,canRequest:false}])('cannot post without full session approval %#',async data=>{
  const fetcher=vi.fn(async()=>Response.json(data))
  vi.stubGlobal('fetch',fetcher)
  expect(await requestVisitorAnswer(sample.question,sample.lang,signal())).toBeNull()
  expect(fetcher).toHaveBeenCalledTimes(1)
})
it('does not retry or display untrusted text on malformed or failed responses',async()=>{
  for(const payload of [Response.json({error:'quota'},{status:429}),Response.json({answer:'Book now for $120',language:'en',topic:'visit'}),Response.json({...sample,language:'tr'})]){
    const fetcher=vi.fn().mockResolvedValueOnce(Response.json(status)).mockResolvedValueOnce(payload)
    vi.stubGlobal('fetch',fetcher)
    expect(await requestVisitorAnswer(sample.question,sample.lang,signal())).toBeNull()
    expect(fetcher).toHaveBeenCalledTimes(2)
  }
})
it('does not start a consent session for private, numeric or emergency questions',async()=>{
  const fetcher=vi.fn()
  vi.stubGlobal('fetch',fetcher)
  for(const q of ['Emergency help','I want to change １００ dollars','myname@example.net','كم تساوي ١٢ ليرة؟']){
    expect(await requestVisitorAnswer(q,'en',signal())).toBeNull()
  }
  expect(fetcher).not.toHaveBeenCalled()
})
it('does not send a stale question if the user leaves during the session check',async()=>{
  const controller=new AbortController()
  const fetcher=vi.fn(async()=>{controller.abort();return Response.json(status)})
  vi.stubGlobal('fetch',fetcher)
  expect(await requestVisitorAnswer(sample.question,sample.lang,controller.signal)).toBeNull()
  expect(fetcher).toHaveBeenCalledTimes(1)
})
