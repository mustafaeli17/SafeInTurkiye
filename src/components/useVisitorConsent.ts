import { useEffect, useRef, useState } from 'react'
import type { PilotAnswer } from '../lib/safeAiRules'
import type { SearchLanguage } from '../lib/searchLocales'
import { requestVisitorAnswer, visitorBuild } from '../services/safeAiVisitor'

const storageKey = 'safe-ai:tab-permission:v1'
const lifetime = 60 * 60 * 1000
type Choice = { mode: 'allow' | 'decline'; since: number }
type ResponseState = { lang: SearchLanguage; result: 'pending' | 'blocked' | PilotAnswer }

function valid(choice?: Choice) {
  if (!choice || (choice.mode !== 'allow' && choice.mode !== 'decline') || !Number.isSafeInteger(choice.since)) return false
  const age = Date.now() - choice.since
  return age >= 0 && age < lifetime
}

function readChoice(): Choice | undefined {
  if (!visitorBuild || typeof window === 'undefined') return
  try {
    const choice = JSON.parse(window.sessionStorage.getItem(storageKey) ?? 'null')
    if (valid(choice)) return choice
  } catch { /* Storage may be disabled. Never assume consent. */ }
}

// Only the choice and its original time live in this tab. The signed cookie
// controls rate limits separately and never grants permission to share a question.
export function useVisitorConsent(lang: SearchLanguage) {
  const [choice, setChoice] = useState(readChoice)
  const [reply, setReply] = useState<ResponseState>()
  const pending = useRef<AbortController | null>(null)

  function cancel() {
    pending.current?.abort()
    pending.current = null
    setReply(undefined)
  }
  function decide(mode?: Choice['mode']) {
    const next = mode && { mode, since: Date.now() }
    try {
      if (next) window.sessionStorage.setItem(storageKey, JSON.stringify(next))
      else window.sessionStorage.removeItem(storageKey)
    } catch { /* Keep the choice in memory only. */ }
    setChoice(next)
    if (mode !== 'allow') cancel()
    return next
  }

  useEffect(() => () => { pending.current?.abort() }, [lang])
  useEffect(() => {
    if (!visitorBuild) return
    function restore(event: PageTransitionEvent) {
      if (event.persisted) {
        cancel()
        setChoice(readChoice())
      }
    }
    window.addEventListener('pageshow', restore)
    const timer = choice && window.setTimeout(() => decide(), Math.max(0, choice.since + lifetime - Date.now()))
    return () => {
      window.removeEventListener('pageshow', restore)
      window.clearTimeout(timer)
    }
  }, [choice])

  // Called only by an explicit question submission or the approval button.
  // Rendering, restoring history and changing the UI language never dispatch.
  function submit(question?: string, approve = false) {
    if (!visitorBuild) return
    cancel()
    const permission = approve ? decide('allow') : choice
    if (!valid(permission)) {
      if (permission) decide()
      return
    }
    if (!question || permission?.mode !== 'allow') return
    const controller = new AbortController()
    pending.current = controller
    setReply({lang, result:'pending'})
    void requestVisitorAnswer(question, lang, controller.signal).then(result => {
      if (controller.signal.aborted) return
      pending.current = null
      setReply({lang, result:result ?? 'blocked'})
    })
  }

  return {
    mode:choice?.mode,
    result:reply?.lang === lang ? reply.result : undefined,
    submit,
    decline:() => decide('decline'),
    reconsider:() => decide(),
  }
}
export type VisitorSession = ReturnType<typeof useVisitorConsent>
