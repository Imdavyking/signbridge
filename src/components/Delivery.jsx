import { useEffect, useRef, useState } from 'react'
import { Play, Square } from 'lucide-react'
import { api } from '../lib/api.js'
import { toBraille, toMorse } from '../lib/encode.js'
import Share from './Share.jsx'
import CopyButton from './CopyButton.jsx'
import ReadAloud from './ReadAloud.jsx'

const TABS = ['Text', 'Morse', 'Braille', 'Language']
const LANGUAGES = [['yo', 'Yoruba'], ['ha', 'Hausa'], ['ig', 'Igbo'], ['fr', 'French'], ['es', 'Spanish'], ['ar', 'Arabic']]

function TextView({ message, sample }) {
  return (
    <>
      <p className="text-3xl leading-snug font-semibold break-words sm:text-4xl">{message}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <ReadAloud text={message} className="btn-primary" />
        <CopyButton text={message} />
      </div>
      <p className="muted mt-4">Works with screen readers and paired Braille displays.</p>
      <Share text={sample ? `[Sample] ${message}` : message} />
    </>
  )
}

function MorseView({ message }) {
  const code = toMorse(message)
  const run = useRef(0)
  const [playing, setPlaying] = useState(false)
  const [lit, setLit] = useState(false)
  const [unit, setUnit] = useState(150)
  const [repeat, setRepeat] = useState(false)
  const repeating = useRef(false)

  const stop = () => {
    run.current++
    navigator.vibrate?.(0)
    setPlaying(false)
    setLit(false)
  }
  useEffect(() => () => { run.current++; navigator.vibrate?.(0) }, [])

  async function play() {
    const mine = ++run.current
    setPlaying(true)
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const wait = (ms) => new Promise((r) => setTimeout(r, ms))
    do {
    for (const c of code) {
      if (mine !== run.current) break
      if (c === '.' || c === '-') {
        const ms = c === '.' ? unit : unit * 3
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        gain.gain.value = 0.15
        osc.frequency.value = 600
        osc.connect(gain).connect(ctx.destination)
        osc.start()
        osc.stop(ctx.currentTime + ms / 1000)
        navigator.vibrate?.(ms)
        setLit(true)
        await wait(ms)
        setLit(false)
        await wait(unit)
      } else await wait(unit * 2) // letter gap 3 units, word gap 7
    }
    if (repeating.current) await wait(unit * 10)
    } while (repeating.current && mine === run.current)
    ctx.close()
    if (mine === run.current) setPlaying(false)
  }

  return (
    <>
      <p aria-hidden className="font-mono text-xl leading-relaxed break-words">{code}</p>
      <div className="mt-6 flex items-center gap-4">
        {playing
          ? <button className="btn-secondary" onClick={stop}><Square aria-hidden className="size-4" />Stop</button>
          : <button className="btn-primary" onClick={play}><Play aria-hidden className="size-4" />Play signal</button>}
        <span aria-hidden className={`size-11 rounded-full border-2 ${lit ? 'border-amber-400 bg-amber-400' : 'border-slate-300 dark:border-slate-700'}`} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-sm">Speed
          <select className="field w-auto py-2" value={unit} disabled={playing} onChange={(e) => setUnit(Number(e.target.value))}>
            <option value={400}>Very slow</option>
            <option value={250}>Slow</option>
            <option value={150}>Normal</option>
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-4" checked={repeat}
            onChange={(e) => { setRepeat(e.target.checked); repeating.current = e.target.checked }} />
          Repeat until stopped
        </label>
        <CopyButton text={code} label="Copy Morse" />
      </div>
      <p className="muted mt-4">
        {navigator.vibrate ? 'Delivered as vibration, sound and light.' : 'This device cannot vibrate from a web page. Delivered as sound and light.'}
      </p>
    </>
  )
}

function LanguageView({ message, sample }) {
  const [lang, setLang] = useState('yo')
  const [state, setState] = useState({})
  const request = useRef(0)

  async function translate() {
    const mine = ++request.current
    setState({ busy: true })
    try {
      const data = await api('/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: message, lang }),
      })
      if (mine === request.current) setState(data)
    } catch (e) {
      if (mine === request.current) setState({ error: e.message })
    }
  }

  return (
    <>
      <div className="flex gap-3">
        <select aria-label="Target language" className="field" value={lang}
          onChange={(e) => { request.current++; setLang(e.target.value); setState({}) }}>
          {LANGUAGES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
        <button className="btn-primary shrink-0" onClick={translate} disabled={state.busy}>
          {state.busy ? 'Translating…' : 'Translate'}
        </button>
      </div>
      <div aria-live="polite" className="mt-6">
        {state.text && <p lang={lang} dir="auto" className="text-2xl font-semibold break-words">{state.text}</p>}
        {state.provider && <p className="muted mt-4">Machine translation by {state.provider}. It can contain mistakes.</p>}
        {state.text && <div className="mt-4"><ReadAloud text={state.text} lang={lang} /></div>}
        {state.text && <Share text={sample ? `[Sample] ${state.text}` : state.text} />}
        {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      </div>
    </>
  )
}

export default function Delivery({ message, sample, title = '3. Delivery' }) {
  const [tab, setTab] = useState('Text')

  return (
    <section className="card flex min-h-96 flex-col" aria-labelledby="deliver">
      <div className="flex items-center justify-between gap-2">
        <h2 id="deliver" className="text-lg font-semibold">{title}</h2>
        {sample && message && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">Sample message</span>
        )}
      </div>

      {!message ? (
        <p className="muted m-auto max-w-xs py-10 text-center">The confirmed message will appear here in every format.</p>
      ) : (
        <>
          <div role="tablist" aria-label="Output format" className="mt-4 grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {TABS.map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                className={`min-h-10 rounded-md text-sm font-medium ${tab === t ? 'bg-white shadow-sm dark:bg-slate-950' : 'text-slate-600 dark:text-slate-400'}`}>
                {t}
              </button>
            ))}
          </div>
          <div role="tabpanel" className="mt-6">
            {tab === 'Text' && <TextView message={message} sample={sample} />}
            {tab === 'Morse' && <MorseView message={message} />}
            {tab === 'Braille' && (
              <>
                <p aria-hidden className="text-3xl leading-relaxed break-words">{toBraille(message)}</p>
                <div className="mt-4"><CopyButton text={toBraille(message)} label="Copy Braille" /></div>
                <p className="muted mt-4">A visual preview of uncontracted Braille. For touch reading, use a Braille display with the Text view.</p>
              </>
            )}
            {tab === 'Language' && <LanguageView message={message} sample={sample} />}
          </div>
        </>
      )}
    </section>
  )
}
