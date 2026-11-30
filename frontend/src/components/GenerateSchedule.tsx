import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api";
import Modal from "@/components/Modal";
import { ErrorBox, Field, btnGhost, btnPrimary, inputCls, selectCls } from "@/components/form";
import type { ClassItem } from "@/pages/Classes";
import { dayKey, dayLabel, timeLabel } from "@/lib/time";

type Lookup = { id: number; name: string };
type Created = { id: number; starts_at: string; class_title?: string };
type Skipped = { starts_at_local?: string; starts_at?: string; date?: string; reason?: string; reasons?: string[]; message?: string };
type Result = { created?: Created[]; skipped?: Skipped[]; created_count?: number; skipped_count?: number };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function skippedWhen(s: Skipped) {
  if (s.starts_at_local) return s.starts_at_local;
  const v = s.starts_at ?? s.date;
  if (!v) return "";
  return v.length > 10 ? `${dayLabel(dayKey(v))} ${timeLabel(v)}` : dayLabel(v);
}

export default function GenerateSchedule({
  classes,
  rooms,
  instructors,
  onClose,
}: {
  classes: ClassItem[];
  rooms: Lookup[];
  instructors: Lookup[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [classId, setClassId] = useState("");
  const [instructorId, setInstructorId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [startTime, setStartTime] = useState("07:00");
  const [weekdays, setWeekdays] = useState<number[]>([0, 2]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [duration, setDuration] = useState("");
  const [capacity, setCapacity] = useState("");

  const chosen = classes.find((c) => String(c.id) === classId);
  const active = classes.filter((c) => !c.archived_at);

  const gen = useMutation({
    mutationFn: () =>
      api<Result>("/schedule/generate", {
        method: "POST",
        body: JSON.stringify({
          class_id: Number(classId),
          primary_instructor_id: Number(instructorId),
          room_id: Number(roomId),
          start_time: startTime,
          weekdays,
          start_date: startDate,
          end_date: endDate,
          duration_min: duration ? Number(duration) : undefined,
          capacity: capacity ? Number(capacity) : undefined,
        }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sessions"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  const toggleDay = (d: number) =>
    setWeekdays((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d].sort()));

  if (gen.data) {
    const created = gen.data.created ?? [];
    const skipped = gen.data.skipped ?? [];
    return (
      <Modal title="Schedule generated" onClose={onClose}>
        <div className="grid grid-cols-2 gap-3">
          <div className="border border-bone/15 p-4">
            <div className="font-display text-5xl leading-none text-volt">
              {gen.data.created_count ?? created.length}
            </div>
            <div className="mt-2 text-xs uppercase tracking-[0.2em] text-bone/50">Created</div>
          </div>
          <div className="border border-bone/15 p-4">
            <div className="font-display text-5xl leading-none">
              {gen.data.skipped_count ?? skipped.length}
            </div>
            <div className="mt-2 text-xs uppercase tracking-[0.2em] text-bone/50">Skipped</div>
          </div>
        </div>

        {created.length > 0 && (
          <div className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-bone/50">Created sessions</p>
            <ul className="mt-2 max-h-40 space-y-1 overflow-y-auto text-sm">
              {created.map((c) => (
                <li key={c.id}>{dayLabel(dayKey(c.starts_at))} · {timeLabel(c.starts_at)}</li>
              ))}
            </ul>
          </div>
        )}
        {skipped.length > 0 && (
          <div className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-300">
              Skipped, with the reason
            </p>
            <ul className="mt-2 max-h-48 space-y-2 overflow-y-auto text-sm">
              {skipped.map((s, i) => (
                <li key={i} className="border border-amber-400/30 px-3 py-2">
                  <b>{skippedWhen(s)}</b>
                  <div className="text-bone/60">
                    {s.reason ?? s.reasons?.join("; ") ?? s.message ?? JSON.stringify(s)}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-6">
          <button className={btnPrimary} onClick={onClose}>Done</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title="Generate schedule" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (weekdays.length === 0) return;
          gen.mutate();
        }}
      >
        <Field label="Class">
          <select className={selectCls} value={classId} onChange={(e) => setClassId(e.target.value)} required>
            <option value="" disabled>Choose a class</option>
            {active.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Instructor">
            <select className={selectCls} value={instructorId} onChange={(e) => setInstructorId(e.target.value)} required>
              <option value="" disabled>Choose</option>
              {instructors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </Field>
          <Field label="Room">
            <select className={selectCls} value={roomId} onChange={(e) => setRoomId(e.target.value)} required>
              <option value="" disabled>Choose</option>
              {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Repeats on">
          <div className="flex flex-wrap gap-2">
            {DAYS.map((d, i) => (
              <button type="button" key={d} onClick={() => toggleDay(i)}
                className={`border px-3 py-2 text-sm font-semibold ${
                  weekdays.includes(i) ? "border-volt bg-volt text-onvolt" : "border-bone/25 text-bone/60"
                }`}>
                {d}
              </button>
            ))}
          </div>
        </Field>
        <div className="grid grid-cols-3 gap-4">
          <Field label="Start time">
            <input className={inputCls} type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} required />
          </Field>
          <Field label="From">
            <input className={inputCls} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
          </Field>
          <Field label="To">
            <input className={inputCls} type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Duration (min)" hint="Blank uses the class default">
            <input className={inputCls} type="number" min={1} max={600} value={duration}
              placeholder={chosen ? String(chosen.default_duration_min) : ""} onChange={(e) => setDuration(e.target.value)} />
          </Field>
          <Field label="Capacity" hint="Blank uses the class default">
            <input className={inputCls} type="number" min={1} max={500} value={capacity}
              placeholder={chosen ? String(chosen.default_capacity) : ""} onChange={(e) => setCapacity(e.target.value)} />
          </Field>
        </div>
        <p className="text-xs text-bone/40">
          Sessions that clash with an existing instructor or room slot are skipped, and the report says why.
        </p>
        {gen.error && <ErrorBox message={(gen.error as Error).message} />}
        <div className="flex gap-3 pt-2">
          <button className={btnPrimary} disabled={gen.isPending || weekdays.length === 0}>
            {gen.isPending ? "Generating…" : "Generate"}
          </button>
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
        </div>
      </form>
    </Modal>
  );
}
