import type { SearchLanguage } from '../lib/searchLocales'
import { hasPrivateData, localTopic, safeTopics, type SafeTopic } from './safeGuide'

export type GuideResult = SafeTopic | 'private' | 'unknown' | 'unavailable' | 'budget_blocked' | 'review_incomplete'

export async function askGuide(
  text: string, language: SearchLanguage, allowOpenAI: boolean, signal: AbortSignal,
): Promise<GuideResult> {
  const question = text.trim()
  if (!question || question.length > 300) return 'unknown'
  const topic = localTopic(question)
  if (topic === 'emergency' || topic === 'earthquake') return topic
  if (hasPrivateData(question)) return 'private'
  if (topic) return topic
  if (!allowOpenAI || signal.aborted) return 'unknown'
  try {
    const response = await fetch('/api/safe-ai', {
      method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
      headers: { 'Content-Type': 'application/json', 'X-Safe-AI-Consent': 'one-question' },
      body: JSON.stringify({ question, language }),
      // Local review may take a little while. The provider timeout remains 8s.
      signal: AbortSignal.any([signal, AbortSignal.timeout(320_000)]),
    })
    const result: unknown = await response.json()
    if (!response.ok) {
      if (result && typeof result === 'object' && 'code' in result &&
          (result.code === 'budget_blocked' || result.code === 'review_incomplete')) return result.code
      return 'unavailable'
    }
    if (!result || typeof result !== 'object' || !('topic' in result)) return 'unknown'
    return safeTopics.find(item => item === result.topic) ?? 'unknown'
  } catch {
    return 'unavailable'
  }
}
