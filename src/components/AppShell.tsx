import { NavLink, Outlet } from 'react-router'
import { isSupabaseConfigured } from '../lib/supabase'
import { UserMenu } from './UserMenu'

const NAV_ITEMS = [
  { to: '/live', label: 'Live' },
  { to: '/room/new', label: 'Room' },
  { to: '/watch', label: 'Watch' },
  { to: '/ar', label: 'AR' },
  { to: '/studio', label: 'Sign Studio' },
  { to: '/history', label: 'History' },
  { to: '/settings', label: 'Settings' },
] as const

function navClass({ isActive }: { isActive: boolean }) {
  const base = 'whitespace-nowrap rounded-lg px-3 py-2 text-base font-semibold'
  return isActive
    ? `${base} bg-accent text-slate-950`
    : `${base} text-slate-200 hover:bg-slate-800 hover:text-white`
}

export function AppShell() {
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-slate-950"
      >
        Skip to content
      </a>

      <header className="border-b border-slate-800 bg-slate-950/95">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:gap-6">
          <div className="flex items-center justify-between gap-4">
            <NavLink to="/live" className="flex items-center gap-2 text-xl font-bold tracking-tight">
              <img src="/favicon.svg" alt="" className="h-8 w-8" />
              SignBridge
            </NavLink>
            <div className="md:hidden">
              <UserMenu />
            </div>
          </div>
          <nav aria-label="Main" className="-mx-1 overflow-x-auto md:flex-1">
            <ul className="flex gap-1 px-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} className={navClass}>
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="hidden md:block">
            <UserMenu />
          </div>
        </div>
      </header>

      {!isSupabaseConfigured && (
        <div role="alert" className="bg-amber-950 px-4 py-3 text-center text-amber-100">
          Supabase isn't configured yet. Copy <code className="font-mono">.env.example</code> to{' '}
          <code className="font-mono">.env.local</code>, add your project URL and anon key, then
          restart <code className="font-mono">npm run dev</code>.
        </div>
      )}

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-800 px-4 py-4 text-center text-sm text-slate-300">
        Experimental. Not a replacement for a qualified interpreter.
      </footer>
    </div>
  )
}
