import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "@/api";
import { Card, Eyebrow, Heading, Stat, StatusPill } from "@/components/ui";

type DashboardData = {
  sessions_today: number;
  bookings_today: number;
  no_shows_this_week: number;
  members_waitlisted: number;
  bookings_by_status: Record<string, number>;
  bookings_by_class: { class_id: number; title: string; count: number }[];
  weekly_attendance: { week_start: string; attended: number }[];
};

const weekLabel = (iso: string) =>
  new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" });

const SectionTitle = ({ eyebrow, children }: { eyebrow: string; children: React.ReactNode }) => (
  <>
    <Eyebrow>{eyebrow}</Eyebrow>
    <h2 className="mt-1 font-display text-3xl uppercase leading-none">{children}</h2>
  </>
);

export default function Dashboard() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => api<DashboardData>("/dashboard"),
  });

  if (isLoading) return <p className="text-bone/50">Loading dashboard…</p>;
  if (error || !data) return <p className="text-red-300">{(error as Error)?.message ?? "Failed to load"}</p>;

  const chart = data.weekly_attendance.map((w) => ({ week: weekLabel(w.week_start), attended: w.attended }));
  const maxClass = Math.max(1, ...data.bookings_by_class.map((c) => c.count));

  return (
    <>
      <Eyebrow>Overview</Eyebrow>
      <Heading>
        Your studio, <span className="text-outline">today</span>
      </Heading>

      <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat value={data.sessions_today} label="Sessions today" to="/app/sessions" />
        <Stat value={data.bookings_today} label="Bookings made today" to="/app/bookings" />
        <Stat value={data.no_shows_this_week} label="No-shows this week" />
        <Stat value={data.members_waitlisted} label="Members waitlisted" to="/app/bookings?status=waitlisted" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <SectionTitle eyebrow="Last 8 weeks">
            Attendance per <span className="text-volt">week</span>
          </SectionTitle>
          <div className="mt-6 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart}>
                <CartesianGrid vertical={false} stroke="rgba(241,236,226,0.12)" />
                <XAxis dataKey="week" stroke="#9a958a" tickLine={false} axisLine={false} fontSize={12} />
                <YAxis stroke="#9a958a" tickLine={false} axisLine={false} fontSize={12} />
                <Tooltip
                  cursor={{ fill: "rgba(241,236,226,0.05)" }}
                  contentStyle={{ background: "#0c0c0b", border: "1px solid rgba(241,236,226,0.2)", borderRadius: 0 }}
                />
                <Bar dataKey="attended" fill="#ff5a1f" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <SectionTitle eyebrow="Breakdown">
            Bookings by <span className="text-volt">status</span>
          </SectionTitle>
          <ul className="mt-6 space-y-4">
            {Object.entries(data.bookings_by_status).map(([status, count]) => (
              <li key={status} className="flex items-center justify-between">
                <StatusPill status={status} />
                <span className="font-display text-3xl leading-none">{count}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-4">
        <SectionTitle eyebrow="Breakdown">
          Bookings by <span className="text-volt">class</span>
        </SectionTitle>
        <ul className="mt-6 space-y-5">
          {data.bookings_by_class.map((c) => (
            <li key={c.class_id}>
              <div className="flex justify-between text-sm">
                <span className="font-semibold uppercase tracking-wider">{c.title}</span>
                <span className="text-bone/50">{c.count}</span>
              </div>
              <div className="mt-2 h-2 bg-bone/10">
                <div className="h-2 bg-volt" style={{ width: `${(c.count / maxClass) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
