// Run with Playwright available after a visitor-enabled build. Serve only local
// build files and synthetic answers. No provider, account or real cookie needed.
import { strict as assert } from 'node:assert'
import { createRequire } from 'node:module'
import { resolve, sep } from 'node:path'
const { chromium } = createRequire(import.meta.url)('playwright')
const dist = resolve('dist')
const browser = await chromium.launch({ headless:true })
try {
  const context = await browser.newContext({ viewport:{width:375,height:812}, serviceWorkers:'block' })
  const sent = []
  let enabled = true
  let beforePost
  const origin = 'https://safe-ai.test'
  const path = origin + '/tr/safe-ai'
  const q = 'İstanbul’da müze ve yemek için yolda daha az vakit geçirmek istiyorum. Nasıl planlayayım?'
  const next = 'İstanbul’da otelimin yakınında konumumu paylaşmadan nasıl kafe bulabilirim?'
  const answer = 'Önce görmek istediğin yeri seç. Sonra aynı semtte yürüyerek ulaşabileceğin bir lokanta bul.'
  await context.route('**/*',async route=>{
    const req=route.request()
    const url=new URL(req.url())
    if(url.origin!==origin)return route.abort()
    if(url.pathname==='/api/safe-ai' && url.search==='?visitor=1'){
      if(req.method()==='GET'){
        if(req.headers()['x-safe-ai-consent'] && beforePost)await beforePost()
        return route.fulfill({json:{enabled,canRequest:enabled}})
      }
      const body=req.postDataJSON()
      sent.push(body)
      return route.fulfill({json:{language:body.language,topic:'visit',answer}})
    }
    if(url.pathname.startsWith('/api/'))return route.fulfill({status:404,body:''})
    const asset=resolve(dist,req.isNavigationRequest()?'index.html':'.'+url.pathname)
    if(!asset.startsWith(dist+sep))return route.abort()
    return route.fulfill({path:asset}).catch(()=>route.abort())
  })
  const page=await context.newPage()
  page.setDefaultTimeout(4500)
  await page.clock.install()
  const button=(name,p=page)=>p.getByRole('button',{name,exact:true})
  const ask=async (text,p=page)=>{
    await p.getByRole('textbox').fill(text)
    await button('Soruyu gönder',p).click()
  }
  const see=async text=>page.getByText(text,{exact:true}).waitFor()
  const fits=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  await page.goto(path)
  await ask(q)
  await button('İzin ver ve gönder').waitFor()
  assert.deepEqual(sent,[])
  await fits()
  await button('İzin ver ve gönder').click()
  await see(answer)
  await see('OpenAI izni açık')
  await ask(next)
  await see(answer)
  assert.deepEqual(sent,[{question:q,language:'tr'},{question:next,language:'tr'}])
  await fits()
  await ask('Deprem anında ne yapmalıyım?')
  await page.locator('.sai-turn').waitFor()
  await ask('100 dolar kaç TL eder?')
  await page.locator('.sai-turn').waitFor()
  await ask('example@example.net')
  await page.locator('.sai-turn').waitFor()
  await page.goto(path+'?q='+encodeURIComponent(q))
  await see('OpenAI izni açık')
  await page.reload()
  await see('OpenAI izni açık')
  const tab=await context.newPage()
  await tab.goto(path)
  await ask(next,tab)
  await button('İzin ver ve gönder',tab).waitFor()
  await tab.close()
  assert.equal(sent.length,2,'no implicit posts after reload, URL intake or another tab')
  await ask(q)
  await see(answer)
  assert.equal(sent.length,3)
  await button('İzni kaldır').click()
  await ask(next)
  await button('OpenAI seçeneğini göster').click()
  await button('Rehberle devam et').click()
  await ask(q)
  await button('OpenAI seçeneğini göster').waitFor()
  assert.equal(sent.length,3)
  await button('OpenAI seçeneğini göster').click()
  await button('İzin ver ve gönder').click()
  await see(answer)
  assert.equal(sent.length,4)
  enabled=false
  await ask(next)
  await see('Rehber modu')
  assert.equal(sent.length,4)
  enabled=true
  await page.clock.fastForward(3600001)
  await ask(next)
  await button('İzin ver ve gönder').waitFor()
  assert.equal(sent.length,4)
  await page.setViewportSize({width:1366,height:850})
  await fits()
  // Revocation while the server is checking funding must cancel the POST.
  const started=Promise.withResolvers()
  const resume=Promise.withResolvers()
  beforePost=async()=>{started.resolve();await resume.promise}
  await button('İzin ver ve gönder').click()
  await started.promise
  await button('İzni kaldır').click()
  resume.resolve()
  await page.reload()
  await button('OpenAI seçeneğini göster').waitFor()
  await ask(next)
  await see('Rehber modu')
  assert.equal(sent.length,4)
  console.log('Passed: consent, automatic single sends, sensitive questions, reload, URL, isolated tab, revoke before POST, decline, disabled service, expiry and layout')
} finally {
  await browser.close()
}
