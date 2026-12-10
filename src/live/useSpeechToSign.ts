import { useCallback, useEffect, useRef, useState } from 'react'
import { speechToSign } from '../lib/functions'
import type { PlanToken } from '../sign/types'

export type CaptionLine = {
  id: number | string
  text: string
  status: 'pending' | 'done' | 'fallback' | 'error'
}

export type SpeechToSignEvents = {
  /** A phrase was heard; its plan is on the way. */
  onStart?: (id: number, text: string) => void
  /** The plan is ready. Called in the order the phrases were spoken. */
  onPlan: (tokens: PlanToken[], caption: string, id: number, fallback: boolean) => void
  onFailed?: (id: number, text: string) => void
}

/**
 * Sends each finished phrase to the speech-to-sign function. Requests run in
 * parallel, but plans reach the avatar in the order the phrases were spoken.
 */
export function useSpeechToSign(language: string, getConversation: () => Promise<string>, events: SpeechToSignEvents) {
  const [lines, setLines] = useState<CaptionLine[]>([])
  const [error, setError] = useState<string | null>(null)
  const chain = useRef<Promise<void>>(Promise.resolve())
  const nextId = useRef(1)
  const handlers = useRef(events)
  useEffect(() => {
    handlers.current = events
  })

  const update = (id: number, patch: Partial<CaptionLine>) =>
    setLines((all) => all.map((line) => (line.id === id ? { ...line, ...patch } : line)))

  const translate = useCallback(
    (text: string) => {
      const id = nextId.current++
      setLines((all) => [...all, { id, text, status: 'pending' as const }].slice(-50))
      handlers.current.onStart?.(id, text)
      const request = getConversation()
        .then((conversationId) => speechToSign(text, language, conversationId))
        .catch((err: unknown) => ({ data: null, error: err instanceof Error ? err.message : String(err) }))
      chain.current = chain.current
        .then(async () => {
          const { data, error: err } = await request
          if (!data) {
            update(id, { status: 'error' })
            setError(err)
            handlers.current.onFailed?.(id, text)
            return
          }
          setError(null)
          const caption = data.caption || text
          update(id, { text: caption, status: data.fallback ? 'fallback' : 'done' })
          handlers.current.onPlan(data.tokens, caption, id, data.fallback)
        })
        .catch((err: unknown) => {
          // Never let one bad phrase stop the phrases after it.
          console.error('speech-to-sign playback failed', err)
          update(id, { status: 'error' })
        })
    },
    [getConversation, language],
  )

  return { lines, error, translate }
}
