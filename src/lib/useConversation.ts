import { useCallback, useRef } from 'react'
import type { Enums } from './database.types'
import { supabase } from './supabase'

/** Creates the conversation row on first use, so opening a page doesn't leave empty conversations. */
export function useConversation(mode: Enums<'conversation_mode'>, roomCode?: string) {
  const id = useRef<Promise<string> | null>(null)
  return useCallback(() => {
    id.current ??= Promise.resolve(
      supabase
        .from('conversations')
        .insert({ mode, room_code: roomCode ?? null, title: `${mode} · ${new Date().toLocaleString()}` })
        .select('id')
        .single()
        .then(({ data, error }) => {
          if (error || !data) {
            id.current = null
            throw new Error(error?.message ?? 'Could not start a conversation.')
          }
          return data.id
        }),
    )
    return id.current
  }, [mode, roomCode])
}
