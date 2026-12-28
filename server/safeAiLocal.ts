import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { classifier, createSafeAiBudget, type CreditProof, type TrialApproval } from './safeAiBudget.js'

type Account = {
  organization: string; project: string; start: number; end: number; grantEnd: number; balance: number
}
type Review = {
  checkedAt: number; remainingCents: number; noPaymentPlan: boolean
  onlyBusinessGrant: boolean; noRecharge: boolean; key: string
}
type Reviewer = (question: string, signal: AbortSignal) => Promise<Review | null>
type Dispatch<T> = (key: string, request: typeof fetch) => Promise<T>
const endpoint = 'https://api.openai.com/v1/responses'
const owner = 'local-owner'
const margin = 15000
// Only a single human-supervised local trial. Nothing here provisions a trial,
// sets a balance or accepts a credential/financial assertion over HTTP.
const caps = { maxCalls: 5, maxMicroUsd: 20000, dailyCalls: 5, dailyPerPerson: 5 }
function account(db: DatabaseSync) {
  const a = db.prepare('SELECT * FROM trial WHERE id=1').get() as unknown as Account | undefined
  const now = Date.now()
  if (!a || !/^org-[A-Za-z0-9]+$/.test(a.organization) || !/^proj_[A-Za-z0-9]+$/.test(a.project)
    || ![a.start, a.end, a.grantEnd, a.balance].every(n => Number.isSafeInteger(n) && n > 0)
    || a.start > now || a.end - a.start > 86400000 || a.end > a.grantEnd || a.end <= now + classifier.timeoutMs
    || a.balance < 1 || a.balance > 2800) return null
  return a
}
function decision(db: DatabaseSync, a: Account, review: Review) {
  const approval: TrialApproval = { userApproved: true, expiresAt: a.end, ...caps }
  const proof: CreditProof = {
    funding: 'business-free', billingVerified: review.onlyBusinessGrant, noCardCharge: review.noPaymentPlan,
    autoRecharge: review.noRecharge !== true, renewalVerified: review.onlyBusinessGrant,
    verifiedAt: review.checkedAt, expiresAt: a.grantEnd,
    remainingMicroUsd: Math.min(review.remainingCents, a.balance) * 10000,
    // USD 0.20 / 1.25 per million standard tokens. Rate valid only for this short supervised session.
    model: classifier.model, inputMicroUsdPerMillion: 200000, outputMicroUsdPerMillion: 1250000,
  }
  return createSafeAiBudget(db, approval, () => proof)(owner, true)
}

// A browser cannot supply account IDs or accept the owner's billing check.
// A fresh Windows dialog is required for every unmatched, explicitly shared question.
const nativeReview: Reviewer = (question, signal) => new Promise(resolve => {
  const windows = process.env.SystemRoot
  if (process.platform !== 'win32' || !windows || signal.aborted) return resolve(null)
  const child = execFile(join(windows, 'System32/WindowsPowerShell/v1.0/powershell.exe'),
    ['-NoProfile', '-NonInteractive', '-STA', '-File', join(process.cwd(), 'scripts/safe-ai-review.ps1')],
    { windowsHide: true, timeout: 300_000, maxBuffer: 4096, signal, encoding: 'utf8' },
    (error, output) => {
      if (error || signal.aborted) return resolve(null)
      try { resolve(JSON.parse(output)) } catch { resolve(null) }
    })
  child.stdin?.on('error', () => resolve(null))
  child.stdin?.end(Buffer.from(question, 'utf8').toString('base64') + '\n')
})

export function supervisedTrial(open: () => DatabaseSync, review: Reviewer, transport: typeof fetch) {
  let busy = false
  let paused = false
  function ready() {
    if (busy || paused) return false
    let db: DatabaseSync | undefined
    try {
      db = open()
      if (!account(db)) return false
      const usage = db.prepare('SELECT COUNT(*) AS n FROM safe_ai_reservations').get()
      return !!usage && Number(usage.n) < caps.maxCalls
    } catch { return false } finally { db?.close() }
  }
  async function run<T>(question: string, signal: AbortSignal, dispatch: Dispatch<T>) {
    if (signal.aborted || !ready()) return { blocked: true } as const
    busy = true
    let db: DatabaseSync | undefined
    try {
      db = open()
      const a = account(db)
      if (!a) return { blocked: true } as const
      const opened = Date.now()
      const signed = await review(question, signal)
      if (!signed) return { blocked: true, incomplete: true } as const
      if (signal.aborted || typeof signed.key !== 'string' || !/^sk-proj-[A-Za-z0-9_-]{30,500}$/.test(signed.key)
        || !Number.isSafeInteger(signed.remainingCents) || signed.remainingCents < 1 || signed.remainingCents > a.balance
        || signed.checkedAt < opened || Date.now() - signed.checkedAt > margin || !account(db)
        || decision(db, a, signed) !== 'allow') return { blocked: true } as const
      let used = false
      const send: typeof fetch = async (url, init) => {
        if (used || signal.aborted || url !== endpoint || init?.method !== 'POST' || !init.signal ||
            Date.now() < signed.checkedAt || Date.now() - signed.checkedAt > margin ||
            Date.now() + classifier.timeoutMs >= a.end) throw Error('blocked')
        used = true
        const headers = new Headers(init.headers)
        headers.set('OpenAI-Organization', a.organization)
        headers.set('OpenAI-Project', a.project)
        const response = await transport(endpoint, {
          ...init, headers, redirect: 'error', signal: AbortSignal.any([signal, init.signal]),
        })
        if (!response.ok) {
          paused = true
          db?.prepare('UPDATE trial SET "end"=0 WHERE id=1').run()
          throw Error('blocked')
        }
        // Keep only aggregate token counts. Never persist provider response, credentials, or question.
        const data = await response.json() as { usage?: { input_tokens?: number; output_tokens?: number } }
        const input = data?.usage?.input_tokens
        const output = data?.usage?.output_tokens
        if (input !== undefined && output !== undefined && Number.isSafeInteger(input) && Number.isSafeInteger(output)
          && input >= 0 && output >= 0) {
          db?.prepare('UPDATE trial SET replies=replies+1, inputs=inputs+?, outputs=outputs+? WHERE id=1').run(input,output)
        }
        return Response.json(data)
      }
      const result = await dispatch(signed.key, send)
      return { blocked: false, result } as const
    } catch {
      paused = true
      return { blocked: true } as const
    } finally { db?.close(); busy = false }
  }
  return { ready, run }
}

export function desktopTrial() {
  const dir = process.env.LOCALAPPDATA
  if (!dir || process.platform !== 'win32') return undefined
  const ledger = join(dir, 'SafeInTurkiye', 'safe-ai', 'review.sqlite')
  return supervisedTrial(() => {
    if (!existsSync(ledger)) throw Error('Off')
    return new DatabaseSync(ledger, { timeout: 150 })
  }, nativeReview, fetch)
}
