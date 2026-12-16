# Drivo — Car Rental Management System: Implementation Specification

**Project:** Drivo – Car Rental Management System  
**Repository Root:** `Drivo/` (inside `sem-8-project`)  
**Current Phase:** Owner Business Registration, Verification & Admin Approval Workflow Complete  
**Last Updated:** 2026-12-14  

---

## 1. Executive Summary & Implemented Scope

This specification documents all functionality implemented in **Drivo** from project inception through the current build. It serves as the living technical reference for architecture, database models, APIs, frontend modules, observability, and DevOps pipelines.

### Implemented Modules Overview
1. **Repository Governance & Planning** (`.agents/rules/*`, `docs/*`)
2. **PostgreSQL 16 Infrastructure & Prisma Data Layer** (`infrastructure/docker-compose.yml`, `backend/prisma/*`, `scripts/*`)
3. **Backend API Foundation** (`backend/src/*` — Express + TypeScript + Zod + Pino + Prometheus + OpenTelemetry)
4. **Frontend Web Foundation** (`frontend/src/*` — Next.js 15 App Router + TypeScript + Tailwind CSS v4 + shadcn/ui + `@vercel/otel`)
5. **Three Pillars of Observability** (Logs: Pino + Grafana Loki, Metrics: `prom-client` + Prometheus, Traces: OpenTelemetry + OTel Collector + Grafana Tempo, Dashboards: Grafana)
6. **CI/CD & DevOps Tooling** (`.github/workflows/drivo-ci.yml`, Dockerfiles, `.nvmrc`, `.editorconfig`, Dependabot)

---

## 2. Repository Governance & Documentation

### 2.1 Antigravity Workspace Rules (`.agents/rules/`)
- `project-rules.md` (`always_on`): Enforces pre-work verification of `.agents/rules/`, `docs/prompt.md`, `docs/project-requirements.md`, and `docs/development-plan.md`; enforces free/student-friendly tooling, secret hygiene, and keeping both `docs/prompt.md` and `docs/drivo-implementation-specification.pdf` updated after changes.
- `backend-architecture.md`: Defines modular monolith layering (`routes → controller → service → Prisma`), Zod validation, RBAC rules (`CUSTOMER`, `OWNER`, `ADMIN`, plus `requireApprovedOwner` guard), transactional booking concurrency (`SELECT ... FOR UPDATE`), and Stripe webhook idempotency.
- `frontend-architecture.md`: Defines Next.js App Router route groups (`(public)`, `(auth)`, `(customer)`, `(owner)`, `(admin)`), Tailwind + `shadcn/ui`, TanStack Query, React Hook Form + Zod, and role/approval guards.
- `devops-and-quality.md`: Defines Docker Compose usage, the 3 observability pillars, migration hygiene, testing expectations, and GitHub Actions CI checks.

### 2.2 Core Project Documentation (`docs/`)
- `docs/project-requirements.md`: Full functional/non-functional requirements, 8-stage rental workflow, RBAC matrix, tech stack rationale, 15-table schema design, and REST `/api/v1` endpoint specification.
- `docs/development-plan.md`: 12-week development roadmap, 4-phase DevOps roadmap, and risk mitigation matrix.
- `docs/prompt.md`: Chronological audit log of all user commands and outcomes.
- `docs/implementation-specification.md` & `docs/drivo-implementation-specification.pdf`: Living technical implementation specification and compiled PDF.
- `docs/auth-architecture-spec.md` & `docs/drivo-auth-specification.pdf`: Dedicated technical specification and trade-offs PDF for Feature 1 (JWT & Session Authentication).

---

## 3. Database & Persistence Layer

