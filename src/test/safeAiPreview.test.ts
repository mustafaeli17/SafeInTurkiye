import { Readable } from 'node:stream'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { ViteDevServer } from 'vite'
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest'
import { safeAiPreview } from '../../server/safeAiPreview.js'
import { supervisedTrial } from '../../server/safeAiLocal.js'
import { createSafeAiBudget, reservationSchema, type TrialApproval, type CreditProof } from '../../server/safeAiBudget.js'

const enabled = { SAFE_AI_ENABLED: 'true', OPENAI_API_KEY: 'mock-key-only' }
const host = '127.0.0.1:5182'
const headers = { host, origin: 'http://' + host, 'content-type': 'application/json' }
const question = 'Could you point me in the right direction?'
const body = { language: 'en', question }
const provider = vi.fn<typeof fetch>()
beforeEach(() => { vi.stubGlobal('fetch', provider) })
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); provider.mockReset() })

type Options = {
  method?: string
  url?: string
  headers?: Record<string, string | undefined>
  remote?: string
  raw?: string[]
  data?: unknown
}
function ledger() {
  const db = new DatabaseSync(':memory:')
  db.exec(reservationSchema)
  onTestFinished(() => db.close())
  return db
}

function proof(): CreditProof {
  return {
    funding: 'business-free', billingVerified: true, autoRecharge: false, noCardCharge: true,
    renewalVerified: true, remainingMicroUsd: 1_000_000, verifiedAt: Date.now(), expiresAt: Date.now() + 86_400_000,
    model: 'gpt-5.4-nano',
    // Invented rates used only to test the numerical boundaries.
    inputMicroUsdPerMillion: 1_000_000, outputMicroUsdPerMillion: 2_000_000,
  }
}

function approved(
  credit: () => CreditProof | null = proof, limits: Partial<TrialApproval> = {}, db = ledger(), visitor = 'guest-a',
) {
  return {
    request: provider, visitor: () => visitor,
    budget: createSafeAiBudget(db, {
      userApproved: true, maxMicroUsd: 1_000_000, maxCalls: 20, dailyCalls: 20, dailyPerPerson: 20,
      expiresAt: Date.now() + 7 * 86_400_000, ...limits,
    }, credit),
  }
}

function preview(env: Record<string, string | undefined> = enabled, services: ReturnType<typeof approved> | null = approved(),
  trial?: ReturnType<typeof supervisedTrial>) {
  const plugin = safeAiPreview(env, services ?? undefined, trial)
  const use = vi.fn()
  if (typeof plugin.configureServer !== 'function') throw Error('Missing local server middleware')
  plugin.configureServer.call({} as never, { middlewares: { use } } as unknown as ViteDevServer)
  const middleware = use.mock.calls[0][0]
  return async (options: Options = {}) => {
    const chunks = options.raw ?? [JSON.stringify(options.data ?? body)]
    const req = Object.assign(Readable.from(chunks.map(part => Buffer.from(part))), {
      method: options.method ?? 'POST', url: options.url ?? '/api/safe-ai',
      headers: { ...headers, ...options.headers }, socket: { remoteAddress: options.remote ?? '127.0.0.1' },
    }) as unknown as IncomingMessage
    const responseHeaders: Record<string, string> = {}
    let payload: unknown
    const res = {
      once: vi.fn(),
      statusCode: 200,
      setHeader(name: string, value: string) { responseHeaders[name.toLowerCase()] = value },
      end(data: string) { payload = JSON.parse(data) },
    }
    const next = vi.fn()
    await middleware(req, res as unknown as ServerResponse, next)
    return { status: res.statusCode, payload, headers: responseHeaders, forwarded: next.mock.calls.length }
  }
}

function answer(text: string) {
  return { status: 'completed', output: [
    { type: 'message', role: 'assistant', status: 'completed', content: [{ type: 'output_text', text }] },
  ] }
}

