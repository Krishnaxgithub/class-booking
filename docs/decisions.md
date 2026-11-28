# Decisions

At least five entries. At least one must be a decision later reversed (add a **Later reversed:** line).

## Decision 1
- **Chose:** FastAPI + React + PostgreSQL
- **Rejected:** Django (server-rendered)
- **Why:** Wanted a separate typed API and a modern SPA UI.

## Decision 2
- **Chose:** Store all timestamps in UTC, one studio timezone for "session has passed"
- **Rejected:** Per-user timezones
- **Why:** One studio, one clock; avoids ambiguity.

## Decision 3
- **Chose:** Enums as varchar + CHECK constraint
- **Rejected:** Native Postgres enums
- **Why:** Easier to change in migrations.

## Decision 4
- **Chose:** Custom Tailwind components in a dark/orange theme
- **Rejected:** shadcn/ui
- **Why:** A reference design with a distinct look (charcoal + burnt orange, heavy uppercase headlines, pill shapes) would have fought shadcn's default styling.
- **Later reversed:** I first planned shadcn/ui, then dropped it once I picked the visual direction.

## Decision 5
- **Chose:** Archiving sets `archived_at` (soft archive) and default lists hide archived classes
- **Rejected:** Deleting classes, or an `is_archived` boolean
- **Why:** Archiving must not destroy sessions or bookings. A timestamp also records when it happened and restoring is just clearing it.

## Decision 6
- **Chose:** Booking history lives in an append-only table, protected by a Postgres trigger that rejects UPDATE and DELETE
- **Rejected:** Relying on application code alone to never edit history
- **Why:** The brief says staff cannot rewrite history either. A trigger holds even against a bug or a direct SQL session. Verified by trying both operations inside a rolled-back transaction.

## Decision 7
- **Chose:** Alert dismissals are stored per (member, expiry date)
- **Rejected:** A single "dismissed" flag on the member
- **Why:** A new later expiry date automatically has no matching dismissal, so the alert returns when that date enters the 7-day window. Verified by smoke_alerts.

## Decision 8
- **Chose:** Smoke scripts look up rooms, instructors and classes by name
- **Rejected:** Hardcoded database ids
- **Why:** The scripts assumed ids from another database and failed here with "Room not found". Name lookups make them work on any database, including the deployed one.

## Decision 9
- **Chose:** The original sharp design: near-black background, Anton display font, bone text, a single orange accent, hard borders and square corners
- **Rejected:** A rounded dark theme with pill buttons and soft cards, which I built over the original by mistake
- **Why:** Seen running, the rounded theme looked generic. The original is more distinctive, and its landing copy states the real booking rules.
- **Later reversed:** Yes. I replaced the original frontend, then restored it from git history (`git checkout <commit> -- <files>`) and restyled the dashboard and alerts screens to match.

## Decision 9
- **Chose:** The original sharp design: near-black background, Anton display font, bone text, a single orange accent, hard borders and square corners
- **Rejected:** A rounded dark theme with pill buttons and soft cards, which I built over the original by mistake
- **Why:** Seen running, the rounded theme looked generic. The original is more distinctive, and its landing copy states the real booking rules.
- **Later reversed:** Yes. I replaced the original frontend, then restored it from git history (`git checkout <commit> -- <files>`) and restyled the dashboard and alerts screens to match.