### 3.1 PostgreSQL 16 Container (`infrastructure/docker-compose.yml`)
- **Service:** `postgres` (`postgres:16-alpine`, container `drivo-postgres`)
- **Host Port Mapping:** `${POSTGRES_PORT:-5433}:5432` (uses host port `5433` by default to avoid conflicting with local PostgreSQL installations on `5432`)
- **Persistence:** Named Docker volume `drivo_postgres_data`
- **Healthcheck:** `pg_isready -U ${POSTGRES_USER:-drivo} -d ${POSTGRES_DB:-drivo_db}` every `5s`

### 3.2 Prisma Schema (`backend/prisma/schema.prisma`)
- **Migration Applied:** `20261210094414_init`, `20261211070210_auth_sessions`, `20261214150152_owner_approval_flow`
- **20 Enums & 22 Models Implemented:** (extended with `OWNER` in `UserRole`, `OwnerApprovalStatus`, `OwnerReviewAction`, `NotificationType`, owner review `SecurityEventType` values, and models `OwnerBusiness`, `OwnerReviewEvent`, `Notification`)

| Model (Table) | Purpose & Key Fields |
| :--- | :--- |
| `User` (`users`) | Platform accounts (`CUSTOMER`, `OWNER`, `ADMIN`, plus legacy `STAFF`), optional `branchId`, `isActive` |
| `OwnerBusiness` (`owner_businesses`) | Fleet owner business profile (`businessName`, `businessAddress`, `phone`, `status`, `reviewMessage`, `flaggedFields`, `version`, `reviewedById`) |
| `OwnerReviewEvent` (`owner_review_events`) | Immutable timeline of owner submissions, change requests, resubmissions, approvals, and rejections |
| `Notification` (`notifications`) | In-app Admin notifications (`OWNER_PENDING_APPROVAL`, `OWNER_RESUBMITTED`) with read tracking |
| `CustomerProfile` (`customer_profiles`) | 1:1 KYC details (`licenseNumber`, `licenseExpiry`, front/back URLs, `kycStatus`, `verifiedById`) |
| `Branch` (`branches`) | Rental branch locations, operating hours, contact info (`@@unique([name, city])`) |
| `VehicleCategory` (`vehicle_categories`) | Vehicle classes with `baseDailyRate` and `depositAmount` |
| `Vehicle` (`vehicles`) | Fleet inventory with unique `licensePlate` & `vin`, specs, `status`, `features` JSONB |
| `VehicleImage` (`vehicle_images`) | Ordered vehicle gallery images (`isPrimary`, `sortOrder`) |
| `Addon` (`addons`) | Optional daily rental extras (`dailyPrice`, `isActive`) |
| `PromoCode` (`promo_codes`) | Percentage or fixed discounts with validity window and usage limits |
| `Booking` (`bookings`) | Reservations with `bookingCode`, `expiresAt`, itemized pricing, and composite index `(vehicleId, status, pickupAt, returnAt)` |
| `BookingAddon` (`booking_addons`) | M:N join table linking bookings and add-ons with unit/total prices |
| `Payment` (`payments`) | Payment ledger (`RENTAL`, `DEPOSIT`, `EXTRA_CHARGE`, `REFUND`) with `providerPaymentId` |
| `Inspection` (`inspections`) | `PICKUP` and `RETURN` inspections (`odometerReading`, `fuelLevel`, `damageFee`, `photoUrls`) |
| `MaintenanceLog` (`maintenance_logs`) | Scheduled/active maintenance windows blocking vehicle availability |
| `Review` (`reviews`) | Verified 1:1 post-rental rating and comment per completed booking |
| `AuditLog` (`audit_logs`) | Immutable audit trail recording actor, action, entity type/ID, and JSON payload |

### 3.3 Database Seed Script (`backend/prisma/seed.ts` & `scripts/seed.ps1`)
- Idempotent seeding via `prisma.*.upsert(...)` so repeated runs never create duplicates:
  - **3 Branches:** `Downtown Hub`, `Airport Terminal`, `Tech Park Station` (Austin, TX)
  - **4 Vehicle Categories:** `Economy` (\$39/day), `Sedan` (\$59/day), `SUV` (\$85/day), `Electric` (\$95/day)
  - **6 Vehicles:** Toyota Corolla Hybrid (`DRV-1001`), Honda Civic (`DRV-1002`), Hyundai Sonata (`DRV-2001`), Toyota RAV4 Hybrid (`DRV-3001`), Ford Explorer (`DRV-3002`), Tesla Model 3 (`DRV-4001`)

