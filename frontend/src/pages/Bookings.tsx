import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api";
import { useAuth } from "@/auth";
import Modal from "@/components/Modal";
import { ErrorBox, Field, btnGhost, btnPrimary, inputCls, selectCls } from "@/components/form";
import { Card, Eyebrow, Heading, StatusPill } from "@/components/ui";
import type { ClassItem } from "@/pages/Classes";
import { STUDIO_TZ, dayKey, dayLabel, timeLabel } from "@/lib/time";

type BookingRow = {
  id: number;
  member_id: number;
  member_name: string;
  member_email: string;
  session_id: number;
  status: string;
  created_at: string;
  class_title: string;
  session_starts_at: string;
};
type BookingPage = { total: number; page: number; page_size: number; items: BookingRow[] };
type EventRow = {
  id: number;
  event_type: "created" | "status_change" | "note";
  old_status: string | null;
  new_status: string | null;
  actor_name: string | null;
  note: string | null;
  created_at: string;
};
type SessionLite = { id: number; class_title: string; starts_at: string; class_id: number };
type MemberLite = { id: number; name: string; email: string; membership_expires_on?: string };

const PAGE_SIZE = 20;
const STATUSES = ["booked", "waitlisted", "attended", "no_show", "cancelled"];

const stamp = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    timeZone: STUDIO_TZ,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });

const sessionLabel = (s: { class_title: string; starts_at: string }) =>
  `${s.class_title} · ${dayLabel(dayKey(s.starts_at))} ${timeLabel(s.starts_at)}`;

function Timeline({ bookingId, canNote }: { bookingId: number; canNote: boolean }) {
  const qc = useQueryClient();
  const [note, setNote] = useState("");
  const events = useQuery({
    queryKey: ["booking-events", bookingId],
    queryFn: () => api<EventRow[]>(`/bookings/${bookingId}/events`),
  });
  const add = useMutation({
    mutationFn: (text: string) =>
      api(`/bookings/${bookingId}/notes`, { method: "POST", body: JSON.stringify({ note: text }) }),
    onSuccess: () => {
      setNote("");
      qc.invalidateQueries({ queryKey: ["booking-events", bookingId] });
    },
  });

  return (
    <div className="mt-4 border-t border-bone/10 pt-4">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-bone/50">
        History · cannot be edited or deleted
      </p>
      {events.isLoading && <p className="mt-3 text-sm text-bone/50">Loading…</p>}
      {events.error && <p className="mt-3 text-sm text-red-300">{(events.error as Error).message}</p>}
      <ol className="mt-4 space-y-4 border-l border-bone/20 pl-5">
        {events.data?.map((e) => (
          <li key={e.id} className="relative">
            <span className="absolute -left-[26px] top-1.5 h-2 w-2 bg-volt" />
            <div className="text-sm">
              {e.event_type === "created" && <>Created as <b className="uppercase">{e.new_status}</b></>}
              {e.event_type === "status_change" && (
                <>
                  <b className="uppercase">{e.old_status?.replace("_", " ")}</b> →{" "}
                  <b className="uppercase text-volt">{e.new_status?.replace("_", " ")}</b>
                </>
              )}
              {e.event_type === "note" && <>Note: <span className="text-bone/80">{e.note}</span></>}
              {e.event_type !== "note" && e.note && <span className="text-bone/50"> · {e.note}</span>}
            </div>
            <div className="text-xs text-bone/40">
              {stamp(e.created_at)} · {e.actor_name ?? "System"}
            </div>
          </li>
        ))}
      </ol>
      {canNote && (
        <form
          className="mt-5 flex gap-2"
          onSubmit={(ev) => {
            ev.preventDefault();
            if (note.trim()) add.mutate(note.trim());
          }}
        >
          <input className={inputCls} placeholder="Add a note for staff" value={note}
            onChange={(e) => setNote(e.target.value)} maxLength={2000} />
          <button className={btnGhost} disabled={add.isPending || !note.trim()}>Add</button>
        </form>
      )}
      {add.error && <div className="mt-3"><ErrorBox message={(add.error as Error).message} /></div>}
    </div>
  );
}

