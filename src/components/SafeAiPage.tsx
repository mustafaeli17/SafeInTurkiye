import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, MapPin } from 'lucide-react'
import { safeAiPageCopy, travelTips } from '../data/safeAiPageCopy'
import { visitDetailCopy } from '../data/safeAiVisitCopy'
import { guideCopy, guideOnlyNotice, trialCopy, reviewIncomplete } from '../data/safeAiCopy'
import { askGuide } from '../services/askGuide'
import { cityDisplayName } from '../lib/cityLocale'
import { localizePath, type SearchLanguage } from '../lib/searchLocales'
import { publicCities } from '../lib/publicRoutes'
import { sectionPath } from '../lib/sectionNavigation'
import { ferrySchedule, needsCity, pageQuestion, suggestions, usesCity, type GuideTurn } from '../services/safeAiPage'
import { GuideAnswer } from './SafeAiPanel'
import { SafeAiComposer } from './SafeAiComposer'
import { DirectReply, SafeAiPilotReply } from './SafeAiPilotReply'
import { pilotBuild } from '../services/safeAiPilot'
import { visitorBuild, visitorQuestionAllowed } from '../services/safeAiVisitor'
import { pilotCopy, visitorConsent } from '../data/safeAiPilotCopy'
import { useVisitorConsent } from './useVisitorConsent'
import { practicalAnswer } from '../services/safeAiPractical'
import { SafeAiCurrency } from './SafeAiCurrency'
import { currencyFollowUp, safeAiCurrencyQuery } from '../services/safeAiCurrency'
import { helloReply, askArea } from '../data/safeAiConversation'
import { mealBudget } from '../services/safeAiMealBudget'
import { SafeAiMealBudget } from './SafeAiMealBudget'
import { SafeAiDistrictAnswer } from './SafeAiDistrictAnswer'
import { SafeAiDining } from './SafeAiDining'
import { safeDiningQuery } from '../services/safeAiDining'
import { SafeAiTaxi } from './SafeAiTaxi'
import { safeTaxiTrip } from '../services/safeTaxiPlaces'
import cityNames from '../data/citiesTr.json'
import { cityTransportText } from '../lib/cityTransportCopy'
import { pilotQuestionAllowed } from '../lib/safeAiRules'
import mark from '../assets/safe-ai/Safe-AI-Marti.svg'
import panorama from '../assets/safe-ai/bosporus.webp'
import './SafeAiPage.css'

function Brand() {
  return <bdi dir="ltr">Safe <span>AI</span></bdi>
}

export function Answer({ lang, turn }: { lang: SearchLanguage; turn: GuideTurn }) {
  const copy = safeAiPageCopy[lang]
  const { topic, city } = turn
  if (turn.district) return <SafeAiDistrictAnswer lang={lang} turn={turn}/>
  const place=publicCities.find(item=>item.slug===city)
  const sights=place && ('places' in place && Array.isArray(place.places) ? place.places : cityNames[place.name as keyof typeof cityNames]?.highlights.map(item=>item.name))
  const highlights=sights?.length?<p><bdi>{sights.slice(0,3).join(' · ')}</bdi></p>:null
  if (turn.tip && (topic==='nearby' || topic==='stay' || topic==='transit' || topic==='tours')) {
    return <DirectReply lang={lang} city={city} cafe={turn.tip==='findCafe'}
      reply={{topic,answer:travelTips[lang][turn.tip]}}/>
  }
  if (topic === 'tours' || topic === 'discover') {
    const target = topic === 'tours' ? sectionPath('tours') + '?city=' + city : '/cities/' + city
    return <>
      <p>{topic === 'tours' ? copy.toursAnswer : copy.discoverAnswer}</p>
      {topic==='discover' && highlights}
      <a className="sai-action" href={localizePath(target, lang)}>
        {topic === 'tours' ? copy.tourAction : copy.cityAction} <ArrowUpRight size={18} aria-hidden="true"/>
      </a>
    </>
  }
  if (topic==='visit' && turn.museumMeal) return <>
    <p>{copy.museumMeal}</p>
    <div className="safe-ai-actions">
      {(['experiences','food'] as const).map(section=>
        <a key={section} href={localizePath(sectionPath(section)+(city?'?city='+city:''),lang)}>
          {guideCopy[lang].tools[section]} <ArrowUpRight size={16} aria-hidden="true"/>
        </a>)}
    </div>
  </>
  if (topic === 'visit' || topic === 'dining' || topic === 'stay') {
    const section = ({ visit: 'experiences', dining: 'food', stay: 'stay' } as const)[topic]
    const details = topic === 'visit' ? turn.visitDetails : undefined
    return <>
      {details?.length ? details.map(key => <p key={key}>{visitDetailCopy[lang][key]}</p>) : <>
        <p>{copy[`${topic}Answer`]}</p>
        {topic==='visit' && highlights}
      </>}
      <a className="sai-action" href={localizePath(sectionPath(section) + (city ? '?city=' + city : ''), lang)}>
        {guideCopy[lang].tools[section]} <ArrowUpRight size={18} aria-hidden="true"/>
      </a>
    </>
  }
  if (topic === 'ferry') return <>
    <p>{copy.ferry}</p>
    <a className="sai-route" href={ferrySchedule(lang)} target="_blank" rel="noopener noreferrer">
      <div aria-hidden="true"/>
      <b dir="ltr">Eminönü → Kadıköy</b>
      <span>{copy.schedule} <ArrowUpRight size={18} aria-hidden="true"/></span>
    </a>
  </>
  if (topic === 'exchange') return <>
    <p>{copy.exchangeAnswer}</p>
    <a className="sai-action" href={localizePath(sectionPath('currency') + '?tab=bureaux&city=' + city, lang)}>
      {copy.exchangeAction} <ArrowUpRight size={18} aria-hidden="true"/>
    </a>
  </>
  if (topic === 'private') return <p>{guideCopy[lang].private}</p>
  if (topic === 'unknown') return <p>{copy.noMatch}</p>
  const localTransport=topic==='transit' && place && cityTransportText(place.name,lang,'')
  return <>{localTransport && <p>{localTransport}</p>}<GuideAnswer lang={lang} topic={topic} city={city}/></>
}

