import { useAuth } from "@/auth";
import { useNavigate } from "react-router-dom";

export default function AppHome() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="grid min-h-screen place-items-center bg-ink p-10 text-center">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-volt">{user?.role}</p>
        <h1 className="mt-2 font-display text-6xl uppercase">Hey, {user?.name}</h1>
        <p className="mt-3 text-white/50">The dashboard, sessions and bookings screens are coming next.</p>
        <button
          onClick={() => logout().then(() => nav("/"))}
          className="mt-8 rounded-full bg-volt px-6 py-3 text-sm font-bold uppercase text-ink"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
