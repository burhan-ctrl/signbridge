import { useCallback, useEffect, useRef, useState } from 'react'
import { signToSpeech } from '../lib/functions'
import type { TrayToken } from './SignTray'
import type { Spoken } from './types'

/** Sends recognized signs to sign-to-speech and hands back the sentence. */
export function useSignToSpeech(language: string, getConversation: () => Promise<string>, onResult: (spoken: Spoken) => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const onResultRef = useRef(onResult)
  useEffect(() => {
    onResultRef.current = onResult
  })

  const speakSigns = useCallback(
    async (tray: TrayToken[]) => {
      setBusy(true)
      setError(null)
      try {
        const tokens = tray.map(({ gloss, confidence, alternatives }) => ({ gloss, confidence, alternatives }))
        const { data, error: err } = await signToSpeech(tokens, language, await getConversation())
        if (!data) {
          setError(err)
          return false
        }
        onResultRef.current({
          text: data.text,
          alternatives: data.alternatives,
          needsConfirmation: data.needs_confirmation,
          fallback: data.fallback,
          source: 'signs',
        })
        return true
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
        return false
      } finally {
        setBusy(false)
      }
    },
    [language, getConversation],
  )

  return { busy, error, speakSigns }
}