const reviewHeaders = {
  host: '127.0.0.1:5187', origin: 'http://127.0.0.1:5187', 'sec-fetch-site': 'same-origin',
  'x-safe-ai-consent': 'one-question',
}
const sampleApproval = () => ({
  key: 'sk-proj-' + 'test'.repeat(10), checkedAt: Date.now(), noRecharge: true,
  noPaymentPlan: true, remainingCents: 2, onlyBusinessGrant: true,
})
function localTrial(review: Parameters<typeof supervisedTrial>[1] = async () => sampleApproval()) {
  const dir = mkdtempSync(join(tmpdir(), 'safe-ai-local-'))
  const file = join(dir, 'test.sqlite')
  const open = () => new DatabaseSync(file)
  const db = open()
  db.exec(reservationSchema)
  db.exec('CREATE TABLE trial(id, organization, project, start, "end", grantEnd, balance, replies, inputs, outputs)')
  db.prepare('INSERT INTO trial VALUES(1,?,?,?,?,?,2,0,0,0)').run('org-demo','proj_demo',Date.now()-1,Date.now()+900000,Date.now()+960000)
  onTestFinished(() => { db.close(); unlinkSync(file); rmdirSync(dir) })
  const create = () => preview({}, null, supervisedTrial(open, review, provider))
  const call = create()
  return { db, call, create, ask: () => call({headers:reviewHeaders}) }
}

it('holds exactly one anonymous reservation per request, enforces five across restarts and pins the project', async () => {
  const { db, create, ask } = localTrial()
  provider.mockImplementation(async () => Response.json({...answer('{"topic":"taxi"}'), usage:{input_tokens:400,output_tokens:8}}))
  for (let i=0; i<5; i++) expect((await ask()).payload).toEqual({topic:'taxi'})
  expect((await create()({headers:reviewHeaders})).status).toBe(503)
  expect(provider).toHaveBeenCalledTimes(5)
  for (const [url,init] of provider.mock.calls) {
    expect(url).toBe('https://api.openai.com/v1/responses')
    const h = new Headers(init?.headers)
    expect(h.get('OpenAI-Organization')).toBe('org-demo')
    expect(h.get('OpenAI-Project')).toBe('proj_demo')
    expect(init?.redirect).toBe('error')
    const payload = JSON.parse(String(init?.body))
    expect(payload.store).toBe(false)
    expect(JSON.parse(payload.input)).toEqual(body)
  }
  expect(db.prepare('SELECT sum(micro_usd) AS total FROM safe_ai_reservations').get()).toMatchObject({total:10740})
  expect(db.prepare('SELECT replies,inputs,outputs FROM trial').get()).toMatchObject({replies:5,inputs:2000,outputs:40})
})

it.each([{remainingCents:0}, {remainingCents:3}, {noRecharge:false}, {checkedAt:1}, {noPaymentPlan:false},
  {onlyBusinessGrant:false}, {key:'wrong'}, {checkedAt:Number.MAX_SAFE_INTEGER}])(
  'refuses a failed operator verification %#', async patch => {
    const { ask } = localTrial(async () => ({...sampleApproval(), ...patch}))
    expect((await ask()).status).toBe(503)
    expect(provider).not.toHaveBeenCalled()
  },
)

it('never opens the approval dialog for GET, missing consent, early cancellation, known topics, or personal data', async () => {
  const review = vi.fn(async () => null)
  const { call, ask, db } = localTrial(review)
  expect((await call({method:'GET',headers:reviewHeaders})).payload).toEqual({enabled:false, reviewable:true})
  for (const headers of [{...reviewHeaders,'x-safe-ai-consent':undefined},{...reviewHeaders,'sec-fetch-site':'cross-site'}]) {
    expect((await call({headers})).status).toBe(403)
  }
  for (const value of ['Taksi ücreti', '112', 'I need an ambulance!', 'test@example.org', sampleApproval().key]) {
    await call({ headers:reviewHeaders, data:{...body,question:value} })
  }
  expect(review).not.toHaveBeenCalled()
  expect((await ask()).status).toBe(503)
  expect(review).toHaveBeenCalledTimes(1)
  db.exec('UPDATE trial SET "end"=0')
  expect((await ask()).status).toBe(503)
  expect(review).toHaveBeenCalledTimes(1)
  expect(provider).not.toHaveBeenCalled()
})

