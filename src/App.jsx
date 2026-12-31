import { useEffect, useRef, useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import Capture from './components/Capture.jsx'
import Delivery from './components/Delivery.jsx'
import Reply from './components/Reply.jsx'
import History from './components/History.jsx'
import Emergency from './components/Emergency.jsx'
import Live from './components/Live.jsx'
import ReadAloud from './components/ReadAloud.jsx'
import { speak, unlockSpeech } from './lib/speech.js'
import { api } from './lib/api.js'

const SAMPLE = 'I need help. Please call my sister.'

export default function App() {
  const [clip, setClip] = useState(null)
  const [english, setEnglish] = useState('')
  const [message, setMessage] = useState('')
  const [sample, setSample] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [videoReady, setVideoReady] = useState(true)
  const job = useRef(0)
  const [history, setHistory] = useState([])
  const [source, setSource] = useState('video') // video | live
  const [autoSpeak, setAutoSpeak] = useState(true)
  const autoSpeakRef = useRef(true)

  function toggleAutoSpeak(on) {
    autoSpeakRef.current = on
    setAutoSpeak(on)
    if (!on) window.speechSynthesis?.cancel()
  }

  /** A finished translation: show it, and say it at once if asked to. */
  function received(text) {
    setEnglish(text)
    setSpokenUpTo(0)
    if (autoSpeakRef.current) speak(text, undefined, setSpokenUpTo)
  }
  const [mode, setMode] = useState('sign')
  const delivery = useRef(null)
  const [drafting, setDrafting] = useState(false)
  const [spokenUpTo, setSpokenUpTo] = useState(0)
  const review = useRef(null)

  useEffect(() => {
    api('/health').then((h) => setVideoReady(h.video)).catch(() => setVideoReady(false))
  }, [])

  function reset() {
    job.current++
    setEnglish('')
    setMessage('')
    setSample(false)
    setDrafting(false)
    setBusy(false)
    setError('')
  }

  const remember = (from, text) =>
    setHistory((h) => [...h, { id: crypto.randomUUID?.() ?? `${Date.now()}-${h.length}`, from, text }])

  function confirm(value = english) {
    const text = value.trim()
    setMessage(text)
    if (!sample) remember('signer', text)
  }

  async function translate() {
    unlockSpeech()
    reset()
    const mine = job.current
    setBusy(true)
    try {
      let t = await api('/sign', { method: 'POST', headers: { 'Content-Type': clip.type || 'video/mp4' }, body: clip })
      for (let i = 0; i < 90 && ['queued', 'in_progress'].includes(t.status); i++) {
        await new Promise((r) => setTimeout(r, 2000))
        if (mine !== job.current) return
        t = await api(`/sign/${t.id}`)
      }
      if (mine !== job.current) return
      if (t.status !== 'completed') throw new Error(t.error || 'Translation did not finish.')
      if (!t.text) throw new Error('No signing was recognised. Try again with better lighting.')
      received(t.text)
    } catch (e) {
      if (mine === job.current) setError(e.message)
    } finally {
      if (mine === job.current) setBusy(false)
    }
  }

  function loadSample() {
    reset()
    setMode('sign')
    setSource('video')
    setClip(null)
    setSample(true)
    setEnglish(SAMPLE)
    setMessage(SAMPLE)
    requestAnimationFrame(() => delivery.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }))
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2 text-lg font-bold">
            <img src="/favicon.svg" alt="" className="size-8" />SignBridge
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary whitespace-nowrap" onClick={loadSample}><span><span className="max-sm:hidden">View </span>Sample</span></button>
            <Emergency />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-12">
        <div className="max-w-2xl">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Sign once. Be understood your reader’s way.</h1>
          <p className="mt-3 text-slate-600 dark:text-slate-400">
            Turn an American Sign Language message into large text, Braille-ready text, Morse or another language.
          </p>
        </div>

        <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label="Direction">
          {[['sign', 'Sign to text'], ['reply', 'Voice or text to sign']].map(([id, label]) => (
            <button key={id} aria-pressed={mode === id} className={mode === id ? 'btn-primary' : 'btn-secondary'}
              onClick={() => { job.current++; setBusy(false); setMode(id) }}>
              {label}
            </button>
          ))}
        </div>

        {mode === 'reply' ? <Reply videoReady={videoReady} onSent={(text) => remember('speaker', text)} /> : (
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-2">
          <div className="grid min-w-0 gap-6">
            <section className="card" aria-labelledby="capture">
              <h2 id="capture" className="mb-4 text-lg font-semibold">1. Capture</h2>
              <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="Input">
                {[['video', 'Video'], ['live', 'Live']].map(([id, label]) => (
                  <button key={id} aria-pressed={source === id} className={source === id ? 'btn-primary' : 'btn-secondary'}
                    onClick={() => { reset(); setClip(null); setSource(id) }}>
                    {label}
                  </button>
                ))}
              </div>
              {source === 'live' ? (
                <Live onStart={() => { reset(); setDrafting(true) }} onPartial={setEnglish}
                  onFinal={(text) => { setDrafting(false); received(text) }}
                  onAbort={reset}
                  onError={(m) => { reset(); setError(m) }}
                  spokenUpTo={spokenUpTo}
                  onSend={(text) => {
                    confirm(text)
                    requestAnimationFrame(() => document.getElementById('history')?.scrollIntoView({ behavior: 'smooth' }))
                  }}
                  onEdit={() => review.current?.focus()} />
              ) : (<>
              <Capture clip={clip} onError={setError}
                onClip={(c) => { reset(); setClip(c) }}
                onStartRecording={reset} />
              <button className="btn-primary mt-3 w-full" onClick={translate} disabled={!clip || busy || !videoReady}>
                {busy ? 'Translating…' : 'Translate to English'}
              </button>
              </>)}
              {!videoReady && <p className="muted mt-3">Video translation is unavailable right now. You can still view the sample.</p>}
              {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}
              <p className="muted mt-4 flex gap-2">
                <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
                Record only with the signer’s permission. Clips are sent to Sign-Speak for translation.
              </p>
            </section>

            <section className="card" aria-labelledby="review">
              <h2 id="review" className="text-lg font-semibold">2. Review</h2>
              <p className="muted mt-1 mb-3">The signer checks the English and corrects it before it is shared.</p>
              <textarea rows="5" className="field" aria-label="English translation" placeholder="The translation appears here"
                ref={review} value={english} readOnly={drafting}
                onChange={(e) => { job.current++; setBusy(false); setEnglish(e.target.value); setMessage('') }} />
              <label className="mt-2 flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" className="size-4" checked={autoSpeak} onChange={(e) => toggleAutoSpeak(e.target.checked)} />
                Read translations aloud immediately, before review
              </label>
              {!drafting && english.trim() && <div className="mt-2"><ReadAloud text={english.trim()} /></div>}
              <button className="btn-primary mt-3" disabled={drafting || !english.trim() || message === english.trim()}
                onClick={() => confirm()}>
                {message ? 'Confirmed' : 'Confirm message'}
              </button>
              {message && <button className="btn-secondary mt-3 ml-3" onClick={() => setMode('reply')}>Reply to this</button>}
            </section>
          </div>

          <div ref={delivery} className="min-w-0 lg:sticky lg:top-6">
            <Delivery key={message} message={message} sample={sample} />
          </div>
        </div>
        )}

        <History entries={history} onClear={() => setHistory([])} />
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800">
        <p className="muted mx-auto max-w-6xl px-4 py-5">
          Automated translation can be wrong. Do not rely on it for emergencies, medical or legal decisions.
        </p>
      </footer>
    </div>
  )
}
