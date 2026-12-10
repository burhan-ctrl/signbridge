/** Speaks text with the chosen browser voice. Cancels anything still being spoken. */
export function speakText(text: string, voiceUri: string | null | undefined, rate: number, voices: SpeechSynthesisVoice[]) {
  if (!('speechSynthesis' in window) || !text.trim()) return false
  const utterance = new SpeechSynthesisUtterance(text)
  const voice = voices.find((v) => v.voiceURI === voiceUri)
  if (voice) utterance.voice = voice
  else utterance.lang = 'en-US'
  utterance.rate = rate
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(utterance)
  return true
}
