import { useState } from 'react'
import { readCurrencyQuote } from '../services/safeAiCurrency'
import { taxiEstimateCopy } from '../lib/taxiCopy'
import type { TaxiQuote } from '../services/taxiTrip'

import { copy } from '../lib/taxiQuoteFormat'
export function FareAssumptions({quote,lang}:{quote:TaxiQuote;lang:string}){
 const labels=copy[lang]??copy.en
 return <p className="text-xs leading-relaxed text-slate-600">{quote.waitMinutes?labels[0]:taxiEstimateCopy[lang][1]}</p>
}
export function MeterInfo({quote,lang}:{quote:TaxiQuote;lang:string}){
 const labels=copy[lang]??copy.en, m=quote.meter
 if(!m)return null
 const money=(x:number)=>new Intl.NumberFormat(lang,{style:'currency',currency:'TRY'}).format(x)
 return <p className="text-xs leading-relaxed">{labels[1]} {money(m.openingFare)} · {money(m.perKm)}/km · {labels[2]} {money(m.waitingFare)} · {labels[3]} {m.lastVerified.slice(0,10)}</p>
}
export function TaxiConversion({quote,lang}:{quote:TaxiQuote;lang:string}){
 const [result,setResult]=useState<{quote:TaxiQuote; text:string}>()
 const [busy,setBusy]=useState(false)
 const labels=copy[lang]??copy.en
 async function convert(to:'EUR'|'USD'){
   setBusy(true)
   try{
     const rate=await readCurrencyQuote({from:'TRY',to,amount:1},AbortSignal.timeout(8500))
     const ratio=rate.converted
     if(!ratio) throw Error()
     const money=(x:number)=>(x*ratio).toLocaleString(lang,{maximumFractionDigits:2})
     setResult({quote,text:'≈ '+money(quote.amount)+(quote.hasRange?' – '+money(quote.upper):'')+' '+to+' · '+rate.source+' · '+rate.date})
   }catch{setResult({quote,text:labels[5]})}
   finally{setBusy(false)}
 }
 return <div className="flex flex-wrap items-center gap-2 text-xs">
   {labels[4]} {(['EUR','USD'] as const).map(c=><button type="button" className="rounded-full bg-white px-3 min-h-9 border border-sky-200 text-blue-700 font-semibold" key={c} disabled={busy} onClick={()=>void convert(c)}>{c}</button>)}
   <output>{busy?'…':result?.quote===quote?result.text:''}</output>
 </div>
}
