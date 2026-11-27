import { useEffect, useState } from "react";
import { api, type User } from "@/api";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState("staff@pulsestudio.com");
  const [password, setPassword] = useState("Staff123!");
  const [error, setError] = useState("");

  useEffect(() => {
    api<User>("/auth/me").then(setUser).catch(() => setUser(null));
  }, []);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      setUser(await api<User>("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }));
    } catch (err: any) {
      setError(err.message);
    }
  }

  if (user)
    return (
      <div className="p-10">
        <h1 className="text-2xl font-semibold">Signed in as {user.name} ({user.role})</h1>
        <button className="mt-4 rounded bg-violet-600 px-4 py-2"
          onClick={() => api("/auth/logout", { method: "POST" }).then(() => setUser(null))}>
          Sign out
        </button>
      </div>
    );

  return (
    <form onSubmit={login} className="mx-auto mt-32 w-80 space-y-3">
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <input className="w-full rounded bg-white/10 p-2" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input className="w-full rounded bg-white/10 p-2" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      {error && <p className="text-red-400">{error}</p>}
      <button className="w-full rounded bg-violet-600 p-2">Sign in</button>
    </form>
  );
}
