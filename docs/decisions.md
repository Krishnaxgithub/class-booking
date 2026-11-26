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
