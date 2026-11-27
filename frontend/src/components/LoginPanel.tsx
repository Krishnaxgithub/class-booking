import { useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/auth";

const DEMOS = [
  { label: "Staff", email: "staff@pulsestudio.com", pw: "Staff123!" },
  { label: "Asha (instructor)", email: "asha@pulsestudio.com", pw: "Teach123!" },
  { label: "Dev (instructor)", email: "dev@pulsestudio.com", pw: "Teach123!" },
];

export default function LoginPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState(DEMOS[0].email);
  const [password, setPassword] = useState(DEMOS[0].pw);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email, password);
      onClose();
      nav("/app");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col border-l border-white/10 bg-panel p-8"
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 260 }}
          >
            <button onClick={onClose} className="absolute right-6 top-6 text-white/50 hover:text-white"><X /></button>
            <h2 className="mt-8 font-display text-5xl uppercase">Welcome <span className="text-volt">back</span></h2>
            <p className="mt-2 text-sm text-white/50">Pick a demo role or type your own login.</p>

            <div className="mt-6 flex flex-wrap gap-2">
              {DEMOS.map((d) => (
                <button
                  key={d.email}
                  onClick={() => { setEmail(d.email); setPassword(d.pw); }}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    email === d.email ? "border-volt bg-volt text-ink" : "border-white/15 text-white/70 hover:border-volt/60"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="mt-8 space-y-4">
              <input
                value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-volt"
              />
              <input
                type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password"
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 outline-none focus:border-volt"
              />
              {error && <p className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
              <button
                disabled={busy}
                className="w-full rounded-xl bg-volt py-3 text-sm font-bold uppercase tracking-wider text-ink disabled:opacity-60"
              >
                {busy ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
