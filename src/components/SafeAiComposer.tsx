import { useEffect, useRef, useState } from 'react'
import { ArrowUp, LoaderCircle, Mic, Navigation, Square, X } from 'lucide-react'
import type { SearchLanguage } from '../lib/searchLocales'
import { safeAiPageCopy } from '../data/safeAiPageCopy'
import { closestGuideCity } from '../services/safeAiPage'
import { cityDisplayName } from '../lib/cityLocale'
import { publicCities } from '../lib/publicRoutes'

interface Dictation {
  lang: string
  processLocally?: boolean
  start(): void
  abort(): void
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
  onerror: (event: {error: string}) => void
  onend: () => void
}
type SpeechApi = new () => Dictation
const speechLocale = { tr: 'tr-TR', en: 'en-US', de: 'de-DE', fr: 'fr-FR', ar: 'ar-SA', zh: 'zh-CN', ru: 'ru-RU', es: 'es-ES' }

type Props = {
  lang: SearchLanguage
  city: string
  onSend: (text: string) => void
  onCity: (city: string) => void
}

export function SafeAiComposer({ lang, city, onSend, onCity }: Props) {
  const copy = safeAiPageCopy[lang]
  const chosen = publicCities.find(item => item.slug === city)
  const [question, setQuestion] = useState('')
  const [notice, setNotice] = useState('')
  const [permission, setPermission] = useState<'location' | 'voice'>('location')
  const [locating, setLocating] = useState(false)
  const [listening, setListening] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const voice = useRef<Dictation | null>(null)
  const request = useRef(0)

  useEffect(() => {
    setLocating(false)
    setListening(false)
    setNotice('')
    return () => {
      request.current++
      const current = voice.current
      voice.current = null
      current?.abort()
    }
  }, [city, lang])

  function stop() {
    const current = voice.current
    voice.current = null
    current?.abort()
    setListening(false)
  }

  function authorize(kind: typeof permission) {
    setNotice('')
    if (kind === 'voice' && listening) { stop(); return }
    setPermission(kind)
    dialog.current?.showModal()
  }

  function locate() {
    if (!navigator.geolocation) { setNotice(copy.locationFailed); return }
    const token = ++request.current
    setLocating(true)
    const finish = (city?: string) => {
      if (request.current !== token) return
      setLocating(false)
      if (city) onCity(city)
      else setNotice(copy.locationFailed)
    }
    try {
      navigator.geolocation.getCurrentPosition(
        ({coords}) => finish(closestGuideCity(coords.latitude, coords.longitude)),
        () => finish(),
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
      )
    } catch { finish() }
  }

  function dictate() {
    const browser = window as Window & { SpeechRecognition?: SpeechApi; webkitSpeechRecognition?: SpeechApi }
    const Engine = browser.SpeechRecognition ?? browser.webkitSpeechRecognition
    const fallback = () => { setNotice(copy.micUnavailable); field.current?.focus() }
    if (!Engine) return fallback()
    try {
      const session = new Engine()
      // The local preview must never silently fall back to a cloud recognizer.
      if (!('processLocally' in session)) return fallback()
      session.processLocally = true
      if (!session.processLocally) return fallback()
      session.lang = speechLocale[lang]
      voice.current = session
      session.onresult = ({results}) => {
        if (voice.current !== session) return
        const text = results[0]?.[0]?.transcript
        if (text) setQuestion(previous => (previous + ' ' + text).trim().slice(0, 300))
        field.current?.focus()
      }
      session.onerror = ({error}) => {
        if (voice.current !== session) return
        if (error === 'language-not-supported' || error === 'network') fallback()
        else setNotice(copy.micError)
        stop()
      }
      session.onend = () => {
        if (voice.current !== session) return
        voice.current = null
        setListening(false)
      }
      session.start()
      setListening(true)
    } catch { stop(); fallback() }
  }

  return <div className="sai-input-zone">
    <form className="sai-composer" onSubmit={event => {
      event.preventDefault()
      if (!question.trim()) { field.current?.focus(); return }
      stop()
      request.current++
      setLocating(false)
      setNotice('')
      onSend(question.trim())
      setQuestion('')
      field.current?.focus({preventScroll: true})
    }}>
      <input ref={field} autoComplete="off" spellCheck={false} type="text" dir="auto" maxLength={300}
        aria-label={copy.placeholder} value={question} placeholder={copy.placeholder}
        onChange={event => { setNotice(''); setQuestion(event.target.value) }}/>
      <div className="sai-tools">
        <button type="button" className="sai-locate" title={copy.location}
          aria-label={chosen ? cityDisplayName(chosen.name, lang) + ' · ' + copy.location : undefined}
          disabled={locating || listening} onClick={() => authorize('location')}>
          {locating ? <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin"/> : <Navigation aria-hidden="true"/>}
          <span aria-live="polite">{locating ? copy.locating : chosen ? cityDisplayName(chosen.name, lang) : copy.location}</span>
        </button>
        <button type="button" className="sai-mic" aria-label={listening ? copy.micStop : copy.mic}
          disabled={locating} aria-pressed={listening} onClick={() => authorize('voice')}>
          {listening ? <Square size={19} fill="currentColor" aria-hidden="true"/> : <Mic aria-hidden="true"/>}
        </button>
        <button type="submit" className="sai-send" aria-label={copy.send}><ArrowUp size={24} aria-hidden="true"/></button>
      </div>
    </form>
    {notice && <div role="status" className="sai-notice">{notice}<button type="button" aria-label={copy.cancel} onClick={() => setNotice('')}><X size={18}/></button></div>}
    <dialog ref={dialog} className="sai-dialog" aria-labelledby="sai-permission" aria-describedby="sai-explain">
      <h2 id="sai-permission">{permission === 'location' ? copy.location : copy.mic}</h2>
      <p id="sai-explain">{permission === 'location' ? copy.locationNotice : copy.micNotice}</p>
      <div>
        <button type="button" onClick={() => dialog.current?.close()}>{copy.cancel}</button>
        <button type="button" onClick={() => {
          dialog.current?.close()
          if (permission === 'location') locate()
          else dictate()
        }}>{copy.confirm}</button>
      </div>
    </dialog>
  </div>
}
