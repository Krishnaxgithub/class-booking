import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/api";
import Modal from "@/components/Modal";
import { ErrorBox, Field, btnGhost, btnPrimary, inputCls } from "@/components/form";
import { Card, Eyebrow, Heading } from "@/components/ui";

export type ClassItem = {
  id: number;
  title: string;
  description: string;
  discipline: string;
  default_duration_min: number;
  default_capacity: number;
  archived_at: string | null;
};

function ClassForm({
  item,
  disciplines,
  onClose,
}: {
  item: ClassItem | null;
  disciplines: string[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [title, setTitle] = useState(item?.title ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [discipline, setDiscipline] = useState(item?.discipline ?? "");
  const [duration, setDuration] = useState(String(item?.default_duration_min ?? 60));
  const [capacity, setCapacity] = useState(String(item?.default_capacity ?? 12));

  const save = useMutation({
    mutationFn: (body: object) =>
      item
        ? api(`/classes/${item.id}`, { method: "PUT", body: JSON.stringify(body) })
        : api("/classes", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["classes"] });
      onClose();
    },
  });

  function submit(e: React.SyntheticEvent) {
    e.preventDefault();
    save.mutate({
      title: title.trim(),
      description,
      discipline: discipline.trim(),
      default_duration_min: Number(duration),
      default_capacity: Number(capacity),
    });
  }

  return (
    <Modal title={item ? "Edit class" : "New class"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Title">
          <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required />
        </Field>
        <Field label="Discipline">
          <input
            className={inputCls}
            list="disciplines"
            value={discipline}
            onChange={(e) => setDiscipline(e.target.value)}
            required
          />
          <datalist id="disciplines">
            {disciplines.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </Field>
        <Field label="Description">
          <textarea
            className={inputCls}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Default duration (min)">
            <input className={inputCls} type="number" min={1} max={600} value={duration}
              onChange={(e) => setDuration(e.target.value)} required />
          </Field>
          <Field label="Default capacity">
            <input className={inputCls} type="number" min={1} max={500} value={capacity}
              onChange={(e) => setCapacity(e.target.value)} required />
          </Field>
        </div>
        {save.error && <ErrorBox message={(save.error as Error).message} />}
        <div className="flex gap-3 pt-2">
          <button className={btnPrimary} disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save class"}
          </button>
          <button type="button" className={btnGhost} onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

export default function Classes() {
  const qc = useQueryClient();
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<ClassItem | "new" | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["classes", showArchived],
    queryFn: () => api<ClassItem[]>(`/classes?include_archived=${showArchived}`),
  });

  const toggle = useMutation({
    mutationFn: ({ id, action }: { id: number; action: "archive" | "restore" }) =>
      api(`/classes/${id}/${action}`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["classes"] }),
  });

  const disciplines = Array.from(new Set(["Yoga", "Fitness", "Dance", "Pilates", ...(data ?? []).map((c) => c.discipline)]));

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Catalogue</Eyebrow>
          <Heading>
            Your <span className="text-outline">classes</span>
          </Heading>
        </div>
        <button className={btnPrimary} onClick={() => setEditing("new")}>
          New class
        </button>
      </div>

      <label className="mt-6 flex items-center gap-3 text-sm text-bone/60">
        <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)}
          className="accent-[#ff5a1f]" />
        Show archived classes
      </label>

      {isLoading && <p className="mt-8 text-bone/50">Loading…</p>}
      {error && <p className="mt-8 text-red-300">{(error as Error).message}</p>}
      {toggle.error && <div className="mt-6"><ErrorBox message={(toggle.error as Error).message} /></div>}

      <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data?.map((c) => (
          <Card key={c.id} className={`flex flex-col ${c.archived_at ? "opacity-60" : ""}`}>
            <div className="flex items-center justify-between">
              <span className="border border-bone/25 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-bone/70">
                {c.discipline}
              </span>
              {c.archived_at && (
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">Archived</span>
              )}
            </div>
            <h2 className="mt-4 font-display text-3xl uppercase leading-none">{c.title}</h2>
            <p className="mt-3 flex-1 text-sm text-bone/50">{c.description || "No description."}</p>
            <p className="mt-4 text-xs uppercase tracking-[0.2em] text-bone/50">
              {c.default_duration_min} min · {c.default_capacity} spots
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to={`/app/sessions?class_id=${c.id}`} className={btnGhost}>
                Sessions
              </Link>
              <button className={btnGhost} onClick={() => setEditing(c)}>
                Edit
              </button>
              <button
                className={btnGhost}
                disabled={toggle.isPending}
                onClick={() => toggle.mutate({ id: c.id, action: c.archived_at ? "restore" : "archive" })}
              >
                {c.archived_at ? "Restore" : "Archive"}
              </button>
            </div>
          </Card>
        ))}
        {data?.length === 0 && <Card className="text-bone/50">No classes to show.</Card>}
      </div>

      {editing && (
        <ClassForm
          item={editing === "new" ? null : editing}
          disciplines={disciplines}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
