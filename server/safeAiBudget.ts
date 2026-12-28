import type { DatabaseSync } from 'node:sqlite'

export const classifier = {
  model: 'gpt-5.4-nano', timeoutMs: 8_000, requestBytes: 4_096, inputAllowance: 8_192, outputTokens: 64,
} as const

export type TrialApproval = {
  userApproved: boolean
  maxMicroUsd: number
  maxCalls: number
  dailyCalls: number
  dailyPerPerson: number
  expiresAt: number
}

export type CreditProof = {
  funding: 'business-free'
  billingVerified: boolean
  autoRecharge: boolean
  noCardCharge: boolean
  renewalVerified: boolean
  verifiedAt: number
  expiresAt: number
  remainingMicroUsd: number
  model: typeof classifier.model
  inputMicroUsdPerMillion: number
  outputMicroUsdPerMillion: number
}

// One-time provisioning only. The request path must never create a fresh ledger.
export const reservationSchema = `
  CREATE TABLE safe_ai_reservations (
    at_ms INTEGER NOT NULL,
    visitor TEXT NOT NULL,
    micro_usd INTEGER NOT NULL CHECK(micro_usd > 0)
  ) STRICT
`

type Decision = 'allow' | 'unverified' | 'limit' | 'minute'

function positive(value: number) {
  return Number.isSafeInteger(value) && value > 0
}

// Prices and account facts must come from the same trusted server-side check, never the client.
function reservationCost(proof: CreditProof) {
  // Charge the full input allowance (including protocol overhead), full output and
  // a 25% safety margin. Round up once, using integer millionths of a USD.
  const cost = BigInt(classifier.inputAllowance) * BigInt(proof.inputMicroUsdPerMillion)
    + BigInt(classifier.outputTokens) * BigInt(proof.outputMicroUsdPerMillion)
  return Number((cost * 5n + 3_999_999n) / 4_000_000n)
}

function check(
  db: DatabaseSync, approval: TrialApproval, proof: CreditProof | null, visitor: string, reserve: boolean,
): Decision {
  const now = Date.now()
  if (!Number.isSafeInteger(now) || now < 0 || typeof visitor !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(visitor)) {
    return 'unverified'
  }
  if (approval.userApproved !== true || ![approval.maxMicroUsd, approval.maxCalls, approval.dailyCalls,
    approval.dailyPerPerson, approval.expiresAt].every(positive) || approval.expiresAt <= now + classifier.timeoutMs) {
    return 'unverified'
  }
  if (!proof || proof.funding !== 'business-free' || proof.billingVerified !== true || proof.autoRecharge !== false ||
    proof.noCardCharge !== true || proof.renewalVerified !== true || proof.model !== classifier.model ||
    ![proof.remainingMicroUsd, proof.expiresAt, proof.inputMicroUsdPerMillion, proof.outputMicroUsdPerMillion].every(positive) ||
    !Number.isSafeInteger(proof.verifiedAt) || proof.verifiedAt > now || now - proof.verifiedAt > 15_000 ||
    proof.expiresAt <= now + classifier.timeoutMs) return 'unverified'
  const cost = reservationCost(proof)
  if (!positive(cost)) return 'unverified'
  const usage = db.prepare(`
    SELECT count(*) AS calls, coalesce(sum(micro_usd), 0) AS spent,
      count(*) FILTER (WHERE at_ms > ?) AS future,
      count(*) FILTER (WHERE at_ms > ?) AS recent,
      count(*) FILTER (WHERE at_ms > ?) AS daily,
      count(*) FILTER (WHERE at_ms > ? AND visitor = ?) AS personal
    FROM safe_ai_reservations
  `).get(now, now - 60_000, now - 86_400_000, now - 86_400_000, visitor) as Record<string, number>
  if (usage.future || !Object.values(usage).every(value => Number.isSafeInteger(value) && value >= 0)) return 'unverified'
  // A repeated proof must never fund multiple requests beyond its balance.
  // Deliberately count all prior holds even if provider billing may already reflect them.
  if (usage.calls >= Math.min(20, approval.maxCalls) || usage.daily >= approval.dailyCalls ||
    usage.personal >= approval.dailyPerPerson || usage.spent > Math.min(approval.maxMicroUsd, proof.remainingMicroUsd) - cost) {
    return 'limit'
  }
  if (usage.recent >= 5) return 'minute'
  if (reserve) {
    const hold = db.prepare('INSERT INTO safe_ai_reservations (at_ms, visitor, micro_usd) VALUES (?, ?, ?)').run(now, visitor, cost)
    if (hold.changes !== 1) throw Error('Reservation unavailable')
  }
  return 'allow'
}

// Requires a pre-provisioned shared ledger and an opaque server-issued visitor ID.
// No reset and no refunds on timeout, refusal or failure. No question text is stored.
export function createSafeAiBudget(db: DatabaseSync, approval: TrialApproval, credit: () => CreditProof | null) {
  return (visitor: string, reserve: boolean): Decision => {
    try {
      db.exec('BEGIN IMMEDIATE')
      try {
        const result = check(db, approval, credit(), visitor, reserve)
        db.exec('COMMIT')
        return result
      } catch {
        db.exec('ROLLBACK')
        return 'unverified'
      }
    } catch {
      return 'unverified'
    }
  }
}
