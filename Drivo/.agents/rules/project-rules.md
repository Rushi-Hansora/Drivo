---
trigger: always_on
description: Core governance, workflow, and repository conventions for Drivo.
---

# Drivo — Core Project Rules

## Mandatory Pre-Work & Prompt Tracking Protocol

Before executing any implementation, refactor, or architecture task in this repository:
1. Read all relevant files in `.agents/rules/` to ensure full compliance with project conventions.
2. Read `docs/prompt.md` to review prior prompts and maintain strict chronological order.
3. Check `docs/project-requirements.md` and `docs/development-plan.md` to stay aligned with the approved scope, schema, API contracts, and current milestone.
4. Respect implementation phase boundaries—do not scaffold unapproved features or install unapproved paid dependencies.

After completing each user command:
- Append the new prompt in sequential order (`#N`) to `docs/prompt.md` with date, status, prompt summary, and outputs.
- Whenever any functionality, module, endpoint, schema model, or infrastructure feature is implemented or updated, update `docs/implementation-specification.md` with full technical specifications and regenerate `docs/drivo-implementation-specification.pdf` by running `python scripts/generate-spec-pdf.py`.

## Repository Structure

- `.agents/rules/` — Antigravity workspace rules (core, backend, frontend, DevOps/QA)
- `docs/` — Requirements, architecture, database schema, API contracts, and roadmap
- `frontend/` — Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui
- `backend/` — Node.js + Express + TypeScript + Prisma ORM (modular monolith)
- `infrastructure/` — Docker Compose, CI/CD workflows, and deployment configs
- `scripts/` — Database seeding, backup, and utility scripts

## Technology & Cost Constraints

- **Prefer free or student-friendly tools and services** (PostgreSQL via Docker locally / Neon or Supabase free tier, Vercel, Render, Cloudinary/Supabase Storage, Stripe Test Mode, Resend/Mailtrap, GitHub Actions, Sentry free tier, UptimeRobot).
- Keep strict TypeScript across both `frontend/` and `backend/`.
- Never commit secrets, API keys, or `.env` files. Maintain `.env.example` templates instead.

## Documentation & Change Hygiene

- Update `docs/project-requirements.md` whenever database models, user roles, or API endpoints change.
- Update `docs/development-plan.md` as milestones and tasks are completed.
- Keep code modular, well-typed, and covered by automated tests before marking a feature complete.
