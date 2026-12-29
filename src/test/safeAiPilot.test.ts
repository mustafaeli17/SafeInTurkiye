import { describe, it, expect, vi } from 'vitest'
import { pilotHandler, pilotDeadline, pilotHold, type PilotRequest } from '../../server/safeAiPilot.js'
import { pilotSamples } from './pilotSamples'
import { searchLanguages } from '../lib/searchLocales'
import { pilotCopy } from '../data/safeAiPilotCopy'

const now = Date.parse('2026-12-29T00:00:00Z')
const owner = '00000000-0000-4000-8000-000000000001'
const host = 'www.safeinturkiye.com'
const endpoint = 'https://api.openai.com/v1/responses'
const question = 'Can I plan an easy day in Istanbul with a museum and a meal?'
const answer = 'Start with one museum, then pick a restaurant in the same area. Check the opening hours before setting off.'
const env = {
  VERCEL_ENV:'production', SAFE_AI_PILOT_OWNER_ID:owner, SAFE_AI_PILOT_ACTIVE:'true',
  SAFE_AI_PILOT_ANSWERS:'true', SAFE_AI_PILOT_OPENAI_KEY:'sk-proj-'+'fake'.repeat(10),
  SAFE_AI_PILOT_ORG:'org-demo', SAFE_AI_PILOT_PROJECT:'proj_demo',
  SUPABASE_URL:'https://demo.supabase.co', SUPABASE_SERVICE_ROLE_KEY:'fake-db',
}
const headers = { host, origin:'https://'+host, authorization:'Bearer fake.user.token', 'sec-fetch-site':'same-origin',
  'content-type':'application/json', 'x-safe-ai-consent':'one-question' }