function NewBooking({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [memberId, setMemberId] = useState("");
  const [sessionId, setSessionId] = useState("");

  const members = useQuery({
    queryKey: ["members-all"],
    queryFn: async () => {
      const raw = await api<MemberLite[] | { items: MemberLite[] }>("/members");
      return Array.isArray(raw) ? raw : (raw.items ?? []);
    },
  });
  const sessions = useQuery({
    queryKey: ["sessions", ""],
    queryFn: () => api<SessionLite[]>("/sessions"),
  });

  const upcoming = (sessions.data ?? [])
    .filter((s) => new Date(s.starts_at).getTime() > Date.now())
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
  const today = dayKey(new Date().toISOString());

  const create = useMutation({
    mutationFn: () =>
      api("/bookings", {
        method: "POST",
        body: JSON.stringify({ member_id: Number(memberId), session_id: Number(sessionId) }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
  });

  return (
    <Modal title="New booking" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          create.mutate();
        }}
      >
        <Field label="Member">
          <select className={selectCls} value={memberId} onChange={(e) => setMemberId(e.target.value)} required>
            <option value="" disabled>Choose a member</option>
            {members.data?.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
                {m.membership_expires_on && m.membership_expires_on < today ? " (expired)" : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Session" hint="Full sessions place the member on the waitlist">
          <select className={selectCls} value={sessionId} onChange={(e) => setSessionId(e.target.value)} required>
            <option value="" disabled>Choose an upcoming session</option>
            {upcoming.map((s) => (
              <option key={s.id} value={s.id}>{sessionLabel(s)}</option>
            ))}
          </select>
        </Field>
        {members.error && <ErrorBox message={(members.error as Error).message} />}
        {create.error && <ErrorBox message={(create.error as Error).message} />}
        <div className="flex gap-3 pt-2">
          <button className={btnPrimary} disabled={create.isPending}>
            {create.isPending ? "Booking…" : "Book"}
          </button>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Bookings() {
  const { user } = useAuth();
  const staff = user?.role === "staff";
  const qc = useQueryClient();

  const [searchText, setSearchText] = useState("");
  const [q, setQ] = useState("");
  const [classId, setClassId] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [urlParams] = useSearchParams();
  const [status, setStatus] = useState(
    STATUSES.includes(urlParams.get("status") ?? "") ? (urlParams.get("status") as string) : "",
  );
  const [sort, setSort] = useState("created_at");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(searchText.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchText]);

  const classes = useQuery({
    queryKey: ["classes", true],
    queryFn: () => api<ClassItem[]>("/classes?include_archived=true"),
  });
  const classSessions = useQuery({
    queryKey: ["sessions", classId],
    queryFn: () => api<SessionLite[]>(`/sessions?class_id=${classId}`),
    enabled: !!classId,
  });

  const params = new URLSearchParams({ sort, order, page: String(page), page_size: String(PAGE_SIZE) });
  if (q) params.set("q", q);
  if (classId) params.set("class_id", classId);
  if (sessionId) params.set("session_id", sessionId);
  if (status) params.set("status", status);

  const list = useQuery({
    queryKey: ["bookings", params.toString()],
    queryFn: () => api<BookingPage>(`/bookings?${params.toString()}`),
    placeholderData: (prev) => prev,
  });

  const act = useMutation({
    mutationFn: ({ id, path, body }: { id: number; path: string; body?: object }) =>
      api(`/bookings/${id}/${path}`, { method: "POST", body: body ? JSON.stringify(body) : undefined }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["bookings"] });
      qc.invalidateQueries({ queryKey: ["booking-events"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  function toggleSort(field: string) {
    if (sort === field) setOrder(order === "asc" ? "desc" : "asc");
    else {
      setSort(field);
      setOrder("asc");
    }
    setPage(1);
  }

  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const from = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE);
  const arrow = (f: string) => (sort === f ? (order === "asc" ? " ↑" : " ↓") : "");
  const head = "text-left text-xs font-semibold uppercase tracking-[0.2em] text-bone/50";

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>{staff ? "Everything booked" : "Your sessions"}</Eyebrow>
          <Heading>
            {staff ? "All " : "Your "}
            <span className="text-outline">bookings</span>
          </Heading>
        </div>
        {staff && <button className={btnPrimary} onClick={() => setCreating(true)}>New booking</button>}
      </div>

      <div className="mt-8 grid gap-3 md:grid-cols-4">
        <input className={inputCls + " md:col-span-2"} placeholder="Search member name or email"
          value={searchText} onChange={(e) => setSearchText(e.target.value)} />
        <select className={selectCls} value={status}
          onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">Any status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
        </select>
        <button className={btnGhost}
          onClick={() => {
            setSearchText(""); setQ(""); setClassId(""); setSessionId(""); setStatus("");
            setSort("created_at"); setOrder("desc"); setPage(1);
          }}>
          Reset
        </button>
        <select className={selectCls} value={classId}
          onChange={(e) => { setClassId(e.target.value); setSessionId(""); setPage(1); }}>
          <option value="">All classes</option>
          {classes.data?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <select className={selectCls + " md:col-span-3"} value={sessionId} disabled={!classId}
          onChange={(e) => { setSessionId(e.target.value); setPage(1); }}>
          <option value="">{classId ? "All sessions of this class" : "Pick a class to filter by session"}</option>
          {[...(classSessions.data ?? [])]
            .sort((a, b) => new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime())
            .map((s) => <option key={s.id} value={s.id}>{sessionLabel(s)}</option>)}
        </select>
      </div>

      {list.error && <p className="mt-6 text-red-300">{(list.error as Error).message}</p>}
      {act.error && <div className="mt-6"><ErrorBox message={(act.error as Error).message} /></div>}

      <div className="mt-8 hidden grid-cols-12 gap-4 px-5 pb-2 md:grid">
        <button className={head + " col-span-4"} onClick={() => toggleSort("member_name")}>Member{arrow("member_name")}</button>
        <button className={head + " col-span-4"} onClick={() => toggleSort("session_start")}>Session{arrow("session_start")}</button>
        <button className={head + " col-span-2"} onClick={() => toggleSort("status")}>Status{arrow("status")}</button>
        <button className={head + " col-span-2"} onClick={() => toggleSort("created_at")}>Booked{arrow("created_at")}</button>
      </div>

      <div className={`space-y-2 ${list.isFetching ? "opacity-70" : ""}`}>
        {list.data?.items.map((b) => {
          const started = new Date(b.session_starts_at).getTime() <= Date.now();
          const expanded = open === b.id;
          const canCancel = staff && (b.status === "booked" || b.status === "waitlisted");
          const canSettle = b.status === "booked" && started;
          return (
            <Card key={b.id} className="!p-5">
              <div
                className="grid cursor-pointer gap-3 md:grid-cols-12 md:items-center md:gap-4"
                onClick={() => setOpen(expanded ? null : b.id)}
              >
                <div className="md:col-span-4">
                  <div className="font-semibold">{b.member_name}</div>
                  <div className="text-sm text-bone/50">{b.member_email}</div>
                </div>
                <div className="md:col-span-4">
                  <div className="text-sm font-semibold uppercase tracking-wider">{b.class_title}</div>
                  <div className="text-sm text-bone/50">
                    {dayLabel(dayKey(b.session_starts_at))} · {timeLabel(b.session_starts_at)}
                  </div>
                </div>
                <div className="md:col-span-2"><StatusPill status={b.status} /></div>
                <div className="text-sm text-bone/50 md:col-span-2">{stamp(b.created_at)}</div>
              </div>

              {expanded && (
                <>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {canSettle && (
                      <>
                        <button className={btnGhost} disabled={act.isPending}
                          onClick={() => act.mutate({ id: b.id, path: "attendance", body: { status: "attended" } })}>
                          Mark attended
                        </button>
                        <button className={btnGhost} disabled={act.isPending}
                          onClick={() => act.mutate({ id: b.id, path: "attendance", body: { status: "no_show" } })}>
                          Mark no-show
                        </button>
                      </>
                    )}
                    {canCancel && (
                      <button className={btnGhost} disabled={act.isPending}
                        onClick={() => {
                          if (window.confirm(`Cancel ${b.member_name}'s booking? If it was booked, the next waitlisted member is promoted.`))
                            act.mutate({ id: b.id, path: "cancel" });
                        }}>
                        Cancel booking
                      </button>
                    )}
                    {!canSettle && !canCancel && (
                      <span className="text-sm text-bone/40">No actions available for this booking.</span>
                    )}
                  </div>
                  <Timeline bookingId={b.id} canNote={staff} />
                </>
              )}
            </Card>
          );
        })}
        {list.data?.items.length === 0 && <Card className="text-bone/50">No bookings match.</Card>}
        {list.isLoading && <p className="text-bone/50">Loading…</p>}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 text-sm text-bone/60">
        <span>
          {from}–{to} of <b className="text-bone">{total}</b> bookings
        </span>
        <div className="flex items-center gap-3">
          <button className={btnGhost} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button className={btnGhost} disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      </div>

      {creating && <NewBooking onClose={() => setCreating(false)} />}
    </>
  );
}
