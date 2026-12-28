import { useEffect, useState } from 'react'
import { canUseSafeAiPilot, pilotBuild } from '../services/safeAiPilot'

/** null means the initial session or owner check is pending. Never grant from a client role. */
export function useSafeAiPilotAccess(account: string | undefined, loading: boolean): boolean | null {
  const [result, setResult] = useState<{ account: string; enabled: boolean }>()
  useEffect(() => {
    if (!pilotBuild) return
    if (loading || !account) {
      setResult(undefined)
      return
    }
    let active = true
    void canUseSafeAiPilot().catch(() => false).then(enabled => {
      if (active) setResult({ account, enabled: enabled === true })
    })
    return () => { active = false }
  }, [account, loading])
  if (!pilotBuild) return false
  if (loading) return null
  if (!account) return false
  return result?.account === account ? result.enabled : null
}

/** Hand typed home searches to the guide without writing them into browser history. */
export function usePilotHomeQuestion(access: boolean | null, onGuide: boolean) {
  const [question, setQuestion] = useState('')
  const visible = access === true && onGuide
  useEffect(() => {
    if (!visible) setQuestion('')
  }, [visible])
  return [visible ? question : '', setQuestion] as const
}
