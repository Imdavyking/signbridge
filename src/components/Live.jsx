import { useEffect, useRef, useState } from 'react'
import { Pencil, Radio, Send, Square, X } from 'lucide-react'
import Caption from './Caption.jsx'
import { startLive } from '../lib/live.js'
import { unlockSpeech } from '../lib/speech.js'

const MAX_SECONDS = 60 // live video is billed, so a session cannot be left running

export default function Live({ spokenUpTo, onStart, onPartial, onFinal, onAbort, onError, onSend, onEdit }) {
  const video = useRef(null)
  const session = useRef(null)
  const stream = useRef(null)
  const timer = useRef(null)
  const run = useRef(0)
  const [state, setState] = useState('idle') // idle | starting | live | finishing
  const [status, setStatus] = useState('')
  const [caption, setCaption] = useState('')
  const [result, setResult] = useState('') // the finished translation, waiting to be sent
  const open = state !== 'idle' || Boolean(result)

  function cleanup() {
    run.current++
    clearTimeout(timer.current)
    session.current?.close()
    session.current = null
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
  }
  useEffect(() => cleanup, [])

  function end() {
    cleanup()
    setState('idle')
    setStatus('')
  }

  function finish() {
    clearTimeout(timer.current)
    setState('finishing')
    session.current?.finish()
  }

  async function start() {
    unlockSpeech()
    cleanup()
    const mine = run.current
    const current = () => mine === run.current
    onStart()
    setCaption('')
    setResult('')
    setState('starting')
    setStatus('Connecting…')
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      if (!current()) return media.getTracks().forEach((t) => t.stop())
      stream.current = media
      video.current.srcObject = media
      await video.current.play()
      const live = await startLive(media, {
        onStatus: (s) => {
          if (!current()) return
          setStatus(s)
          if (s.startsWith('Live.')) {
            setState('live')
            timer.current = setTimeout(finish, MAX_SECONDS * 1000)
          }
        },
        onPartial: (text) => { if (current()) { setCaption(text); onPartial(text) } },
        onFinal: (text) => { if (current()) { end(); setResult(text); onFinal(text) } },
        onError: (message) => { if (current()) { end(); onError(message) } },
      })
      if (!current()) return live.close()
      session.current = live
    } catch (e) {
      if (!current()) return
      end()
      onError(e.name === 'NotAllowedError' ? 'Camera unavailable. Allow camera access.' : e.message)
    }
  }

  function dismiss() {
    window.speechSynthesis?.cancel()
    setResult('')
  }

  return (
    <>
      {/* A floating panel, so the camera and words stay in view wherever the page is scrolled */}
      <div role="region" aria-label="Live translation"
        className={open ? 'island-in fixed inset-x-2 top-2 z-40 mx-auto max-w-md rounded-[2rem] bg-black p-3 text-white shadow-2xl' : 'hidden'}>
        <div className={`relative aspect-video overflow-hidden rounded-3xl bg-slate-900 ${result ? 'hidden' : ''}`}>
          <video ref={video} playsInline muted className="h-full w-full object-cover" />
          <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold">You</span>
          <button aria-label="Cancel live translation" onClick={() => { end(); onAbort() }}
            className="absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-black/60">
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <div className={`mx-4 mt-3 h-0.5 rounded-full bg-lime-300 ${state === 'live' ? 'animate-pulse' : ''}`} />
        <div className="max-h-40 overflow-y-auto px-3 py-3" aria-live="polite">
          {result
            ? <Caption text={result} spokenUpTo={spokenUpTo} />
            : caption ? <Caption text={caption} /> : <p className="text-sm text-slate-300">{status}</p>}
        </div>
        {!result && caption && <p className="px-3 pb-2 text-xs text-slate-400">Rough draft. It can change completely until you finish.</p>}
        {state === 'live' && (
          <button className="btn w-full bg-red-600 text-white" onClick={finish}><Square aria-hidden className="size-4 fill-current" />Finish</button>
        )}
        {state === 'finishing' && <p className="pb-2 text-center text-sm text-slate-300">Finishing…</p>}
        {result && (
          <div className="grid grid-cols-3 gap-2">
            <button className="btn bg-slate-800 text-white" onClick={dismiss}><X aria-hidden className="size-4" />Discard</button>
            <button className="btn bg-slate-800 text-white" onClick={() => { dismiss(); onEdit() }}><Pencil aria-hidden className="size-4" />Edit</button>
            <button className="btn bg-lime-300 text-black" onClick={() => { dismiss(); onSend(result) }}><Send aria-hidden className="size-4" />Send</button>
          </div>
        )}
      </div>
      <button className="btn-primary w-full" onClick={start} disabled={state !== 'idle'}>
        <Radio aria-hidden className="size-4" />{state === 'idle' ? 'Start live translation' : 'Live translation running'}
      </button>
      <p className="muted mt-2">English appears while you sign, a few seconds behind. Up to {MAX_SECONDS} seconds.</p>
    </>
  )
}
