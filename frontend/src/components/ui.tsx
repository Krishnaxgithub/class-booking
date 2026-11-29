import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`border border-bone/15 bg-panel p-6 ${className}`}>{children}</div>;
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-[0.25em] text-volt">{children}</p>;
}

export function Heading({ children }: { children: ReactNode }) {
  return <h1 className="mt-2 font-display text-5xl uppercase leading-none sm:text-6xl">{children}</h1>;
}

export function Stat({ value, label, to }: { value: number; label: string; to?: string }) {
  const body = (
    <>
      <div className="font-display text-7xl leading-none">{value}</div>
      <div className="mt-3 flex items-center justify-between text-xs uppercase tracking-[0.2em] text-bone/50">
        <span>{label}</span>
        {to && <span className="text-volt">View →</span>}
      </div>
    </>
  );
  if (!to) return <Card>{body}</Card>;
  return (
    <Link to={to} className="block border border-bone/15 bg-panel p-6 transition hover:border-volt">
      {body}
    </Link>
  );
}

export const STATUS_STYLE: Record<string, string> = {
  booked: "border-emerald-400/40 text-emerald-300",
  waitlisted: "border-amber-400/40 text-amber-300",
  attended: "border-sky-400/40 text-sky-300",
  no_show: "border-red-400/40 text-red-300",
  cancelled: "border-bone/20 text-bone/50",
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span
      className={`border px-3 py-1 text-xs font-semibold uppercase tracking-wider ${STATUS_STYLE[status] ?? ""}`}
    >
      {status.replace("_", " ")}
    </span>
  );
}