type Props = { lang: SearchLanguage; city?: string; initialQuery?: string; allowPilot?: boolean }

function TrialQuestion({ lang, turn, resolve }: {
  lang: SearchLanguage; turn: GuideTurn; resolve: (turn: GuideTurn) => void
}) {
  const [status, setStatus] = useState<'check'|'offer'|'pending'|'unknown'|'private'|'budget_blocked'|'unavailable'|'review_incomplete'>('check')
  const lifetime = useRef<AbortController | null>(null)
  const [notice, action, pending] = trialCopy[lang]
  useEffect(() => {
    const controller = new AbortController()
    lifetime.current = controller
    const { signal } = controller
    if (['localhost','127.0.0.1'].includes(location.hostname)) {
      queueMicrotask(() => {
        if (signal.aborted) return
        void fetch('/api/safe-ai', { credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
          redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]) })
          .then(res => res.ok ? res.json() : null)
          .then(data => { if (!signal.aborted) setStatus(data?.reviewable === true ? 'offer' : 'budget_blocked') })
          .catch(() => { if (!signal.aborted) setStatus('budget_blocked') })
      })
    }
    return () => controller.abort()
  }, [lang, turn])

  async function share() {
    const signal = lifetime.current?.signal
    if (!signal || signal.aborted || (status !== 'offer' && status !== 'review_incomplete')) return
    setStatus('pending')
    const topic = await askGuide(turn.text, lang, true, signal)
    if (signal.aborted) return
    if (topic === 'private' || topic === 'unknown' || topic === 'unavailable' || topic === 'budget_blocked' || topic === 'review_incomplete') setStatus(topic)
    else resolve({ ...turn, topic })
  }
  if (status === 'offer' || status === 'review_incomplete') return <div className="sai-trial">
    {status === 'review_incomplete' && <p role="status">{reviewIncomplete[lang]}</p>}
    <p>{notice}</p><button type="button" onClick={() => void share()}>{action} <ArrowUpRight size={17} aria-hidden="true"/></button>
  </div>
  if (status === 'check') return <p>{safeAiPageCopy[lang].noMatch}</p>
  return <p className="sai-trial-note">{status === 'pending' ? pending :
    status === 'budget_blocked' ? guideOnlyNotice[lang] : guideCopy[lang][status]}</p>
}