---

## 4. Backend API Foundation (`backend/`)

### 4.1 Core Stack & Middleware Pipeline
- **Runtime & Framework:** Node.js 22+, Express 4, TypeScript (`strict: true`), Prisma Client 6, Zod, Helmet, CORS.
- **Startup Environment Validation (`src/config/env.ts`):** Validates `NODE_ENV`, `PORT`, `LOG_LEVEL`, `CORS_ORIGIN`, `DATABASE_URL`, `OTEL_ENABLED`, `OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `LOKI_URL`, and `METRICS_TOKEN` via Zod; fails fast on invalid configuration.
- **Request Pipeline (`src/app.ts`):**
  1. `helmet()` security headers
  2. `cors()` configured with comma-separated `CORS_ORIGIN` allowlist (`env.corsOrigins`), `credentials: true`, and `exposedHeaders: ['X-Request-Id']`
  3. `correlationIdMiddleware` (`src/middleware/correlationId.ts`): Reads incoming `X-Request-Id` or generates a UUIDv4, attaches `req.correlationId`, and sets response header `X-Request-Id`
  4. `metricsMiddleware` (`src/middleware/metricsMiddleware.ts`): Tracks request count, duration histogram, and in-flight gauge
  5. `express.json({ limit: '1mb' })`
  6. `requestLogger` (`src/middleware/requestLogger.ts`): `pino-http` logging with `requestId` and status-based log levels (`info`, `warn`, `error`)
  7. Route handlers (`/metrics`, `/api/v1/health`)
  8. `notFoundHandler` and centralized `errorHandler` (`src/middleware/errorHandler.ts`)

### 4.2 Validation & Error Handling
- **Zod Request Validation (`src/middleware/validateRequest.ts`):** Async middleware validating `params`, `query`, and `body`, forwarding `ZodError` to `errorHandler`.
- **Operational Error Class (`src/utils/appError.ts`):** `AppError(message, statusCode, code, details, isOperational)`.
- **Centralized Error Formatter (`src/middleware/errorHandler.ts`):** Returns uniform JSON `{ success: false, error: { code, message, requestId, details? } }` for `ZodError` (`400`), `AppError`, Prisma `P2002` (`409 Conflict`) / `P2025` (`404 Not Found`), and unexpected `500` errors (stack details hidden in production).

### 4.3 Implemented Backend Endpoints

| Method & Path | Purpose | Response & Status Codes |
| :--- | :--- | :--- |
| `GET /api/v1/health` | Full service & PostgreSQL connectivity check (`SELECT 1` + latency) | `200` (`status: "ok"`) or `503` (`status: "degraded"`) |
| `GET /api/v1/health/live` | Fast liveness probe (no DB query) | `200` (`status: "alive"`) |
| `GET /api/v1/health/ready` | Readiness probe verifying PostgreSQL connectivity | `200` (`status: "ready"`) or `503` (`status: "not_ready"`) |
| `GET /metrics` | Prometheus metrics exposition (`Content-Type: text/plain`) | `200` metrics text, or `401` if `METRICS_TOKEN` is set & invalid |
| `POST /api/v1/auth/login` | Argon2id password login (`CUSTOMER`/`STAFF`/`ADMIN`) | `200` `{ accessToken, tokenType, expiresIn, user }` + `drivo_rt` cookie, `401`/`403`/`429` |
| `POST /api/v1/auth/dev-login` | Dev-only quick-login by role (`NODE_ENV=development` only) | `200` standard session + cookie in dev; `404` in test/production |
| `POST /api/v1/auth/refresh` | Cookie + CSRF (`Origin` + `X-Requested-With: drivo`) token rotation | `200` rotated token + cookie, or `401 SESSION_REVOKED` / `403 CSRF_REJECTED` |
| `POST /api/v1/auth/logout` | Cookie + CSRF session revocation | `204` (always clears cookie) |
| `POST /api/v1/auth/logout-all` | Revoke all active sessions for current user (`requireAuth`) | `204` + clears cookie |
| `GET /api/v1/auth/me` | Fetch current authenticated user (`requireAuth`) | `200` `{ user }` or `401` |
| `POST /api/v1/auth/register` | Customer self-registration + email verification link | `202` uniform body (`400` if `role` supplied or weak password) |
| `POST /api/v1/auth/verify-email` | Verify email using hashed 24h token | `200` or `400 INVALID_OR_EXPIRED_LINK` |
| `POST /api/v1/auth/resend-verification` | Resend 24h email verification token (`requireAuth`) | `202` (or `200` if already verified) |
| `POST /api/v1/auth/forgot-password` | Request 30m password reset email (non-blocking) | `202` uniform body |
| `POST /api/v1/auth/reset-password` | Consume reset token, set password, revoke all sessions | `200` or `400 INVALID_OR_EXPIRED_LINK` |
| `POST /api/v1/auth/accept-invite` | Activate invited `STAFF` user using 48h invite token | `200` or `400 INVALID_OR_EXPIRED_LINK` |
| `GET /api/v1/auth/sessions` | List active sessions with `current` flag (`requireAuth`) | `200` `{ sessions }` |
| `DELETE /api/v1/auth/sessions/:id` | Revoke own session (`requireAuth`) | `204` or `404` |
| `POST /api/v1/auth/change-password` | Change password & revoke other sessions (`requireAuth`) | `200` or `401` |
| `POST /api/v1/admin/staff/invite` | Invite `STAFF` member (`ADMIN` + `requireRecentAuth`) | `201` `{ user }` or `409 CONFLICT` |
| `PATCH /api/v1/admin/users/:id/status` | Suspend/reactivate user (`ADMIN` + `requireRecentAuth`) | `200` `{ user }` or `403` on self |
| `POST /api/v1/auth/register-owner` | Owner + `OwnerBusiness` (`PENDING`) registration + verification email | `202` uniform body (`400` on validation/role injection) |
| `GET /api/v1/owner/business` | Get authenticated owner's business profile & approval status (`OWNER`) | `200` `{ success: true, data }` |
| `PATCH /api/v1/owner/business` | Resubmit updated business fields (`CHANGES_REQUESTED` -> `PENDING`) + notifies Admins | `200` `{ success: true, data }`, `409` if wrong state |
| `GET /api/v1/admin/owner-applications` | Filterable/paginated Owner applications queue + status counts (`ADMIN`) | `200` `{ success: true, data }` |
| `GET /api/v1/admin/owner-applications/:id` | Detailed owner application + review timeline (`ADMIN`) | `200` `{ success: true, data }` |
| `POST /api/v1/admin/owner-applications/:id/approve` | Approve `PENDING` owner (`version`-locked) + email notice (`ADMIN`) | `200` `{ success: true, data }`, `409` conflict |
| `POST /api/v1/admin/owner-applications/:id/request-changes` | Flag specific fields + feedback message (`PENDING` -> `CHANGES_REQUESTED`) (`ADMIN`) | `200` `{ success: true, data }`, `409` conflict |
| `POST /api/v1/admin/owner-applications/:id/reject` | Reject `PENDING` owner + reason + email (`ADMIN`) | `200` `{ success: true, data }`, `409` conflict |
| `GET /api/v1/admin/notifications` | Admin notifications list + `unreadCount` (`ADMIN`) | `200` `{ success: true, data }` |
| `PATCH /api/v1/admin/notifications/:id/read` | Mark single notification read (`ADMIN`) | `200` `{ success: true, data }` |
| `POST /api/v1/admin/notifications/read-all` | Mark all notifications read (`ADMIN`) | `200` `{ success: true, data }` |
| `GET /api/v1/media/config` | Non-secret Cloudinary status, max size & allowed formats | `200` `{ configured, cloudName, uploadFolder, ... }` |
| `POST /api/v1/media/sign-upload` | RBAC-scoped signed Cloudinary upload parameters (`requireAuth`) | `200` `{ signature, timestamp, uploadUrl, ... }`, `403`/`503` |
| `DELETE /api/v1/media` | Delete owned/permitted Cloudinary image asset (`requireAuth`) | `200` `{ publicId, result }`, `400`/`403`/`503` |
| `GET /api/v1/public/stats` | Privacy-safe live platform counters (`vehicles`, `owners`, `cities`, `completedTrips`, 120 req/min/IP limit) | `200` `{ data, success }` with `Cache-Control: public, max-age=30` |

---

## 5. Frontend Web Foundation (`frontend/`)

### 5.1 App Router & UI Architecture
- **Framework:** Next.js 15 App Router (`output: 'standalone'`), React 19, TypeScript (`strict: true`), Tailwind CSS v4, `shadcn/ui` (`new-york` style), `lucide-react`, `motion` (`v15.0.3` via `LazyMotion` + `domAnimation`), `@number-flow/react` (`v0.6.2`), `sonner` (`v2.0.8`), `tw-animate-css` (`v1.5.0`), `react-hook-form`, `zod`, `@hookform/resolvers`, `@tanstack/react-query`.
- **Brand Color Palette & Typography (`src/app/globals.css`, `src/app/layout.tsx`, `.agents/rules/frontend-architecture.md`):** `#101D35` (Deep Navy), `#00C2B8` (Drivo Teal), `#007A74` (Dark Teal accessible links/focus), `#F8FAFC` (Ice Slate background), `#64748B` (Cool Slate muted text), `#DC2626` (Error), `#15803D` (Success), paired exclusively with `Manrope` variable font (`--font-manrope`) via `next/font/google` (omitting static weight lists so Linux/CI builds succeed cleanly).
- **Zero-Bloat Motion Architecture (`src/app/motion.css`, `src/lib/motion/`, `src/components/motion/`, `.agents/rules/motion.md`):**
  - Token-synchronized CSS (`--dur-instant: 80ms` through `--dur-expressive: 800ms`, single cubic-bezier easing family, `--ease-pop` CSS `linear()` curve) mirrored in `src/lib/motion/tokens.ts` and guarded by `tests/motion-tokens.unit.ts`.
  - Landing route `/` ships **0 KB** of Framer/Motion JS (root `layout.tsx` excludes `MotionProvider` and uses pure CSS + `RevealRoot` `IntersectionObserver` + compositor animations); `AppMotionProvider` (`LazyMotion` `domAnimation` + `<Toaster />`) is scoped exclusively to `(auth)`, `(customer)`, `(owner)`, `(admin)`, and `/dev/motion`.
  - Pre-paint `motionInitScript` reads the `drivo_motion` cookie / `prefers-reduced-motion` media query onto `<html data-motion="...">` before hydration; users can override (`system | reduced | full`) in `/account/security`.
