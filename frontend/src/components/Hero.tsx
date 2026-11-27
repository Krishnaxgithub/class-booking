import { animate, motion, useMotionValue, useSpring } from "framer-motion";
import { Activity, ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/auth";
import ClassDemo from "@/components/ClassDemo";

function Line({ children, delay = 0, outline = false }: { children: ReactNode; delay?: number; outline?: boolean }) {
  return (
    <span className="block overflow-hidden pb-1">
      <motion.span
        className={"block " + (outline ? "text-outline" : "")}
        initial={{ y: "110%" }}
        animate={{ y: 0 }}
        transition={{ duration: 0.85, delay, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {children}
      </motion.span>
    </span>
  );
}

function Counter({ to }: { to: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const c = animate(0, to, { duration: 2, ease: "easeOut", onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [to]);
  return <>{n.toLocaleString()}</>;
}

function Magnetic({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 300, damping: 18 });
  const sy = useSpring(y, { stiffness: 300, damping: 18 });
  return (
    <motion.button
      style={{ x: sx, y: sy }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - (r.left + r.width / 2)) * 0.3);
        y.set((e.clientY - (r.top + r.height / 2)) * 0.3);
      }}
      onMouseLeave={() => {
        x.set(0);
        y.set(0);
      }}
      className="group inline-flex items-center gap-2 rounded-full bg-volt px-7 py-4 text-sm font-bold uppercase tracking-wider text-ink shadow-[0_0_40px_rgba(198,255,61,0.35)]"
    >
      {children}
      <ArrowRight size={18} className="transition group-hover:translate-x-1" />
    </motion.button>
  );
}

export default function Hero({ onLogin }: { onLogin: () => void }) {
  const { user } = useAuth();
  return (
    <section className="relative min-h-screen overflow-hidden">
      <div className="grid-bg absolute inset-0" />
      <div className="pointer-events-none absolute -left-40 -top-40 h-[520px] w-[520px] rounded-full bg-volt/10 blur-[130px]" />
      <div className="pointer-events-none absolute -right-40 top-40 h-[520px] w-[520px] rounded-full bg-fuchsia-500/10 blur-[130px]" />

      <nav className="relative mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2 font-display text-2xl uppercase tracking-wider">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-volt text-ink"><Activity size={20} /></span>
          Pulse
        </div>
        {user ? (
          <Link to="/app" className="rounded-full bg-volt px-5 py-2 text-sm font-bold text-ink">Open dashboard</Link>
        ) : (
          <button onClick={onLogin} className="glass rounded-full px-5 py-2 text-sm font-semibold transition hover:border-volt/60">
            Staff and instructor sign in
          </button>
        )}
      </nav>

      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 pb-24 pt-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <motion.p
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="mb-6 inline-flex items-center gap-2 rounded-full border border-volt/30 bg-volt/10 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-volt"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-volt" /> Studio operating system
          </motion.p>

          <h1 className="font-display text-[clamp(3.4rem,10vw,8.5rem)] uppercase leading-[0.92]">
            <Line>Book. Sweat.</Line>
            <Line delay={0.12} outline>Repeat.</Line>
            <Line delay={0.24}>No paper.</Line>
          </h1>

          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}
            className="mt-7 max-w-xl text-lg text-white/60"
          >
            Schedules, members, waitlists and attendance in one place. Spots can never be overbooked,
            and the next person on the waitlist is promoted the moment someone cancels.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85 }}
            className="mt-9 flex flex-wrap items-center gap-5"
          >
            <Magnetic onClick={user ? () => (window.location.href = "/app") : onLogin}>
              {user ? "Open dashboard" : "Enter the studio"}
            </Magnetic>
            <a href="#demo" className="text-sm font-semibold text-white/70 underline-offset-4 hover:text-volt hover:underline">
              Try the waitlist demo
            </a>
          </motion.div>

          <div className="mt-14 grid max-w-md grid-cols-3 gap-6">
            {[
              { v: <Counter to={997} />, l: "Bookings" },
              { v: <Counter to={100} />, l: "Sessions" },
              { v: <>0</>, l: "Overbooked" },
            ].map((s) => (
              <div key={s.l}>
                <p className="font-display text-4xl text-volt">{s.v}</p>
                <p className="text-xs uppercase tracking-widest text-white/40">{s.l}</p>
              </div>
            ))}
          </div>
        </div>

        <ClassDemo />
      </div>
    </section>
  );
}