function answerOptions(current:GuideTurn | undefined, lang:SearchLanguage, allowPilot:boolean) {
  const hello=current && helloReply(current.text,lang)
  const meal=current?.text ? mealBudget(current.text) : undefined
  const practical = current?.text ? practicalAnswer(current.text,lang) : undefined
  const trip=current?.topic==='taxi'?safeTaxiTrip(current.text):null
  const numeric=current?.text && safeAiCurrencyQuery(current.text)
  const dining=current?.topic==='dining' && (current.coastFollowUp || safeDiningQuery(current.text,current.city))
  const canAsk = current && !hello && !meal && !current.outing && !numeric && !trip && !dining && !practical && !needsCity(current)
    && current.topic !== 'private' && (visitorBuild
      ? !current.visitDetails?.length && !['currency','exchange','ferry','emergency','earthquake','lostCard','booking','bookingLink',
          'departures','openingHours','availability','meter','balloons'].includes(current.topic) && visitorQuestionAllowed(current.text)
      : allowPilot && pilotBuild && pilotQuestionAllowed(current.text))
  return {hello, meal, practical, trip, numeric, dining, canAsk}
}

export default function SafeAiPage(props: Props) {
  // Keep the permission, but never mix answers from two interface languages.
  return <SafeAiConversation key={props.lang} {...props}/>
}

