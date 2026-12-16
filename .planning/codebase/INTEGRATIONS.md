# External Integrations

**Analysis Date:** 2026-12-16

## APIs & External Services

**Media Storage & Image CDN:**
- **Cloudinary** - Signed direct-to-cloud image uploads (vehicle images, inspection photos, customer KYC documents, avatars), server-side asset deletion, and optimized CDN delivery (`f_auto,q_auto`)
  - SDK/Client: `cloudinary` `^2.11.0` (`Drivo/backend/src/config/cloudinary.ts`, `Drivo/backend/src/modules/media/media.service.ts`); browser XHR upload & URL helper (`Drivo/frontend/src/lib/media/cloudinary.ts`)
  - Endpoints: `GET /api/v1/media/config`, `POST /api/v1/media/sign-upload`, `DELETE /api/v1/media` (`Drivo/backend/src/modules/media/media.routes.ts`); CSP `connect-src` and `images.remotePatterns` configured for `https://api.cloudinary.com` and `https://res.cloudinary.com` (`Drivo/frontend/next.config.ts`)
  - Auth/Config: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_UPLOAD_FOLDER` (backend), `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` (frontend)
  - Constraints: 5 MB max file size (`MAX_MEDIA_UPLOAD_BYTES`), JPEG/PNG/WebP MIME allowlist, role-based folder scoping (`VEHICLE_IMAGE`, `INSPECTION_PHOTO`, `KYC_DOCUMENT`, `AVATAR`)

**Transactional Email / SMTP:**
- **Mailpit (local dev) / External SMTP Provider (Gmail, Resend, SES in prod)** - Email verification, password reset, security alerts, staff invites, and owner approval workflow emails
  - SDK/Client: `nodemailer` `^10.6.6` (`Drivo/backend/src/modules/mail/mail.service.ts`)
  - Local Service: `axllent/mailpit:latest` in `Drivo/infrastructure/docker-compose.yml` (SMTP port `1025`, Web UI `8025`)
  - Auth/Config: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` (`Drivo/backend/src/config/env.ts`)
  - Behavior: Transport verified on startup (`verifyMailTransport` in `Drivo/backend/src/server.ts`); email sending is skipped when `NODE_ENV=test`

**Payments (Planned):**
- **Stripe** - Planned payment gateway for rental charges, deposits, extra charges, and refunds (Test Mode checkout sessions & webhooks)
  - Current State: Schema-modeled only in `Drivo/backend/prisma/schema.prisma` (`PaymentProvider.STRIPE`, `Payment` model with `providerPaymentId`, `PaymentType`, `PaymentStatus`); no Stripe SDK dependency or `payments` module is implemented in `Drivo/backend/package.json` or `Drivo/backend/src/modules/` yet (scheduled for Week 7 per `Drivo/docs/development-plan.md`)

## Data Storage

**Databases:**
- **PostgreSQL 16** (`postgres:16-alpine` locally; Neon or Supabase planned for cloud)
  - Connection: `DATABASE_URL` and optional `TEST_DATABASE_URL` (`Drivo/backend/src/config/env.ts`)
  - Client/ORM: `@prisma/client` `^6.16.0` (`Drivo/backend/src/config/prisma.ts`, `Drivo/backend/prisma/schema.prisma`)
  - Health Check: `checkDatabaseConnection()` executes `SELECT 1` for `/api/v1/health`, `/api/v1/health/ready`, and `/metrics` (`Drivo/backend/src/modules/health/health.service.ts`)
  - Local Port: `5433` mapped to container `5432` in `Drivo/infrastructure/docker-compose.yml` (avoiding local Postgres port `5432` conflict)

**File Storage:**
- **Cloudinary** (for uploaded user/vehicle/inspection media; see above) and local static assets under `Drivo/frontend/public/`

**Caching:**
- None (no Redis or external cache). Frontend server-state caching is handled in-memory by `@tanstack/react-query` (`Drivo/frontend/src/components/providers/query-provider.tsx`); backend auth rate limiters use in-memory `MemoryStore` instances (`Drivo/backend/src/modules/auth/rate-limiters.ts`)

## Authentication & Identity

**Auth Provider:**
- **Custom session-backed JWT & opaque refresh token system** (no external IdP)
  - Implementation:
    - Short-lived HS256 JWT access tokens (`ACCESS_TOKEN_TTL_SECONDS=1800`) signed/verified via `jsonwebtoken` (`Drivo/backend/src/modules/auth/token.service.ts`)
    - Rotating opaque refresh tokens stored as SHA-256 hashes in `refresh_tokens` / `sessions` tables (`Drivo/backend/prisma/schema.prisma`) and delivered via `HttpOnly` `SameSite=Strict` cookie (`drivo_rt`, `COOKIE_SECURE` required `true` in production)
    - Password hashing via Argon2id (`Drivo/backend/src/modules/auth/password.service.ts`)
    - CSRF custom-header check (`Drivo/backend/src/modules/auth/csrf.middleware.ts`) and per-IP/email rate limiters (`Drivo/backend/src/modules/auth/rate-limiters.ts`)

## Monitoring & Observability

