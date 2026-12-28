import { useEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, BusFront, CarTaxiFront, Compass, Hospital, LoaderCircle, Phone, X } from 'lucide-react'
import { getGuideRows } from '../data/travelFaqRows'
import { guideCopy, guideOnlyNotice, reviewIncomplete } from '../data/safeAiCopy'
import { localizePath, type SearchLanguage } from '../lib/searchLocales'
import { sectionPath } from '../lib/sectionNavigation'
import { askGuide, type GuideResult } from '../services/askGuide'
import type { SafeTopic } from '../services/safeGuide'
import './SafeAiPanel.css'

// Keep subject IDs independent of topic order. Row 9 is a retired login FAQ.
const faqIndex = {
  istanbulCard: 0, ankaraCard: 1, izmirCard: 2, antalyaCard: 3, departures: 4, meter: 5,
  currency: 6, location: 7, booking: 8, openingHours: 10, sights: 11, balloons: 12,
  availability: 13, emergency: 14, earthquake: 15, lostCard: 16, bookingLink: 17,
  accessibility: 18, offline: 19,
}
const destinations = {
  istanbulCard: 'transit', ankaraCard: 'transit', izmirCard: 'transit', antalyaCard: 'transit',
  departures: 'transit', meter: 'taxi', currency: 'currency', location: 'nearme', booking: 'food',
  openingHours: 'nearme', sights: 'experiences', balloons: 'experiences', availability: 'stay',
  emergency: 'safety', earthquake: 'safety', lostCard: 'safety', bookingLink: 'safety',
  accessibility: 'nearme', offline: 'safety', pharmacy: 'nearme', taxi: 'taxi', transit: 'transit', nearby: 'nearme',
} as const satisfies Record<SafeTopic, keyof typeof guideCopy.en.tools>
const examples = [['istanbulCard', BusFront], ['pharmacy', Hospital], ['taxi', CarTaxiFront]] as const

function EmergencyCall({ lang }: { lang: SearchLanguage }) {
  return <a className="safe-ai-call" href="tel:112"><Phone size={15} aria-hidden="true"/>
    <span>{guideCopy[lang].call} <bdi>112</bdi></span></a>
}

// Keep official links from the reviewed guide even when its prose is replaced.
export function GuideSource({ lang, topic }: { lang: SearchLanguage; topic: string }) {
  if (!Object.hasOwn(faqIndex, topic)) return null
  const source = topic === 'emergency' ? 'https://www.112.gov.tr/' : getGuideRows(lang)[faqIndex[topic as keyof typeof faqIndex]]?.[4]
  return source ? <a href={source} target="_blank" rel="noopener noreferrer">{guideCopy[lang].source} <ArrowUpRight size={15} aria-hidden="true"/></a> : null
}

export function GuideAnswer({ lang, topic, city }: { lang: SearchLanguage; topic: SafeTopic; city?: string }) {
  const copy = guideCopy[lang]
  const section = destinations[topic]
  const params = new URLSearchParams()
  if (topic === 'pharmacy') params.set('category', 'pharmacy')
  if (city && section !== 'safety') params.set('city', city)
  const target = sectionPath(section) + (params.size ? '?' + params : '')
  const direct = topic === 'pharmacy' || topic === 'taxi' || topic === 'transit' || topic === 'nearby'
  const row = direct ? undefined : getGuideRows(lang)[faqIndex[topic]]
  const urgent = topic === 'emergency' || topic === 'earthquake'
  const toolTitle = topic === 'pharmacy' ? copy.examples[1] : topic === 'taxi' ? copy.examples[2] : copy.tools[section]
  return <article className={urgent ? 'safe-ai-answer is-urgent' : 'safe-ai-answer'}>
    <h3>{row ? row[lang === 'tr' ? 0 : 1] : toolTitle}</h3>
    <p>{direct ? copy.answers[topic] : row?.[lang === 'tr' ? 2 : 3]}</p>
    <div className="safe-ai-actions">
      {urgent && <EmergencyCall lang={lang}/>}
      <a href={localizePath(target,lang)}>{copy.tools[section]} <ArrowRight size={16} aria-hidden="true"/></a>
      {row?.[4] && <GuideSource lang={lang} topic={topic}/>}
    </div>
  </article>
}

