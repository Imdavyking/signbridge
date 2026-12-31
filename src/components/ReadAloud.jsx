import { useEffect, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { speak } from '../lib/speech.js'
import { api } from '../lib/api.js'

const ONLINE = ['en', 'yo', 'ha', 'ig']
let health
const onlineAvailable = () => (health ??= api('/health').then((h) => h.speech, () => false))
const audio = new Audio()
const urls = new Map()

/** Speaks text with the device's own voice. Hidden when no voice exists for the language. */
export default function ReadAloud({ text, lang = 'en', className = 'btn-secondary' }) {
  const synth = window.speechSynthesis
  const [voices, setVoices] = useState(() => synth?.getVoices() ?? [])

  const [online, setOnline] = useState(false)
  const [note, setNote] = useState('')

  useEffect(() => { onlineAvailable().then((ok) => setOnline(Boolean(ok) && ONLINE.includes(lang))) }, [lang])

  async function playOnline() {
    const key = `${lang}:${text}`
    setNote('Loading voice…')
    try {
      if (!urls.has(key)) {
        const res = await fetch('/api/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, lang }),
        })
        if (!res.ok) throw new Error()
        urls.set(key, URL.createObjectURL(await res.blob()))
      }
    } catch {
      setNote(voice || lang === 'en' ? '' : 'The voice is unavailable right now.')
      if (voice || lang === 'en') speak(text, voice)
      return
    }
    window.speechSynthesis?.cancel()
    audio.src = urls.get(key)
    audio.play().then(() => setNote(''), () => setNote('Tap again to play.'))
  }

  useEffect(() => {
    if (!synth) return
    const load = () => setVoices(synth.getVoices())
    synth.addEventListener?.('voiceschanged', load)
    load()
    return () => synth.removeEventListener?.('voiceschanged', load)
  }, [synth])

  const voice = voices.find((v) => v.lang.toLowerCase().startsWith(lang))
  if (!synth && !online) return null
  if (!online && lang !== 'en' && !voice) return <p className="muted">This device has no voice for this language, so it cannot be read aloud.</p>

  return (
    <>
      <button className={className} onClick={() => (online ? playOnline() : speak(text, voice))}>
        <Volume2 aria-hidden className="size-4" />Read aloud
      </button>
      {note && <span role="status" className="muted">{note}</span>}
    </>
  )
}
