import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Alerts from './pages/Alerts'
import Placeholder from './pages/Placeholder'

export default function App() {
  const { user, loading } = useAuth()
  if (loading) return <div className="p-8 text-muted">Loading…</div>
  if (!user) return <Login />

  const staff = user.role === 'staff'
  const home = staff ? '/dashboard' : '/sessions'

  return (
    <Routes>
      <Route element={<Layout />}>
        {staff && <Route path="/dashboard" element={<Dashboard />} />}
        {staff && <Route path="/alerts" element={<Alerts />} />}
        {staff && <Route path="/classes" element={<Placeholder title="Classes" />} />}
        <Route path="/sessions" element={<Placeholder title="Sessions" />} />
        <Route path="/bookings" element={<Placeholder title="Bookings" />} />
        <Route path="*" element={<Navigate to={home} replace />} />
      </Route>
    </Routes>
  )
}
