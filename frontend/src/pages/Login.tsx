import { useState } from 'react'
import { useAuth } from '../auth'
import { Eyebrow } from '../components/ui'

export default function Login() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.SyntheticEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setBusy(false)
    }
  }

  const field =
    'w-full rounded-xl border border-line bg-ink px-4 py-3 text-sm outline-none focus:border-accent'

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#2a140c] via-ink to-surface p-6">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl bg-card p-8">
        <Eyebrow>Pulse Studio</Eyebrow>
        <h1 className="mt-2 font-display text-3xl font-extrabold uppercase leading-tight">
          Sign <span className="text-accent">in</span>
        </h1>
        <input className={field + ' mt-6'} placeholder="Email" value={email}
          onChange={(e) => setEmail(e.target.value)} />
        <input className={field + ' mt-3'} type="password" placeholder="Password" value={password}
          onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
        <button disabled={busy}
          className="mt-6 w-full rounded-full bg-accent py-3 text-sm font-semibold disabled:opacity-50">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  )
}
