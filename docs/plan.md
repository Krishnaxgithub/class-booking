# Plan

## What the git history shows

| When (2026) | Commits | Subjects |
|---|---|---|
| 26 Nov, 18:41 to 19:01 | 12 | Docs stubs, backend scaffold, models, Alembic migrations, booking-history trigger, auth, first classes and sessions routers |
| 27 Nov, 10:21 to 10:28 | 13 | Members, booking state machine, co-instructors, search, schedule generator, CSV export, expiry alerts, dashboard API, smoke-test scripts, seed data |
| 27 Nov, 10:34 to 10:43 | 3 | Frontend scaffold, landing page, login drawer, first styling |
| 27 Nov, 17:57 to 18:30 | 12 | Theme, lookups endpoint, app shell, dashboard and alerts screens, fuller seed data, test fixes, original design restored |
| 28 Nov, 12:37 to 13:10 | 7 | Classes, sessions, bookings and members screens, generator form, CSV button, no-store headers |
| 29 Nov, 13:38 to 19:23 | 7 | Vercel proxy, page title, stat cards, landing page fixes, optional mobile number |
| 30 Nov, 08:44 to 14:45 | 10 | Phone-aware search, demo email domain fix, theme toggle, attendance validation, more smoke tests |

64 commits from 26 to 30 November, plus the documentation commits for this submission.

## How did you break the work into sessions?

One focused session a day, about 2 to 3 hours each, from 26 Nov to 2 Dec 2026.

| Day | Focus |
|---|---|
| 26 Nov | Backend foundation: structure, models, migrations, history trigger, auth, first routers |
| 27 Nov | Booking rules and the features that depend on them (search, generator, alerts, dashboard API); first frontend |
| 28 Nov | Classes, sessions, bookings and members screens; generator form; CSV export |
| 29 Nov | Deployment on Vercel, Render and Supabase; landing page fixes; mobile numbers |
| 30 Nov | Demo-login fix, theme toggle, attendance validation, more smoke tests |
| 1 Dec | Reseeding the live data, documentation |
| 2 Dec | Live-site checks, final documentation, submission |

## What order did you build in, and why that order?

Database and models first, then auth and roles, then the booking rules and history, then the features that read from them (search, generator, alerts, dashboard), then the frontend, then deployment.

The hardest rules went first: capacity under concurrent requests, waitlist promotion and immutable history. Every other feature reads bookings and sessions, so an error there would have spread everywhere. The frontend came after the API was stable, so screens were built against real responses.

Deployment came last, and that was the costly choice. It surfaced the IPv6-only direct database connection, cookie handling through the proxy and a password that broke the connection string. A thin deployment earlier would have found those sooner.

## The 27 Nov 10:21 to 10:43 commits

Sixteen commits within about 22 minutes hold most of the backend and the first frontend. I have no session or prompt record for that batch, so this document does not describe how it was produced. The commit dates are unchanged.

The code stands on its own evidence:
- Six smoke scripts, about 120 checks, pass against a running API as of 2 Dec 2026. They cover the booking lifecycle, waitlist promotion, six simultaneous requests for one spot, roles, archive and restore, search, the generator, CSV export, alerts and the dashboard.
- I am going through the modules that carry the rules, file by file: `booking_service.py`, `deps.py`, `conflicts.py` and the history trigger in the migration.

See also `docs/ai-prompts.md`, "Earlier work".

## What did you estimate versus what it actually took?

I set no per-area estimates before starting. The plan was the brief's budget of about 12 hours.

| | Plan | Actual |
|---|---|---|
| Total | About 12 hours | About 14 to 21 hours over seven days (my own estimate, no timer) |

The overrun went mostly into deployment and frontend polish. The backend was committed in the first two days. Deployment and the login problems took most of 29 and 30 Nov.

## What did you cut when you ran short?

Left out by choice:

- All stretch ideas in the brief
- A screen for creating staff and instructor accounts (users come from the seed script)
- Server-side pagination for the members and sessions lists
- Refresh tokens and login rate limiting
- Background jobs
- A `pytest` suite (the checks are smoke scripts that call a running server)

The reason is the brief's own advice: finish the ten goals solidly before extras.