- **Same-Origin Proxy & Production CSP (`frontend/next.config.ts`):** `rewrites()` forwards `/api/:path*` to `BACKEND_INTERNAL_URL` so `SameSite=Strict` refresh cookies work natively; `images.remotePatterns` permits `res.cloudinary.com`; production `headers()` enforces a baseline Content Security Policy (`connect-src 'self' https://api.cloudinary.com https://res.cloudinary.com`, `frame-ancestors 'none'`, `object-src 'none'`); optional `NEXT_DIST_DIR` override supports isolated production builds.
- **Route Groups & Pages:**
  - `src/app/layout.tsx`: Root layout wrapped in `QueryProvider` + `AuthProvider`, CSS-driven `NetworkProgressBar`, CSS-driven `GlobalLoadingOverlay` (suppressed on public SSR), global `Navbar`, `Manrope` variable font, inline pre-paint `motionInitScript` + `INTRO_INIT_SCRIPT`, and Drivo SVG favicon (`public/drivo-icon.svg`).
  - `src/app/loading.tsx`: Global Next.js App Router route-transition fallback rendering full-screen `<DrivoLoader />`.
  - `src/app/(public)/`:
    - `page.tsx` (`/`): Centered radial spotlight `Hero` (animated `DrivoLockup`, 1440x460 sweeping SVG route, click-safe `IntroControl`, `SearchCard` with city `<datalist>` & date check), live `LiveStats` (`Odometer` gradient columns synced to `GET /api/v1/public/stats`), `TaglineReveal` (word-by-word WCAG-compliant scroll illumination), `PopularCars` (6 studio SVG vector vehicles with `-780deg` rotating wheels, category filters, and transparent sample labeling), sticky hairline-ruled `WhyDrivo`, scroll-tracked 5-step `HowItWorks` with riding D mark, watermarked `OwnerCta` clip wipe, and `#0A1224` 3-column `LandingFooter`.
    - `cars/page.tsx` (`/cars`): 3D-layered studio fleet showcase displaying dummy car assets (`/images/cars/hatchback.svg`, `/images/cars/ev-suv.svg`, `/images/cars/suv.svg`, `/images/cars/sedan.jpg`) with category filters, search criteria pills, and clean Cloudinary `Vehicle.images` swap readiness.
    - `/terms` and `/privacy` legal pages.
  - `src/app/(auth)/`: Centered rounded split card (`max-w-[940px]`, `lg:h-[min(640px,calc(100dvh-5.5rem))]`) over responsive state-driven ambient brand washes (zero infinite loops on mount), internal form-pane scrolling (`.drivo-scroll`), inset rounded artwork framing, 600ms Customer/Owner slide, plus borderless unified pages: `login`, `signup`, `/register` redirect, `forgot-password`, `reset-password`, `verify-email`, `session-expired`, and `unauthorized`.
  - `src/app/(owner)/`: Owner approval gate & portal: `/owner/pending` (non-closable status dialog showing 3-step `PENDING` progress + `CHANGES_REQUESTED` highlighted-field resubmission form + first-visit `APPROVED` confirmation using `/illustrations/{review-pending,changes-requested,approved}.svg`), `/owner/rejected` (`/illustrations/not-approved.svg` with reason), and `/owner` (flat operational workspace for `APPROVED` owners).
  - `src/app/(customer)/`: `customer` sample dashboard + `account/security` (change password, active session list/revoke, sign out all devices, and Animation Preference radio selector).
  - `src/app/(admin)/`: Admin console featuring `/admin`, `/admin/owners`, `/admin/owners/[id]`, `/admin/notifications` (`30s` unread polling in `Navbar`).
  - `src/app/dev/motion/` & `src/middleware.ts`: Interactive Motion Lab workbench (`/dev/motion`) showcasing `ActionButton`, `HoldCountdown`, `Price`, `Collapsible`, `useTabIndicator`, skeleton/checkmark, native `<dialog className="sheet">` with `@starting-style`, odometer, and car roll-in with `1x / 0.5x / 0.25x` playback speed selector; strictly returns HTTP `404` via `middleware.ts` + server `notFound()` when `MOTION_LAB !== '1'`.
