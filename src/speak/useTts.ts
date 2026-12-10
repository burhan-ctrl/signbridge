import { useCallback } from 'react'
import { useVoices } from '../lib/useVoices'
import { useProfile } from '../profile/profileContext'
import { speakText } from './tts'

/** Text-to-speech with the voice and rate from the user's settings. */
export function useTts() {
  const { profile } = useProfile()
  const voices = useVoices()
  const voiceUri = profile?.tts_voice
  const rate = profile?.tts_rate ?? 1
  const speak = useCallback((text: string) => speakText(text, voiceUri, rate, voices), [voiceUri, rate, voices])
  return { supported: 'speechSynthesis' in window, speak }
}
