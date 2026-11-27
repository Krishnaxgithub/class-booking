export default function App() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#2a140c] via-ink to-surface p-8">
      <nav className="mx-auto flex max-w-5xl items-center justify-between rounded-full bg-white/5 px-6 py-3">
        <span className="font-display text-lg font-extrabold">
          <span className="text-accent">⚡</span>PULSE
        </span>
        <button className="rounded-full bg-accent px-5 py-2 text-sm font-semibold">Sign in</button>
      </nav>

      <main className="mx-auto mt-20 max-w-5xl">
        <p className="text-xs font-bold text-accent">Class Booking</p>
        <h1 className="mt-3 font-display text-6xl font-extrabold uppercase leading-tight">
          Fill every <span className="text-accent">spot</span><br />in every class
        </h1>
        <div className="mt-10 flex gap-10">
          {[['12', 'Sessions today'], ['27', 'Bookings'], ['3', 'Waitlisted']].map(([n, l]) => (
            <div key={l}>
              <div className="font-display text-4xl font-bold">
                {n}<span className="text-accent">+</span>
              </div>
              <div className="text-sm text-muted">{l}</div>
            </div>
          ))}
        </div>
        <div className="mt-10 flex gap-3">
          {['Yoga', 'HIIT', 'Dance', 'Pilates'].map((t) => (
            <span key={t} className="rounded-full border border-line px-4 py-2 text-sm text-muted">{t}</span>
          ))}
        </div>
      </main>
    </div>
  )
}