it('distinguishes a missing or dismissed Windows dialog from a spending block without reserving credit', async () => {
  const { ask, call, db } = localTrial(async () => null)
  expect((await ask()).payload).toEqual({topic:null, code:'review_incomplete'})
  expect(provider).not.toHaveBeenCalled()
  expect(db.prepare('SELECT COUNT(*) AS n FROM safe_ai_reservations').get()).toMatchObject({ n: 0 })
  expect((await call({method:'GET',headers:reviewHeaders})).payload).toEqual({enabled:false, reviewable:true})
})

it('halts the whole supervised trial on exhausted credit, without retry or revealing account details', async () => {
  const {ask, create} = localTrial()
  provider.mockResolvedValueOnce(Response.json({error:{code:'credit_balance_exhausted'}},{status:429}))
  expect((await ask()).payload).toEqual({topic:null, code:'budget_blocked'})
  expect((await create()({headers:reviewHeaders})).status).toBe(503)
  expect(provider).toHaveBeenCalledTimes(1)
})

it('only one concurrent question reaches the native dialog and the provider', async () => {
  const review = vi.fn(async () => sampleApproval())
  const {ask} = localTrial(review)
  provider.mockResolvedValueOnce(Response.json(answer('{"topic":"pharmacy"}')))
  const results = await Promise.all([ask(),ask()])
  expect(results.map(x => x.status).sort()).toEqual([200,503])
  expect(review).toHaveBeenCalledTimes(1)
  expect(provider).toHaveBeenCalledTimes(1)
})

it('cannot spend or advertise online access with environment flags alone', async () => {
  const call = preview(enabled, null)
  expect((await call({ method: 'GET' })).payload).toEqual({ enabled: false })
  expect(await call()).toMatchObject({ status: 503, payload: { topic: null, code: 'budget_blocked' } })
  expect((await call({ data: { ...body, question: 'I need an ambulance!' } })).payload).toEqual({ topic: 'emergency' })
  expect(provider).not.toHaveBeenCalled()
})

it('only handles its own development endpoint and never reports credentials', async () => {
  const call = preview()
  expect((await call({ url: '/api/assistant' })).forwarded).toBe(1)
  expect((await call({ url: '/api/safe-ai-more' })).forwarded).toBe(1)
  const status = await call({ method: 'GET', headers: { origin: undefined } })
  expect(status.payload).toEqual({ enabled: true })
  expect(status.headers['cache-control']).toContain('no-store')
  expect(provider).not.toHaveBeenCalled()
})

it.each([{}, { OPENAI_API_KEY: 'mock' }, { ...enabled, SAFE_AI_ENABLED: 'false' }, { ...enabled, OPENAI_API_KEY: '  ' }])(
  'requires an explicit switch and a key', async env => {
    const call = preview(env)
    expect((await call({ method: 'GET' })).payload).toEqual({ enabled: false })
    expect((await call()).status).toBe(503)
    expect(provider).not.toHaveBeenCalled()
  },
)

it.each<Options>([
  { headers: { origin: undefined } }, { headers: { origin: 'null' } },
  { headers: { host: 'evil.example', origin: 'http://evil.example' } },
  { headers: { origin: 'http://localhost:5182' } }, { headers: { origin: 'http://127.0.0.1:9999' } },
  { headers: { origin: 'https://127.0.0.1:5182' } },
  { headers: { host: 'localhost.attacker.test', origin: 'http://localhost.attacker.test' } },
  { remote: '192.0.2.1' }, { method: 'GET', remote: '192.0.2.1' },
])('blocks non-local and mismatched requests %#', async options => {
  expect((await preview()(options)).status).toBe(403)
  expect(provider).not.toHaveBeenCalled()
})

