import { expect, it } from 'vitest'
import { needsCity, pageQuestion } from '../services/safeAiPage'
import { safeAiProtocol } from '../../server/safeAiPilot'
import { safePilotText } from '../lib/safeAiRules'
import { helloReply } from '../data/safeAiConversation'
import { searchLanguages } from '../lib/searchLocales'

it.each(['Taksim Hotel Istanbul','Taksim hotel','Taksim’de oteller','Hôtels à Taksim','Hotels am Taksim','Hotel en Taksim','فندق في تقسيم','塔克西姆酒店','Отель Таксим'])('keeps the area for %s',q=>{
  const t=pageQuestion(q)
  expect(t).toMatchObject({city:'istanbul',topic:'stay',district:'Taksim'})
  expect(needsCity(t)).toBe(false)
})
it('instructs the model to answer short searches with a grounded comparison, and preserves safety',()=>{
  const question={question:'Taksim Hotel Istanbul',language:'en' as const}
  const req=JSON.parse(safeAiProtocol.prompt(question))
  expect(req.instructions).toMatch(/Gezi Park/)
  expect(JSON.parse(req.input)).toEqual(question)
  expect(req.store).toBe(false)
  expect(safePilotText('Try a side street in Taksim for a quieter stay.','en')).toBe(true)
  expect(safePilotText('Expect to pay in TRY at this hotel.','en')).toBe(false)
  expect(safePilotText('Rooms available now for 100 TRY.','en')).toBe(false)
})
it.each(['Sisli','Şişli','I am in Şişli','Şişli, Istanbul'])('takes a single location clarification for %s',q=>{
  const first=pageQuestion('I’m in my hotel and bored. What can I do?')
  expect(first).toMatchObject({topic:'visit',outing:true,city:''})
  expect(needsCity(first)).toBe(true)
  expect(pageQuestion(q,'',first)).toMatchObject({city:'istanbul',district:'Şişli',topic:'visit',outing:true})
  expect(pageQuestion('Emergency, call an ambulance!','',first).topic).toBe('emergency')
  expect(pageQuestion('My email is foo@example.com','',first).topic).toBe('private')
  expect(pageQuestion('Taksim Hotel Istanbul','',first).topic).toBe('stay')
})
it('keeps budgets, currency and other cities separate',()=>{
  expect(pageQuestion('I have only ten pounds, what can I eat in Taksim?')).toMatchObject({city:'istanbul',topic:'dining',district:'Taksim'})
  expect(pageQuestion('Hotel Taksim in Antalya').city).toBe('antalya')
  expect(pageQuestion('Taksim hotel','antalya').city).toBe('istanbul')
  expect(pageQuestion('Taksim emergency help').topic).toBe('emergency')
  expect(pageQuestion('Istanbul Airport to Taksim by taxi').topic).toBe('taxi')
})
it('uses a friendly greeting, with no tool URL or automatic context transmission',()=>{
  const words=['Hello!', 'Merhaba', 'Hallo','Bonjour','Hola','مرحبا','Привет','你好']
  searchLanguages.forEach((lang,i)=>expect(helloReply(words[i],lang)?.length).toBeGreaterThan(6))
  expect(helloReply('Hello','en')).toBe('Hello! How can I help you explore Türkiye?')
  expect(helloReply('Hello I need help','en')).toBeUndefined()
  expect(helloReply('Hello, taxis?','en')).toBeUndefined()
})
it('retains the waterfront intent only for a clear local clarification',()=>{
  const sea=pageQuestion('İstanbul’da deniz kenarında nerede yemek yiyebilirim?')
  const view=pageQuestion('Peki manzaralı?','istanbul',sea)
  expect(view).toMatchObject({topic:'dining',coastFollowUp:true,city:'istanbul'})
  expect(pageQuestion('Peki İzmir’de?','istanbul',sea).coastFollowUp).toBeUndefined()
  expect(pageQuestion('Peki manzaralı?','istanbul').coastFollowUp).toBeUndefined()
})
it('keeps safe travel verbs without admitting emergency terms or operating hours',()=>{
  expect(safePilotText('Comparez les trajets pour trouver facilement le moins de correspondances.', 'fr')).toBe(true)
  expect(safePilotText('Contact the hotel to ask about late check-in and key pickup.', 'en')).toBe(true)
  expect(safePilotText('The reception is open every night.', 'en')).toBe(false)
  expect(safePilotText('Acil durum için hemen yardım çağır.', 'tr')).toBe(false)
  expect(JSON.parse(safeAiProtocol.prompt({question:'I’m arriving late at my hotel in Antalya. What should I check before I travel?',language:'en'})).instructions).toContain('key collection')
})
it.each(['Antalya’da sabah erken uçacağım. Otelden ayrılmadan nelere dikkat etmeliyim?', 'My flight is early. What should I arrange before leaving the hotel in Antalya?'])('recognizes departure rather than arrival for %s',q=>{
  expect(pageQuestion(q)).toMatchObject({topic:'stay',tip:'earlyDeparture',city:'antalya'})
  expect(JSON.parse(safeAiProtocol.prompt({question:q, language:'tr'})).instructions).toContain('key return')
})
it('keeps the Antalya hotel action for a follow-up about a closed desk and leaves unrelated questions alone',()=>{
  const late=pageQuestion('Ich komme spät in Antalya an. Was sollte ich vor der Anreise mit dem Hotel klären?')
  const follow='Was mache ich, wenn dann niemand am Empfang ist?'
  expect(pageQuestion(follow,'antalya',late)).toMatchObject({topic:'stay',tip:'lateArrival',city:'antalya'})
  expect(JSON.parse(safeAiProtocol.prompt({question:follow,language:'de'},[{question:late.text,answer:'Frag das Hotel nach dem späten Check-in.'}])).instructions).toContain('key collection')
  expect(pageQuestion(follow).tip).toBeUndefined()
  expect(pageQuestion('Where can I eat in Istanbul?', 'antalya',late).tip).toBeUndefined()
  expect(pageQuestion('What if the front desk is empty?','antalya',late).tip).toBe('lateArrival')
})
it('keeps the district action on a direct comparison without carrying it to an unrelated place',()=>{
  const hotel=pageQuestion('Taksim Hotel Istanbul')
  expect(pageQuestion('Which side would suit me if I like browsing shops?', 'istanbul',hotel)).toMatchObject({topic:'stay',district:'Taksim'})
  expect(pageQuestion('Which side should I stay on in Izmir?', 'istanbul',hotel).district).toBeUndefined()
  expect(pageQuestion('Is there a museum nearby?', 'istanbul',hotel).district).toBeUndefined()
})
