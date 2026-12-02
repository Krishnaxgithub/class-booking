# AI prompts

I used an AI assistant for planning, setup, debugging, the screens and deployment. The prompts below are paraphrased from my conversations, in the order I used them, grouped by what I was trying to do. For each one: what I asked, what I got, and what I corrected. Several outputs were wrong, and those are marked.

## 1. Understanding the brief and choosing a stack

### Prompt
I uploaded the assignment files and asked what to build and how to go about it. I then asked which stack would best help me get selected, why not FastAPI with React, and said the UI had to look modern.

### What I got
A plain-language summary of the ten goals, a build order, and a recommendation of Django as the least work. When I asked about FastAPI and React, it laid out the extra cost (auth, two deployments, more UI code) and agreed it was a valid choice.

### What I corrected
I overrode the Django recommendation and chose FastAPI, React and PostgreSQL. I wanted a separate typed API and a richer interface, and I accepted the extra work.

## 2. Local setup and the backend foundation

### Prompt
I asked to start on a Mac in VS Code, with copy-and-paste commands one block at a time, and I pasted the terminal output after each block.

### What I got
Homebrew installs, a virtualenv, the SQLAlchemy models, Alembic migrations, a Postgres trigger that makes `booking_events` append-only, cookie auth with a role dependency, and a seed script.

### What I corrected
- A command to move the docs stubs assumed they were in `~/Downloads`. They were not, so I created them directly.
- A badly pasted block created a stray file. I removed it in its own commit.
- Postgres 14 was shadowing Postgres 16. I fixed my PATH.

## 3. Login failed on the demo accounts (wrong output)

### Prompt
I pasted the failed login response.

### What I got
The seed script had used `@studio.test` addresses. The assistant explained that the email validator rejects `.test` as a reserved domain, so login returned a 422 before the password was checked.

### What I corrected
I changed the demo domain to `@pulsestudio.com`, deleted the seeded users, reseeded, and confirmed login worked. The lesson: run seed data through the real validation early.

## 4. UI direction (wrong output)

### Prompt
I shared screenshots of a gym site I liked and said what the assistant built was too generic. Later I shared screenshots of my earlier design and said I preferred it.

### What I got
A rounded dark theme with pill buttons. To install it, the assistant said it was safe to let `create-vite` replace the `frontend` folder. That folder held earlier committed work, and it was overwritten.

### What I corrected
I recovered the old files from git, restored the original black, Anton and orange design, and restyled the new dashboard and alerts screens to match. This is Decision 9 in `decisions.md`.

## 5. Auditing the backend and its tests (several wrong outputs)

### Prompt
I pasted the output of running the existing smoke scripts: "no tests ran", "connection refused", "Room not found" and several `KeyError`s.

### What I got
- A rewrite of `classes.py` that changed the update route from `PUT` to `PATCH` and registered the router a second time. The router already existed.
- A guess that the failures came from gaps in the id sequences. That was wrong: the scripts hardcoded room and instructor ids from another database.
- A fix that mapped the scripts' class id 2 to "Power HIIT". That was also wrong: the generator check expects Morning Vinyasa, and that check failed.

### What I corrected
I restored the original `classes.py` with `git checkout <commit> -- <file>` and removed the duplicate registration. I changed the scripts to look up rooms, instructors and the class by name (`tests/helpers.py`).

### Check on 2 Dec 2026
I ran all six smoke scripts against my local database (`smoke_booking`, `smoke_classes_sessions`, `smoke_alerts`, `smoke_search`, `smoke_generator`, `smoke_dashboard`). Every check passed, about 120 in total. They exercise the API rules (lifecycle, waitlist promotion, six simultaneous requests for one spot, roles, archive and restore, search, the generator, CSV export, alerts, dashboard). They do not exercise the screens.

## 6. More realistic demo data

### Prompt
I said the demo data needed to look realistic.

### What I got
A rewritten `seed.py` with a fuller weekly timetable, a demand curve, and members with varied names and email domains.

### What I corrected
On my first reseed, "bookings made today" was 4 and "members waitlisted" was 2, lower than I wanted. The seed spreads booking times over past days, so these numbers depend on the day it is run. I reseeded again on 1 Dec 2026, and the deployed demo uses that data.

## 7. The screens and the schedule generator

### Prompt
I asked for the Classes, Sessions, Bookings and Members screens, the schedule generator form and the CSV export, and pasted build output after each block.

### What I got
React screens that call the existing API, using the field names read from the real responses.

### What I corrected
I pasted a patch script twice, which added duplicate imports and failed the TypeScript build (`Duplicate identifier`). I removed them, and later patch blocks check before editing so they are safe to run twice. The same double-run duplicated an entry in `decisions.md`, which I removed.

## 8. Deployment (Supabase, Render, Vercel)

### Prompt
I asked for step-by-step hosting instructions and pasted the output of each step, including a hidden-input prompt I did not understand at first.

### What I got
Instructions to use Supabase's session pooler, a Render web service with a start command that runs migrations, and a Vercel proxy so the login cookie stays first-party.

### What I corrected
- I first pasted the direct connection string, which is IPv6-only on the free plan. I switched to the session pooler.
- A database password containing `@` broke the connection string. A bad password and a secret appeared in my terminal output, so I rotated both and used a script that builds the string without displaying it.

## Earlier work

The repository contains backend and frontend commits from 26 Nov 18:53 to 27 Nov 10:43 (sessions, members, booking rules, search, generator, alerts, dashboard, smoke tests, seed data and the first landing page). I have no prompt or session record for them, so none are listed here. The same is stated in `docs/plan.md`.

What I can show is what I did with that code afterwards: ran its smoke scripts, found they hardcoded ids from another database and fixed them (section 5), restored a file the assistant had wrongly rewritten (section 5), built the screens on top of it (section 7), and ran the full suite on 2 Dec 2026. I am also going through the modules that carry the rules, file by file.
