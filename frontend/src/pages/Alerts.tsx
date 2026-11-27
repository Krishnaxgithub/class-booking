import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { Card, Eyebrow, Heading } from '../components/ui'

type AlertItem = {
  member_id: number
  name: string
  email: string
  membership_expires_on: string
  days_left: number
  expired: boolean
}

export default function Alerts() {
  const qc = useQueryClient()
  const { data, isLoading, error } = useQuery({
    queryKey: ['alerts'],
    queryFn: () => api<{ count: number; items: AlertItem[] }>('/alerts/expiry'),
  })

  const dismiss = useMutation({
    mutationFn: (memberId: number) => api(`/alerts/expiry/${memberId}/dismiss`, { method: 'POST' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['alerts'] })
      qc.invalidateQueries({ queryKey: ['alert-count'] })
    },
  })

  return (
    <>
      <Eyebrow>Memberships</Eyebrow>
      <Heading>
        Expiring <span className="text-accent">soon</span>
      </Heading>
      <p className="mt-2 text-sm text-muted">
        Members expiring within 7 days, or already expired. Dismissed alerts return if you set a new
        expiry date that again falls inside the 7-day window.
      </p>

      {isLoading && <p className="mt-8 text-muted">Loading…</p>}
      {error && <p className="mt-8 text-red-400">{(error as Error).message}</p>}
      {dismiss.error && <p className="mt-4 text-red-400">{(dismiss.error as Error).message}</p>}

      <div className="mt-8 space-y-3">
        {data?.items.length === 0 && <Card className="text-muted">No alerts. Every membership is healthy.</Card>}
        {data?.items.map((a) => (
          <Card key={a.member_id} className="flex flex-wrap items-center justify-between gap-4 !p-5">
            <div>
              <div className="font-semibold">{a.name}</div>
              <div className="text-sm text-muted">{a.email}</div>
            </div>
            <div className="flex items-center gap-4">
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  a.expired ? 'bg-red-500/15 text-red-300' : 'bg-amber-500/15 text-amber-300'
                }`}
              >
                {a.expired
                  ? `Expired ${Math.abs(a.days_left)}d ago`
                  : `Expires in ${a.days_left}d`}
              </span>
              <span className="text-sm text-muted">{a.membership_expires_on}</span>
              <button
                onClick={() => dismiss.mutate(a.member_id)}
                disabled={dismiss.isPending}
                className="rounded-full border border-line px-4 py-2 text-sm hover:border-accent disabled:opacity-50"
              >
                Dismiss
              </button>
            </div>
          </Card>
        ))}
      </div>
    </>
  )
}
