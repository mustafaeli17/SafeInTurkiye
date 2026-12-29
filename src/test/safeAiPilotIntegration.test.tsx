import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import type { PilotRequest } from '../../server/safeAiPilot'
import { pilotHandler } from '../../server/safeAiPilot'
import { DirectReply } from '../components/SafeAiPilotReply'

const identity = vi.hoisted(()=>vi.fn())
vi.mock('../lib/supabase',()=>({supabase:{auth:{getSession:identity}}}))
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.resetModules();identity.mockReset()})

it('exercises the owner client, API authorization, generated text, fixed URL and one-time limit offline',async()=>{
  vi.resetModules()
  vi.stubEnv('VITE_SAFE_AI_PILOT','true')
  const lang='es'
  const question='¿Cómo organizar una tarde de cultura y comida en Estambul?'
  const answer='Para evitar trayectos largos, elige un museo y después busca un restaurante en el mismo barrio.'
  const owner='00000000-0000-4000-8000-000000000001'
  const host='www.safeinturkiye.com'
  const env = {
    VERCEL_ENV:'production', SAFE_AI_PILOT_OWNER_ID:owner, SAFE_AI_PILOT_ACTIVE:'true',
    SAFE_AI_PILOT_ANSWERS:'true', SAFE_AI_PILOT_OPENAI_KEY:'sk-proj-'+'fake'.repeat(10),
    SAFE_AI_PILOT_ORG:'org-demo', SAFE_AI_PILOT_PROJECT:'proj_demo',
    SUPABASE_URL:'https://demo.supabase.co', SUPABASE_SERVICE_ROLE_KEY:'fake-db',
  }
  const provider=vi.fn(async (url:string,init:RequestInit)=>{
    if(url.endsWith('/auth/v1/user'))return Response.json({id:owner,email_confirmed_at:'confirmed'})
    if(url.includes('/profiles?'))return Response.json([{role:'admin'}])
    if(url.endsWith('/rpc/check_safe_ai_pilot')||url.endsWith('/rpc/finish_safe_ai_pilot'))return Response.json(true)
    if(url.endsWith('/rpc/reserve_safe_ai_pilot'))return Response.json(true)
    expect(url).toBe('https://api.openai.com/v1/responses')
    expect(JSON.parse(JSON.parse(String(init.body)).input)).toEqual({question,language:lang})
    return Response.json({model:'gpt-5.4-nano',status:'completed',usage:{input_tokens:460,output_tokens:45},
      output:[{type:'message',role:'assistant',status:'completed',content:[{type:'output_text',
        text:JSON.stringify({answer,language:lang,topic:'visit'})}]}]})
  })
  const run=pilotHandler(env,provider as typeof fetch,()=>Date.parse('2026-12-29T00:00:00Z'))
  const browser=vi.fn(async (path:string,init:RequestInit)=>{
    expect(path).toBe('/api/safe-ai')
    expect(init).toMatchObject({redirect:'error',mode:'same-origin',cache:'no-store',credentials:'omit'})
    const request:PilotRequest={method:init.method,headers:{
      host,origin:'https://'+host,'sec-fetch-site':'same-origin',...Object.fromEntries(new Headers(init.headers)),
    },body:init.body}
    const result=await run(request)
    expect(JSON.stringify(result)).not.toContain('fake')
    return Response.json(result.body,{status:result.status})
  })
  vi.stubGlobal('fetch',browser)
  const {canUseSafeAiPilot,requestPilotAnswer}=await import('../services/safeAiPilot')
  identity.mockResolvedValue({data:{session:null}})
  expect(await canUseSafeAiPilot()).toBe(false)
  expect(browser).not.toHaveBeenCalled()
  identity.mockResolvedValue({data:{session:{access_token:'fake.test.token'}}})
  expect(await canUseSafeAiPilot()).toBe(true)
  expect(provider.mock.calls).toHaveLength(3)
  const reply=await requestPilotAnswer(question,lang,new AbortController().signal)
  expect(reply).toEqual({answer,language:lang,topic:'visit'})
  const html=renderToStaticMarkup(<DirectReply lang="es" generated city="istanbul" reply={reply!}/>)
  expect(html).toContain(answer)
  expect(html).toContain('href="/es/activities?city=istanbul"')
  expect(await requestPilotAnswer(question,lang,new AbortController().signal)).toBeNull()
  expect(provider.mock.calls.filter(([url])=>url.includes('openai.com'))).toHaveLength(1)
})

it('keeps an enabled account in guide mode when no model call is allowed',async()=>{
  vi.resetModules()
  vi.stubEnv('VITE_SAFE_AI_PILOT','true')
  identity.mockResolvedValue({data:{session:{access_token:'fake.test.token'}}})
  vi.stubGlobal('fetch',async()=>Response.json({enabled:true,canRequest:false}))
  const {canUseSafeAiPilot}=await import('../services/safeAiPilot')
  expect(await canUseSafeAiPilot()).toBe(false)
})
