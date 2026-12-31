import { useEffect, useState } from 'react'
import { Volume2 } from 'lucide-react'
import { speak } from '../lib/speech.js'

/** Speaks text with the device's own voice. Hidden when no voice exists for the language. */
export default function ReadAloud({ text, lang = 'en', className = 'btn-secondary' }) {
  const synth = window.speechSynthesis
  const [voices, setVoices] = useState(() => synth?.getVoices() ?? [])

  useEffect(() => {
    if (!synth) return
    const load = () => setVoices(synth.getVoices())
    synth.addEventListener?.('voiceschanged', load)
    load()
    return () => synth.removeEventListener?.('voiceschanged', load)
  }, [synth])

  const voice = voices.find((v) => v.lang.toLowerCase().startsWith(lang))
  if (!synth) return null
  if (lang !== 'en' && !voice) return <p className="muted">This device has no voice for this language, so it cannot be read aloud.</p>

  return (
    <button className={className} onClick={() => speak(text, voice)}>
      <Volume2 aria-hidden className="size-4" />Read aloud
    </button>
  )
}
