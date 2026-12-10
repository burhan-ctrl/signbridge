import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/authContext'
import type { TablesUpdate } from '../lib/database.types'
import { supabase } from '../lib/supabase'
import { ProfileContext, type Profile } from './profileContext'

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loadedFor, setLoadedFor] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) return
    let active = true
    supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
      .then(({ data, error: err }) => {
        if (!active) return
        setProfile(data)
        setError(err?.message ?? null)
        setLoadedFor(userId)
      })
    return () => {
      active = false
    }
  }, [userId])

  // Apply display preferences to the whole page.
  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--caption-scale', String(profile?.caption_scale ?? 1))
    root.dataset.contrast = profile?.high_contrast ? 'high' : 'normal'
  }, [profile?.caption_scale, profile?.high_contrast])

  const update = useCallback(
    async (patch: TablesUpdate<'profiles'>) => {
      if (!userId) return 'Not signed in'
      const { data, error: err } = await supabase
        .from('profiles')
        .update(patch)
        .eq('id', userId)
        .select()
        .single()
      if (err) return err.message
      setProfile(data)
      return null
    },
    [userId],
  )

  const current = userId && loadedFor === userId ? profile : null
  const value = useMemo(
    () => ({ profile: current, loading: Boolean(userId) && loadedFor !== userId, error, update }),
    [current, userId, loadedFor, error, update],
  )
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>
}
