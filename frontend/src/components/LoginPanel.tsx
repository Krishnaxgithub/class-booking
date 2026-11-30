import { useState } from "react";
import type { FormEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/auth";

const ROLES = [
  { label: "Admin", hint: "Full control of the studio", email: "staff@pulsestudio.com", pw: "Staff123!" },
  { label: "Instructor", hint: "Your sessions and attendance", email: "asha@pulsestudio.com", pw: "Teach123!" },
];

export default function LoginPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState(ROLES[0].email);
  const [password, setPassword] = useState(ROLES[0].pw);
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
            className="fixed inset-0 z-40 bg-black/70"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.aside
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col border-l border-bone/15 bg-panel p-8"
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 280 }}
          >
            <button onClick={onClose} className="absolute right-6 top-6 text-bone/50 hover:text-bone"><X /></button>
            <h2 className="mt-8 font-display text-5xl uppercase">Sign in</h2>
            <p className="mt-2 text-sm text-bone/50">Choose how you are signing in.</p>

            <div className="mt-6 grid grid-cols-2 gap-3">
              {ROLES.map((r) => (
                <button
                  key={r.email}
                  type="button"
                  onClick={() => { setEmail(r.email); setPassword(r.pw); setError(""); }}
                  className={`border p-4 text-left transition ${
                    email === r.email ? "border-volt bg-volt text-onvolt" : "border-bone/20 hover:border-bone/50"
                  }`}
                >
                  <span className="block font-display text-2xl uppercase">{r.label}</span>
                  <span className={`mt-1 block text-xs ${email === r.email ? "text-onvolt/70" : "text-bone/50"}`}>{r.hint}</span>
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="mt-8 space-y-4">
              <input
                value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email"
                className="w-full border border-bone/20 bg-transparent px-4 py-3 outline-none focus:border-volt"
              />
              <input
                type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password"
                className="w-full border border-bone/20 bg-transparent px-4 py-3 outline-none focus:border-volt"
              />
              {error && <p className="border border-red-400/40 px-3 py-2 text-sm text-red-300">{error}</p>}
              <button
                disabled={busy}
                className="w-full bg-volt py-3 text-sm font-bold uppercase tracking-wider text-onvolt disabled:opacity-60"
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
