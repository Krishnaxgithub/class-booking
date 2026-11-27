import { motion } from "framer-motion";

const ROWS = [
  ["Sign-up sheet gets crossed out and squeezed", "Spots are locked, so the last one can never be double-booked"],
  ["Someone cancels and you phone the next name", "The next waitlisted member is promoted in the same step"],
  ["Binder pages with expiry dates", "Memberships expiring within 7 days show up as alerts"],
  ["Tip-Ex on the attendance list", "Booking history can't be edited or deleted, even by staff"],
  ["Rewriting the weekly timetable by hand", "Generate weeks of sessions and see which ones clashed"],
  ["Everyone sees everyone's class list", "Instructors see only their own sessions"],
];

export default function Features() {
  return (
    <section className="mx-auto max-w-7xl px-6 py-28">
      <h2 className="max-w-3xl font-display text-5xl uppercase leading-[1.02] md:text-7xl">
        The paper binder, <span className="text-outline">replaced</span>
      </h2>
      <div className="mt-14 border-t border-bone/15">
        <div className="hidden grid-cols-[3rem_1fr_1fr] gap-6 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-bone/40 md:grid">
          <span />
          <span>Before</span>
          <span className="text-volt">With Pulse</span>
        </div>
        {ROWS.map(([before, after], i) => (
          <motion.div
            key={before}
            initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }} transition={{ delay: i * 0.04 }}
            className="grid gap-2 border-t border-bone/15 py-6 md:grid-cols-[3rem_1fr_1fr] md:gap-6"
          >
            <span className="font-display text-2xl text-bone/30">{String(i + 1).padStart(2, "0")}</span>
            <p className="text-bone/45 line-through decoration-bone/25">{before}</p>
            <p className="text-lg font-medium">{after}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
