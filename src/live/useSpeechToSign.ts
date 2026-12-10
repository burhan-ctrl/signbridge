import { useCallback, useRef, useState } from 'react'
import { speechToSign } from '../lib/functions'
import type { PlanToken } from '../sign/types'

export type CaptionLine = {
  id: number
  text: string
  status: 'pending' | 'done' | 'fallback' | 'error'
}

/**
 * Sends each finished phrase to the speech-to-sign function. Requests run in
 * parallel, but plans reach the avatar in the order the phrases were spoken.
 */
export function useSpeechToSign(
  language: string,
  getConversation: () => Promise<string>,
  onPlan: (tokens: PlanToken[], caption: string) => void,
) {
  const [lines, setLines] = useState<CaptionLine[]>([])
  const [error, setError] = useState<string | null>(null)
  const chain = useRef<Promise<void>>(Promise.resolve())
  const nextId = useRef(1)

  const update = (id: number, patch: Partial<CaptionLine>) =>
    setLines((all) => all.map((line) => (line.id === id ? { ...line, ...patch } : line)))

  const translate = useCallback(
    (text: string) => {
      const id = nextId.current++
      setLines((all) => [...all, { id, text, status: 'pending' as const }].slice(-50))
      const request = getConversation()
        .then((conversationId) => speechToSign(text, language, conversationId))
        .catch((err: unknown) => ({ data: null, error: err instanceof Error ? err.message : String(err) }))
      chain.current = chain.current.then(async () => {
        const { data, error: err } = await request
        if (!data) {
          update(id, { status: 'error' })
          setError(err)
          return
        }
        setError(null)
        update(id, { text: data.caption || text, status: data.fallback ? 'fallback' : 'done' })
        onPlan(data.tokens, data.caption)
      }).catch((err: unknown) => {
        // Never let one bad phrase stop the phrases after it.
        console.error('speech-to-sign playback failed', err)
        update(id, { status: 'error' })
      })
    },
    [getConversation, language, onPlan],
  )

  return { lines, error, translate }
}
