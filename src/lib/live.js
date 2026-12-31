import { api } from './api.js'

const CALLS = 'https://api.sign-speak.com/v1/realtime/calls'

/** Streams the camera to Sign-Speak over WebRTC. Resolves to { finish, close }. */
export async function startLive(stream, { onStatus, onPartial, onFinal, onError }) {
  const session = await api('/live', { method: 'POST' })
  const pc = new RTCPeerConnection({ iceServers: session.iceServers })
  let location = null
  let closed = false

  const close = () => {
    if (closed) return
    closed = true
    if (location) {
      fetch(location, { method: 'DELETE', headers: { Authorization: `Bearer ${session.secret}` }, keepalive: true }).catch(() => {})
    }
    pc.close()
  }
  const fail = (message) => {
    if (closed) return
    close()
    onError(message)
  }

  const channel = pc.createDataChannel('sign-speak-events')
  const send = (type) => channel.send(JSON.stringify({ type, event_id: `${type}-${Date.now()}` }))

  channel.onmessage = ({ data }) => {
    let event
    try { event = JSON.parse(data) } catch { return }
    if (event.type === 'session.waiting') onStatus('Waiting for a free live slot…')
    if (event.type === 'session.admitted') send('slr.start')
    if (event.type === 'slr.started') onStatus('Live. Start signing.')
    if (event.type === 'slr.transcript.delta') onPartial(event.text)
    if (event.type === 'slr.transcript.done') { onFinal(event.text); close() }
    if (event.type === 'session.ended') fail('The live session ended.')
    if (event.type === 'error') fail(event.error?.message || event.message || 'Live translation failed.')
  }
  pc.onconnectionstatechange = () => {
    if (pc.connectionState === 'failed') fail('The connection was lost. Try again, or record a video instead.')
  }

  try {
    // The service expects audio in the first media section and video in the second
    pc.addTransceiver('audio', { direction: 'inactive' })
    pc.addTrack(stream.getVideoTracks()[0], stream)
    await pc.setLocalDescription(await pc.createOffer())
    await new Promise((resolve) => {
      if (pc.iceGatheringState === 'complete') return resolve()
      pc.addEventListener('icegatheringstatechange', () => pc.iceGatheringState === 'complete' && resolve())
      setTimeout(resolve, 3000)
    })
    const res = await fetch(CALLS, {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.secret}`, 'Content-Type': 'application/sdp' },
      body: pc.localDescription.sdp,
    })
    if (!res.ok) throw new Error('Could not start live translation.')
    const path = res.headers.get('location')
    if (path) location = new URL(path, CALLS).href
    await pc.setRemoteDescription({ type: 'answer', sdp: await res.text() })
  } catch (e) {
    close()
    throw e
  }

  return {
    close,
    finish() {
      if (channel.readyState !== 'open') return fail('Live translation had not started yet.')
      send('slr.stop')
      onStatus('Finishing…')
      setTimeout(() => fail('No final translation arrived. Try again.'), 60_000)
    },
  }
}