function SafeAiConversation({ lang, city, initialQuery = '', allowPilot = false }: Props) {
  const copy = safeAiPageCopy[lang]
  const [located, setLocated] = useState('')
  const [current, setCurrent] = useState<GuideTurn | undefined>(() =>
    initialQuery.trim() ? pageQuestion(initialQuery, city) : undefined)
  const [matched, setMatched] = useState(false)
  const [cleared, setCleared] = useState(false)
  const [shortAmount, setShortAmount] = useState('')
  const [turnNumber, setTurnNumber] = useState(0)
  const screen = useRef<HTMLDivElement>(null)
  const area = located || city || ''
  const {hello, meal, practical, trip, numeric, dining, canAsk} = answerOptions(current,lang,allowPilot)
  const session = useVisitorConsent(lang)
  const permission = visitorConsent[lang]
  const submittedHere = useRef(false)
  const localReview = import.meta.env.DEV && import.meta.env.MODE === 'safe-ai'
  const place = current?.city || area
  const name = publicCities.find(item => item.slug === place)?.name
  const cityLabel = name ? cityDisplayName(name, lang) : ''
  const background = !place || place === 'istanbul' ? panorama :
    '/photos/cities-2026/' + (place === 'gaziantep' ? 'gaziantep-v2' : place) + '-1536.webp'

  function chooseCity(slug: string) {
    setLocated(slug)
    if (current && needsCity(current)) {
      const next = { ...current, city: slug }
      setCurrent(next)
      if (submittedHere.current && visitorBuild && answerOptions(next,lang,allowPilot).canAsk) session.submit(next.text)
    }
  }

  function send(text: string) {
    const previous = submittedHere.current ? current : undefined
    const exchange = previous && numeric ? currencyFollowUp(previous.text,text) : undefined
    const lastCity = previous && usesCity(previous) ? previous.city : ''
    const next = pageQuestion(exchange || text, lastCity || area, current)
    setCleared(false)
    setShortAmount(exchange ? text : '')
    // A city-only clarification can retain the original text. Never inherit
    // automatic sharing for a query supplied by a link, even after a city pick.
    submittedHere.current = next.text === text.trim() || submittedHere.current
    if (visitorBuild) {
      const eligible = submittedHere.current && answerOptions(next,lang,allowPilot).canAsk
      session.submit(eligible ? next.text : undefined, false, !!lastCity && !!next.city && next.city!==lastCity)
    }
    setTurnNumber(n => n + 1)
    setMatched(false)
    setCurrent(next)
  }

  function clearContext() {
    session.clear()
    submittedHere.current = false
    setCurrent(undefined)
    setShortAmount('')
    setLocated('')
    setMatched(false)
    setCleared(true)
    requestAnimationFrame(()=>screen.current?.querySelector<HTMLInputElement>('.sai-composer input')?.focus())
  }

  useEffect(() => {
    if (!current) return
    const root = screen.current
    const frame = requestAnimationFrame(() => root?.scrollIntoView({block: 'start'}))
    return () => cancelAnimationFrame(frame)
  }, [current])

  useEffect(() => {
    const viewport = window.visualViewport
    const fit = () => {
      const height = viewport?.height ?? window.innerHeight
      screen.current?.toggleAttribute('data-compact', height < 540)
      if (height < 540 && screen.current?.contains(document.activeElement)) {
        screen.current.querySelector('.sai-composer')?.scrollIntoView({block:'nearest'})
      }
    }
    fit()
    viewport?.addEventListener('resize', fit)
    window.addEventListener('resize', fit)
    return () => {
      viewport?.removeEventListener('resize', fit)
      window.removeEventListener('resize', fit)
    }
  }, [])

  return <div ref={screen} lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} className={'sai' + (current ? ' sai-active' : '')}>
    <main id="safe-conversation" tabIndex={-1}>
      <section className={'sai-scene' + (place && place !== 'istanbul' ? ' sai-regional' : '')}>
        {!current && <div className="sai-landscape" aria-hidden="true"><img src={background} alt="" fetchPriority="high"/></div>}
        <div className="sai-greeting">
          <img className="sai-mark" src={mark} alt="" width="66" height="66"/>
          <h1>{!current && copy.hello + ' '}<Brand/>{!current && (lang === 'zh' ? '。' : '.')}</h1>
          {!current && <p>{copy.intro}</p>}
        </div>
      </section>
      <SafeAiComposer lang={lang} city={area} onCity={chooseCity} onSend={send}/>
      {visitorBuild && (session.mode || current) && <div className="sai-permission-bar">
        {session.mode==='allow' && <span>{permission.active}</span>}
        {session.remembering && <small>{permission.remembering}</small>}
        {current && <button type="button" onClick={clearContext}>{permission.clear}</button>}
        {session.mode==='allow' && <button type="button" onClick={session.decline}>{permission.revoke}</button>}
        {session.mode==='decline' && <button type="button" onClick={session.reconsider}>{permission.reconsider}</button>}
      </div>}
      {cleared && <p role="status" className="sai-cleared">{permission.cleared}</p>}
      <p className="sai-foot">{!canAsk && <strong>{pilotCopy[lang].guide}</strong>} <span>{copy.disclaimer}</span></p>
      <div aria-live="polite" aria-atomic="true" role="region" aria-label={copy.chatLabel}>
        {current && <div className="sai-turn">
          {current.text && <p className="sai-asked" dir="auto">{shortAmount || current.text}</p>}
          <div className="sai-response">
            <img className="sai-avatar" src={mark} alt="Safe AI" width="36" height="36"/>
            <div className="sai-answer">
              {matched && <p className="sai-trial-note">{trialCopy[lang][3]}</p>}
              {hello ? <p>{hello}</p>
              : meal ? current.district && current.topic==='dining'
                ? <SafeAiDistrictAnswer lang={lang} turn={current}><SafeAiMealBudget lang={lang} conversion={meal}/></SafeAiDistrictAnswer>
                : <><SafeAiMealBudget lang={lang} conversion={meal}/>
                  <a className="sai-action" href={localizePath(sectionPath('food')+(current.city?'?city='+current.city:''),lang)}>{guideCopy[lang].tools.food} <ArrowUpRight size={17} aria-hidden="true"/></a></>
              : numeric ? <SafeAiCurrency question={current.text} lang={lang}/>
              : trip ? <SafeAiTaxi key={turnNumber} {...trip} lang={lang}/>
              : dining ? <SafeAiDining question={current.coastFollowUp?'restaurant '+current.text:current.text} lang={lang}/>
              : practical ? <DirectReply lang={lang} reply={practical} city={practical.city || current.city}/> : needsCity(current) ? <>
                <p>{current.outing ? askArea[lang] : copy.whichCity}</p>
                <div className="sai-cities" role="group" aria-label={copy.city}>
                  {publicCities.map(item => <button type="button" key={item.slug} onClick={() => chooseCity(item.slug)}>
                    {cityDisplayName(item.name, lang)}
                  </button>)}
                </div>
              </> : <>
                {current.city && cityLabel && usesCity(current) &&
                  <strong className="sai-city"><MapPin size={16} aria-hidden="true"/>{cityLabel}</strong>}
                {localReview && current.topic === 'unknown' && current.text
                  ? <TrialQuestion key={lang + turnNumber}
                      lang={lang} turn={current} resolve={next => { setCurrent(next); setMatched(true) }}/>
                  : canAsk ? <SafeAiPilotReply key={lang + turnNumber} lang={lang} turn={current} visitor={visitorBuild ? session : undefined}>
                      <Answer lang={lang} turn={current}/>
                    </SafeAiPilotReply>
                  : <Answer lang={lang} turn={current}/>}
              </>}
            </div>
          </div>
        </div>}
      </div>
      <section className="sai-faq" aria-labelledby="sai-popular">
        <h2 id="sai-popular">{copy.faq}</h2>
        <div className="sai-grid">
          {suggestions.map(key => <button key={key} type="button" onClick={() => send(copy[key])}>
            <i aria-hidden="true" className={'sai-art sai-' + key}/>
            <ArrowUpRight size={20} aria-hidden="true"/>
            <span>{copy[key]}</span>
          </button>)}
        </div>
      </section>
    </main>
  </div>
}
