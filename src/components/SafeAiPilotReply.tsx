import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { guideCopy, trialCopy } from '../data/safeAiCopy'
import { safeAiPageCopy } from '../data/safeAiPageCopy'
import { pilotCopy, visitorNotice } from '../data/safeAiPilotCopy'
import { localizePath, type SearchLanguage } from '../lib/searchLocales'
import { sectionPath } from '../lib/sectionNavigation'
import { type PilotAnswer, type PilotTopic } from '../lib/safeAiRules'
import { pilotAccess, requestPilotAnswer } from '../services/safeAiPilot'
import { visitorAvailable, requestVisitorAnswer } from '../services/safeAiVisitor'
import { ferrySchedule, type GuideTurn } from '../services/safeAiPage'
import { GuideSource } from './SafeAiPanel'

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
export function SafeAiPilotReply({lang,turn,children,visitor=false}:{lang:SearchLanguage;turn:GuideTurn;children:ReactNode;visitor?:boolean}){
  const [state,setState]=useState<'guide'|'offer'|'pending'|'blocked'|PilotAnswer>('guide')
  const active=useRef<AbortController|null>(null)
  const sending=useRef(false)
  const copy=pilotCopy[lang]
  useEffect(()=>{
    const controller=new AbortController()
    active.current=controller
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(9000)])
    const check=visitor?visitorAvailable(signal):pilotAccess(signal).then(access=>access.canRequest)
    void check.then(available=>{
      if(!signal.aborted && available)setState('offer')
    })
    return ()=>controller.abort()
  },[visitor])
  async function send(){
    const signal=active.current?.signal
    if(!signal||signal.aborted||state!=='offer'||sending.current)return
    sending.current=true
    setState('pending')
    const request=visitor?requestVisitorAnswer:requestPilotAnswer
    const result=await request(turn.text,lang,signal)
    if(!signal.aborted)setState(result??'blocked')
  }
  if(state==='pending')return <p role="status" className="sai-trial-note">{guideCopy[lang].loading}</p>
  if(typeof state==='object')return <DirectReply lang={lang} city={turn.city} generated guideTopic={turn.topic} cafe={turn.tip==='findCafe'}
    reply={{answer:state.answer,topic:state.topic,source:turn.topic==='ferry'?ferrySchedule(lang):undefined}}/>
  return <>
    <strong className="sai-mode">{copy.guide}</strong>
    {children}
    {state==='blocked' && <p role="status" className="sai-trial-note">{copy.blocked}</p>}
    {state==='offer' && <div className="sai-trial">
      <p>{copy.consent}{visitor && ' '+visitorNotice[lang]}</p>
      <button type="button" onClick={()=>void send()}>{trialCopy[lang][1]} <ArrowUpRight size={17} aria-hidden="true"/></button>
    </div>}
  </>
}
