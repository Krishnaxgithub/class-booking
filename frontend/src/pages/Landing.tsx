import { useState } from "react";
import Features from "@/components/Features";
import Footer from "@/components/Footer";
import Hero from "@/components/Hero";
import LoginPanel from "@/components/LoginPanel";

const WORDS = ["Yoga", "HIIT", "Hip-Hop", "Pilates", "Contemporary", "Strength", "Spin", "Boxing"];

export default function Landing() {
  const [open, setOpen] = useState(false);
  return (
    <div className="bg-ink text-bone">
      <Hero onLogin={() => setOpen(true)} />

      <div className="overflow-hidden border-y border-ink bg-volt py-4 text-onvolt">
        <div className="flex w-max animate-marquee font-display text-3xl uppercase">
          {[...WORDS, ...WORDS, ...WORDS, ...WORDS, ...WORDS, ...WORDS].map((w, i) => (
            <span key={i} className="flex items-center gap-8 pr-8">{w}<span>/</span></span>
          ))}
        </div>
      </div>

      <Features />
      <Footer onLogin={() => setOpen(true)} />
      <LoginPanel open={open} onClose={() => setOpen(false)} />
    </div>
  );
}
