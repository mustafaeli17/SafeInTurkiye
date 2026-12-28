import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { guideCopy, trialCopy } from '../data/safeAiCopy'
import { safeAiPageCopy } from '../data/safeAiPageCopy'
import { pilotCopy } from '../data/safeAiPilotCopy'
import { localizePath, type SearchLanguage } from '../lib/searchLocales'
import { sectionPath } from '../lib/sectionNavigation'
import { type PilotAnswer, type PilotTopic } from '../lib/safeAiRules'
import { pilotAccess, requestPilotAnswer } from '../services/safeAiPilot'

const sections = {taxi:'taxi',transit:'transit',pharmacy:'nearme',currency:'currency',nearby:'nearme',
  dining:'food',visit:'experiences',stay:'stay',tours:'tours',discover:'city'} as const

export function DirectReply({lang,reply,city,generated=false}:{
  lang:SearchLanguage;reply:{answer:string;topic:PilotTopic|'balloons';source?:string};city:string;generated?:boolean
}) {
  const section=reply.topic==='balloons'?'experiences':sections[reply.topic]
  const copy=guideCopy[lang]
  const params=new URLSearchParams()
  if(reply.topic==='pharmacy')params.set('category','pharmacy')
  if(city)params.set('city',city)
  const href=section==='city' ? (city?'/cities/'+city:'/')
    : sectionPath(section)+(params.size?'?'+params:'')
  const label=section==='city'?safeAiPageCopy[lang].cityAction:section==='tours'?safeAiPageCopy[lang].tourAction:copy.tools[section]
  return <article className="safe-ai-answer sai-direct">
    {generated && <div className="sai-trial-note">{pilotCopy[lang].generated}</div>}
    <p dir="auto">{reply.answer}</p>
    <div className="safe-ai-actions">
      <a href={localizePath(href,lang)}>{label} <ArrowUpRight size={16} aria-hidden="true"/></a>
      {reply.source && <a href={reply.source} target="_blank" rel="noopener noreferrer">{copy.source} <ArrowUpRight size={16} aria-hidden="true"/></a>}
    </div>
  </article>
}

// Unmount on a new question, account or language. Never send text on mount.
export function SafeAiPilotReply({lang,question,city}:{lang:SearchLanguage;question:string;city:string}){
  const [state,setState]=useState<'guide'|'offer'|'pending'|'blocked'|PilotAnswer>('guide')
  const active=useRef<AbortController|null>(null)
  const sending=useRef(false)
  const copy=pilotCopy[lang]
  useEffect(()=>{
    const controller=new AbortController()
    active.current=controller
    void pilotAccess(AbortSignal.any([controller.signal,AbortSignal.timeout(9000)])).then(access=>{
      if(!controller.signal.aborted && access.canRequest)setState('offer')
    })
    return ()=>controller.abort()
  },[])
  async function send(){
    const signal=active.current?.signal
    if(!signal||signal.aborted||state!=='offer'||sending.current)return
    sending.current=true
    setState('pending')
    const result=await requestPilotAnswer(question,lang,signal)
    if(!signal.aborted)setState(result??'blocked')
  }
  if(state==='guide')return null
  if(state==='offer')return <div className="sai-trial">
    <p>{copy.consent}</p>
    <button type="button" onClick={()=>void send()}>{trialCopy[lang][1]} <ArrowUpRight size={17} aria-hidden="true"/></button>
  </div>
  if(state==='pending'||state==='blocked')return <p role="status" className="sai-trial-note">
    {state==='pending'?guideCopy[lang].loading:copy.blocked}</p>
  return <DirectReply lang={lang} reply={state} city={city} generated/>
}
