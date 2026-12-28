import { expect,it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import SafeAiPage from '../components/SafeAiPage'
import { DirectReply } from '../components/SafeAiPilotReply'
import { pilotCopy } from '../data/safeAiPilotCopy'
import { localTopic } from '../services/safeGuide'
import type { SearchLanguage } from '../lib/searchLocales'

const checks:[SearchLanguage,string,string,string][]=[
  ['tr','İstanbul’da sarı arabaya binmeden yol parasını nasıl tahmin ederim?', '/tr/taxi?city=istanbul','Trafik'],
  ['de','Wo in Istanbul kann ich ein Rezept für ein Medikament einlösen?', '/de/near-me?category=pharmacy&amp;city=istanbul','Rezept'],
  ['es','En Estambul, ¿qué línea me lleva de Taksim a Sultanahmet y dónde hago transbordo?', '/es/transport?city=istanbul','T1'],
  ['ar','أنا في أنطاليا، كيف أعرف كم ليرة تركية تساوي مئة يورو اليوم؟','/ar/exchange?city=antalya','100'],
  ['zh','在卡帕多奇亚，风太大时，清晨乘气球升空的行程会取消吗？','/zh/activities?city=cappadocia','气球'],
]
it.each(checks)('renders a direct guide answer with the right language and destination in %s',(lang,initialQuery,url,expected)=>{
  const html=renderToStaticMarkup(<SafeAiPage lang={lang} initialQuery={initialQuery}/>)
  expect(html).toContain(pilotCopy[lang].guide)
  expect(html).not.toContain(pilotCopy[lang].generated)
  expect(html).toContain('href="'+url+'"')
  expect(html.split('class="sai-answer"')[1]).toContain(expected)
})
it('distinguishes a yellow cab from a rental car and the Russian spelling of Taksim',()=>{
  expect(localTopic('What is the fare for a yellow cab in Istanbul?')).toBe('taxi')
  expect(localTopic('Sarı araba kiralamak ne kadar tutar?')).toBeNull()
  expect(localTopic('Как доехать от Таксима на метро?')).toBe('transit')
  expect(localTopic('Сколько стоит такси?')).toBe('taxi')
})
it('labels generated content separately and links only to a fixed local tool',()=>{
  const text='Elige un museo y después busca un restaurante en el mismo barrio.'
  const html=renderToStaticMarkup(<DirectReply lang="es" generated city="istanbul" reply={{answer:text,topic:'visit'}}/>)
  expect(html).toContain(pilotCopy.es.generated)
  expect(html).toContain(text)
  expect(html).toContain('href="/es/activities?city=istanbul"')
})
it('gives local emergencies priority over a normal tourist question',()=>{
  const html=renderToStaticMarkup(<SafeAiPage lang="tr" initialQuery="112 acil yardım, Taksim’den Sultanahmet’e nasıl gidilir?"/>)
  expect(html).toContain('href="tel:112"')
  expect(html).not.toContain('F1')
})