- **Auth Store & API Client (`src/lib/auth/auth-store.tsx`, `src/lib/auth/auth-session.ts`, `src/lib/auth/redirect.ts`, `src/lib/api/client.ts`):** In-memory access token only, React Strict Mode single-flight `navigator.locks` + `initialRestorePromise` silent restore on startup, cross-origin/same-origin cookie credentials (`credentials: 'include'`), `BroadcastChannel('drivo-auth')` cross-tab logout, role-validated post-login redirect (`resolvePostLoginRedirect`, `isPathAllowedForRole`), `X-Requested-With: drivo`, `401 TOKEN_EXPIRED` single retry, `401 SESSION_REVOKED` -> `/session-expired`, `403 REAUTH_REQUIRED` redirect, unauthorized -> `/unauthorized` via `RoleGuard`, and active-request pub/sub (`subscribeGlobalLoading`, `skipGlobalLoader`) + byte stream telemetry driving `<GlobalLoadingOverlay />` and `<NetworkProgressBar />`.
- **UI Primitives & Auth Components (`src/components/ui/`, `src/components/auth/`):** `Button`, `Card`, `Badge`, `Input`, `Label`, `Alert`, `DrivoLoader`, `GlobalLoadingOverlay`, `NetworkProgressBar` (`src/lib/network/network-progress.ts` binding progress bar speed/percentage to `navigator.connection`, `PerformanceResourceTiming`, and `apiFetch` streamed bytes), `CloudinaryImageUpload` (`src/lib/media/cloudinary.ts` signed direct upload + live progress + `getOptimizedCloudinaryUrl`), `AuthSlider`, `AuthLayout`, `RoleToggle`, `AuthInput` (Google-style floating label + autofill support), `PasswordInput` (eye toggle + Caps Lock detection), `PasswordStrength` (5-rule checklist + meter), `PrimaryButton`, `FormError`, `AuthLoader`, `AuthToast`, `AuthHeader`, `AuthFooter`, watermark-free 4:5 auth artwork (`public/auth/{customer,owner,security}.jpg`), `auth-api.ts` (real endpoints + typed mocks), `auth-validation.ts`, and `RoleGuard`.
- **Server-Side OpenTelemetry (`src/instrumentation.ts`):** Registers `@vercel/otel` (`drivo-frontend`) when `OTEL_ENABLED=true`.

