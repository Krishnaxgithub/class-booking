import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import { CheckCircle2, Clock, Sparkles } from "lucide-react";

type Phase = "idle" | "booked" | "waitlisted" | "promoted";

function Tilt({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rx = useSpring(useTransform(y, [-0.5, 0.5], [9, -9]), { stiffness: 220, damping: 18 });
  const ry = useSpring(useTransform(x, [-0.5, 0.5], [-9, 9]), { stiffness: 220, damping: 18 });
  return (
    <motion.div
      ref={ref}
      className={className}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      onMouseMove={(e) => {
        const r = ref.current!.getBoundingClientRect();
        x.set((e.clientX - r.left) / r.width - 0.5);
        y.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onMouseLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

function Ring({ pct }: { pct: number }) {
  const r = 22;
  const c = 2 * Math.PI * r;
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" className="-rotate-90">
      <circle cx="28" cy="28" r={r} fill="none" stroke="rgba(128,128,128,.25)" strokeWidth="5" />
      <motion.circle
        cx="28" cy="28" r={r} fill="none" stroke="#ff5a1f" strokeWidth="5" strokeLinecap="round"
        strokeDasharray={c} initial={false}
        animate={{ strokeDashoffset: c * (1 - pct) }} transition={{ duration: 0.6 }}
      />
    </svg>
  );
}

function Pill({ phase, waitPos, full }: { phase: Phase; waitPos: number; full: boolean }) {
  const map = {
    idle: full ? { t: "Full", c: "bg-red-400/15 text-red-300" } : { t: "Open", c: "bg-bone/10 text-bone/70" },
    booked: { t: "Booked", c: "bg-emerald-400/20 text-emerald-300" },
    waitlisted: { t: `Waitlisted #${waitPos}`, c: "bg-amber-400/20 text-amber-300" },
    promoted: { t: "Promoted by System", c: "bg-volt text-onvolt" },
  }[phase];
  return (
    <AnimatePresence mode="wait">
      <motion.span
        key={phase}
        initial={{ opacity: 0, y: 6, scale: 0.9 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -6 }}
        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${map.c}`}
      >
        {phase === "promoted" && <Sparkles size={12} />}
        {phase === "booked" && <CheckCircle2 size={12} />}
        {phase === "waitlisted" && <Clock size={12} />}
        {map.t}
      </motion.span>
    </AnimatePresence>
  );
}

type Props = { title: string; time: string; coach: string; capacity: number; initial: number; waiting: number };

function ClassCard({ title, time, coach, capacity, initial, waiting }: Props) {
  const [booked, setBooked] = useState(initial);
  const [phase, setPhase] = useState<Phase>("idle");
  const full = booked >= capacity;

  function act() {
    if (phase === "idle") {
      if (!full) {
        setBooked(booked + 1);
        setPhase("booked");
      } else setPhase("waitlisted");
    } else if (phase === "booked") {
      setBooked(booked - 1);
      setPhase("idle");
    } else if (phase === "waitlisted") setPhase("promoted");
    else setPhase("idle");
  }

  const label =
    phase === "idle" ? (full ? "Join waitlist" : "Book my spot")
    : phase === "booked" ? "Cancel booking"
    : phase === "waitlisted" ? "Simulate a cancellation"
    : "Reset demo";

  const hint =
    phase === "waitlisted" ? `Class is full. You are #${waiting + 1} in line. A cancellation promotes the earliest waitlisted member.`
    : phase === "promoted" ? "Promotion and cancellation happen in one transaction, logged in history as System."
    : null;

  return (
    <Tilt>
      <div className="glass rounded-2xl p-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="relative grid place-items-center">
            <Ring pct={phase === "promoted" ? 1 : booked / capacity} />
            <span className="absolute text-[11px] font-bold">{phase === "promoted" ? capacity : booked}/{capacity}</span>
          </div>
          <div className="min-w-[9rem] flex-1">
            <p className="font-display text-xl uppercase tracking-wide">{title}</p>
            <p className="text-sm text-bone/50">{time} · {coach}</p>
          </div>
          <Pill phase={phase} waitPos={waiting + 1} full={full} />
        </div>
        {hint && <p className="mt-3 text-xs leading-relaxed text-bone/60">{hint}</p>}
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={act}
          className={`mt-4 w-full rounded-xl py-2.5 text-sm font-semibold transition hover:bg-volt hover:text-onvolt ${phase === "idle" && full ? "border border-volt text-volt" : phase === "idle" ? "border border-transparent bg-bone text-ink" : "border border-transparent bg-bone/10"}`}
        >
          {label}
        </motion.button>
      </div>
    </Tilt>
  );
}

export default function ClassDemo() {
  return (
    <div id="demo" className="space-y-4">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-volt">Try it · real booking rules</p>
      <ClassCard title="Morning Vinyasa" time="07:00" coach="Asha Rao" capacity={12} initial={9} waiting={0} />
      <ClassCard title="Power HIIT" time="18:30" coach="Dev Malhotra" capacity={15} initial={15} waiting={2} />
      <ClassCard title="Hip-Hop Basics" time="19:00" coach="Meera Iyer" capacity={20} initial={14} waiting={0} />
    </div>
  );
}
