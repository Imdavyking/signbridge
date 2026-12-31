import { useEffect, useRef, useState } from 'react'
import { Mic, Square } from 'lucide-react'
import Delivery from './Delivery.jsx'
import { api } from '../lib/api.js'
import { readInput } from '../lib/encode.js'
import { PHRASES } from '../lib/phrases.js'

const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition

export default function Reply({ videoReady, onSent }) {
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  const [video, setVideo] = useState({})
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const recognition = useRef(null)
  const job = useRef(0)
  const input = readInput(text)
  const tooLong = input.text.length > 300

  useEffect(() => () => {
    job.current++
    recognition.current?.abort()
  }, [])

  function edit(value) {
    job.current++
    setText(value)
    setMessage('')
    setVideo({})
  }

  function listen() {
    if (listening) return recognition.current.stop()
    const r = new Recognition()
    r.lang = 'en-US'
    r.continuous = true
    r.onresult = (e) => edit(Array.from(e.results, (x) => x[0].transcript).join(' ').trim().slice(0, 300))
    r.onerror = () => setError('Could not hear you. Allow microphone access, or type instead.')
    r.onend = () => setListening(false)
    recognition.current = r
    setError('')
    r.start()
    setListening(true)
  }

  async function send(phrase) {
    recognition.current?.abort()
    const value = typeof phrase === 'string' ? phrase : input.text
    const mine = ++job.current
    setText(typeof phrase === 'string' ? phrase : text)
    setMessage(value)
    onSent(value)
    if (!videoReady) return setVideo({ error: 'Sign language video is unavailable. The text formats still work.' })
    setVideo({ busy: true })
    try {
      let g = await api('/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: value }),
      })
      for (let i = 0; i < 60 && ['queued', 'in_progress'].includes(g.status); i++) {
        await new Promise((r) => setTimeout(r, 2000))
        if (mine !== job.current) return
        g = await api(`/reply/${g.id}`)
      }
      if (mine !== job.current) return
      if (g.status !== 'completed' || !g.url) throw new Error(g.error || 'The sign video did not finish.')
      setVideo({ url: g.url })
    } catch (e) {
      if (mine === job.current) setVideo({ error: e.message })
    }
  }

  return (
    <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
      <section className="card min-w-0" aria-labelledby="reply">
        <h2 id="reply" className="text-lg font-semibold">1. Speak or type</h2>
        <p className="muted mt-1 mb-3">Check the words, then show them in sign language.</p>
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Quick phrases">
          {PHRASES.map((phrase) => (
            <button key={phrase} className="rounded-full border border-slate-300 px-3 py-2 text-sm disabled:opacity-40 dark:border-slate-700"
              onClick={() => send(phrase)} disabled={video.busy}>
              {phrase}
            </button>
          ))}
        </div>
        <textarea rows="3" maxLength={2000} className="field" aria-label="Your reply" placeholder="Type your reply, or paste Braille or Morse"
          value={text} onChange={(e) => { recognition.current?.abort(); edit(e.target.value) }} />
        {input.format && <p className="mt-2 text-sm" role="status"><strong>Read from {input.format}:</strong> {input.text || 'nothing readable'}</p>}
        {tooLong && <p className="mt-2 text-sm text-red-600">Keep the reply under 300 characters.</p>}
        <div className="mt-3 flex flex-wrap gap-3">
          {Recognition && (
            <button className="btn-secondary" onClick={listen}>
              {listening ? <Square aria-hidden className="size-4" /> : <Mic aria-hidden className="size-4" />}
              {listening ? 'Stop listening' : 'Speak'}
            </button>
          )}
          <button className="btn-primary" onClick={send} disabled={!input.text || tooLong || video.busy}>
            {video.busy ? 'Creating video…' : 'Show in sign language'}
          </button>
        </div>
        {!Recognition && <p className="muted mt-3">Voice input is not supported in this browser. Type instead.</p>}
        {Recognition && <p className="muted mt-3">Voice input uses your browser’s speech service, which may process audio online.</p>}
        {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
        <div aria-live="polite">
          {video.url && <video src={video.url} controls autoPlay muted playsInline aria-label="ASL avatar signing the reply" className="mt-4 w-full rounded-xl bg-slate-900" />}
          {video.error && <p className="mt-3 text-sm text-red-600">{video.error}</p>}
        </div>
      </section>

      <div className="min-w-0">
        <Delivery key={message} title="2. Also available as" message={message} />
      </div>
    </div>
  )
}
