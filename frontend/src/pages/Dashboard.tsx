import { useQuery } from '@tanstack/react-query'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { api } from '../api'
import { Card, Eyebrow, Heading, Stat, StatusPill } from '../components/ui'

type DashboardData = {
  sessions_today: number
  bookings_today: number
  no_shows_this_week: number
  members_waitlisted: number
  bookings_by_status: Record<string, number>
  bookings_by_class: { class_id: number; title: string; count: number }[]
  weekly_attendance: { week_start: string; attended: number }[]
}

const weekLabel = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })

export default function Dashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api<DashboardData>('/dashboard'),
  })

  if (isLoading) return <p className="text-muted">Loading dashboard…</p>
  if (error || !data) return <p className="text-red-400">{(error as Error)?.message ?? 'Failed to load'}</p>

  const chart = data.weekly_attendance.map((w) => ({ week: weekLabel(w.week_start), attended: w.attended }))
  const maxClass = Math.max(1, ...data.bookings_by_class.map((c) => c.count))

  return (
    <>
      <Eyebrow>Overview</Eyebrow>
      <Heading>
        Your studio, <span className="text-accent">today</span>
      </Heading>

      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat value={data.sessions_today} label="Sessions today" />
        <Stat value={data.bookings_today} label="Bookings made today" />
        <Stat value={data.no_shows_this_week} label="No-shows this week" />
        <Stat value={data.members_waitlisted} label="Members waitlisted" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <Eyebrow>Last 8 weeks</Eyebrow>
          <h2 className="mt-1 font-display text-xl font-bold uppercase">
            Attendance per <span className="text-accent">week</span>
          </h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart}>
                <CartesianGrid vertical={false} stroke="#35363d" />
                <XAxis dataKey="week" stroke="#a3a4ab" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis stroke="#a3a4ab" tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip
                  cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                  contentStyle={{ background: '#17181c', border: '1px solid #35363d', borderRadius: 12 }}
                />
                <Bar dataKey="attended" fill="#e5603a" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <Eyebrow>Breakdown</Eyebrow>
          <h2 className="mt-1 font-display text-xl font-bold uppercase">
            Bookings by <span className="text-accent">status</span>
          </h2>
          <ul className="mt-4 space-y-3">
            {Object.entries(data.bookings_by_status).map(([status, count]) => (
              <li key={status} className="flex items-center justify-between">
                <StatusPill status={status} />
                <span className="font-display text-lg font-bold">{count}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-4">
        <Eyebrow>Breakdown</Eyebrow>
        <h2 className="mt-1 font-display text-xl font-bold uppercase">
          Bookings by <span className="text-accent">class</span>
        </h2>
        <ul className="mt-4 space-y-4">
          {data.bookings_by_class.map((c) => (
            <li key={c.class_id}>
              <div className="flex justify-between text-sm">
                <span>{c.title}</span>
                <span className="text-muted">{c.count}</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-ink">
                <div className="h-2 rounded-full bg-accent" style={{ width: `${(c.count / maxClass) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
