import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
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

// Route protection (signed-in users only, guests for /room/:code) is added in Phase 1.
export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<Navigate to="/live" replace />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="live" element={<LivePage />} />
          <Route path="room/new" element={<RoomPage />} />
          <Route path="room/:code" element={<RoomPage />} />
          <Route path="watch" element={<WatchPage />} />
          <Route path="ar" element={<ArPage />} />
          <Route path="studio" element={<StudioPage />} />
          <Route path="history" element={<HistoryPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