it.each<Options>([
  { method: 'PUT' }, { headers: { 'content-type': 'text/plain' } },
  { raw: ['bad json'] }, { raw: [' '.repeat(4000), ' '.repeat(4000), JSON.stringify(body)] },
  { data: { ...body, question: 'a'.repeat(301) } }, { data: { ...body, question: ' ' } },
  { data: { ...body, question: 1 } }, { data: { ...body, language: 'nl' } },
  { data: { ...body, position: 'fake' } }, { data: { ...body, question: 'sample@example.org' } },
])('rejects invalid or private input %# before classification', async options => {
  const result = await preview()(options)
  expect(result.status).toBeGreaterThanOrEqual(400)
  expect(result.status).toBeLessThan(500)
  expect(provider).not.toHaveBeenCalled()
})

it('answers clear and urgent questions locally without spending any quota', async () => {
  const call = preview()
  for (let i = 0; i < 6; i++) {
    expect((await call({ data: { ...body, question: 'I need an ambulance!' } })).payload).toEqual({ topic: 'emergency' })
  }
  expect((await call({ data: { ...body, question: 'How do I get an Istanbulkart?' } })).payload).toEqual({ topic: 'istanbulCard' })
  expect(provider).not.toHaveBeenCalled()
})

it('requests a bounded private classification and only returns an approved topic', async () => {
  provider.mockResolvedValueOnce(Response.json(answer('{"topic":"taxi"}')))
  const result = await preview()({
    headers: { host: 'localhost:3000', origin: 'http://localhost:3000', 'content-type': 'application/json; charset=utf-8' },
    remote: '::1', raw: ['{"language":"en",', '"question":"' + question + '"}'],
  })
  expect(result.status).toBe(200)
  expect(result.payload).toEqual({ topic: 'taxi' })
  expect(result.headers['cache-control']).toContain('no-store')
  const [url, init] = provider.mock.calls[0]
  expect(url).toBe('https://api.openai.com/v1/responses')
  expect(init?.signal).toBeInstanceOf(AbortSignal)
  const request = JSON.parse(String(init?.body))
  expect(request).toMatchObject({
    model: 'gpt-5.4-nano', store: false, reasoning: { effort: 'none' },
    text: { format: { type: 'json_schema', strict: true, schema: {
      additionalProperties: false, required: ['topic'], properties: {
        topic: { enum: expect.arrayContaining(['taxi', 'emergency', 'unknown']) },
      },
    } } },
  })
  expect(request.max_output_tokens).toBeGreaterThan(0)
  expect(request.max_output_tokens).toBeLessThanOrEqual(100)
  expect(JSON.parse(request.input)).toEqual(body)
})

const refused = { type: 'refusal', refusal: 'private refusal text' }
it.each([
  answer('{"topic":"unknown"}'), answer('{"topic":"invented"}'), answer('{"topic":"taxi","text":"untrusted"}'),
  answer('not JSON'), { ...answer('{"topic":"taxi"}'), status: 'incomplete' },
  { ...answer('{"topic":"taxi"}'), error: { code: 'blocked' } },
  { ...answer('{"topic":"taxi"}'), incomplete_details: { reason: 'content_filter' } },
  { status: 'completed', output: [{ ...answer('').output[0], content: [refused] }] },
  { status: 'completed', output: [{ ...answer('').output[0], content: [refused, ...answer('{"topic":"taxi"}').output[0].content] }] },
])('drops incomplete, refused or malformed classifications %#', async response => {
  provider.mockResolvedValueOnce(Response.json(response))
  expect((await preview()()).payload).toEqual({ topic: null })
  expect(provider).toHaveBeenCalledTimes(1)
})

