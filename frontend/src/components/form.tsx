import type { ReactNode } from "react";

export const inputCls =
  "w-full border border-bone/20 bg-transparent px-4 py-3 text-sm outline-none focus:border-volt";
export const selectCls =
  "w-full border border-bone/20 bg-panel px-4 py-3 text-sm outline-none focus:border-volt";
export const btnPrimary =
  "bg-volt px-5 py-3 text-sm font-bold uppercase tracking-wider text-onvolt disabled:opacity-60";
export const btnGhost =
  "border border-bone/30 px-4 py-2 text-sm font-semibold hover:border-volt hover:text-volt disabled:opacity-50";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold uppercase tracking-[0.2em] text-bone/50">{label}</span>
      <div className="mt-2">{children}</div>
      {hint && <span className="mt-1 block text-xs text-bone/40">{hint}</span>}
    </label>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return <p className="border border-red-400/40 px-3 py-2 text-sm text-red-300">{message}</p>;
}
