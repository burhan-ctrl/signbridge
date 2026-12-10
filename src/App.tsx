import { lazy, Suspense, type ComponentType, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { RequireAuth } from './auth/RequireAuth'
import { AppShell } from './components/AppShell'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { SettingsPage } from './pages/SettingsPage'
import { ProfileProvider } from './profile/ProfileProvider'

// Pages that use the camera pull in MediaPipe, so each page loads only when opened.
const page = <K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) =>
  lazy(() => load().then((m) => ({ default: m[name] })))
const ArPage = page(() => import('./pages/ArPage'), 'ArPage')
const HistoryPage = page(() => import('./pages/HistoryPage'), 'HistoryPage')
const LivePage = page(() => import('./pages/LivePage'), 'LivePage')
const RoomPage = page(() => import('./pages/RoomPage'), 'RoomPage')
const StudioPage = page(() => import('./pages/StudioPage'), 'StudioPage')
const WatchPage = page(() => import('./pages/WatchPage'), 'WatchPage')

const Loading = () => <p role="status" className="text-lg text-slate-300">Loading…</p>
const auth = (element: ReactNode) => (
  <RequireAuth>
    <Suspense fallback={<Loading />}>{element}</Suspense>
  </RequireAuth>
)

export function App() {
  return (
    <AuthProvider>
      <ProfileProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Navigate to="/live" replace />} />
              <Route path="login" element={<LoginPage />} />
              <Route path="live" element={auth(<LivePage />)} />
              <Route path="room/new" element={auth(<RoomPage />)} />
              {/* Anyone with a room link can join; they are signed in as a guest if needed. */}
              <Route path="room/:code" element={<RequireAuth autoGuest><Suspense fallback={<Loading />}><RoomPage /></Suspense></RequireAuth>} />
              <Route path="watch" element={auth(<WatchPage />)} />
              <Route path="ar" element={auth(<ArPage />)} />
              <Route path="studio" element={auth(<StudioPage />)} />
              <Route path="history" element={auth(<HistoryPage />)} />
              <Route path="settings" element={auth(<SettingsPage />)} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ProfileProvider>
    </AuthProvider>
  )
}
