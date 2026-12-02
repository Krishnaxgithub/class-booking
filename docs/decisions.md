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

## Decision 10
- **Chose:** Vercel forwards `/api/*` to the Render API, so the browser only ever talks to one domain.
- **Rejected:** Calling Render directly from the browser with a cross-site cookie (`SameSite=None; Secure`).
- **Why:** Browsers increasingly block cross-site cookies, and a blocked cookie means nobody can stay signed in. Proxying keeps the cookie first-party with `SameSite=Lax; Secure`. Cost: the first request after Render sleeps also goes through the proxy, and I did not find a documented proxy timeout, so that first request may fail until the API is awake.

## Decision 11
- **Chose:** Supabase's shared pooler in session mode (port 5432).
- **Rejected:** The direct connection and the transaction pooler (port 6543).
- **Why:** On the free plan the direct connection is IPv6-only and I did not confirm that Render can reach IPv6. Transaction mode drops session-level state. The app's locks are row locks and a transaction-level advisory lock, which would work in either pooler mode, so this was the cautious choice, not a necessity.

## Decision 12
- **Chose:** `Cache-Control: no-store` on every API response.
- **Rejected:** Relying on the platform's default caching.
- **Why:** Vercel can cache responses forwarded from an external origin, and every response here depends on who is signed in.

## Decision 13
- **Chose:** An optional `mobile` column on members, validated on the server as an Indian mobile number (10 digits starting 6 to 9, optional +91, 91 or 0 prefix) and stored as `+91XXXXXXXXXX`.
- **Rejected:** A required field, a unique constraint, free text, and international numbers.
- **Why:** Members in India are reached by phone or WhatsApp, but the brief only requires name, email and expiry, and existing members have no number, so it had to be optional. Normalising keeps search and phone links consistent. It is not unique because families often share a number. Cost: a member with a foreign number would be rejected until the rule is relaxed.

## Decision 14
- **Chose:** Lock the session row (`SELECT ... FOR UPDATE`) inside every booking, cancel and attendance call, then count booked seats and decide booked or waitlisted.
- **Rejected:** Counting seats and inserting without a lock, a stored "booked count" column on the session, and raising the transaction isolation level for the whole app.
- **Why:** Two requests for the last spot must not both succeed, and a capacity rule needs a count across rows, which a column constraint cannot express. Locking one session row makes requests for the same session queue while other sessions are unaffected. A stored counter could drift, so nothing stores one: the count is taken fresh under the lock. Verified by `smoke_booking`: six simultaneous requests for one spot gave one booked and five waitlisted.

## Decision 15
- **Chose:** Cancelling a booked booking promotes the oldest waitlisted one (lowest id) in the same database transaction, and writes both history rows there.
- **Rejected:** A background job or a separate follow-up request to do the promotion.
- **Why:** If the cancel committed and the promotion failed or was delayed, a freed spot would sit empty, which is the exact problem in the brief. One transaction means the cancel, the promotion and both history rows succeed or fail together. Cost: the cancel request does slightly more work.

## Decision 16
- **Chose:** A partial unique index `uq_active_booking` on (member_id, session_id) where status is `booked` or `waitlisted`.
- **Rejected:** A plain unique constraint on (member_id, session_id), and an application-only duplicate check.
- **Why:** A plain unique constraint would stop a member re-booking after cancelling. An application-only check can be beaten by two simultaneous requests. The partial index blocks a second live booking at the database level and still allows a new booking after a cancellation.
