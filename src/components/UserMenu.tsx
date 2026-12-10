import { NavLink } from 'react-router'
import { useAuth } from '../auth/authContext'
import { supabase } from '../lib/supabase'
import { useProfile } from '../profile/profileContext'

export function UserMenu() {
  const { user } = useAuth()
  const { profile } = useProfile()
  if (!user) {
    return (
      <NavLink to="/login" className="rounded-lg px-3 py-2 text-base font-semibold text-accent-2 hover:bg-slate-800">
        Sign in
      </NavLink>
    )
  }
  const name = profile?.display_name ?? (user.is_anonymous ? 'Guest' : user.email)
  return (
    <div className="flex items-center gap-2 text-base">
      <span className="max-w-40 truncate text-slate-200" title={name ?? undefined}>
        {name}
        {user.is_anonymous && <span className="ml-1 text-sm text-slate-400">(guest)</span>}
      </span>
      <button
        type="button"
        onClick={() => supabase.auth.signOut()}
        className="rounded-lg border border-slate-600 px-3 py-1.5 font-semibold hover:bg-slate-800"
      >
        Sign out
      </button>
    </div>
  )
}
