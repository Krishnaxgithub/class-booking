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
