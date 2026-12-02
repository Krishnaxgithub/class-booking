# Pulse Studio: class booking

A web app for a fitness or dance studio. Staff schedule classes and sessions, manage members and bookings, and a cancellation promotes the next waitlisted member automatically. Instructors see only their own sessions and record who attended. Every booking keeps a history that nobody can edit or delete.

- **Live app:** https://class-booking-beta.vercel.app (the API sleeps when idle; the first load can take about a minute)
- **Reviewer notes, demo logins, goal checklist:** see `SUBMISSION.md`
- **Design notes:** `docs/architecture.md`, `docs/schema.md`, `docs/decisions.md`, `docs/plan.md`, `docs/ai-prompts.md`

## Stack

React, TypeScript, Vite and Tailwind CSS on the front end. FastAPI, SQLAlchemy 2 and Alembic on the back end. PostgreSQL for data. Hosted on Vercel, Render and Supabase.

## Layout

    backend/    FastAPI app (app/), migrations (alembic/), seed.py, smoke tests (tests/)
    frontend/   React app (src/), vercel.json for the /api proxy
    docs/       architecture, schema, plan, decisions, AI prompts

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

## Tests

The checks are scripts that call a running API, so start the backend first. They create test rows, so run `python seed.py --reset` afterwards.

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
