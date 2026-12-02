# Schema

> Columns, constraints and indexes below were read from the real database (`information_schema`, `pg_constraint`, `pg_indexes`) and checked against the code.

## 1. Tables and columns

All ids are auto-incrementing integers. Every timestamp is `timestamptz`, stored in UTC and shown in the studio timezone (`STUDIO_TIMEZONE`, default `Asia/Kolkata`). Enumerations are `varchar` columns with a `CHECK` constraint, not native Postgres enums, so changing them is a plain migration.

**users** — staff and instructors who can sign in

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| name | varchar | |
| email | varchar | unique |
| password_hash | varchar | bcrypt |
| role | varchar | `CHECK` in (`staff`, `instructor`) |
| created_at | timestamptz | default `now()` |

**classes** — what is taught

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| title, discipline | varchar | |
| description | text | |
| default_duration_min | integer | `CHECK` > 0 |
| default_capacity | integer | `CHECK` > 0 |
| archived_at | timestamptz, null | null means active; archiving sets it, restoring clears it |

**rooms**: id (pk), name (varchar, unique)

**sessions** — one occurrence of a class

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| class_id | integer | foreign key to classes |
| starts_at | timestamptz | indexed (`ix_sessions_starts_at`) |
| duration_min | integer | `CHECK` > 0; copied from the class default unless overridden |
| capacity | integer | `CHECK` > 0; copied from the class default unless overridden |
| room_id | integer | foreign key to rooms |
| primary_instructor_id | integer | foreign key to users |

**session_instructors** — co-instructors: session_id (fk to sessions, `ON DELETE CASCADE`), instructor_id (fk to users). Primary key is (session_id, instructor_id).

**members** — people who book

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| name | varchar | |
| email | varchar | unique (the app lowercases before saving) |
| mobile | varchar, null | optional; validated as an Indian mobile and stored as `+91XXXXXXXXXX`; not unique (see decision 13) |
| membership_expires_on | date | |

**bookings** — a member in a session

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key; also the waitlist order |
| member_id | integer | foreign key to members |
| session_id | integer | foreign key to sessions |
| status | varchar | `CHECK` in (`booked`, `waitlisted`, `cancelled`, `attended`, `no_show`) |
| created_at | timestamptz | default `now()` |

**booking_events** — the history; append-only

| Column | Type | Notes |
|---|---|---|
| id | integer | primary key |
| booking_id | integer | foreign key to bookings, indexed |
| event_type | varchar | `CHECK` in (`created`, `status_change`, `note`) |
| old_status, new_status | varchar, null | set for status changes |
| actor_user_id | integer, null | foreign key to users; null means the system (automatic promotion) |
| note | text, null | staff notes and the promotion message |
| created_at | timestamptz | default `now()` |

**alert_dismissals** — which expiry date a staff member dismissed

| Column | Type | Notes |
|---|---|---|
| member_id | integer | foreign key to members |
| dismissed_expiry_date | date | the expiry date that was current when dismissed |
| dismissed_by | integer | foreign key to users |
| dismissed_at | timestamptz | default `now()` |

Primary key is (member_id, dismissed_expiry_date).

## 2. Relationships

One-to-many:

- classes → sessions; rooms → sessions; users → sessions (as primary instructor)
- sessions → bookings; members → bookings
- bookings → booking_events; users → booking_events (as actor, nullable)
- members → alert_dismissals

Many-to-many:

- **sessions ↔ instructors**, through `session_instructors`. An instructor can co-teach any number of sessions and a session can have any number of co-instructors. A user can also be the primary instructor of other sessions, which is why "my sessions" is a union of the two.
- **members ↔ sessions**, through `bookings`. This link is itself an entity because it carries a status and a history.

## 3. Constraints: database versus application