**Distributed Tracing (OpenTelemetry + Grafana Tempo):**
- **Backend OTel SDK**: `@opentelemetry/sdk-node` + `@opentelemetry/auto-instrumentations-node` + `@prisma/instrumentation` exporting OTLP/HTTP traces when `OTEL_ENABLED=true` (`Drivo/backend/src/config/telemetry.ts`)
- **Frontend OTel SDK**: `@vercel/otel` (`registerOTel`) in `Drivo/frontend/src/instrumentation.ts`
- **Collector & Storage**: `otel/opentelemetry-collector-contrib:0.119.0` (OTLP gRPC `4317`, HTTP `4318` in `Drivo/infrastructure/observability/otel-collector-config.yaml`) forwards traces to `grafana/tempo:2.7.1` (`3200`, `Drivo/infrastructure/observability/tempo.yaml`)
- Config Vars: `OTEL_ENABLED`, `OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`

**Log Aggregation (Pino + Grafana Loki):**
- **Pino Logger**: Redacts authorization headers, cookies, passwords, and tokens; injects active OTel `traceId` and `spanId`; ships logs to Loki via `pino-loki` when `LOKI_URL` is set (`Drivo/backend/src/config/logger.ts`)
- **Loki**: `grafana/loki:3.3.2` on port `3100` (`Drivo/infrastructure/observability/loki-config.yaml`)
- Config Vars: `LOG_LEVEL`, `LOKI_URL`

**Metrics & Dashboards (Prometheus + Grafana):**
- **Prometheus Endpoint**: `GET /metrics` exposes `prom-client` default Node metrics plus `drivo_http_requests_total`, `drivo_http_request_duration_seconds`, `drivo_http_requests_in_flight`, and `drivo_db_up` (`Drivo/backend/src/config/metrics.ts`, `Drivo/backend/src/modules/metrics/metrics.routes.ts`)
  - Optional Bearer token guard via `METRICS_TOKEN`
- **Prometheus Server**: `prom/prometheus:v3.1.0` (`9090`) scrapes `host.docker.internal:5000/metrics` every `10s` (`Drivo/infrastructure/observability/prometheus.yml`)
- **Grafana**: `grafana/grafana:11.5.2` on port `3001` with provisioned Prometheus, Loki (with TraceID derived links to Tempo), and Tempo (with `tracesToLogsV2` and `tracesToMetrics`) datasources and dashboards (`Drivo/infrastructure/observability/grafana/provisioning/datasources/datasources.yml`, `Drivo/infrastructure/observability/grafana/dashboards/drivo-overview.json`)

## CI/CD & Deployment

**CI Pipeline:**
- **GitHub Actions** (`.github/workflows/drivo-ci.yml`) running on pushes/PRs to `main` and `develop` touching `Drivo/**` or the workflow file:
  - Backend CI with `postgres:16-alpine` service container
  - Frontend CI (typecheck, lint, Next.js build)
  - Docker Compose validation and Docker Buildx image builds (`drivo-backend:ci`, `drivo-frontend:ci`)
- **Dependabot** (`.github/dependabot.yml`) for weekly npm and GitHub Actions updates

**Hosting:**
- **Render** (Backend production deploy hook triggered in `.github/workflows/drivo-ci.yml` on `main` push when `secrets.RENDER_DEPLOY_HOOK_URL` is set)
- **Vercel** (Planned frontend hosting per `Drivo/README.md` and `Drivo/docs/development-plan.md`)

## Environment Configuration

**Backend Required / Core Vars (`Drivo/backend/src/config/env.ts`, `Drivo/backend/.env.example`):**
- Core & DB: `NODE_ENV`, `PORT`, `LOG_LEVEL`, `TRUST_PROXY`, `DATABASE_URL`, `TEST_DATABASE_URL`
- Auth & Security: `JWT_ACCESS_SECRET` (min 64 chars), `JWT_KEY_ID`, `JWT_ISSUER`, `JWT_AUDIENCE`, `ACCESS_TOKEN_TTL_SECONDS`, `SESSION_TTL_SECONDS`, `REFRESH_GRACE_SECONDS`, `REFRESH_COOKIE_NAME`, `COOKIE_SECURE`, `CORS_ALLOWED_ORIGINS`, `FRONTEND_URL`, `ARGON2_MEMORY_KIB`, `ARGON2_TIME_COST`, `ARGON2_PARALLELISM`
- SMTP: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`
- Observability: `OTEL_ENABLED`, `OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `LOKI_URL`, `METRICS_TOKEN`
- Cloudinary: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_UPLOAD_FOLDER`

**Frontend Vars (`Drivo/frontend/.env.example`, `Drivo/frontend/next.config.ts`):**
- `BACKEND_INTERNAL_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_FEATURE_PRAHARI`, `OTEL_ENABLED`, `OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`

**Infrastructure Vars (`Drivo/infrastructure/.env.example`):**
- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`, `GRAFANA_ADMIN_USER`, `GRAFANA_ADMIN_PASSWORD`

**Secrets Location:**
- Local `.env` / `.env.local` files exist (gitignored) — never committed or read; CI secrets live in GitHub Actions Secrets (`RENDER_DEPLOY_HOOK_URL`).

## Webhooks & Callbacks

**Incoming:**
- **Frontend API Rewrite Proxy**: Next.js `rewrites()` proxies `/api/:path*` to `${BACKEND_INTERNAL_URL}/api/:path*` (`Drivo/frontend/next.config.ts`)
- **Planned Stripe Webhook**: `POST /api/v1/payments/webhook` planned for Week 7 (`Drivo/docs/project-requirements.md`, `Drivo/docs/development-plan.md`)

**Outgoing:**
- **Render Deploy Webhook**: `POST $RENDER_DEPLOY_HOOK_URL` triggered from GitHub Actions `deploy-production` job (`.github/workflows/drivo-ci.yml`)

---

*Integration audit: 2026-12-16*
