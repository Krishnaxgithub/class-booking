# Pulse Studio: class booking

A web app for a fitness or dance studio. Staff schedule classes and sessions, manage members and bookings, and a cancellation promotes the next waitlisted member automatically. Instructors see only their own sessions and record who attended. Every booking keeps a history that nobody can edit or delete.

- **Live app:** https://class-booking-beta.vercel.app (the API sleeps when idle; the first load can take about a minute. If it hangs, open https://class-booking-pm38.onrender.com/health, wait for `{"ok":true}`, then reload.)
- **Reviewer notes, demo logins, goal checklist:** see `SUBMISSION.md`
- **Design notes:** `docs/architecture.md`, `docs/schema.md`, `docs/decisions.md`, `docs/plan.md`, `docs/ai-prompts.md`

## Screenshots

![Landing page with live booking rules demo](screenshots/landing.png)

![Dashboard: today's numbers, weekly attendance and bookings by status](screenshots/dashboard.png)

![Classes screen with archive and edit actions](screenshots/classes.png)

## What it does

| Area | How it works |
|------|--------------|
| Accounts and roles | Email and password sign-in. Two roles, **staff** and **instructor**, enforced on the server. Instructors see only the sessions where they are the primary or a co-instructor. |
| Classes and sessions | Staff create, edit, archive and restore classes. Sessions copy duration and capacity from their class and can override them. Room and instructor clashes are refused. |
| Bookings | A booking is **Booked** if there is room, otherwise **Waitlisted**. Cancelling a booked booking promotes the oldest waitlisted one in the same transaction. Expired memberships and illegal status moves are refused with a message. |
| Search | One list of bookings with text search, filters, sorting and pagination (with a total), all done in the API. |
| Schedule generator and CSV | Generate a recurring weekly schedule across a date range, with a reason for every skipped session. Export a session's attendance as CSV. |
| Dashboard | Sessions today, bookings made today, no-shows this week, members waitlisted, bookings by status and by class, and attendance for the last eight weeks. |
| History | Every booking has a timeline. A database trigger rejects `UPDATE` and `DELETE` on it, so nobody, including staff, can rewrite it. |
| Alerts | Members whose membership expires within seven days, or already has, appear with a badge in the navigation. A dismissal is tied to the expiry date, so a new later date brings the alert back. |

## Design choices worth knowing

- **No overbooking.** Every booking, cancel and attendance call takes a row lock on the session before it counts seats, so six simultaneous requests for the last spot give one booked and five waitlisted (tested).
- **One live booking per member per session** is enforced by a partial unique index in the database, not only in code.
- **Cookies stay first-party.** Vercel forwards `/api/*` to the API, so the browser only talks to one domain.
- The full reasoning, including what was rejected and what was reversed, is in `docs/decisions.md`.

## Stack

React, TypeScript, Vite and Tailwind CSS on the front end. FastAPI, SQLAlchemy 2 and Alembic on the back end. PostgreSQL for data. Hosted on Vercel, Render and Supabase.

## Layout

    backend/       FastAPI app (app/), migrations (alembic/), seed.py, smoke tests (tests/)
    frontend/      React app (src/), vercel.json for the /api proxy
    docs/          architecture, schema, plan, decisions, AI prompts
    screenshots/   images used in this README

## Run it locally

You need Python 3.12, Node, and PostgreSQL.

**1. Database**

    createdb classbooking

**2. Backend**

    cd backend
    python3.12 -m venv .venv
    source .venv/bin/activate
    pip install -r requirements.txt
    cp .env.example .env        # then edit JWT_SECRET
    alembic upgrade head
    python seed.py --reset      # fake demo data; --reset wipes the database first
    uvicorn app.main:app --reload

The API is at http://localhost:8000 (interactive docs at `/docs`).

`.env` settings: `DATABASE_URL`, `JWT_SECRET`, `STUDIO_TIMEZONE`, `FRONTEND_ORIGIN`, `COOKIE_SECURE`, `COOKIE_SAMESITE`. Never commit `.env`.

**3. Frontend** (in a second terminal)

    cd frontend
    npm install
    npm run dev

Open http://localhost:5173. Locally the app calls the API at `http://localhost:8000`. In production the build sets `VITE_API_URL=/api` and Vercel forwards `/api/*` to the API.

## Demo logins

| Role | Email | Password |
|------|-------|----------|
| Staff | staff@pulsestudio.com | Staff123! |
| Instructor | asha@pulsestudio.com | Teach123! |
| Instructor | dev@pulsestudio.com | Teach123! |
| Instructor | meera@pulsestudio.com | Teach123! |

All data is fake. Do not reuse these passwords anywhere.

The seeded data runs from eight weeks in the past to about six weeks ahead of the day it was seeded, so its dates are relative to that day. If the upcoming sessions run out, run `python seed.py --reset` again.

## Tests

The checks are scripts that call a running API, so start the backend first. They create test rows, so run `python seed.py --reset` afterwards. Run them against a local database, never the hosted one.

    cd backend
    source .venv/bin/activate
    python -m tests.smoke_booking     # lifecycle, permissions, history, concurrent last spot
    python -m tests.smoke_classes_sessions
    python -m tests.smoke_alerts
    python -m tests.smoke_search
    python -m tests.smoke_generator
    python -m tests.smoke_dashboard

Each prints `PASS` or `FAIL` per check and `ALL PASSED` at the end.

## Deployment

The database is a Supabase project, reached through its session pooler. The API is a Render web service whose start command is `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`. The front end is a Vercel project with root directory `frontend`. Secrets are environment variables, never in the repository.

## Known limits

The overlap check is application-only and only the schedule generator takes a lock; the sessions and members lists are not paginated on the server; the tests are smoke scripts, not an automated suite. `SUBMISSION.md` has the full list and what I would do next.
