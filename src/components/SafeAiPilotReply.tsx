import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { guideCopy, trialCopy } from '../data/safeAiCopy'
import { safeAiPageCopy } from '../data/safeAiPageCopy'
import { pilotCopy, visitorConsent, visitorNotice } from '../data/safeAiPilotCopy'
import { localizePath, type SearchLanguage } from '../lib/searchLocales'
import { sectionPath } from '../lib/sectionNavigation'
import { type PilotAnswer, type PilotTopic } from '../lib/safeAiRules'
import { pilotAccess, requestPilotAnswer } from '../services/safeAiPilot'
import { visitorAvailable } from '../services/safeAiVisitor'
import type { VisitorSession } from './useVisitorConsent'
import { ferrySchedule, type GuideTurn } from '../services/safeAiPage'
import { SafeAiDistrictAnswer } from './SafeAiDistrictAnswer'
import { reviewed } from '../data/safeAiConversation'
import { GuideSource } from './SafeAiPanel'

const tripSections = {earlyDeparture:'stay',lateArrival:'stay',findCafe:'nearby',fewTransfers:'transit',tourPickup:'tours'} as const

const sections = {taxi:'taxi',transit:'transit',pharmacy:'nearme',currency:'currency',nearby:'nearme',
  dining:'food',visit:'experiences',stay:'stay',tours:'tours',discover:'city'} as const

export function DirectReply({lang,reply,city,generated=false,guideTopic,cafe=false}:{
  lang:SearchLanguage;reply:{answer:string;topic:PilotTopic|'balloons';source?:string};city:string;generated?:boolean
  guideTopic?: GuideTurn['topic'];cafe?:boolean
}) {
  const section=reply.topic==='balloons'?'experiences':sections[reply.topic]
  const copy=guideCopy[lang]
  const params=new URLSearchParams()
  if(reply.topic==='pharmacy')params.set('category','pharmacy')
  if(cafe && reply.topic==='nearby')params.set('category','cafe')
  if(city)params.set('city',city)
  const href=section==='city' ? (city?'/cities/'+city:'/')
    : sectionPath(section)+(params.size?'?'+params:'')
  const label=section==='city'?safeAiPageCopy[lang].cityAction:section==='tours'?safeAiPageCopy[lang].tourAction:copy.tools[section]
  return <article className="safe-ai-answer sai-direct">
    {generated && <div className="sai-trial-note">{pilotCopy[lang].generated}</div>}
    <p dir="auto">{reply.answer}</p>
    <div className="safe-ai-actions">
      <a href={localizePath(href,lang)}>{label} <ArrowUpRight size={16} aria-hidden="true"/></a>
      {reply.source ? <a href={reply.source} target="_blank" rel="noopener noreferrer">{copy.source} <ArrowUpRight size={16} aria-hidden="true"/></a>
        : guideTopic && <GuideSource lang={lang} topic={guideTopic}/>}
    </div>
  </article>
}

// Unmount on a new question, account or language. Never send text on mount.
export function SafeAiPilotReply({lang,turn,children,visitor}:{lang:SearchLanguage;turn:GuideTurn;children:ReactNode;visitor?:VisitorSession}){
  const [local,setState]=useState<'guide'|'offer'|'pending'|'blocked'|PilotAnswer>('guide')
  const declined=visitor?.mode==='decline'
  const state=declined?'guide':visitor?.result ?? local
  const publicMode=!!visitor
  const skipCheck=declined||!!visitor?.result
  const active=useRef<AbortController|null>(null)
  const sending=useRef(false)
  const copy=pilotCopy[lang]
  const permission=visitorConsent[lang]
  useEffect(()=>{
    if(skipCheck)return
    const controller=new AbortController()
    active.current=controller
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(9000)])
    const check=publicMode?visitorAvailable(signal):pilotAccess(signal).then(access=>access.canRequest)
    void check.then(available=>{
      if(!signal.aborted && available)setState('offer')
    })
    return ()=>controller.abort()
  },[publicMode,skipCheck])
  async function send(){
    const signal=active.current?.signal
    if(!signal||signal.aborted||state!=='offer'||sending.current)return
    if(visitor){
      visitor.submit(turn.text, visitor.mode!=='allow')
      return
    }
    sending.current=true
    setState('pending')
    const result=await requestPilotAnswer(turn.text,lang,signal)
    if(!signal.aborted)setState(result??'blocked')
  }
  if(state==='pending')return <p role="status" className="sai-trial-note">{guideCopy[lang].loading}</p>
  if(typeof state==='object' && turn.district)return <SafeAiDistrictAnswer lang={lang} turn={turn} answer={state.answer}/>
  if(typeof state==='object')return <DirectReply lang={lang} city={turn.city} generated guideTopic={turn.topic} cafe={turn.tip==='findCafe'}
    reply={{answer:state.answer,topic:turn.tip?tripSections[turn.tip]:state.topic,source:turn.topic==='ferry'?ferrySchedule(lang):undefined}}/>
  return <>
    {state==='offer' && visitor && !visitor.mode && <div className="sai-trial sai-permission" role="group" aria-describedby="sai-share-notice">
      <p id="sai-share-notice">{permission.notice} {visitorNotice[lang]}</p>
      <div>
        <button type="button" onClick={()=>void send()}>{permission.allow} <ArrowUpRight size={17} aria-hidden="true"/></button>
        <button className="sai-guide-only" type="button" onClick={visitor.decline}>{permission.decline}</button>
      </div>
    </div>}
    <strong className="sai-mode">{copy.guide}</strong>
    {state==='review' && <p role="status" className="sai-trial-note">{reviewed[lang]}</p>}
    {children}
    {state==='blocked' && <p role="status" className="sai-trial-note">{copy.blocked}</p>}
    {state==='offer' && (!visitor || visitor.mode==='allow') && <div className="sai-trial">
      {!visitor && <p>{copy.consent}</p>}
      <button type="button" onClick={()=>void send()}>{trialCopy[lang][1]} <ArrowUpRight size={17} aria-hidden="true"/></button>
    </div>}
  </>
}