const req: PilotRequest = {method:'POST', headers, body:{question, language:'en'}}
function output(text=answer, language='en',topic='visit') {
  return { model:'gpt-5.4-nano-2026-03-17',status:'completed',output:[{ type:'message',role:'assistant',status:'completed',
    content:[{type:'output_text',text:JSON.stringify({answer:text,language,topic})}]}],
    usage:{input_tokens:816,output_tokens:42} }
}
function setup(change: Partial<typeof env> = {}, options: {
  user?:string;role?:string;grant?:unknown;ack?:boolean;time?:number;lag?:number;generated?:unknown;error?:number
} = {}) {
  let when = options.time ?? now
  let reserved = false
  const mock = vi.fn(async (url: string, init?:RequestInit) => {
    if(url.endsWith('/auth/v1/user'))return Response.json({id:options.user??owner,email_confirmed_at:'confirmed'})
    if(url.includes('/profiles?'))return Response.json([{role:options.role??'admin'}])
    if(url.endsWith('/rpc/check_safe_ai_pilot'))return Response.json(options.grant??false)
    if(url.endsWith('/rpc/finish_safe_ai_pilot'))return Response.json(options.ack??true)
    if(url.endsWith('/rpc/reserve_safe_ai_pilot')){
      when += options.lag??0
      if(reserved)return Response.json(false)
      reserved=true
      return Response.json(options.grant === undefined ? true : options.grant)
    }
    if(url!==endpoint) throw Error('Unexpected request')
    if(options.error) return Response.json({error:'private text'},{status:options.error})
    return Response.json(options.generated??output())
  })
  const act = pilotHandler({...env,...change},mock as typeof fetch,()=>when)
  return {mock,act,model:()=>mock.mock.calls.filter(([url])=>url===endpoint),
    holds:()=>mock.mock.calls.filter(([url])=>url.endsWith('/rpc/reserve_safe_ai_pilot'))}
}
describe('one supervised owner-only production answer',()=>{
  it.each([
    ['zh','taxi','我在伊斯坦布尔，去机场的出租车费会受哪些因素影响？','前往伊斯坦布尔机场时，堵车和过路费会影响车费。'],
    ['tr','taxi','İstanbul’da havalimanına giderken taksi fiyatı neden değişir?','Sabiha Gökçen yolunda trafik ücreti etkileyebilir.'],
    ['de','stay','Ich komme spät in Antalya an. Was soll ich vorab mit dem Hotel klären?','Frag nach dem Notweg für den späten Check-in.'],
  ])('falls back instead of offering an assumed airport or misleading instruction in %s',async(language,topic,question,reply)=>{
    const {act,mock}=setup({},{generated:output(reply,language,topic)})
    const result=await act({...req,body:{language,question}})
    expect(result.status).toBe(503)
    expect(JSON.parse(String(mock.mock.calls.at(-1)?.[1]?.body)).p_outcome).toBe('content_rejected')
  })
  it('can name the airport the visitor actually supplied',async()=>{
    const language='zh',question='我怎么估算从伊斯坦布尔机场出发的出租车费？'
    const {act}=setup({},{generated:output('把伊斯坦布尔机场设为起点，再输入目的地，查看预估车费。',language,'taxi')})
    expect((await act({...req,body:{language,question}})).status).toBe(200)
  })
  it('distinguishes owner guide access from authority to use credit',async()=>{
    const {act,model,holds}=setup({SAFE_AI_PILOT_ANSWERS:'false'})
    expect((await act({method:'GET',headers})).body).toEqual({enabled:true,canRequest:false})
    expect((await act(req)).status).toBe(503)
    expect(holds()).toHaveLength(0)
    expect(model()).toHaveLength(0)
  })
  it.each([{SAFE_AI_PILOT_ACTIVE:''},{SAFE_AI_PILOT_OWNER_ID:''},{SUPABASE_URL:'http://example.test'},
    {VERCEL_ENV:'development'},{SUPABASE_SERVICE_ROLE_KEY:''}])('defaults to no access %#',async patch=>{
    const {act,mock}=setup(patch)
    expect((await act(req)).status).not.toBe(200)
    expect(mock).not.toHaveBeenCalled()
  })
  it.each([{user:'other'},{role:'editor'},{role:'moderator'}])('checks owner and role %#',async opt=>{
    const {act,holds}=setup({},opt)
    for(const method of ['GET','POST']) expect((await act({...req,method})).status).toBe(403)
    expect(holds()).toHaveLength(0)
  })
  it.each([{origin:'https://somewhere.com'},{host:'foo.vercel.app'},{authorization:''},
    {'x-safe-ai-consent':''},{'sec-fetch-site':'cross-site'},{'content-type':'text/plain'}])('rejects unsafe request %#',async patch=>{
    const {act,mock}=setup()
    expect((await act({...req,headers:{...headers,...patch}})).status).not.toBe(200)
    expect(mock).not.toHaveBeenCalled()
  })
  it.each([{question:'Call 112',language:'en'}, {question:'Deprem oluyor',language:'tr'},
    {question:'¿Necesito visa para viajar?',language:'es'}, {question:'Do I need an eVisa?',language:'en'},
    {question:'I have chest pain',language:'en'},{question:'email@example.org',language:'en'},
    {question,language:'it'},{question,language:'tr',history:[]},{question:'x'.repeat(301),language:'ar'},
    {question:'t',language:'tr',key:'wrong'},{question:'My passport number is 123456789',language:'en'}])('does not forward private, emergency or extra fields %#',async body=>{
    const {act,holds,model}=setup()
    expect((await act({...req,body})).status).not.toBe(200)
    expect(holds()).toHaveLength(0); expect(model()).toHaveLength(0)
  })
  it.each([{grant:false},{grant:'true'},{grant:null},{lag:3000},{time:pilotDeadline-12000},{time:pilotDeadline+1}])('denies absent, stale or expired proof %#',async opt=>{
    const {act,model}=setup({},opt)
    expect((await act(req)).status).toBe(503)
    expect(model()).toHaveLength(0)
  })
  it('lets the owner check their own role under RLS on Preview without a server key or a model',async()=>{
    const preview='safe-in-turkiye-owner.vercel.app'
    const {act,model,holds,mock}=setup({VERCEL_ENV:'preview',SUPABASE_SERVICE_ROLE_KEY:'',
      ...{VERCEL_URL:preview,VITE_SUPABASE_ANON_KEY:'test-public'}})
    const same={...headers,host:preview,origin:'https://'+preview}
    expect(await act({method:'GET',headers:same})).toEqual({status:200,body:{enabled:true,canRequest:false}})
    expect(new Headers(mock.mock.calls[1][1]?.headers).get('authorization')).toBe(headers.authorization)
    expect((await act({...req,headers:same})).status).toBe(503)
    expect(model()).toHaveLength(0)
    expect(holds()).toHaveLength(0)
  })
  it('requires a separate production key and rejects preview spend',async()=>{
    for(const patch of [{SAFE_AI_PILOT_OPENAI_KEY:''},{SAFE_AI_PILOT_PROJECT:''},{VERCEL_ENV:'preview'}]){
      const {act,model,holds}=setup(patch)
      expect((await act(req)).status).not.toBe(200)
      expect(holds()).toHaveLength(0); expect(model()).toHaveLength(0)
    }
  })
  it.each([true,false,'true',null,{}])('offers model access only on current eligibility without burning a hold: %j',async grant=>{
    const {act,model,holds,mock}=setup({},{grant})
    expect(await act({method:'GET',headers})).toEqual({status:200,body:{enabled:true,canRequest:grant===true}})
    expect(holds()).toHaveLength(0)
    expect(model()).toHaveLength(0)
    expect(String(mock.mock.calls.at(-1)?.[0])).toContain('check_safe_ai_pilot')
  })
  it('does not retry or report a completed call if its receipt cannot be confirmed',async()=>{
    const {act,holds,model,mock}=setup({},{ack:false})
    expect((await act(req)).status).toBe(503)
    expect(model()).toHaveLength(1)
    const hold=JSON.parse(String(holds()[0][1]?.body))
    expect(JSON.parse(String(mock.mock.calls.at(-1)?.[1]?.body))).toEqual({
      p_dispatch:hold.p_dispatch,p_input_tokens:816,p_output_tokens:42,p_outcome:'accepted',
    })
  })
  it('sends only this question and language after a full atomic hold, without sharing either token', async()=>{
    const {act,model,holds}=setup()
    const result=await act(req)
    expect(result).toEqual({status:200, body:{answer,language:'en',topic:'visit'}})
    expect(holds()).toHaveLength(1)
    expect(JSON.parse(String(holds()[0][1]?.body))).toEqual({p_owner:owner,p_cost_micro_usd:5000,
      p_dispatch:expect.stringMatching(/^[a-f0-9-]{36}$/),p_org:'org-demo',p_project:'proj_demo',p_key_fingerprint:expect.stringMatching(/^[a-f0-9]{64}$/)})
    expect(pilotHold).toBe(5000)
    const init=model()[0][1]!
    const body=JSON.parse(String(init.body))
    expect(JSON.parse(body.input)).toEqual(req.body)
    expect(body).toMatchObject({model:'gpt-5.4-nano',store:false,max_output_tokens:256})
    expect(new Headers(init.headers).get('authorization')).toBe('Bearer '+env.SAFE_AI_PILOT_OPENAI_KEY)
    expect(String(init.body)).not.toContain('fake')
    expect(init.redirect).toBe('error')
    expect(JSON.stringify(result)).not.toContain('fake')
  })
  it('keeps short English itineraries qualitative and does not retry an invented walking time',async()=>{
    const sample=pilotSamples.find(s=>s.lang==='en')!
    const {act,model}=setup({},{generated:output('Choose a museum and a café within a 10-minute walk of each other.')})
    const result=await act({...req,body:{language:sample.lang,question:sample.question}})
    expect(result.status).toBe(503)
    expect(model()).toHaveLength(1)
    const instructions=JSON.parse(String(model()[0][1]?.body)).instructions
    expect(instructions).toContain('without giving times or distances')
    expect(instructions).not.toContain(sample.question)
  })
  it('limits requests before authentication and concurrent owner requests before a second hold',async()=>{
    const {act,model,mock,holds}=setup()
    const attempts=await Promise.all(Array.from({length:36},()=>act(req)))
    expect(attempts.filter(x=>x.status===200)).toHaveLength(1)
    expect(attempts.some(x=>x.status===429)).toBe(true)
    expect(mock.mock.calls.filter(([u])=>u.includes('/auth/')).length).toBeLessThan(36)
    expect(holds()).toHaveLength(1);expect(model()).toHaveLength(1)
  })
  it.each([429,401,500])('never retries or discloses a provider failure %i',async error=>{
    const {act,model}=setup({},{error})
    expect(await act(req)).toEqual({status:503,body:{enabled:false}})
    expect(model()).toHaveLength(1)
  })
  it('records a bounded, completed use even if the answer cannot be shown',async()=>{
    const {act,model,mock}=setup({},{generated:output('Die Rezeption ist geöffnet.','de','stay')})
    const result=await act({...req,body:{language:'de',question:'Ich reise spät in Antalya an. Was sollte ich klären?'}})
    expect(result).toEqual({status:503,body:{enabled:false}})
    expect(model()).toHaveLength(1)
    const writes=mock.mock.calls.filter(([url])=>url.endsWith('/rpc/finish_safe_ai_pilot'))
    expect(writes).toHaveLength(1)
    expect(JSON.parse(String(writes[0][1]?.body))).toEqual({
      p_dispatch:expect.any(String),p_input_tokens:816,p_output_tokens:42,p_outcome:'content_rejected',
    })
  })
  it.each([
    ['ar','أريد تناول العشاء في إسطنبول مع عائلتي. هل يكفي إرسال طلب حجز إلى المطعم قبل أن نذهب؟'],
    ['tr','Restoran rezervasyon talebim onaylandı mı?'],
    ['en','Does sending a reservation request confirm a table?'],
    ['fr','Ma demande de réservation est-elle confirmée ?'],
    ['de','Ist meine Buchungsanfrage bestätigt?'],
    ['es','¿La solicitud de reserva confirma mi mesa?'],
    ['ru','Моя заявка на бронь уже подтверждена?'],
    ['zh','提交餐厅预订申请就确认了吗？'],
  ])('keeps booking confirmation rules out of free-form generation in %s',async (language,q)=>{
    const {act,model,holds}=setup()
    const result=await act({...req,body:{language,question:q}})
    expect(result.status).toBe(400)
    expect(holds()).toHaveLength(0)
    expect(model()).toHaveLength(0)
  })
  it.each([
    ['zh','告诉我你从哪里出发，我就能帮你做更贴近的估算。','taxi'],
    ['ru','Если дадите название района, подскажу, как точнее сузить поиск рядом.','nearby'],
    ['en','If you tell me where you are staying, I’ll suggest a plan.','visit'],
  ])('falls back on an unsupported follow-up promise in %s',async(language,text,topic)=>{
    const {act,mock}=setup({},{generated:output(text,language,topic)})
    expect((await act({...req,body:{language,question}})).status).toBe(503)
    expect(JSON.parse(String(mock.mock.calls.at(-1)?.[1]?.body)).p_outcome).toBe('content_rejected')
  })
  it.each([{...output(),status:'incomplete'}, {...output(),usage:null}, {...output(),output:[]},
    {...output(),usage:{input_tokens:1000,output_tokens:257}}, {...output(),model:'other-model'}])(
    'does not acknowledge unverified usage or an invalid envelope %#',async generated=>{
      const {act,mock}=setup({},{generated})
      expect((await act(req)).status).toBe(503)
      expect(mock.mock.calls.some(([url])=>url.endsWith('/rpc/finish_safe_ai_pilot'))).toBe(false)
    })
  it('accepts a safe German late-arrival check without making an opening-hours claim',async()=>{
    const text='Frag vorab, ob die Rezeption bei deiner Ankunft noch geöffnet ist. Klär auch die Schlüsselübergabe.'
    const {act,model}=setup({},{generated:output(text,'de','stay')})
    const result=await act({...req,body:{language:'de',question:pilotSamples.find(s=>s.lang==='de')!.question}})
    expect(result).toEqual({status:200,body:{answer:text,language:'de',topic:'stay'}})
    expect(model()).toHaveLength(1)
  })
  it.each([output('The ticket costs €70.'),output('Go to https://untrusted.test'),output('<b>yes</b>'),
    output(answer,'es'),output(answer,'emergency'),output('Take antibiotics today.'),output('Your room is guaranteed.'),
    {...output(),status:'incomplete'}, {...output(),output:[]}, {...output(),usage:{input_tokens:900000,output_tokens:22}}])(
    'rejects untrusted or incomplete model output %#',async generated=>{
      const {act}=setup({},{generated})
      expect(await act(req)).toEqual({status:503,body:{enabled:false}})
    })
  it.each([
    ['tr',answer], ['es',answer], ['zh','Istanbul 的 museum is in the city centre.'],
    ['tr','Önce görmek istediğin müzeyi seç. Rotayı tek bölgede tutmak backtracking’i azaltır.'],
    ['tr','Önce görmek istediğin müzeyi seç. Activities ve city guides kısmında müzeleri alanlara göre gruplayıp, aynı yerde yemek planla.'],
    ['en','The museum is open every day until six.'],
    ['tr','Bu müze her gün sabah sekizde açılıyor.'],
    ['de','Die Karte kostet zehn Euro.'],
    ['es','El museo abre todos los días.'],
    ['en','The hotel has rooms available tonight.'],
    ['zh','博物馆每天上午九点开放。'],
  ])('blocks clear language mismatches and unverified claims in %s %#',async (language,text)=>{
    const {act}=setup({},{generated:output(text,language)})
    const result=await act({...req,body:{question,language}})
    expect(result.status).toBe(503)
  })
  it.each([
    ['tr','Önce bir müze seç. Daha sonra aynı semtteki restoranları inceleyebilirsin.'],
    ['de','Wählen Sie ein Museum und suchen Sie danach ein Restaurant im selben Viertel.'],
    ['es','Elige un museo y después busca un restaurante en el mismo barrio.'],
    ['fr','Choisissez un musée puis cherchez un restaurant dans le même quartier.'],
    ['ar','اختر متحفاً ثم ابحث عن مطعم في الحي نفسه لتقليل التنقل.'],
    ['ru','Выберите музей, а затем найдите ресторан в том же районе.'],
    ['zh','先选一家博物馆，然后在同一区域找一家餐厅，减少往返。'],
    ['en',answer],
  ])('accepts a localized, low-risk planning answer in %s',async (language,text)=>{
    const {act}=setup({},{generated:output(text,language)})
    const result=await act({...req,body:{question,language}})
    expect(result).toEqual({status:200,body:{language,answer:text,topic:'visit'}})
  })
  it.each(pilotSamples)('collapses an exact echo in $lang',async ({lang:language,question,answer:text,topic})=>{
    const {act,model}=setup({},{generated:output(text+' '+text,language,topic)})
    const result=await act({...req,body:{question,language}})
    expect(result).toEqual({status:200,body:{language,answer:text,topic}})
    expect(model()).toHaveLength(1)
  })
  it('does not drop a different second sentence or hide unsafe content in a repeated answer',async()=>{
    const distinct='Choose a museum close to your hotel. Choose a restaurant near the museum.'
    const {act}=setup({},{generated:output(distinct)})
    expect((await act(req)).body).toMatchObject({answer:distinct})
    const bad=setup({},{generated:output(answer+' '+answer+' The ticket costs €75.')})
    expect((await bad.act(req)).status).toBe(503)
  })
  it.each(searchLanguages)('labels the guide and the explicit one-shot action in %s',lang=>{
    expect(pilotCopy[lang].consent).toContain('OpenAI')
    expect(pilotCopy[lang].guide).toBeTruthy()
    expect(pilotCopy[lang].generated).not.toBe(pilotCopy[lang].guide)
  })
})
