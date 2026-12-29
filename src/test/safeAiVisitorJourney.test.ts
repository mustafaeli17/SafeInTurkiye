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
