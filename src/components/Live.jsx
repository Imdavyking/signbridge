import { useEffect, useRef, useState } from 'react'
import { Radio, Square } from 'lucide-react'
import { startLive } from '../lib/live.js'
import { unlockSpeech } from '../lib/speech.js'

const MAX_SECONDS = 60 // live video is billed, so a session cannot be left running

export default function Live({ onStart, onPartial, onFinal, onAbort, onError }) {
  const video = useRef(null)
  const session = useRef(null)
  const stream = useRef(null)
  const timer = useRef(null)
  const run = useRef(0)
  const [state, setState] = useState('idle') // idle | starting | live | finishing
  const [status, setStatus] = useState('')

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
        onPartial: (text) => current() && onPartial(text),
        onFinal: (text) => { if (current()) { end(); onFinal(text) } },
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

  return (
    <>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-slate-900">
        <video ref={video} playsInline muted className="h-full w-full object-contain" />
        {state === 'live' && <span className="absolute top-3 left-3 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white">Live</span>}
      </div>
      <div className="mt-3 flex gap-3">
        {state === 'idle' && <button className="btn-primary w-full" onClick={start}><Radio aria-hidden className="size-4" />Start live translation</button>}
        {state === 'live' && <button className="btn w-full bg-red-600 text-white" onClick={finish}><Square aria-hidden className="size-4 fill-current" />Finish</button>}
        {state !== 'idle' && <button className="btn-secondary w-full" onClick={() => { end(); onAbort() }}>Cancel</button>}
      </div>
      <p className="muted mt-2" role="status">{state === 'live' || state === 'finishing' ? `${status} The text is a rough draft and can change completely until you finish.` : status || `English appears while you sign, a few seconds behind. Up to ${MAX_SECONDS} seconds.`}</p>
    </>
  )
}
