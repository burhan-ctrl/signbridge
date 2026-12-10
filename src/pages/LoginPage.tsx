import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../auth/authContext'
import { inputClass, labelClass, primaryButton, secondaryButton } from '../components/ui/styles'
import { isSupabaseConfigured, supabase } from '../lib/supabase'

type Mode = 'sign-in' | 'sign-up'
type LocationState = { from?: string; guestError?: string | null } | null

export function LoginPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const state = useLocation().state as LocationState
  const next = state?.from && state.from !== '/login' ? state.from : '/live'

  const [mode, setMode] = useState<Mode>('sign-in')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(state?.guestError ?? null)
  const [notice, setNotice] = useState<string | null>(null)

  if (!loading && user) return <Navigate to={next} replace />

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    const result =
      mode === 'sign-in'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { data: { name } } })
    setBusy(false)
    if (result.error) return setError(result.error.message)
    if (!result.data.session) {
      setNotice(
        'Check your email to confirm your account. (For the demo, turn off "Confirm email" in Supabase Auth settings.)',
      )
      return
    }
    navigate(next, { replace: true })
  }

  async function continueAsGuest() {
    setBusy(true)
    setError(null)
    const { error: err } = await supabase.auth.signInAnonymously()
    setBusy(false)
    if (err) return setError(`${err.message} (Turn on anonymous sign-ins in Supabase Auth settings.)`)
    navigate(next, { replace: true })
  }

  const isSignUp = mode === 'sign-up'
  return (
    <section aria-labelledby="page-title" className="mx-auto max-w-md space-y-6">
      <h1 id="page-title" className="text-3xl font-bold tracking-tight">
        {isSignUp ? 'Create an account' : 'Sign in'}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        {isSignUp && (
          <div className="space-y-1">
            <label htmlFor="name" className={labelClass}>Your name</label>
            <input id="name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </div>
        )}
        <div className="space-y-1">
          <label htmlFor="email" className={labelClass}>Email</label>
          <input id="email" type="email" required className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div className="space-y-1">
          <label htmlFor="password" className={labelClass}>Password</label>
          <input
            id="password"
            type="password"
            required
            minLength={6}
            className={inputClass}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={isSignUp ? 'new-password' : 'current-password'}
          />
        </div>

        {error && <p role="alert" className="rounded-lg bg-red-950 px-3 py-2 text-red-100">{error}</p>}
        {notice && <p role="status" className="rounded-lg bg-sky-950 px-3 py-2 text-sky-100">{notice}</p>}

        <button type="submit" className={`${primaryButton} w-full`} disabled={busy || !isSupabaseConfigured}>
          {isSignUp ? 'Create account' : 'Sign in'}
        </button>
      </form>

      <button
        type="button"
        className="text-base font-semibold text-accent-2 underline underline-offset-4"
        onClick={() => setMode(isSignUp ? 'sign-in' : 'sign-up')}
      >
        {isSignUp ? 'I already have an account' : 'Create a new account'}
      </button>

      <div className="space-y-2 border-t border-slate-800 pt-6">
        <button type="button" className={`${secondaryButton} w-full`} onClick={continueAsGuest} disabled={busy || !isSupabaseConfigured}>
          Continue as guest
        </button>
        <p className="text-sm text-slate-300">No account needed. A guest can't get back to their data after signing out.</p>
      </div>
    </section>
  )
}
