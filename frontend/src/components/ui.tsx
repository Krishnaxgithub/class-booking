import type { ReactNode } from 'react'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-3xl bg-card p-6 ${className}`}>{children}</div>
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-bold text-accent">{children}</p>
}

export function Heading({ children }: { children: ReactNode }) {
  return (
    <h1 className="mt-2 font-display text-4xl font-extrabold uppercase leading-tight">{children}</h1>
  )
}

export function Stat({ value, label }: { value: number; label: string }) {
  return (
    <Card>
      <div className="font-display text-5xl font-bold">
        {value}
        <span className="text-accent">+</span>
      </div>
      <div className="mt-1 text-sm text-muted">{label}</div>
    </Card>
  )
}

export const STATUS_STYLE: Record<string, string> = {
  booked: 'bg-emerald-500/15 text-emerald-300',
  waitlisted: 'bg-amber-500/15 text-amber-300',
  attended: 'bg-sky-500/15 text-sky-300',
  no_show: 'bg-red-500/15 text-red-300',
  cancelled: 'bg-white/10 text-muted',
}

export function StatusPill({ status }: { status: string }) {
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLE[status] ?? ''}`}>
      {status.replace('_', ' ')}
    </span>
  )
}
