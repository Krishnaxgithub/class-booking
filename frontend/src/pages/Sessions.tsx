import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api";
import { useAuth } from "@/auth";
import Modal from "@/components/Modal";
import { ErrorBox, Field, btnGhost, btnPrimary, inputCls, selectCls } from "@/components/form";
import GenerateSchedule from "@/components/GenerateSchedule";
import { Card, Eyebrow, Heading } from "@/components/ui";
import type { ClassItem } from "@/pages/Classes";
import { dayKey, dayLabel, endsAt, timeLabel, toLocalInput } from "@/lib/time";

type SessionItem = {
  id: number;
  class_id: number;
  class_title: string;
  starts_at: string;
  duration_min: number;
  capacity: number;
  room_id: number;
  room_name: string;
  primary_instructor_id: number;
  primary_instructor_name: string;
  co_instructors: { id: number; name: string }[];
};
type Lookup = { id: number; name: string };

const PAGE = 40;

function SessionForm({
  session,
  defaultClassId,
  classes,
  rooms,
  instructors,
  onClose,
}: {
  session: SessionItem | null;
  defaultClassId: string;
  classes: ClassItem[];
  rooms: Lookup[];
  instructors: Lookup[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [classId, setClassId] = useState(String(session?.class_id ?? defaultClassId));
  const [startsAt, setStartsAt] = useState(session ? toLocalInput(session.starts_at) : "");
  const [roomId, setRoomId] = useState(String(session?.room_id ?? ""));
  const [instructorId, setInstructorId] = useState(String(session?.primary_instructor_id ?? ""));
  const [duration, setDuration] = useState(session ? String(session.duration_min) : "");
  const [capacity, setCapacity] = useState(session ? String(session.capacity) : "");

  const chosen = classes.find((c) => String(c.id) === classId);
  const options = classes.filter((c) => !c.archived_at || c.id === session?.class_id);

  const save = useMutation({
    mutationFn: (body: object) =>
      session
        ? api(`/sessions/${session.id}`, { method: "PUT", body: JSON.stringify(body) })
        : api("/sessions", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sessions"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      onClose();
    },
  });

  function submit(e: React.SyntheticEvent) {
    e.preventDefault();
    save.mutate({
      class_id: Number(classId),
      starts_at: startsAt, // read by the server as studio-local time
      room_id: Number(roomId),
      primary_instructor_id: Number(instructorId),
      duration_min: duration ? Number(duration) : undefined,
      capacity: capacity ? Number(capacity) : undefined,
    });
  }

  return (
    <Modal title={session ? "Edit session" : "New session"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Class">
          <select className={selectCls} value={classId} onChange={(e) => setClassId(e.target.value)} required>
            <option value="" disabled>Choose a class</option>
            {options.map((c) => (
              <option key={c.id} value={c.id}>{c.title}</option>
            ))}
          </select>
        </Field>
        <Field label="Starts (studio time)">
          <input className={inputCls} type="datetime-local" value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)} required />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Room">
            <select className={selectCls} value={roomId} onChange={(e) => setRoomId(e.target.value)} required>
              <option value="" disabled>Choose</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
          <Field label="Primary instructor">
            <select className={selectCls} value={instructorId}
              onChange={(e) => setInstructorId(e.target.value)} required>
              <option value="" disabled>Choose</option>
              {instructors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Duration (min)" hint="Blank uses the class default">
            <input className={inputCls} type="number" min={1} max={600} value={duration}
              placeholder={chosen ? String(chosen.default_duration_min) : ""}
              onChange={(e) => setDuration(e.target.value)} />
          </Field>
          <Field label="Capacity" hint="Blank uses the class default">
            <input className={inputCls} type="number" min={1} max={500} value={capacity}
              placeholder={chosen ? String(chosen.default_capacity) : ""}
              onChange={(e) => setCapacity(e.target.value)} />
          </Field>
        </div>
        {save.error && <ErrorBox message={(save.error as Error).message} />}
        <div className="flex gap-3 pt-2">
          <button className={btnPrimary} disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save session"}
          </button>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}

function CoInstructors({ session, instructors }: { session: SessionItem; instructors: Lookup[] }) {
  const qc = useQueryClient();
  const [pick, setPick] = useState("");
  const taken = new Set([session.primary_instructor_id, ...session.co_instructors.map((c) => c.id)]);
  const available = instructors.filter((i) => !taken.has(i.id));

  const change = useMutation({
    mutationFn: ({ id, remove }: { id: number; remove: boolean }) =>
      api(`/sessions/${session.id}/co-instructors/${id}`, { method: remove ? "DELETE" : "POST" }),
    onSuccess: () => {
      setPick("");
      qc.invalidateQueries({ queryKey: ["sessions"] });
    },
  });

  return (
    <div className="mt-4 border-t border-bone/10 pt-4">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-bone/50">Co-instructors</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {session.co_instructors.length === 0 && <span className="text-sm text-bone/40">None yet</span>}
        {session.co_instructors.map((c) => (
          <span key={c.id} className="flex items-center gap-2 border border-bone/25 px-3 py-1 text-sm">
            {c.name}
            <button aria-label={`Remove ${c.name}`} className="text-bone/50 hover:text-red-300"
              disabled={change.isPending} onClick={() => change.mutate({ id: c.id, remove: true })}>×</button>
          </span>
        ))}
        {available.length > 0 && (
          <>
            <select className="border border-bone/20 bg-panel px-3 py-1 text-sm" value={pick}
              onChange={(e) => setPick(e.target.value)}>
              <option value="">Add instructor…</option>
              {available.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <button className={btnGhost} disabled={!pick || change.isPending}
              onClick={() => change.mutate({ id: Number(pick), remove: false })}>Add</button>
          </>
        )}
      </div>
      {change.error && <div className="mt-3"><ErrorBox message={(change.error as Error).message} /></div>}
    </div>
  );
}

export default function Sessions() {
  const { user } = useAuth();
  const staff = user?.role === "staff";
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const classId = params.get("class_id") ?? "";
  const [view, setView] = useState<"upcoming" | "past">("upcoming");
  const [limit, setLimit] = useState(PAGE);
  const [editing, setEditing] = useState<SessionItem | "new" | null>(null);
  const [openCo, setOpenCo] = useState<number | null>(null);
  const [generating, setGenerating] = useState(false);
  const [csvError, setCsvError] = useState("");

  const classes = useQuery({
    queryKey: ["classes", true],
    queryFn: () => api<ClassItem[]>("/classes?include_archived=true"),
  });
  const sessions = useQuery({
    queryKey: ["sessions", classId],
    queryFn: () => api<SessionItem[]>(`/sessions${classId ? `?class_id=${classId}` : ""}`),
  });
  const rooms = useQuery({
    queryKey: ["rooms"],
    queryFn: () => api<Lookup[]>("/lookups/rooms"),
    enabled: staff,
  });
  const instructors = useQuery({
    queryKey: ["instructors"],
    queryFn: () => api<Lookup[]>("/lookups/instructors"),
    enabled: staff,
  });

  async function downloadCsv(id: number) {
    setCsvError("");
    try {
      const base = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
      const res = await fetch(`${base}/sessions/${id}/attendance.csv`, { credentials: "include" });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.detail ?? "Export failed");
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `session-${id}-attendance.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setCsvError(err instanceof Error ? err.message : "Export failed");
    }
  }

  const remove = useMutation({
    mutationFn: (id: number) => api(`/sessions/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sessions"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const now = Date.now();
  const all = sessions.data ?? [];
  const isUpcoming = (s: SessionItem) => endsAt(s.starts_at, s.duration_min).getTime() >= now;
  const shown = all
    .filter((s) => (view === "upcoming" ? isUpcoming(s) : !isUpcoming(s)))
    .sort((a, b) => {
      const d = new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime();
      return view === "upcoming" ? d : -d;
    });
  const visible = shown.slice(0, limit);

  const groups: { key: string; items: SessionItem[] }[] = [];
  for (const s of visible) {
    const k = dayKey(s.starts_at);
    const last = groups[groups.length - 1];
    if (last && last.key === k) last.items.push(s);
    else groups.push({ key: k, items: [s] });
  }

  const filterClass = classes.data?.find((c) => String(c.id) === classId);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>{staff ? "Schedule" : "Your schedule"}</Eyebrow>
          <Heading>
            {staff ? "All " : "Your "}
            <span className="text-outline">sessions</span>
          </Heading>
        </div>
        {staff && (
          <div className="flex gap-3">
            <button className={btnGhost} onClick={() => setGenerating(true)}>Generate schedule</button>
            <button className={btnPrimary} onClick={() => setEditing("new")}>New session</button>
          </div>
        )}
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-4">
        <div className="flex border border-bone/20">
          {(["upcoming", "past"] as const).map((v) => (
            <button key={v} onClick={() => { setView(v); setLimit(PAGE); }}
              className={`px-4 py-2 text-sm font-semibold uppercase tracking-wider ${
                view === v ? "bg-volt text-onvolt" : "text-bone/60 hover:text-bone"
              }`}>
              {v}
            </button>
          ))}
        </div>
        <select className="border border-bone/20 bg-panel px-4 py-2 text-sm" value={classId}
          onChange={(e) => { setParams(e.target.value ? { class_id: e.target.value } : {}); setLimit(PAGE); }}>
          <option value="">All classes</option>
          {classes.data?.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        {filterClass && (
          <span className="text-sm text-bone/50">Showing sessions of {filterClass.title}</span>
        )}
      </div>

      {sessions.isLoading && <p className="mt-8 text-bone/50">Loading…</p>}
      {sessions.error && <p className="mt-8 text-red-300">{(sessions.error as Error).message}</p>}
      {csvError && <div className="mt-6"><ErrorBox message={csvError} /></div>}
      {remove.error && <div className="mt-6"><ErrorBox message={(remove.error as Error).message} /></div>}

      <div className="mt-8 space-y-10">
        {groups.map((g) => (
          <section key={g.key}>
            <h2 className="font-display text-3xl uppercase leading-none">
              {dayLabel(g.key)}
            </h2>
            <div className="mt-4 space-y-3">
              {g.items.map((s) => (
                <Card key={s.id} className="!p-5">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-6">
                      <div className="w-28 font-display text-3xl leading-none">
                        {timeLabel(s.starts_at)}
                        <span className="block text-xs font-sans uppercase tracking-[0.2em] text-bone/40">
                          to {timeLabel(endsAt(s.starts_at, s.duration_min))}
                        </span>
                      </div>
                      <div>
                        <div className="font-semibold uppercase tracking-wider">{s.class_title}</div>
                        <div className="text-sm text-bone/50">
                          {s.room_name} · {s.primary_instructor_name}
                          {s.co_instructors.length > 0 &&
                            ` + ${s.co_instructors.map((c) => c.name).join(", ")}`}
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="border border-bone/25 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-bone/70">
                        {s.capacity} spots
                      </span>
                      <button className={btnGhost} onClick={() => downloadCsv(s.id)}>Export CSV</button>
                      {staff && (
                        <>
                          <button className={btnGhost} onClick={() => setOpenCo(openCo === s.id ? null : s.id)}>
                            Co-instructors
                          </button>
                          <button className={btnGhost} onClick={() => setEditing(s)}>Edit</button>
                          <button className={btnGhost} disabled={remove.isPending}
                            onClick={() => {
                              if (window.confirm(`Delete ${s.class_title} on ${dayLabel(dayKey(s.starts_at))} at ${timeLabel(s.starts_at)}?`))
                                remove.mutate(s.id);
                            }}>
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  {staff && openCo === s.id && (
                    <CoInstructors session={s} instructors={instructors.data ?? []} />
                  )}
                </Card>
              ))}
            </div>
          </section>
        ))}
        {!sessions.isLoading && shown.length === 0 && (
          <Card className="text-bone/50">
            {staff ? "No sessions here." : "No sessions where you are the primary or co-instructor."}
          </Card>
        )}
        {shown.length > limit && (
          <button className={btnGhost} onClick={() => setLimit(limit + PAGE)}>
            Show more ({shown.length - limit} left)
          </button>
        )}
      </div>

      {staff && generating && classes.data && rooms.data && instructors.data && (
        <GenerateSchedule classes={classes.data} rooms={rooms.data} instructors={instructors.data}
          onClose={() => setGenerating(false)} />
      )}

      {staff && editing && classes.data && rooms.data && instructors.data && (
        <SessionForm
          session={editing === "new" ? null : editing}
          defaultClassId={classId}
          classes={classes.data}
          rooms={rooms.data}
          instructors={instructors.data}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