---

## 6. Three Pillars of Observability (Logs, Metrics, Traces)

### 6.1 Instrumentation Summary
- **Logs (`backend/src/config/logger.ts`):**
  - Pino structured logging with redaction of `authorization`, `cookie`, `password`, and `passwordHash`.
  - Automatic `mixin()` injecting active OpenTelemetry `traceId` and `spanId` into every log entry.
  - Pretty console output in `development`, JSON stdout in `production`, and optional batched HTTP push to Grafana Loki via `pino-loki` (`LOKI_URL`).
- **Metrics (`backend/src/config/metrics.ts`):**
  - `drivo_http_requests_total` (Counter: `method`, `route`, `status_code`)
  - `drivo_http_request_duration_seconds` (Histogram with buckets `5ms` to `5s`)
  - `drivo_http_requests_in_flight` (Gauge)
  - `drivo_db_up` (Gauge: `1` connected, `0` disconnected)
  - Default Node.js process & runtime metrics (`process_resident_memory_bytes`, event loop lag, GC).
- **Traces (`backend/src/config/telemetry.ts`, `frontend/src/instrumentation.ts`):**
  - Backend loads `@opentelemetry/sdk-node` before Express and Prisma, capturing HTTP, Express, and Prisma SQL spans (`@prisma/instrumentation`) and exporting via OTLP/HTTP (`/v1/traces`) when `OTEL_ENABLED=true`.
  - Graceful shutdown calls `prisma.$disconnect()` and `shutdownTelemetry()`.

