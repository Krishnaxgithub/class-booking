import { NavLink, Outlet } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { useAuth } from '../auth'

export default function Layout() {
  const { user, logout } = useAuth()
  const staff = user?.role === 'staff'

  const { data } = useQuery({
    queryKey: ['alert-count'],
    queryFn: () => api<{ count: number }>('/alerts/expiry/count'),
    enabled: staff,
    refetchInterval: 60_000,
  })

  const links = [
    ...(staff ? [{ to: '/dashboard', label: 'Dashboard' }] : []),
    ...(staff ? [{ to: '/classes', label: 'Classes' }] : []),
    { to: '/sessions', label: 'Sessions' },
    { to: '/bookings', label: 'Bookings' },
    ...(staff ? [{ to: '/alerts', label: 'Alerts' }] : []),
  ]

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#2a140c] via-ink to-surface px-4 py-6">
      <nav className="mx-auto flex max-w-6xl items-center gap-2 rounded-full bg-white/5 px-5 py-3">
        <span className="mr-4 font-display text-lg font-extrabold">
          <span className="text-accent">⚡</span>PULSE
        </span>
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            className={({ isActive }) =>
              `flex items-center gap-2 rounded-full px-4 py-2 text-sm ${
                isActive ? 'bg-white/10 text-white' : 'text-muted hover:text-white'
              }`
            }
          >
            {l.label}
            {l.to === '/alerts' && !!data?.count && (
              <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-white">
                {data.count}
              </span>
            )}
          </NavLink>
        ))}
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-sm text-muted sm:block">
            {user?.name} · {user?.role}
          </span>
          <button onClick={logout} className="rounded-full bg-accent px-5 py-2 text-sm font-semibold">
            Sign out
          </button>
        </div>
      </nav>
      <main className="mx-auto mt-10 max-w-6xl">
        <Outlet />
      </main>
    </div>
  )
}