it('does not retry or expose provider errors and timeouts', async () => {
  provider.mockRejectedValueOnce(new DOMException('secret detail', 'TimeoutError'))
    .mockResolvedValueOnce(new Response('secret detail', { status: 429 }))
  const call = preview()
  for (let i = 0; i < 2; i++) {
    const result = await call()
    expect(result.status).toBe(503)
    expect(result.payload).toEqual({ topic: null })
  }
  expect(provider).toHaveBeenCalledTimes(2)
})

it('reserves the rolling minute and per-server budgets before concurrent failed requests', async () => {
  let now = 0
  vi.spyOn(Date, 'now').mockImplementation(() => now)
  provider.mockRejectedValue(new Error('unavailable'))
  const call = preview()
  for (let minute = 0; minute < 4; minute++) {
    const results = await Promise.all(Array.from({ length: 7 }, () => call()))
    expect(results.filter(result => result.status === 429)).toHaveLength(2)
    now += 60_000
  }
  expect((await call()).status).toBe(429)
  expect(provider).toHaveBeenCalledTimes(20)
})

it.each<Partial<CreditProof>>([
  { remainingMicroUsd: 0 }, { remainingMicroUsd: NaN }, { remainingMicroUsd: undefined },
  { verifiedAt: 0 }, { expiresAt: 0 }, { expiresAt: undefined }, { renewalVerified: false },
  { billingVerified: false }, { noCardCharge: false }, { autoRecharge: true }, { autoRecharge: undefined },
  { funding: undefined }, { model: undefined }, { inputMicroUsdPerMillion: undefined }, { outputMicroUsdPerMillion: 0 },
])('does not send questions with missing or unsafe credit proof %#', async overrides => {
  const call = preview(enabled, approved(() => ({ ...proof(), ...overrides })))
  expect((await call({ method: 'GET' })).payload).toEqual({ enabled: false })
  expect(await call()).toMatchObject({ status: 503, payload: { topic: null, code: 'budget_blocked' } })
  expect(provider).not.toHaveBeenCalled()
})

it.each<Partial<TrialApproval>>([
  { userApproved: false }, { maxCalls: 0 }, { maxMicroUsd: undefined }, { dailyCalls: -1 },
  { dailyPerPerson: 0 }, { expiresAt: 0 }, { maxMicroUsd: 10_399 },
])('denies unapproved, incomplete or insufficient quotas %#', async limits => {
  const call = preview(enabled, approved(proof, limits))
  expect((await call()).payload).toEqual({ topic: null, code: 'budget_blocked' })
  expect(provider).not.toHaveBeenCalled()
})

it('rechecks funding on POST and does not rely on an earlier healthy status', async () => {
  const lookup = vi.fn<() => CreditProof | null>().mockReturnValueOnce(proof())
    .mockReturnValueOnce(null).mockImplementationOnce(() => { throw Error('private') })
    .mockReturnValueOnce({ ...proof(), expiresAt: Date.now() + 7_000 })
  const call = preview(enabled, approved(lookup))
  expect((await call({ method: 'GET' })).payload).toEqual({ enabled: true })
  for (let n = 0; n < 3; n++) expect((await call()).status).toBe(503)
  expect(provider).not.toHaveBeenCalled()
})

it('reserves the full worst case plus 25% in one transaction, even if a concurrent call times out', async () => {
  // 8192*1 + 64*2 = 8320, plus 25% = 10400 micro USD. Only one reservation fits.
  const db = ledger()
  const limits = { maxMicroUsd: 20_799 }
  const call = preview(enabled, approved(proof, limits, db))
  provider.mockRejectedValue(new Error('timeout'))
  const results = await Promise.all([call(), call(), call()])
  expect(results.map(x => x.status).sort()).toEqual([429, 429, 503])
  const reopened = preview(enabled, approved(proof, limits, db))
  expect((await reopened({ method: 'GET' })).payload).toEqual({ enabled: false })
  expect(await reopened()).toMatchObject({ status: 429, payload: { topic: null, code: 'budget_blocked' } })
  expect(provider).toHaveBeenCalledTimes(1)
})