### 6.2 Docker Compose Observability Stack (`--profile observability`)
Defined in `infrastructure/docker-compose.yml` and `infrastructure/observability/`:
- **OpenTelemetry Collector** (`otel/opentelemetry-collector-contrib:0.119.0` on ports `4317` gRPC / `4318` HTTP)
- **Grafana Tempo** (`grafana/tempo:2.7.1` on port `3200`) — Distributed trace storage
- **Grafana Loki** (`grafana/loki:3.3.2` on port `3100`) — TSDB v13 log aggregation (168h retention)
- **Prometheus** (`prom/prometheus:v3.1.0` on port `9090`) — Scrapes `host.docker.internal:5000/metrics` every `10s`
- **Grafana** (`grafana/grafana:11.5.2` on port `3001`) — Pre-provisioned datasources with Trace ↔ Log correlation (`derivedFields` on `traceId` + `tracesToLogsV2`) and pre-built `Drivo API & Runtime Observability` dashboard (`drivo-overview.json`).

---

## 7. CI/CD Pipeline & DevOps Best Practices

- **GitHub Actions CI/CD (`.github/workflows/drivo-ci.yml`):**
  - Triggered on pushes/PRs to `main` and `develop` touching `Drivo/**`.
  - `backend-ci`: Ephemeral PostgreSQL 16 service container, `npm ci`, `prisma generate`, `prisma migrate deploy`, `prisma:seed`, `format:check`, `typecheck`, `lint`, `npm test`, `npm run build`.
  - `frontend-ci`: `npm ci`, `typecheck`, `lint`, `npm run build`.
  - `docker-validation`: Validates both default and `--profile observability` Compose configs and builds `backend/Dockerfile` + `frontend/Dockerfile` via Buildx (`push: false`).
  - `deploy-production`: Conditionally triggers `RENDER_DEPLOY_HOOK_URL` on `main` pushes when configured.
