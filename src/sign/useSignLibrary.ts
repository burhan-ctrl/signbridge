import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../auth/authContext'
import type { PlaybackLibrary } from '../avatar/clips'
import type { Tables } from '../lib/database.types'
import { supabase } from '../lib/supabase'
import type { SignKeyframes } from './types'

export type SignRow = Tables<'signs'>

/** Every sign the user can see in their language: their own recordings plus public ones. */
export function useSignLibrary(language: string | undefined) {
  const { user } = useAuth()
  const [rows, setRows] = useState<SignRow[]>([])
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Bumping the version re-runs the fetch (after saving, deleting or sharing a sign).
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => setVersion((v) => v + 1), [])

  useEffect(() => {
    if (!language) return
    let active = true
    supabase
      .from('signs')
      .select('*')
      .eq('language', language)
      .order('created_at', { ascending: false })
      .then(({ data, error: err }) => {
        if (!active) return
        setRows(data ?? [])
        setError(err?.message ?? null)
        setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [language, version])

  // The avatar plays your own newest recording of a gloss, or else the newest public one.
  const playback = useMemo<PlaybackLibrary>(() => {
    const map: PlaybackLibrary = new Map()
    const ordered = [...rows.filter((r) => r.owner_id === user?.id), ...rows.filter((r) => r.owner_id !== user?.id)]
    for (const row of ordered) {
      if (!map.has(row.gloss)) map.set(row.gloss, row.keyframes as unknown as SignKeyframes)
    }
    return map
  }, [rows, user?.id])

  return { rows, playback, loading: !loaded, error, reload }
}
