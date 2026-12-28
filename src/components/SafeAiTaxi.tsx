import { useEffect, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import type { SafeTaxiPoint } from '../services/safeTaxiPlaces'
import { loadTaxiTrip, type TaxiQuote } from '../services/taxiTrip'
import { FareAssumptions, MeterInfo } from './TaxiQuote'
import { fareText, routeSpan } from '../lib/taxiQuoteFormat'
import { taxiEstimateCopy, taxiIntroCopy } from '../lib/taxiCopy'
import { taxiUnavailableText } from '../lib/taxiCity'
import { guideCopy } from '../data/safeAiCopy'
import { localizePath, type SearchLanguage } from '../lib/searchLocales'
import { sectionPath } from '../lib/sectionNavigation'
import { publicCities } from '../lib/publicRoutes'
const missing:Record<SearchLanguage,string>={
 tr:'Güzergâhı doğrulayamadım. Başlangıç ve varış noktalarını taksi sayfasında seç.',
 en:'I couldn’t verify the route. Choose the pickup and destination in the taxi calculator.',
 fr:'Trajet non vérifié. Choisissez le départ et l’arrivée dans le calculateur de taxi.',
 de:'Die Strecke ließ sich nicht bestätigen. Wähle Start und Ziel im Taxirechner.',
 es:'No he podido verificar la ruta. Elige el origen y el destino en el calculador de taxi.',
 ru:'Маршрут не подтверждён. Выберите точки отправления и назначения в калькуляторе такси.',
 ar:'تعذر التحقق من المسار. اختر نقطة الانطلاق والوجهة في حاسبة أجرة التاكسي.',
 zh:'未能核实路线。请在出租车计价器中选择起点和终点。'
}
type Result={km:number[];quote:TaxiQuote|null}
export function SafeAiTaxi({origin,destination,lang}:{origin:SafeTaxiPoint;destination:SafeTaxiPoint;lang:SearchLanguage}){
 const [result,setResult]=useState<Result|'loading'|'failed'>('loading')
 const slug=publicCities.find(item=>item.name===origin.city)?.slug
 const url=localizePath(sectionPath('taxi')+(slug?'?city='+slug:''),lang)
 useEffect(()=>{
   const controller=new AbortController()
   // Only the two public reference points are used, never a question or GPS fix.
   const timer=setTimeout(()=>void loadTaxiTrip(origin,destination,'YELLOW',controller.signal)
     .then(({road,quote})=>{if(!controller.signal.aborted)setResult({km:road.distances,quote})})
     .catch(()=>{if(!controller.signal.aborted)setResult('failed')}),120)
   return ()=>{clearTimeout(timer);controller.abort()}
 },[origin,destination])
 return <article className="safe-ai-answer sai-direct">
   <strong dir="ltr">{origin.name} → {destination.name}</strong>
   {typeof result==='string'?<p role="status">{result==='loading'?guideCopy[lang].loading:missing[lang]}</p>:<>
     {result.quote?<><p>{taxiEstimateCopy[lang][0]} <strong dir="ltr">{fareText(result.quote,lang)}</strong></p>
       <FareAssumptions quote={result.quote} lang={lang}/><MeterInfo lang={lang} quote={result.quote}/>
       <a href={result.quote.sourceUrls[0]} rel="noopener noreferrer" target="_blank">{result.quote.source} ↗</a></>:<p>{taxiUnavailableText(lang)}</p>}
     <p className="sai-trial-note"><bdi dir="ltr">{routeSpan(result.km,lang)} km</bdi> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a> / OSRM</p>
   </>}
   <div className="safe-ai-actions"><a href={url} title={taxiIntroCopy[lang]}>{guideCopy[lang].tools.taxi} <ArrowUpRight size={16}/></a></div>
 </article>
}
