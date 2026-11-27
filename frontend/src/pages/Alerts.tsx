import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api";
import { Card, Eyebrow, Heading } from "@/components/ui";

type AlertItem = {
  member_id: number;
  name: string;
  email: string;
  membership_expires_on: string;
  days_left: number;
  expired: boolean;
};

export default function Alerts() {
  const qc = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["alerts"],
    queryFn: () => api<{ count: number; items: AlertItem[] }>("/alerts/expiry"),
  });

  const dismiss = useMutation({
    mutationFn: (memberId: number) => api(`/alerts/expiry/${memberId}/dismiss`, { method: "POST" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["alerts"] });
      qc.invalidateQueries({ queryKey: ["alert-count"] });
    },
  });

  return (
    <>
      <Eyebrow>Memberships</Eyebrow>
      <Heading>
        Expiring <span className="text-outline">soon</span>
      </Heading>
      <p className="mt-4 max-w-xl text-sm text-bone/50">
        Members expiring within 7 days, or already expired. A dismissed alert returns if you set a new
        expiry date that again falls inside the 7-day window.
      </p>

      {isLoading && <p className="mt-8 text-bone/50">Loading…</p>}
      {error && <p className="mt-8 text-red-300">{(error as Error).message}</p>}
      {dismiss.error && <p className="mt-4 text-red-300">{(dismiss.error as Error).message}</p>}

      <div className="mt-10 space-y-3">
        {data?.items.length === 0 && <Card className="text-bone/50">No alerts. Every membership is healthy.</Card>}
        {data?.items.map((a) => (
          <Card key={a.member_id} className="flex flex-wrap items-center justify-between gap-4 !p-5">
            <div>
              <div className="font-semibold">{a.name}</div>
              <div className="text-sm text-bone/50">{a.email}</div>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <span
                className={`border px-3 py-1 text-xs font-semibold uppercase tracking-wider ${
                  a.expired ? "border-red-400/40 text-red-300" : "border-amber-400/40 text-amber-300"
                }`}
              >
                {a.expired ? `Expired ${Math.abs(a.days_left)}d ago` : `Expires in ${a.days_left}d`}
              </span>
              <span className="text-sm text-bone/50">{a.membership_expires_on}</span>
              <button
                onClick={() => dismiss.mutate(a.member_id)}
                disabled={dismiss.isPending}
                className="border border-bone/30 px-4 py-2 text-sm font-semibold hover:border-volt hover:text-volt disabled:opacity-50"
              >
                Dismiss
              </button>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
