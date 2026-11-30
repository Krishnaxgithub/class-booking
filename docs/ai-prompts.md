# AI prompts

Prompts used, in order, grouped by goal. Include at least one that produced something wrong and what I did about it.

## Project setup

### Prompt
Asked for a stack recommendation and project scaffold for the class booking assignment.

### What I got
FastAPI + React + Postgres plan, schema, and setup commands.

### What I corrected
- Setup commands assumed `~/Downloads` held my doc stubs; it didn't, so I created them directly.
- I already had Postgres 14 linked, which shadowed Postgres 16 and needed a PATH fix.

## Auth and seed data

### Prompt
Asked for a seed script with a staff user and two instructors, plus curl tests for login.

### What I got
Demo users with `@studio.test` emails.

### What I corrected
Login returned a 422 because email-validator treats `.test` as a reserved special-use domain. I changed the demo emails to `@pulsestudio.com`, deleted the three seeded users and reseeded. Lesson: validate seed data through the real API validation path early.

## Classes router

### Prompt
Asked for classes CRUD endpoints, without first checking what already existed in the repo.

### What I got
A full replacement of `classes.py` that changed update from PUT to PATCH and rewrote the output model, plus a patch that registered the classes router a second time.

### What I corrected
The repo already had a working classes router and routers for the other goals. I restored the original file from git (`git checkout <commit> -- <file>`), removed the duplicate registration, and decided to audit existing code before changing anything. Lesson: read what is there before generating replacements.

## Verifying the backend

### Prompt
Asked for help running the existing smoke scripts against my local database.

### What I got
First, a wrong guess: I assumed the "Room not found" failures came from sequence gaps. Then a fix that mapped hardcoded class id 2 to "Power HIIT".

### What I corrected
The real cause was hardcoded ids from another database. The Power HIIT mapping was also wrong, because the scripts expect Morning Vinyasa (60 min, capacity 12). The generator test caught it. I mapped ids by name and checked each failing assertion against the data before changing anything.

## Auth and seed data

### Prompt
Asked for a seed script with a staff user and two instructors, plus curl tests for login.

### What I got
Demo users with `@studio.test` emails.

### What I corrected
Login returned a 422 because email-validator treats `.test` as a reserved special-use domain. I changed the demo emails to `@pulsestudio.com`, deleted the three seeded users and reseeded. Lesson: validate seed data through the real API validation path early.
