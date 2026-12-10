import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './auth/AuthProvider'
import { RequireAuth } from './auth/RequireAuth'
import { AppShell } from './components/AppShell'
import { ArPage } from './pages/ArPage'
import { HistoryPage } from './pages/HistoryPage'
import { LivePage } from './pages/LivePage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { RoomPage } from './pages/RoomPage'
import { SettingsPage } from './pages/SettingsPage'
import { StudioPage } from './pages/StudioPage'
import { WatchPage } from './pages/WatchPage'
import { ProfileProvider } from './profile/ProfileProvider'

const auth = (page: ReactNode) => <RequireAuth>{page}</RequireAuth>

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
              <Route path="room/:code" element={<RequireAuth autoGuest><RoomPage /></RequireAuth>} />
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
