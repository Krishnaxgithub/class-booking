import { motion } from "framer-motion";
import { BellRing, CalendarRange, History, ListOrdered, Lock, ShieldCheck } from "lucide-react";

const ITEMS = [
  { icon: ShieldCheck, t: "Roles enforced on the server", d: "Staff run the studio. Instructors see only their own sessions and mark attendance." },
  { icon: Lock, t: "No overbooking, ever", d: "Row locks make the last spot safe even when six people tap at once." },
  { icon: ListOrdered, t: "Automatic waitlist promotion", d: "A cancellation promotes the next member in the same transaction." },
  { icon: CalendarRange, t: "Recurring schedule generator", d: "Generate weeks of sessions and see exactly which ones clashed and why." },
  { icon: History, t: "Immutable history", d: "Every booking has a timeline the database itself refuses to edit or delete." },
  { icon: BellRing, t: "Expiry alerts", d: "Expiring memberships surface early, and come back if a new date is also close." },
];

export default function Features() {
  return (
    <section className="relative mx-auto max-w-7xl px-6 py-28">
      <p className="text-xs font-semibold uppercase tracking-[0.25em] text-volt">Built for the front desk</p>
      <h2 className="mt-3 max-w-2xl font-display text-5xl uppercase leading-tight md:text-6xl">
        Everything the paper binder <span className="text-outline">could not do</span>
      </h2>
      <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {ITEMS.map(({ icon: Icon, t, d }, i) => (
          <motion.div
            key={t}
            initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }} transition={{ delay: i * 0.06 }}
            whileHover={{ y: -8 }}
            className="glass group rounded-2xl p-6 transition hover:border-volt/50 hover:shadow-[0_0_40px_rgba(198,255,61,0.12)]"
          >
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-volt/10 text-volt transition group-hover:bg-volt group-hover:text-ink">
              <Icon size={22} />
            </span>
            <h3 className="mt-5 text-lg font-semibold">{t}</h3>
            <p className="mt-2 text-sm leading-relaxed text-white/55">{d}</p>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
