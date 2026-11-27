import { motion, useMotionTemplate, useMotionValue } from "framer-motion";
import { useState } from "react";
import Features from "@/components/Features";
import Hero from "@/components/Hero";
import LoginPanel from "@/components/LoginPanel";

const WORDS = ["Yoga", "HIIT", "Hip-Hop", "Pilates", "Contemporary", "Strength", "Spin", "Boxing"];

export default function Landing() {
  const [open, setOpen] = useState(false);
  const mx = useMotionValue(-600);
  const my = useMotionValue(-600);
  const spotlight = useMotionTemplate`radial-gradient(420px circle at ${mx}px ${my}px, rgba(198,255,61,0.10), transparent 65%)`;

  return (
    <div
      className="relative bg-ink text-white"
      onMouseMove={(e) => {
        mx.set(e.clientX);
        my.set(e.clientY);
      }}
    >
      <motion.div className="pointer-events-none fixed inset-0 z-30" style={{ background: spotlight }} />
      <Hero onLogin={() => setOpen(true)} />

      <div className="overflow-hidden border-y border-white/10 bg-volt py-4 text-ink">
        <div className="flex w-max animate-marquee gap-10 font-display text-3xl uppercase">
          {[...WORDS, ...WORDS].map((w, i) => (
            <span key={i} className="flex items-center gap-10">{w}<span>✦</span></span>
          ))}
        </div>
      </div>

      <Features />
      <footer className="border-t border-white/10 py-10 text-center text-sm text-white/40">
        Pulse Studio · class booking system
      </footer>
      <LoginPanel open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
