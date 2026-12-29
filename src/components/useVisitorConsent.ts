import { useEffect, useRef, useState } from 'react'
import type { PilotAnswer } from '../lib/safeAiRules'
import { rememberPair, type RecentPair } from '../lib/safeAiContext'
import type { SearchLanguage } from '../lib/searchLocales'
import { requestVisitorAnswer, visitorBuild } from '../services/safeAiVisitor'

// v1 promised single questions. It cannot authorize sharing previous exchanges.
const storageKey = 'safe-ai:tab-permission:v2'
const lifetime = 60 * 60 * 1000
type Choice = { mode: 'allow' | 'decline'; since: number }
type ResponseState = { lang: SearchLanguage; result: 'pending' | 'blocked' | 'review' | PilotAnswer }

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
  const [recent, setRecent] = useState<RecentPair[]>([])
  const pending = useRef<AbortController | null>(null)

  function cancel() {
    pending.current?.abort()
    pending.current = null
    setReply(undefined)
  }
  function clear() {
    cancel()
    setRecent([])
  }
  function decide(mode?: Choice['mode']) {
    const next = mode && { mode, since: Date.now() }
    try {
      if (next) window.sessionStorage.setItem(storageKey, JSON.stringify(next))
      else window.sessionStorage.removeItem(storageKey)
    } catch { /* Keep the choice in memory only. */ }
    setChoice(next)
    if (mode !== 'allow') clear()
    return next
  }

  useEffect(() => () => { pending.current?.abort() }, [lang])
  useEffect(() => {
    if (!visitorBuild) return
    function restore(event: PageTransitionEvent) {
      if (event.persisted) {
        clear()
        setChoice(readChoice())
      }
    }
    window.addEventListener('pageshow', restore)
    window.addEventListener('pagehide', clear)
    const timer = choice && window.setTimeout(() => decide(), Math.max(0, choice.since + lifetime - Date.now()))
    return () => {
      window.removeEventListener('pageshow', restore)
      window.removeEventListener('pagehide', clear)
      window.clearTimeout(timer)
    }
  }, [choice])

  // Called only by an explicit question submission or the approval button.
  // Rendering, restoring history and changing the UI language never dispatch.
  function submit(question?: string, approve = false, changeCity = false) {
    if (!visitorBuild) return
    cancel()
    const permission = approve ? decide('allow') : choice
    if (!valid(permission)) {
      if (permission) decide()
      return
    }
    // A guide-only, sensitive or failed turn must not be used by a later request.
    if (!question || permission?.mode !== 'allow') { setRecent([]); return }
    const context = approve || changeCity ? [] : recent
    setRecent([])
    const controller = new AbortController()
    pending.current = controller
    setReply({lang, result:'pending'})
    let fallback:'review'|'blocked'='blocked'
    void requestVisitorAnswer(question, lang, controller.signal, context, ()=>{fallback='review'}).then(result => {
      if (controller.signal.aborted) return
      pending.current = null
      if (result) setRecent(rememberPair(context,{question,answer:result.answer},lang))
      setReply({lang, result:result ?? fallback})
    })
  }

  return {
    mode:choice?.mode,
    remembering:recent.length>0,
    clear,
    result:reply?.lang === lang ? reply.result : undefined,
    submit,
    decline:() => decide('decline'),
    reconsider:() => decide(),
  }
}
export type VisitorSession = ReturnType<typeof useVisitorConsent>
