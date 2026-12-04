# Submission

## Links

- **GitHub repository:** https://github.com/Krishnaxgithub/class-booking
- **Live application:** https://class-booking-beta.vercel.app

## Notes for the reviewer

- **The API sleeps when idle.** It runs on Render's free tier, which sleeps after about 15 minutes. The first request afterwards can take around a minute. If the first load hangs, open https://class-booking-pm38.onrender.com/health, wait for `{"ok":true}`, then reload the app.
- **Sign in with the button on the home page.** The sign-in drawer pre-fills the demo logins on purpose, so you can click straight through. All data is fake.
- **The two sign-in tiles:** "Admin" is the staff role and sees everything. "Instructor" signs in as Asha Rao and sees only her sessions and their bookings. Dev and Meera are also instructors, so you can check that each one sees different sessions.
- **The data is seeded demo data.** Its dates are relative to the day it was seeded. Last reseeded on: 4 Dec 2026.
- **Pages can feel slow.** The API runs in Oregon and the database in Sydney, so each query crosses the Pacific. This is a known limitation, described in `docs/architecture.md`.
- **The three class cards on the landing page are a browser-only demo.** They make no API calls.
- **Mobile numbers are optional** on members and are validated as Indian mobiles.

## Demo credentials

| Role | Email | Password |
|------|-------|----------|
| Staff ("Admin" tile) | staff@pulsestudio.com | Staff123! |
| Instructor | asha@pulsestudio.com | Teach123! |
| Instructor | dev@pulsestudio.com | Teach123! |
| Instructor | meera@pulsestudio.com | Teach123! |

## Stack

| Layer | What you used | Why |
|-------|---------------|-----|
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Recharts | I wanted a separate single-page app with a distinct design. TanStack Query handles server state and refetching after each action. |
| Backend | FastAPI, SQLAlchemy 2, Pydantic, Alembic | I chose it for typed request validation, explicit transactions and row locks for the booking rules, and Alembic migrations that also create the history trigger. |
| Database | PostgreSQL on Supabase | Row locks, a partial unique index and a trigger carry the rules that must hold even if my code has a bug. |
| Hosting | Vercel (app and `/api` proxy), Render (API), Supabase (database), all free tiers | Free tiers only. The Vercel proxy keeps the login cookie first-party, so sign-in survives browsers that block cross-site cookies. |

## Goal checklist

"Tested" means a script in `backend/tests` passed against a running server. "Live site" means I used the deployed screen.

| # | Goal | Status | Notes |
|---|------|--------|-------|
| 1 | Accounts and roles | Done | Email and password login. Staff and instructor roles are enforced on the server. Tested: 401 when signed out, 403 for instructors on staff actions. Sign-in and the instructor's limited view confirmed on the live site. Users come from the seed script; there is no screen to create them. |
| 2 | Classes | Done | Create, edit, archive and restore work through the API and in the live screen (archive hides the class from the default view; restore brings it back). |
| 3 | Sessions inside classes | Done | Duration and capacity default from the class. A room or instructor clash is refused with a message. A session that has bookings cannot be deleted. Tested with scripts; staff create, edit and delete and the instructor's limited list checked on the live site. |
| 4 | Booking lifecycle with rules | Done | Tested: six simultaneous requests for one spot gave one booked and five waitlisted. Cancelling a booked booking promotes the oldest waitlisted one in the same transaction. Expired memberships and illegal moves are refused with a message. Attendance can only be marked after the start. Booking and cancel with promotion checked on the live site. |
| 5 | Co-instructors | Done | Staff-only add and remove. A co-instructor sees the session in the same list as their own, and co-teaching counts toward clashes (the instructor overlap check runs when a co-instructor is added). Tested with scripts, and add and remove checked on the live site. |
| 6 | Finding bookings | Done | Search on name and email, filters for class, session and status, sorting by booked time, status, session and member name, pagination with a total. All of it runs in the API. Tested, and used on the live site. |
| 7 | Recurring schedule and CSV | Done | The generator creates sessions and reports skipped ones with a reason each. The CSV export has a header row and one row per booking, and a script checks formula-injection protection. Both run on the live site. |
| 8 | Dashboard | Done | Sessions today, bookings made today, no-shows this week, members waitlisted, bookings by status and by class, and attendance for the last eight weeks. Confirmed on the live site. The numbers come from seeded demo data. |
| 9 | History you cannot rewrite | Done | Each booking has a timeline of creation, status changes with old status, new status and who made them, and notes. A database trigger rejects `UPDATE` and `DELETE` on the history table (tested). It does not stop `TRUNCATE`, or an owner dropping the trigger. Timeline checked on the live site. |
| 10 | Expiring membership alerts | Done | Members expiring within seven days, or already expired, appear with a count badge in the nav. A dismissal is tied to the expiry date, so a new later date brings the alert back (tested). Dismiss and badge count checked on the live site. |

## How much time did you actually spend?

About 2 to 3 hours a day over seven days, from 26 Nov to 2 Dec 2026: roughly 14 to 21 hours in total, above the brief's twelve. This is my own estimate; I did not keep a timer. The extra time went mainly into deployment and frontend polish. Detail by session is in `docs/plan.md`.

## What would you do next, with another 12 hours?

1. Run the API and the database in the same region, ideally Singapore for users in India. Today every query crosses the Pacific.
2. Close the overlap race: take a lock when creating a session (only the generator does today), and add a database exclusion constraint for room clashes.
3. Paginate the sessions and members lists on the server. They return everything now and the screens filter in the browser.
4. Replace the smoke scripts with a proper `pytest` suite on a throwaway database. The scripts need a running server and leave test rows behind.
5. Add the missing indexes (for example `bookings.created_at` and `session_instructors.instructor_id`) and a trigram index for text search.
6. Add a screen to manage staff and instructor accounts, and login rate limiting.
7. Protect the history table with a separate database role that has no `UPDATE` or `DELETE` rights.

## What are you least happy with in this codebase, and why?

- **Overlap detection is application-only, and only the generator takes a lock.** Two staff members creating a clashing session at the same instant could both pass the check. The fix is a lock in `create_session`, plus a database exclusion constraint for room clashes.
- **The sessions and members lists are not paginated on the server.** They return everything and the screens filter in the browser, which is the first thing to break as data grows.
- **The tests are smoke scripts, not an automated suite.** They need a running server and leave test rows behind. A `pytest` suite on a throwaway database is the next step.
- **The sign-in drawer pre-fills demo logins.** That suits a reviewer demo, but it would have to go before real members were added.
- **Latency.** The API and the database are in different regions, so every query crosses the Pacific.
- **Part of the early backend I am still going through file by file** (the batch committed on 27 Nov, see `docs/plan.md`).
