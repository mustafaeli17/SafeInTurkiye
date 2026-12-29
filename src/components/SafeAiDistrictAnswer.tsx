import type { ReactNode } from 'react'
import { ArrowUpRight, ArrowRight } from 'lucide-react'
import { guideCopy } from '../data/safeAiCopy'
import { hotelIntro } from '../data/safeAiConversation'
import { pilotCopy } from '../data/safeAiPilotCopy'
import type { SearchLanguage } from '../lib/searchLocales'
import type { GuideTurn } from '../services/safeAiPage'
import { safeAiPlaces } from '../services/safeAiPlaces'

const labels:Record<SearchLanguage,string>={
  en:'Guide picks',tr:'Rehber önerileri',de:'Tipps aus dem Reiseführer',es:'Sugerencias de la guía',
  fr:'Sélection du guide',ru:'Советы путеводителя',ar:'اختيارات الدليل',zh:'指南推荐',
}

// The model can write an introduction. Links, names and the basis for
// each recommendation come exclusively from the editorial catalogue.
export function SafeAiDistrictAnswer({lang,turn,answer,children}:{
  lang:SearchLanguage;turn:GuideTurn;answer?:string;children?:ReactNode
}) {
  const {district,topic}=turn
  if (turn.city!=='istanbul' || !district || !['stay','dining','visit'].includes(topic)) return null
  const category=topic==='stay'?'stay':topic==='dining'?'dining':'visit'
  const {href,items}=safeAiPlaces(category,district,lang)
  const label=guideCopy[lang].tools[category==='stay'?'stay':category==='dining'?'food':'experiences']
  return <section className="sai-places">
    {answer && <div className="sai-trial-note">{pilotCopy[lang].generated}</div>}
    {answer ? <p dir="auto">{answer}</p> : category==='stay' && district==='Taksim' && <p>{hotelIntro[lang]}</p>}
    {children}
    {items.length>0 && <>
      <div className="sai-pick-label">{labels[lang]} · <bdi>{district}</bdi></div>
      <ul>{items.map(item=><li key={item.source}>
        <a href={item.source} rel="noreferrer noopener" target="_blank">
          <bdi>{item.name}</bdi><ArrowUpRight aria-hidden="true" size={16}/>
        </a>
        <p>{item.description}</p>
      </li>)}</ul>
    </>}
    <a className="sai-places-link" href={href}>{label} · <bdi>{district}</bdi> <ArrowRight size={17} aria-hidden="true"/></a>
  </section>
}
