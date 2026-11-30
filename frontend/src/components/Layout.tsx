import ThemeToggle from "./ThemeToggle";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/api";
import { useAuth } from "@/auth";

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const staff = user?.role === "staff";

  const { data } = useQuery({
    queryKey: ["alert-count"],
    queryFn: () => api<{ count: number }>("/alerts/expiry/count"),
    enabled: staff,
    refetchInterval: 60_000,
  });

  const links = [
    ...(staff ? [{ to: "/app/dashboard", label: "Dashboard" }] : []),
    ...(staff ? [{ to: "/app/classes", label: "Classes" }] : []),
    { to: "/app/sessions", label: "Sessions" },
    { to: "/app/bookings", label: "Bookings" },
    ...(staff ? [{ to: "/app/members", label: "Members" }] : []),
    ...(staff ? [{ to: "/app/alerts", label: "Alerts" }] : []),
  ];

  return (
    <div className="min-h-screen bg-ink text-bone">
      <header className="border-b border-bone/15">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-3 px-6 py-4">
          <Link to="/" className="font-display text-3xl uppercase leading-none">
            PULSE<span className="text-volt">.</span>
          </Link>
          <nav className="flex flex-wrap gap-0.5">
            {links.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                className={({ isActive }) =>
                  `flex items-center gap-2 border-b-2 px-2.5 py-2 text-sm font-semibold uppercase tracking-wider ${
                    isActive ? "border-volt text-bone" : "border-transparent text-bone/50 hover:text-bone"
                  }`
                }
              >
                {l.label}
                {l.to === "/app/alerts" && !!data?.count && (
                  <span className="bg-volt px-1.5 py-0.5 text-xs font-bold text-onvolt">{data.count}</span>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-3">
            <span title={String(user?.name ?? "")} className="hidden text-xs uppercase tracking-[0.2em] text-bone/50 lg:block">{user?.role === "staff" ? "STUDIO ADMIN" : user?.role === "instructor" ? "INSTRUCTOR" : user?.role}</span>
            <ThemeToggle />
            <button
              onClick={() => logout().then(() => nav("/"))}
              className="border border-bone/30 px-4 py-2 text-sm font-semibold hover:border-volt hover:text-volt"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-12">
        <Outlet />
      </main>
    </div>
  );
}