it('blocks stale balance reuse across users and keeps local questions available', async () => {
  const db = ledger()
  const credit = () => ({ ...proof(), remainingMicroUsd: 10_400 })
  const first = preview(enabled, approved(credit, {}, db))
  const second = preview(enabled, approved(credit, {}, db, 'guest-b'))
  provider.mockResolvedValueOnce(Response.json(answer('{"topic":"taxi"}')))
  expect((await first()).payload).toEqual({ topic: 'taxi' })
  expect((await second()).status).toBe(429)
  expect((await second({ data: { ...body, question: 'I need an ambulance!' } })).payload).toEqual({ topic: 'emergency' })
  expect(provider).toHaveBeenCalledTimes(1)
})

it('enforces per-visitor and site daily caps without resetting the approved trial', async () => {
  let now = Date.UTC(2026, 11, 27, 12)
  vi.spyOn(Date, 'now').mockImplementation(() => now)
  const db = ledger()
  const limits = { dailyPerPerson: 1, dailyCalls: 2, maxCalls: 3 }
  const [a, b, c] = ['guest-a', 'guest-b', 'guest-c'].map(id => preview(enabled, approved(proof, limits, db, id)))
  provider.mockImplementation(async () => Response.json(answer('{"topic":"taxi"}')))
  expect((await a()).status).toBe(200)
  now += 60_000
  expect((await a()).status).toBe(429)
  expect((await b()).status).toBe(200)
  expect((await c()).status).toBe(429)
  now += 86_400_000
  expect((await a()).status).toBe(200)
  expect((await c()).status).toBe(429)
  expect(provider).toHaveBeenCalledTimes(3)
})

it('rejects unknown identities and a missing ledger without recreating it', async () => {
  const db = ledger()
  expect((await preview(enabled, approved(proof, {}, db, ''))()).status).toBe(503)
  db.exec('DROP TABLE safe_ai_reservations')
  expect((await preview(enabled, approved(proof, {}, db))()).status).toBe(503)
  expect(provider).not.toHaveBeenCalled()
})

it('fails closed if a reservation did not write exactly one row', async () => {
  const db = ledger()
  db.exec('CREATE TRIGGER reject_hold BEFORE INSERT ON safe_ai_reservations BEGIN SELECT RAISE(IGNORE); END')
  expect((await preview(enabled, approved(proof, {}, db))()).status).toBe(503)
  expect(provider).not.toHaveBeenCalled()
})

it('keeps the approved limit across server restarts and fails closed under contention', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'safe-ai-test-'))
  const file = join(dir, 'test.sqlite')
  const limits = { maxCalls: 1 }
  const first = new DatabaseSync(file)
  try {
    first.exec(reservationSchema)
    const second = new DatabaseSync(file)
    try {
      first.exec('BEGIN IMMEDIATE')
      expect((await preview(enabled, approved(proof, limits, second))()).status).toBe(503)
      expect(provider).not.toHaveBeenCalled()
      first.exec('ROLLBACK')
      provider.mockResolvedValueOnce(Response.json(answer('{"topic":"taxi"}')))
      expect((await preview(enabled, approved(proof, limits, second))()).status).toBe(200)
    } finally {
      second.close()
    }
    first.close()
    const restarted = new DatabaseSync(file)
    try {
      expect((await preview(enabled, approved(proof, limits, restarted))()).status).toBe(429)
      expect(provider).toHaveBeenCalledTimes(1)
    } finally {
      restarted.close()
    }
  } finally {
    if (first.isOpen) first.close()
    unlinkSync(file)
    rmdirSync(dir)
  }
})
