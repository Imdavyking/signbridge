import { useRef, useState } from 'react'
import { MapPin, MessageCircle, MessageSquare, Siren } from 'lucide-react'

export default function Emergency() {
  const dialog = useRef(null)
  const [location, setLocation] = useState('')
  const [status, setStatus] = useState('')
  const message = `I need help. I am deaf or cannot speak on a call. Please reply by text.${location ? ` My location: ${location}` : ''}`
  const q = encodeURIComponent(message)

  function locate() {
    if (!navigator.geolocation) return setStatus('Location is not available on this device.')
    setStatus('Finding your location…')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation(`https://maps.google.com/?q=${coords.latitude.toFixed(5)},${coords.longitude.toFixed(5)}`)
        setStatus('Location added.')
      },
      () => setStatus('Could not get your location. You can still send the message.'),
      { enableHighAccuracy: true, timeout: 15_000 },
    )
  }

  return (
    <>
      <button className="btn bg-red-600 text-white hover:bg-red-700" onClick={() => dialog.current.showModal()}>
        <Siren aria-hidden className="size-4" />Emergency
      </button>
      <dialog ref={dialog} aria-labelledby="emergency" className="card m-auto w-[min(28rem,calc(100%-2rem))] text-inherit backdrop:bg-slate-950/70">
        <h2 id="emergency" className="text-lg font-semibold">Ask for help</h2>
        <p className="mt-3 rounded-lg bg-slate-100 p-3 text-sm break-words dark:bg-slate-800">{message}</p>
        <button className="btn-secondary mt-3 w-full" onClick={locate}><MapPin aria-hidden className="size-4" />Add my location</button>
        <p className="muted mt-2" role="status">{status}</p>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <a className="btn-primary" href={`https://wa.me/?text=${q}`} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden className="size-4" />WhatsApp</a>
          <a className="btn-primary" href={`sms:?&body=${q}`}><MessageSquare aria-hidden className="size-4" />SMS</a>
        </div>
        <p className="muted mt-3">This only prepares a message. You choose the contact and press send. It does not contact emergency services.</p>
        <button className="btn-secondary mt-3 w-full" onClick={() => dialog.current.close()}>Close</button>
      </dialog>
    </>
  )
}
