// The studio's timezone. Must match STUDIO_TIMEZONE on the server.
export const STUDIO_TZ = "Asia/Kolkata";

const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: STUDIO_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function parts(value: string | Date) {
  const d = typeof value === "string" ? new Date(value) : value;
  return Object.fromEntries(fmt.formatToParts(d).map((p) => [p.type, p.value]));
}

/** Value for <input type="datetime-local">, in studio time. */
export function toLocalInput(iso: string) {
  const p = parts(iso);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

export function dayKey(iso: string) {
  const p = parts(iso);
  return `${p.year}-${p.month}-${p.day}`;
}

export function dayLabel(key: string) {
  return new Date(key + "T12:00:00").toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "short",
  });
}

export function timeLabel(value: string | Date) {
  const p = parts(value);
  return `${p.hour}:${p.minute}`;
}

export function endsAt(iso: string, durationMin: number) {
  return new Date(new Date(iso).getTime() + durationMin * 60000);
}
