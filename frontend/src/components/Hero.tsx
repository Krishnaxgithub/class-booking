import ThemeToggle from "./ThemeToggle";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/auth";
import ClassDemo from "@/components/ClassDemo";

function Line({ children, delay = 0, outline = false }: { children: ReactNode; delay?: number; outline?: boolean }) {
  return (
    <span className="block overflow-hidden pb-1">
      <motion.span
        className={"block " + (outline ? "text-outline" : "")}
        initial={{ y: "110%" }}
        animate={{ y: 0 }}
        transition={{ duration: 0.8, delay, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {children}
      </motion.span>
    </span>
  );
}

function Magnetic({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 300, damping: 18 });
  const sy = useSpring(y, { stiffness: 300, damping: 18 });
  return (
    <motion.button
      style={{ x: sx, y: sy }}
      whileTap={{ scale: 0.96 }}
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
      className="group inline-flex items-center gap-2 bg-volt px-7 py-4 text-sm font-bold uppercase tracking-wider text-onvolt"
    >
      {children}
      <ArrowRight size={18} className="transition group-hover:translate-x-1" />
    </motion.button>
  );
}

export default function Hero({ onLogin }: { onLogin: () => void }) {
  const { user } = useAuth();
  const nav = useNavigate();
  return (
    <section className="relative min-h-screen">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
        <span className="font-display text-3xl uppercase tracking-wide">
          Pulse<span className="text-volt">.</span>
        </span>
        <div className="flex items-center gap-3">
        <ThemeToggle />
        {user ? (
          <Link to="/app" className="border border-bone/50 px-6 py-2.5 text-sm font-semibold uppercase tracking-wider transition hover:border-volt hover:bg-volt hover:text-onvolt">
            Open dashboard
          </Link>
        ) : (
          <button onClick={onLogin} className="border border-bone/50 px-6 py-2.5 text-sm font-semibold uppercase tracking-wider transition hover:border-volt hover:bg-volt hover:text-onvolt">
            Sign in
          </button>
        )}
      </div>
      </nav>

      <div className="mx-auto grid max-w-7xl items-center gap-16 px-6 pb-24 pt-16 lg:gap-20 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <p className="mb-8 text-sm font-semibold uppercase tracking-[0.2em] text-bone/50">
            Class booking for Pulse Studio
          </p>
          <h1 className="font-display text-[clamp(3.4rem,9.5vw,8rem)] uppercase leading-[0.93]">
            <Line>Class full?</Line>
            <Line delay={0.12} outline>Next name</Line>
            <Line delay={0.24}>moves up.</Line>
          </h1>

          <motion.p
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }}
            className="mt-10 max-w-lg text-lg leading-relaxed text-bone/65"
          >
            Staff schedule classes and manage members. Instructors mark who showed up.
            When someone cancels, the waitlist moves on its own.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85 }}
            className="mt-12 flex flex-wrap items-center gap-6"
          >
            <Magnetic onClick={user ? () => nav("/app") : onLogin}>
              {user ? "Open dashboard" : "Sign in"}
            </Magnetic>
            <a href="#demo" className="text-sm font-semibold text-bone/70 underline underline-offset-4 hover:text-volt">
              Try the waitlist
            </a>
          </motion.div>
        </div>

        <ClassDemo />
      </div>
    </section>
  );
}
