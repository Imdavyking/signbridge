import { useEffect, useState } from 'react'
import { Volume2 } from 'lucide-react'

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
  if (!synth || (lang !== 'en' && !voice)) return null

  function speak() {
    synth.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = voice?.lang ?? 'en-US'
    if (voice) utterance.voice = voice
    synth.speak(utterance)
  }

  return (
    <button className={className} onClick={speak}>
      <Volume2 aria-hidden className="size-4" />Read aloud
    </button>
  )
}