| Rule | Enforced by | Why there |
|---|---|---|
| Unique emails and room names, valid foreign keys, positive duration and capacity | Database | Per-row invariants that must hold even if the code has a bug. |
| Allowed values for role, status and event type | Database `CHECK` | The same, and cheap. |
| A member holds at most one live (booked or waitlisted) booking per session | Database: partial unique index `uq_active_booking` on (member_id, session_id) where status is `booked` or `waitlisted` | Two simultaneous requests cannot both create one, even if the application check is bypassed. A cancelled booking does not block re-booking. |
| History cannot be edited or deleted | Database: trigger `trg_booking_events_immutable` raises an error on `UPDATE` or `DELETE` of `booking_events` | The brief says staff cannot rewrite history either. A trigger holds against buggy code and against direct SQL. |
| A session with bookings cannot be deleted | Database (foreign key from bookings, no cascade) and the API (409 with a message) | History must not vanish with its session. |
| No duplicate co-instructor | Database: composite primary key | |
| Dismissing the same alert twice is harmless | Database: composite primary key plus `ON CONFLICT DO NOTHING` | |
| Capacity is never exceeded | Application: row lock on the session (`SELECT ... FOR UPDATE`), then count booked seats | Needs a count across rows, which a column constraint cannot express. |
| Waitlist promotion and its history rows | Application, in the same transaction as the cancel | |
| Allowed status moves, attendance only after the start time, no booking or cancelling after the start, no booking with an expired membership | Application (`booking_service.py`) | They depend on the current time and need a clear message. |
| Roles: primary and co-instructors must have the instructor role; staff-only routes | Application | The role check is on the server in `deps.py`. |
| Room and instructor overlap | Application (`conflicts.py`: start < other_end and end > other_start) | See the weak spot below. |
| An archived class cannot get new sessions | Application | |

**Weak spot I know about.** Overlap detection is application-only, and only the schedule generator takes a lock (`pg_advisory_xact_lock`). `create_session` does not, so two staff members creating a clashing session at the same instant could both pass the check. A room clash could be closed in the database with an exclusion constraint (`btree_gist` and `tstzrange`). An instructor clash that includes co-instructors cannot be expressed as simply, so it would still need a lock. The co-instructor endpoint (`add_co_instructor`) does run the instructor overlap check; it skips the room check because the room does not change. It takes no lock either, so adding a co-instructor at the same instant as another session is created could also race.

**Another limit.** The trigger does not stop `TRUNCATE` (the seed script uses it to reset demo data) or someone with owner rights dropping the trigger. A separate role without `UPDATE` and `DELETE` privileges would close that.

## 4. What I deliberately denormalised

- **Session duration and capacity** are copied from the class when a session is created, as the brief requires. Editing the class later does not change existing sessions.
- **`bookings.status`** is the current state, kept next to the full story in `booking_events`. It makes the list and dashboard fast and avoids replaying events.
- **`booking_events.old_status` and `new_status`** store the status text, not a reference, so a history row stays readable on its own.
- Nothing stores a "booked count" for a session. It is counted each time, under the lock, so it cannot drift.

## 5. What breaks first at 100 times the data

Today: 345 sessions, 60 members, about 3,000 bookings and 5,700 history rows. At 100 times that is about 34,500 sessions, 6,000 members and 300,000 bookings.

1. **`GET /sessions` and `GET /members` return everything.** The Sessions page splits upcoming and past, and groups by day, in the browser, and the booking form loads every member. These need server-side date filters and pagination first.
2. **Missing indexes.** Postgres does not index foreign keys automatically. There is none on `bookings.created_at` (the default sort of the Bookings list), `bookings.member_id`, `sessions.class_id`, `sessions.room_id`, `sessions.primary_instructor_id` or `session_instructors.instructor_id`. The partial index on (member_id, session_id) only covers live bookings.
3. **Text search on name and email.** `search_bookings` uses `ILIKE '%text%'` on member name and email. A leading wildcard cannot use a normal index, so a `pg_trgm` index is the fix.
4. **Dashboard.** `dashboard.py` recomputes every number on each load: five counts, two group-bys over all bookings, and the last eight weeks of attended bookings pulled into Python and bucketed by week. It should be cached or backed by a summary table.
5. **The generator's global lock.** All generator runs queue behind one advisory lock. It is fine for one studio and would serialise a multi-site system.
6. **Hosting limits.** The free API sleeps, and the free database has connection limits.
