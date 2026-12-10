---
trigger: model_decision
description: DevOps, Docker, CI/CD, observability (logs/metrics/traces), migrations, and testing rules for Drivo.
---

# Drivo — DevOps, Observability & Quality Rules

## Local Environment & Containers

- Run PostgreSQL locally via `infrastructure/docker-compose.yml` (`postgres:16-alpine`).
- Start the full observability stack when needed via `docker compose -f infrastructure/docker-compose.yml --profile observability up -d` (OpenTelemetry Collector, Prometheus, Grafana Loki, Grafana Tempo, Grafana).
- Validate all environment variables at startup using Zod; keep `.env.example` updated whenever a new variable is introduced.
- Keep `scripts/` clean for database seeding (`seed.ps1`), backup, and maintenance utilities.

## Three Pillars of Observability (Logs, Metrics, Traces)

- **Logs**: Use structured **Pino** JSON logging (`traceId`, `spanId`, `requestId` injected automatically via `mixin` and `X-Request-Id` correlation middleware). Optional direct push to **Grafana Loki** via `LOKI_URL`.
- **Metrics**: Expose Prometheus metrics at `GET /metrics` (`prom-client`: `drivo_http_requests_total`, `drivo_http_request_duration_seconds`, `drivo_http_requests_in_flight`, `drivo_db_up`, plus Node.js runtime metrics). Protect `/metrics` with `METRICS_TOKEN` in production.
- **Traces**: Use **OpenTelemetry** (`backend/src/config/telemetry.ts` with Express + HTTP + Prisma instrumentation; `frontend/src/instrumentation.ts` with `@vercel/otel`) exporting OTLP/HTTP traces to the OpenTelemetry Collector / **Grafana Tempo** when `OTEL_ENABLED=true`.
- **Health Probes**: Expose `GET /api/v1/health`, `/api/v1/health/live`, and `/api/v1/health/ready` for container/orchestrator readiness and UptimeRobot monitoring.

## Database Migrations

- Never edit applied Prisma migration files manually in place; generate new additive migrations with `prisma migrate dev` locally and apply with `prisma migrate deploy` in CI/staging/production.
- Keep seed scripts idempotent (`upsert`) so they can run safely multiple times.

## Testing & CI/CD Standards

- **Backend**: Unit and Supertest integration tests (`npm test`), typecheck (`npm run typecheck`), ESLint (`npm run lint`), Prettier (`npm run format:check`), and `npm run build`.
- **Frontend**: Typecheck (`npm run typecheck`), ESLint (`npm run lint`), and Next.js build (`npm run build`), plus Playwright E2E tests in later milestones.
- All PRs must pass `.github/workflows/drivo-ci.yml` (including Docker Compose & image build validation), and Dependabot (`.github/dependabot.yml`) keeps npm/GitHub Actions dependencies patched.
