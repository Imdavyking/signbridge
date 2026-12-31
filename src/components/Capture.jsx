import { useEffect, useRef, useState } from 'react'
import { Camera, Circle, Square, Upload, Video } from 'lucide-react'

export default function Capture({ clip, onClip, onStartRecording, onError }) {
  const video = useRef(null)
  const stream = useRef(null)
  const recorder = useRef(null)
  const [mode, setMode] = useState('idle') // idle | live | recording

  const stopCamera = () => {
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
  }

  useEffect(() => () => {
    if (recorder.current) recorder.current.onstop = null
    stopCamera()
  }, [])

  useEffect(() => {
    if (!clip) return
    const url = URL.createObjectURL(clip)
    video.current.srcObject = null
    video.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [clip])

  async function openCamera() {
    try {
      stopCamera()
      stream.current = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
      onClip(null)
      video.current.removeAttribute('src')
      video.current.srcObject = stream.current
      await video.current.play()
      setMode('live')
    } catch {
      onError('Camera unavailable. Allow camera access, or upload a video instead.')
    }
  }

  function record() {
    const chunks = []
    const type = ['video/mp4', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t))
    const rec = new MediaRecorder(stream.current, type ? { mimeType: type } : undefined)
    rec.ondataavailable = (e) => chunks.push(e.data)
    rec.onstop = () => {
      stopCamera()
      setMode('idle')
      onClip(new Blob(chunks, { type: rec.mimeType.split(';')[0] }))
    }
    recorder.current = rec
    rec.start()
    onStartRecording()
    setMode('recording')
  }

  function upload(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 50e6) return onError('Please choose a clip under 50 MB.')
    stopCamera()
    setMode('idle')
    onClip(file)
  }

  const showVideo = mode !== 'idle' || clip

  return (
    <>
      <div className="relative grid aspect-video place-items-center overflow-hidden rounded-xl bg-slate-900">
        <video ref={video} playsInline muted controls={Boolean(clip)} className={`h-full w-full object-contain ${showVideo ? '' : 'hidden'}`} />
        {!showVideo && (
          <div className="text-center text-sm text-slate-400">
            <Video aria-hidden className="mx-auto mb-2 size-8" />
            Record or upload a short ASL clip
          </div>
        )}
        {mode === 'recording' && (
          <span className="absolute top-3 left-3 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white">Recording</span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        {mode === 'idle' && (
          <button className="btn-secondary" onClick={openCamera}><Camera aria-hidden className="size-4" />Use camera</button>
        )}
        {mode === 'live' && (
          <button className="btn-primary" onClick={record}><Circle aria-hidden className="size-4 fill-current" />Start recording</button>
        )}
        {mode === 'recording' && (
          <button className="btn bg-red-600 text-white" onClick={() => recorder.current.stop()}><Square aria-hidden className="size-4 fill-current" />Stop</button>
        )}
        <label className="btn-secondary cursor-pointer focus-within:outline-2 focus-within:outline-teal-600">
          <Upload aria-hidden className="size-4" />Upload video
          <input type="file" accept="video/*" className="sr-only" onChange={upload} disabled={mode === 'recording'} />
        </label>
      </div>
    </>
  )
}