- **Containerization:** Multi-stage non-root Node 22 Alpine Dockerfiles (`backend/Dockerfile`, `frontend/Dockerfile`) with `.dockerignore` files.
- **Repository Hygiene:** `.nvmrc` (`22`), `.editorconfig`, `.gitignore`, `.env.example` templates across `backend/`, `frontend/`, and `infrastructure/`, and `.github/dependabot.yml` for weekly dependency & GitHub Actions updates.

---

## 8. Verification Status (Current Build)

- **Backend Automated Tests:** `42/42` tests passing across 6 suites (`tests/health.test.ts` `8/8`, `tests/auth.core.test.ts` `14/14`, `tests/auth.flows.test.ts` `7/7`, `tests/media.test.ts` `4/4`, `tests/owner-approval.test.ts` `6/6`, `tests/public-stats.test.ts` `3/3` against PostgreSQL `drivo_test_db`).
- **Backend Quality Gates:** `tsc --noEmit`, `eslint`, and `npm run build` all passing.
- **Frontend Quality & Motion Gates:**
  - `node --experimental-strip-types tests/motion-tokens.unit.ts` (`1/1`) and `tests/motion-and-prahari.unit.ts` (`2/2`) passing (`verifyReducer`, `verdictOf`, `parseMotionPref`, `saveMotionPref`, and `isReducedMotionActive` override).
  - `tsc --noEmit` and `eslint` passing with zero warnings/errors.
  - `npm run build` compiled all 24 App Router static/dynamic routes cleanly (`/` route chunk `14.5 kB`, `/admin` `137 kB` First Load JS, `/login` `201 kB` First Load JS).
  - `npx playwright test`: `19/19` Chromium tests passing across `1440×900` desktop and `390×844` mobile viewports (`sticky header`, `no overflow`, `@axe-core/playwright` zero serious/critical violations, hero intro skip & completion timing, `reducedMotion`, odometer rolling, error resilience, scroll `.is-in`, `/cars` search submit & query cap, `TaglineReveal`, `/cars` studio preview, `/login` & `/signup` zero `LazyMotion` errors or infinite animations, idle-safe `HowItWorks` scroll tracking, `LiveStats` non-polling behavior, and `drivo_motion=full` reload persistence).
  - Motion Lab & Web Vitals: `/dev/motion` returns HTTP `404` when `MOTION_LAB` is unset and HTTP `200` when `MOTION_LAB=1`; measured Web Vitals on Chromium `CLS = 0.0025` (4x CPU throttled) and `LCP = 288 ms` (standard).
