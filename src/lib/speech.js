export const speechSupported = 'speechSynthesis' in window

export function speak(text, voice) {
  if (!speechSupported || !text) return
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = voice?.lang ?? 'en-US'
  if (voice) utterance.voice = voice
  window.speechSynthesis.speak(utterance)
}

/** iPhones only speak later if speech was first started by a tap. Call this from the tap. */
export function unlockSpeech() {
  if (speechSupported) window.speechSynthesis.speak(new SpeechSynthesisUtterance(''))
}
