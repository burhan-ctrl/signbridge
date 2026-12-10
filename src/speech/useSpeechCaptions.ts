import { useCallback, useEffect, useRef, useState } from 'react'

const Recognizer = typeof window === 'undefined' ? undefined : (window.SpeechRecognition ?? window.webkitSpeechRecognition)
export const speechRecognitionSupported = Boolean(Recognizer)

const FRIENDLY_ERRORS: Record<string, string> = {
  'not-allowed': 'Microphone access was blocked. Allow it in the browser’s address bar.',
  'service-not-allowed': 'Speech recognition isn’t allowed in this browser.',
  'audio-capture': 'No microphone was found.',
  network: 'Speech recognition needs an internet connection.',
}

/**
 * Live captions from the microphone. Interim text updates as the person speaks;
 * each finished phrase is passed to `onFinal`. Chrome stops listening after a
 * silence, so the recognizer restarts itself while listening is on.
 */
export function useSpeechCaptions(lang: string, onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState<string | null>(null)
  const recognizer = useRef<SpeechRecognitionInstance | null>(null)
  const wanted = useRef(false)
  const onFinalRef = useRef(onFinal)
  useEffect(() => {
    onFinalRef.current = onFinal
  })

  const stop = useCallback(() => {
    wanted.current = false
    recognizer.current?.stop()
    setListening(false)
    setInterim('')
  }, [])

  const start = useCallback(() => {
    if (!Recognizer) return setError('This browser has no speech recognition. Use Chrome, Edge or Safari, or type instead.')
    recognizer.current?.abort()
    const rec = new Recognizer()
    rec.lang = lang
    rec.continuous = true
    rec.interimResults = true
    rec.onresult = (event) => {
      let pending = ''
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const text = result[0].transcript.trim()
        if (result.isFinal) {
          if (text) onFinalRef.current(text)
        } else {
          pending += `${result[0].transcript} `
        }
      }
      setInterim(pending.trim())
    }
    rec.onerror = (event) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return
      setError(FRIENDLY_ERRORS[event.error] ?? `Speech recognition error: ${event.error}`)
      if (event.error in FRIENDLY_ERRORS) stop()
    }
    rec.onend = () => {
      if (!wanted.current) return
      try {
        rec.start()
      } catch {
        // Already restarting.
      }
    }
    recognizer.current = rec
    wanted.current = true
    setError(null)
    setListening(true)
    rec.start()
  }, [lang, stop])

  useEffect(
    () => () => {
      wanted.current = false
      recognizer.current?.abort()
    },
    [],
  )

  return { supported: speechRecognitionSupported, listening, interim, error, start, stop }
}
