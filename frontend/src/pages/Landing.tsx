import { useState } from "react";
import Features from "@/components/Features";
import Hero from "@/components/Hero";
import LoginPanel from "@/components/LoginPanel";

const WORDS = ["Yoga", "HIIT", "Hip-Hop", "Pilates", "Contemporary", "Strength", "Spin", "Boxing"];

export default function Landing() {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-ink text-bone">
      <Hero onLogin={() => setOpen(true)} />

      <div className="overflow-hidden border-y border-ink bg-volt py-4 text-onvolt">
        <div className="flex w-max animate-marquee gap-8 font-display text-3xl uppercase">
          {[...WORDS, ...WORDS].map((w, i) => (
            <span key={i} className="flex items-center gap-8">{w}<span>/</span></span>
          ))}
        </div>
      </div>

      <Features />
      <footer className="border-t border-bone/15 py-10 text-center text-sm text-bone/40">
        Pulse Studio
      </footer>
      <LoginPanel open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
