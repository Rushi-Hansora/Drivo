---
trigger: model_decision
description: DevOps, Docker, CI/CD, database migrations, and testing rules for Drivo.
---

# Drivo — DevOps, Testing & Quality Rules

## Local Environment & Containers

- Run PostgreSQL locally via `infrastructure/docker-compose.yml` so all environments match production PostgreSQL behavior.
- Validate all environment variables at startup using Zod; keep `.env.example` updated whenever a new variable is introduced.
- Keep `scripts/` clean for database seeding (`seed`), backup (`pg_dump`), and maintenance utilities.

## Database Migrations

- Never edit applied Prisma migration files manually in place; generate new additive migrations with `prisma migrate dev` locally and apply with `prisma migrate deploy` in CI/staging/production.
- Keep seed scripts idempotent (`upsert`) so they can run safely multiple times.

## Testing Standards

- **Backend**: Write unit tests (Vitest/Jest) for pricing calculations, promo validation, and date-overlap logic; write Supertest integration tests against a test PostgreSQL DB (including concurrent booking race-condition tests).
- **Frontend**: Write component/hook tests for critical UI flows and Playwright E2E tests for core journeys (search → quote → booking → payment → staff pickup/return).
- Do not mark a feature or milestone complete until typecheck (`tsc --noEmit`), linting, and relevant tests pass.

## CI/CD & Production Operations

- All PRs must pass GitHub Actions CI checks (typecheck, lint, tests, Prisma migration check, Docker build validation).
- Deploy frontend to **Vercel**, backend to **Render**, and PostgreSQL to **Neon** or **Supabase** (free/student tiers).
- Expose `GET /api/v1/health` for Render readiness probes and UptimeRobot monitoring, use structured logging (`pino`), and configure Sentry error tracking in production.
