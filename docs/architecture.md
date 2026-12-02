# Architecture

> Written from the code and the live deployment as they stand on 2 Dec 2026.

## 1. Moving pieces, and how they talk

| Piece | Technology | Job |
|---|---|---|
| Browser app | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Recharts | Every screen. No business rules live here; it shows the server's own error messages as written. |
| Static host and proxy | Vercel | Serves the built app. Forwards `/api/*` to the API. Sends every other path to `index.html`, so refreshing a deep link such as `/app/bookings` works. |
| API | FastAPI, SQLAlchemy 2, Pydantic, Uvicorn | Every rule: roles, the booking state machine, capacity, conflicts, alerts, dashboard numbers, CSV export. |
| Database | PostgreSQL on Supabase | Data, constraints, and the trigger that makes booking history append-only. |
| Migrations | Alembic | Runs at every API start (`alembic upgrade head && uvicorn ...`). |

How the pieces talk:

- **Browser to Vercel:** HTTPS, same origin. The build sets `VITE_API_URL=/api`, so every call goes to `/api/...` with `credentials: "include"`.
- **Vercel to Render:** a rewrite forwards the request, cookie included. The API's `Set-Cookie` comes back along the same path, so the cookie belongs to the Vercel domain (first-party) and no cross-site cookie is needed.
- **API to Postgres:** psycopg 3 through Supabase's shared pooler in session mode (port 5432).
- **Login:** passwords are bcrypt-hashed. A signed JWT (HS256, 12 hours) is set as the `access_token` cookie with `HttpOnly; Secure; SameSite=Lax`. Every protected route depends on `require_staff` or `require_any`, so role checks happen on the server, not in the interface.
- **Caching:** a middleware adds `Cache-Control: no-store` to every API response. Vercel can cache responses forwarded from an external origin, and everything here is per-user.
- **Live updates:** none. The nav badge polls `/alerts/expiry/count` every 60 seconds; every other screen refetches after an action.

## 2. Where each piece runs

| Piece | Where | Notes |
|---|---|---|
| Browser app and proxy | Vercel, `https://class-booking-beta.vercel.app` | `VITE_API_URL=/api` is set at build time. Rewrites live in `frontend/vercel.json`. |
| API | Render free web service, `https://class-booking-pm38.onrender.com` | Sleeps after about 15 minutes idle; the first request afterwards can take around a minute. Health check path: `/health`. |
| Database | Supabase free project | Reached through the session pooler. As far as I know, free Supabase projects pause after about a week without activity and have to be resumed from the dashboard. The data was last reseeded on 1 Dec 2026. |
| Local development | Uvicorn on port 8000, Vite on port 5173, Homebrew Postgres 16 | Same schema, created by the same Alembic migrations. |

Secrets (`DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECURE`, `COOKIE_SAMESITE`, `PYTHON_VERSION`) are environment variables in Render. Nothing secret is in the repository; `.env` is git-ignored and I checked that no `.env` file was ever committed.

## 3. Request path for one action: staff cancels a booked booking

This is the most interesting action because one request changes two bookings.

1. **Click.** On the Bookings screen, staff open a row and press "Cancel booking". After a confirm dialog the page runs a TanStack Query mutation that calls `POST /api/bookings/{id}/cancel`.
2. **Proxy.** `api.ts` prefixes the path with `VITE_API_URL` (`/api`) and sends the cookie. Vercel rewrites it to `https://class-booking-pm38.onrender.com/bookings/{id}/cancel`.
3. **API entry.** The `no_store` middleware and CORS middleware wrap the request. The route depends on `require_staff`, which reads the `access_token` cookie, decodes the JWT, loads the user, and answers 401 (no valid session) or 403 (wrong role) before any booking code runs.
4. **One transaction** in `booking_service.cancel_booking`:
   - load the booking, then take `SELECT ... FOR UPDATE` on its **session** row. Every booking, cancel and attendance call for the same session queues behind this lock;
   - re-read the booking after the lock, so it sees the latest status;
   - refuse with 409 if the session has already started;
   - `change_status` checks the move against the `ALLOWED` table (`booked` and `waitlisted` can be cancelled; `cancelled`, `attended` and `no_show` are final), sets the new status and adds a `booking_events` row with the staff member as actor;
   - if the booking had been `booked`, `_promote_next` counts booked seats, and if one is free it promotes the oldest waitlisted booking (lowest id) and records an event with no actor, noted "Promoted automatically from the waitlist";
   - `commit`. The cancel, the promotion and both history rows succeed or fail together.
5. **Response and refresh.** The page invalidates the `bookings`, `booking-events` and `dashboard` queries, so the table, the timeline and the dashboard numbers refetch.

Any illegal move raises an `HTTPException` with a plain sentence (for example "A cancelled booking is final and cannot be changed"). The screen shows that sentence as written.

## 4. What I decided not to build, and why

| Left out | Why |
|---|---|
| Member self-service booking, a public timetable, waitlist position for members | Stretch ideas in the brief. The brief says finishing the ten goals properly beats starting extras. |
| Reminder messages, package or credit pricing, substitute swaps, recurring term bookings, payroll, room utilisation reports | Same: optional stretch ideas. |
| Screens for creating staff or instructor accounts | Not in the ten goals. Users come from the seed script. |
| Refresh tokens and login rate limiting | Out of scope for the ten goals. A token lasts 12 hours and there is no lockout. |
| Background jobs or a queue | Nothing in the goals needs them; promotion happens inside the cancel request. |
| Real-time updates | Polling the alert count is enough for this size. |
| A proper automated test suite | The checks are smoke scripts that call a running server and leave test rows behind. A `pytest` suite with a throwaway database is the next improvement. |
| A separate database role for history | The append-only guarantee is a trigger, which a database owner could drop. A role without `UPDATE` and `DELETE` rights would be stronger. |
