import { useEffect, useState } from 'react'
import { useAuth } from '../auth/authContext'
import type { Tables } from '../lib/database.types'
import { supabase } from '../lib/supabase'

/** The user's quick phrases, in their chosen order. */
export function usePhrases() {
  const { user } = useAuth()
  const [phrases, setPhrases] = useState<Tables<'phrases'>[]>([])
  useEffect(() => {
    if (!user) return
    let active = true
    supabase
      .from('phrases')
      .select('*')
      .order('sort_order')
      .order('created_at')
      .then(({ data }) => {
        if (active) setPhrases(data ?? [])
      })
    return () => {
      active = false
    }
  }, [user])
  return phrases
}
