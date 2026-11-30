import { useState } from "react";
import { Phone } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api";
import Modal from "@/components/Modal";
import { ErrorBox, Field, btnGhost, btnPrimary, inputCls } from "@/components/form";
import { Card, Eyebrow, Heading } from "@/components/ui";

type Member = { id: number; name: string; email: string; mobile: string | null; membership_expires_on: string };

const todayIso = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const formatMobile = (m: string) => m.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");

function daysLeft(iso: string) {
  const a = new Date(todayIso() + "T00:00:00").getTime();
  const b = new Date(iso + "T00:00:00").getTime();
  return Math.round((b - a) / 86400000);
}

function MemberForm({ item, onClose }: { item: Member | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [name, setName] = useState(item?.name ?? "");
  const [email, setEmail] = useState(item?.email ?? "");
  const [expires, setExpires] = useState(item?.membership_expires_on ?? "");
  const [mobile, setMobile] = useState(item?.mobile ?? "");

  const save = useMutation({
    mutationFn: (body: object) =>
      item
        ? api(`/members/${item.id}`, { method: "PUT", body: JSON.stringify(body) })
        : api("/members", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["members"] });
      qc.invalidateQueries({ queryKey: ["members-all"] });
      qc.invalidateQueries({ queryKey: ["alerts"] });
      qc.invalidateQueries({ queryKey: ["alert-count"] });
      onClose();
    },
  });

  return (
    <Modal title={item ? "Edit member" : "New member"} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate({
            name: name.trim(),
            email: email.trim(),
            mobile: mobile.trim() || null,
            membership_expires_on: expires,
          });
        }}
      >
        <Field label="Name">
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required />
        </Field>
        <Field label="Email">
          <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Mobile number" hint="Optional. Indian mobile, with or without +91">
          <input className={inputCls} type="tel" inputMode="tel" placeholder="e.g. 98765 43210" value={mobile} onChange={(e) => setMobile(e.target.value)} />
        </Field>
        <Field label="Membership expires on" hint="Setting a later date re-arms the expiry alert if it falls within 7 days">
          <input className={inputCls} type="date" value={expires} onChange={(e) => setExpires(e.target.value)} required />
        </Field>
        {save.error && <ErrorBox message={(save.error as Error).message} />}
        <div className="flex gap-3 pt-2">
          <button className={btnPrimary} disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save member"}
          </button>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Members() {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Member | "new" | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["members"],
    queryFn: () => api<Member[]>("/members"),
  });

  const needle = search.trim().toLowerCase();
  const digits = /^[\d\s+\-()]+$/.test(needle)
    ? needle.replace(/\D/g, "").replace(/^(?:91|0)(?=\d{10}$)/, "")
    : "";
  const rows = (data ?? []).filter(
    (m) => !needle || m.name.toLowerCase().includes(needle) || m.email.toLowerCase().includes(needle) ||
      (digits.length > 0 && (m.mobile ?? "").includes(digits)),
  );

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Memberships</Eyebrow>
          <Heading>
            Your <span className="text-outline">members</span>
          </Heading>
        </div>
        <button className={btnPrimary} onClick={() => setEditing("new")}>New member</button>
      </div>

      <input className={inputCls + " mt-8 max-w-md"} placeholder="Filter by name, email or mobile"
        value={search} onChange={(e) => setSearch(e.target.value)} />
      {isLoading && <p className="mt-8 text-bone/50">Loading…</p>}
      {error && <p className="mt-8 text-red-300">{(error as Error).message}</p>}

      <div className="mt-6 space-y-2">
        {rows.map((m) => {
          const left = daysLeft(m.membership_expires_on);
          const tone =
            left < 0 ? "border-red-400/40 text-red-300"
            : left <= 7 ? "border-amber-400/40 text-amber-300"
            : "border-emerald-400/40 text-emerald-300";
          return (
            <Card key={m.id} className="flex flex-wrap items-center justify-between gap-4 !p-5">
              <div>
                <div className="font-semibold">{m.name}</div>
                <div className="text-sm text-bone/50">{m.email}</div>
                {m.mobile ? (
                  <a
                    href={`tel:${m.mobile}`}
                    className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold text-bone hover:text-volt"
                  >
                    <Phone size={14} className="text-volt" />
                    {formatMobile(m.mobile)}
                  </a>
                ) : (
                  <div className="mt-1 text-xs text-bone/30">No mobile number</div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <span className={`border px-3 py-1 text-xs font-semibold uppercase tracking-wider ${tone}`}>
                  {left < 0 ? `Expired ${Math.abs(left)}d ago` : left === 0 ? "Expires today" : `${left}d left`}
                </span>
                <span className="text-sm text-bone/50">{m.membership_expires_on}</span>
                <button className={btnGhost} onClick={() => setEditing(m)}>Edit</button>
              </div>
            </Card>
          );
        })}
        {!isLoading && rows.length === 0 && <Card className="text-bone/50">No members match.</Card>}
      </div>

      {editing && <MemberForm item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