export default function SafeAiPanel({ lang }: { lang: SearchLanguage }) {
  const copy = guideCopy[lang]
  const [question, setQuestion] = useState('')
  const [result, setResult] = useState<GuideResult | 'loading' | null>(null)
  const [available, setAvailable] = useState(false)
  const [allowOpenAI, setAllowOpenAI] = useState(false)
  const active = useRef<AbortController | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!['localhost', '127.0.0.1'].includes(window.location.hostname)) return
    const controller = new AbortController()
    void fetch('/api/safe-ai', {
      credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error',
      signal: controller.signal,
    }).then(res => res.ok ? res.json() : null)
      .then(data => { if (!controller.signal.aborted) setAvailable(data?.enabled === true) })
      .catch(() => { /* The guide also works without a local API server. */ })
    return () => { controller.abort(); active.current?.abort() }
  }, [])

  function reset(value: string) {
    active.current?.abort()
    setQuestion(value)
    setResult(null)
  }

  async function submit() {
    if (!question.trim() || result === 'loading') return
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setResult('loading')
    const answer = await askGuide(question, lang, available && allowOpenAI, controller.signal)
    if (!controller.signal.aborted) setResult(answer)
  }

  return <section className="safe-ai-panel" dir={lang === 'ar' ? 'rtl' : 'ltr'} aria-labelledby="safe-ai-heading">
    <div className="safe-ai-header">
      <div className="safe-ai-brand">
        <span className="safe-ai-symbol"><Compass size={27} strokeWidth={1.8} aria-hidden="true"/></span>
        <div><h2 id="safe-ai-heading">{copy.title}</h2>
          <span className="safe-ai-mode">{copy.local}{available && allowOpenAI ? ' + OpenAI' : ''}</span>
        </div>
      </div>
      <EmergencyCall lang={lang}/>
    </div>
    <form onSubmit={event => {event.preventDefault(); void submit()}}>
      <div className="safe-ai-compose">
        <input ref={input} value={question} onChange={event => reset(event.target.value)} aria-labelledby="safe-ai-heading"
          placeholder={copy.hint} autoComplete="off" maxLength={300} dir="auto" type="text" required/>
        {question && <button className="safe-ai-clear" type="button" aria-label={clearLabel[lang]} onClick={() => {reset(''); input.current?.focus()}}>
          <X size={17} aria-hidden="true"/>
        </button>}
        <button className="safe-ai-submit" type="submit" disabled={!question.trim() || result === 'loading'}>
          <span>{copy.send}</span>{result === 'loading' ? <LoaderCircle size={18} aria-hidden="true"/> : <ArrowRight size={18} aria-hidden="true"/>}
        </button>
      </div>
      {available && <label className="safe-ai-consent">
        <input type="checkbox" checked={allowOpenAI} onChange={e => {reset(question); setAllowOpenAI(e.target.checked)}}/>
        {copy.share}
      </label>}
    </form>
    <div className="safe-ai-examples">
      {examples.map(([topic, Icon], i) => <button key={topic} type="button"
        onClick={() => {reset(copy.examples[i]); setResult(topic)}}>
        <Icon size={16} aria-hidden="true"/>{copy.examples[i]}
      </button>)}
    </div>
    <div role="status" aria-live="polite" aria-atomic="true">
      {result === 'review_incomplete' ? <p className="safe-ai-feedback">{reviewIncomplete[lang]}</p> :
      result === 'budget_blocked' ? <p className="safe-ai-feedback">{guideOnlyNotice[lang]}</p> :
      result && (result === 'loading' || result === 'private' || result === 'unavailable' || result === 'unknown'
        ? <p className="safe-ai-feedback">{copy[result]}</p> : <GuideAnswer lang={lang} topic={result}/>)}
    </div>
  </section>
}

const clearLabel: Record<SearchLanguage, string> = {
  tr: 'Soruyu temizle', en: 'Clear question', fr: 'Effacer la question', de: 'Frage löschen',
  es: 'Borrar pregunta', ar: 'مسح السؤال', ru: 'Очистить вопрос', zh: '清空问题',
}
