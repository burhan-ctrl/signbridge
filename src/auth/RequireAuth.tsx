import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from './authContext'

type Props = {
  children: ReactNode
  /** Sign visitors in as guests instead of sending them to /login (used for room links). */
  autoGuest?: boolean
}

export function RequireAuth({ children, autoGuest = false }: Props) {
  const { user, loading } = useAuth()
  const location = useLocation()
  const [guestError, setGuestError] = useState<string | null>(null)
  const signingInAsGuest = autoGuest && !loading && !user && !guestError

  useEffect(() => {
    if (!signingInAsGuest) return
    supabase.auth.signInAnonymously().then(({ error }) => {
      if (error) setGuestError(error.message)
    })
  }, [signingInAsGuest])

  if (loading || signingInAsGuest) {
    return (
      <p role="status" className="text-lg text-slate-300">
        {signingInAsGuest ? 'Joining as a guest…' : 'Loading…'}
      </p>
    )
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname, guestError }} />
  }
  return children
}
