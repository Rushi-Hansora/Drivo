<!-- refreshed: 2026-12-16 -->
# Architecture

**Analysis Date:** 2026-12-16

## System Overview

Drivo is a full-stack Car Rental Management System structured as a two-tier web application: a **Next.js 15 App Router** frontend and an **Express + TypeScript + Prisma Modular Monolith** backend backed by **PostgreSQL 16**, **Cloudinary** media storage, **SMTP/Mailpit** email delivery, and an **OpenTelemetry + Grafana LGTM** observability stack.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                     Browser / Next.js 15 App Router                          │
├────────────────┬───────────────────┬──────────────────┬──────────────────────┤
│   (public)/    │     (auth)/       │  (customer)/     │  (owner)/ (admin)/   │
│  0 KB motion   │ AppMotionProvider │ RoleGuard +      │ RoleGuard + Owner    │
│  SSR + CSS IO  │ LazyMotion        │ AppMotionProvider│ Approval / Review    │
│ `app/(public)` │ `app/(auth)`      │ `app/(customer)` │ `app/(owner)|(admin)`│
└───────┬────────┴─────────┬─────────┴────────┬─────────┴──────────┬───────────┘
        │  Same-origin `/api/*` rewrite (`Drivo/frontend/next.config.ts`)      │
        ▼                                                                      ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                Express Modular Monolith (`Drivo/backend/src/app.ts`)         │
│ helmet -> cors -> cookieParser -> correlationId -> metrics -> requestLogger  │
├──────────┬──────────┬──────────┬──────────┬──────────┬──────────┬────────────┤
│  `auth`  │ `owner`  │ `admin`  │ `media`  │ `public` │ `health` │ `metrics`  │
│  `mail` (internal service)                                                   │
└──────────┴────┬─────┴────┬─────┴────┬─────┴──────────┴────┬─────┴─────┬──────┘
                │          │          │                     │           │
                ▼          ▼          ▼                     ▼           ▼
┌──────────────────────────────┐  ┌──────────┐       ┌─────────────────────────┐
│ PostgreSQL 16 (`prisma.ts`)  │  │Cloudinary│       │  Observability Stack    │
│ `backend/prisma/schema.prisma`│ │  & SMTP  │       │ OTel->Tempo, Pino->Loki │
└──────────────────────────────┘  └──────────┘       │ Prom->/metrics->Grafana │
                                                     └─────────────────────────┘
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| Next.js Root & Proxy | Fonts (`Manrope`), pre-paint motion/intro scripts, `/api/*` rewrite proxy, CSP headers | `Drivo/frontend/src/app/layout.tsx`, `Drivo/frontend/next.config.ts` |
| Edge Route Gate | Blocks `/dev/motion` with HTTP 404 unless `MOTION_LAB=1` | `Drivo/frontend/src/middleware.ts` |
| Auth Client & Token Bridge | In-memory access token, `navigator.locks` refresh, `BroadcastChannel` logout sync | `Drivo/frontend/src/lib/auth/auth-store.tsx`, `Drivo/frontend/src/lib/api/client.ts` |
| Motion Scoping | `RevealRoot` CSS observer on `/`; `LazyMotion` (`domAnimation`) in app groups | `Drivo/frontend/src/components/motion/RevealRoot.tsx`, `Drivo/frontend/src/components/motion/MotionProvider.tsx` |
| Express App Bootstrap | Startup DB & SMTP probes, HTTP server lifecycle, graceful shutdown | `Drivo/backend/src/server.ts`, `Drivo/backend/src/app.ts` |
| Request Cross-Cutting Pipeline | Correlation IDs, Prometheus metrics, Pino HTTP logs, Zod validation, error envelope | `Drivo/backend/src/middleware/*`, `Drivo/backend/src/utils/appError.ts` |
| `auth` Module | Argon2id auth, JWT access + rotated refresh tokens, CSRF, rate limiters, RBAC guards | `Drivo/backend/src/modules/auth/*` |
| `owner` & `admin` Modules | Owner application status/resubmission, admin approval state machine, staff invites, notifications | `Drivo/backend/src/modules/owner/*`, `Drivo/backend/src/modules/admin/*` |
| `media` & `mail` Modules | Signed Cloudinary uploads (role-scoped folders) and branded Nodemailer SMTP emails | `Drivo/backend/src/modules/media/*`, `Drivo/backend/src/modules/mail/mail.service.ts` |
| `public`, `health`, `metrics` | Cached landing stats, `/health/{live,ready}` DB probes, token-protected `/metrics` | `Drivo/backend/src/modules/public/*`, `Drivo/backend/src/modules/health/*`, `Drivo/backend/src/modules/metrics/*` |
| Persistence Layer | PostgreSQL 16 schema (21 models across auth, owner review, fleet, booking domains) | `Drivo/backend/prisma/schema.prisma`, `Drivo/backend/src/config/prisma.ts` |
| Telemetry & LGTM Stack | OTel SDK (`@opentelemetry/sdk-node` + `@vercel/otel`), Tempo, Loki, Prometheus, Grafana | `Drivo/backend/src/config/telemetry.ts`, `Drivo/frontend/src/instrumentation.ts`, `Drivo/infrastructure/docker-compose.yml` |

## Pattern Overview

**Overall:** Two-tier decoupled web architecture pairing a **Next.js App Router** frontend with a **Layered Express Modular Monolith** backend over a **PostgreSQL** relational database.

**Key Characteristics:**
- **Strict Backend Layering per Module:** Every domain module under `Drivo/backend/src/modules/<domain>/` isolates `<domain>.routes.ts` (middleware, rate limits, Zod binding) → `<domain>.controller.ts` (HTTP parsing/serialization) → `<domain>.service.ts` (business rules & `prisma.$transaction`) → `Prisma` (`Drivo/backend/src/config/prisma.ts`), with `<domain>.schemas.ts` (Zod).
- **Same-Origin Frontend-to-Backend Proxy:** `Drivo/frontend/next.config.ts` rewrites `/api/:path*` to `${BACKEND_INTERNAL_URL}/api/:path*`, keeping `drivo_rt` HTTP-only cookies same-origin in browser requests while `Drivo/frontend/src/lib/api/public.ts` queries `BACKEND_INTERNAL_URL` directly during SSR.
- **Route-Group Isolation on Frontend:** Public marketing routes (`(public)/`) ship zero JS animation libraries, whereas interactive application route groups (`(auth)/`, `(customer)/`, `(owner)/`, `(admin)/`, and gated `dev/motion/`) wrap children in `AppMotionProvider`.
- **Database Schema Ahead of API Surface:** `Drivo/backend/prisma/schema.prisma` defines both active Milestone 1–2 models (`User`, `Session`, `RefreshToken`, `VerificationToken`, `SecurityEvent`, `OwnerBusiness`, `OwnerReviewEvent`, `Notification`, `AuditLog`) and future rental models (`Branch`, `Vehicle`, `Booking`, `Payment`, `Inspection`, `MaintenanceLog`, `Review`).

## Layers

**Frontend Presentation & Route Groups (`Drivo/frontend/src/app/`):**
- Purpose: Server-rendered public pages, client-guarded dashboards, and authentication workflows.
- Location: `Drivo/frontend/src/app/` (`(public)`, `(auth)`, `(customer)`, `(owner)`, `(admin)`, `dev/motion`) and `Drivo/frontend/src/components/`.
- Contains: Route layouts, pages, Tailwind/shadcn UI primitives (`src/components/ui/`), auth widgets (`src/components/auth/`), landing bands (`src/components/landing/`), and motion primitives (`src/components/motion/`).
- Depends on: `Drivo/frontend/src/lib/api/`, `Drivo/frontend/src/lib/auth/`, `Drivo/frontend/src/lib/motion/`, `@tanstack/react-query`.

**Frontend Client Infrastructure (`Drivo/frontend/src/lib/`):**
- Purpose: Centralized HTTP fetch wrapper, in-memory auth state, single-flight token refresh, network progress tracking, and motion preference persistence.
- Location: `Drivo/frontend/src/lib/api/client.ts`, `Drivo/frontend/src/lib/auth/auth-store.tsx`, `Drivo/frontend/src/lib/motion/motion-pref.ts`.
- Used by: All client components and route guards (`Drivo/frontend/src/components/auth/role-guard.tsx`).

**Backend HTTP & Cross-Cutting Middleware (`Drivo/backend/src/app.ts`, `Drivo/backend/src/middleware/`):**
- Purpose: Enforce security headers, CORS allowlisting, correlation ID propagation, Prometheus instrumentation, structured request logging, Zod validation, and unified error envelopes.
- Depends on: `Drivo/backend/src/config/*` (`env.ts`, `logger.ts`, `metrics.ts`).

**Backend Domain Modules (`Drivo/backend/src/modules/`):**
- Purpose: Encapsulate domain routes, validation, controllers, and transactional services.
- Active HTTP Modules: `auth`, `owner`, `admin`, `media`, `public`, `health`, `metrics`.
- Internal Service Module: `mail` (`Drivo/backend/src/modules/mail/mail.service.ts`), invoked by `auth`, `owner`, and `admin` services.
- Depends on: `Drivo/backend/src/config/prisma.ts`, `Drivo/backend/src/config/cloudinary.ts`, `Drivo/backend/src/utils/appError.ts`.

**Persistence & Infrastructure (`Drivo/backend/prisma/`, `Drivo/infrastructure/`):**
- Purpose: PostgreSQL schema/migrations, idempotent seeding, Docker Compose runtime, and Grafana LGTM observability pipelines.

## Data Flow

### Primary Backend Request Lifecycle

1. **Telemetry & Security Edge:** `Drivo/backend/src/server.ts` imports `./config/telemetry` before Express/Prisma so OTel monkey-patches HTTP and Prisma spans. Incoming HTTP requests enter `createApp()` (`Drivo/backend/src/app.ts`) through `helmet()`, allowlist `cors()` (`credentials: true`), and `cookieParser()`.
2. **Correlation, Metrics, Logging:**
   - `correlationIdMiddleware` (`Drivo/backend/src/middleware/correlationId.ts`) reads or generates `X-Request-Id` and attaches `req.correlationId`.
   - `metricsMiddleware` (`Drivo/backend/src/middleware/metricsMiddleware.ts`) tracks in-flight requests, request totals, and duration histograms (`res.on('finish')`).
   - `requestLogger` (`Drivo/backend/src/middleware/requestLogger.ts`) logs HTTP access records via Pino with `requestId` and active OTel `traceId`/`spanId`.
3. **Body Parsing & Route Dispatch:**
   - `/api/v1/auth` mounts `authRouter` with its own `express.json({ limit: '10kb' })` (`Drivo/backend/src/modules/auth/auth.routes.ts:48`).
   - `/api/v1/public` mounts `publicRouter` (`120 req/min` IP rate limit in `Drivo/backend/src/modules/public/public.routes.ts`).
   - Global `express.json({ limit: '1mb' })` runs before `/api/v1/admin`, `/api/v1/owner`, and `/api/v1/media` (`Drivo/backend/src/app.ts:43-46`).
   - `/metrics` and `/api/v1/health` handle observability and liveness/readiness probes.
4. **Module Guarding, Validation, & Persistence:** Protected routes run `requireAuth` → `requireRole(...)` / `requireRecentAuth(15)` → `validateRequest({ params, query, body })` (`Drivo/backend/src/middleware/validateRequest.ts`) → controller → service → `prisma.$transaction(...)`.
5. **Unified Error Envelope:** Unmatched routes hit `notFoundHandler` (`404 ROUTE_NOT_FOUND`); all errors flow into `errorHandler` (`Drivo/backend/src/middleware/errorHandler.ts`), normalizing `ZodError` (`400 VALIDATION_ERROR`), `AppError`, malformed JSON, Prisma `P2002` (`409 CONFLICT`) / `P2025` (`404 NOT_FOUND`), and `500` errors with `requestId`.

### Auth, RBAC & Token Rotation Flow

1. **Password & Session Issuance:** `Drivo/backend/src/modules/auth/password.service.ts` hashes passwords with Argon2id (and uses a startup `dummyHashPromise` for constant-time missing-user timing). `createLoginSession()` (`Drivo/backend/src/modules/auth/session.service.ts`) creates a `Session`, stores a SHA-256 hash of a 32-byte opaque `RefreshToken`, logs a `SecurityEvent`, signs a short-lived HS256 JWT access token (`ttl: ACCESS_TOKEN_TTL_SECONDS`, default `1800s`, carrying `sub` + `sid` + `jti`), and sets the `drivo_rt` cookie (`httpOnly: true`, `sameSite: 'strict'`, `path: '/api/v1/auth'`).
2. **In-Memory Client Storage & Single-Flight Refresh:** `AuthProvider` (`Drivo/frontend/src/lib/auth/auth-store.tsx`) keeps the JWT access token strictly in a React ref (`accessTokenRef`) and restores sessions on mount via `restoreInitialSessionOnce()`. `refreshSessionSingleFlight()` uses `navigator.locks.request('drivo-auth-refresh', ...)` to serialize concurrent refreshes across tabs.
3. **Automatic Refresh Retry & Cross-Tab Sync:** `apiFetch` (`Drivo/frontend/src/lib/api/client.ts`) injects `X-Requested-With: drivo`, `X-Request-Id`, and `Authorization: Bearer <token>`. On `401 TOKEN_EXPIRED`, it refreshes once and retries; on `401 SESSION_REVOKED`, it triggers `/session-expired`; on `403 REAUTH_REQUIRED` (from `requireRecentAuth`), it redirects to `/login?reason=reauth`. `logout()` and `logoutAll()` notify other tabs via `BroadcastChannel('drivo-auth')`.
4. **Refresh Rotation & Reuse Detection:** `refreshAuthSession()` (`Drivo/backend/src/modules/auth/session.service.ts:141-352`) atomically marks an `ACTIVE` refresh token `USED` and issues a successor (`replacedById`). Replaying a `USED` token within `REFRESH_GRACE_SECONDS` (`15s`) revokes the replacement and reissues (`REFRESH_GRACE_REISSUED`); replay outside the grace window or of a `REVOKED` token revokes the entire `Session` (`REUSE_DETECTED`) and triggers `sendSuspiciousActivityEmail`.
5. **CSRF & Rate Limiting:** Cookie-authenticated endpoints (`/auth/refresh`, `/auth/logout`) require `requireCsrf` (`Drivo/backend/src/modules/auth/csrf.middleware.ts`), validating both `Origin` against `env.corsOrigins` and `X-Requested-With: drivo`. Auth endpoints enforce per-IP and per-email `express-rate-limit` memory stores (`Drivo/backend/src/modules/auth/rate-limiters.ts`).
6. **RBAC & Owner Approval Gate:**
   - **Backend:** `requireAuth` (`Drivo/backend/src/modules/auth/auth.middleware.ts`) verifies the JWT and checks PostgreSQL for an active, unrevoked `Session` and `ACTIVE` user. `requireRole(...)` enforces `CUSTOMER | OWNER | ADMIN | STAFF`. `requireApprovedOwner` gates owner operations until `OwnerBusiness.status === 'APPROVED'` (`403 OWNER_NOT_APPROVED`). `media.service.ts` enforces per-purpose role policies (`VEHICLE_IMAGE`: `ADMIN`; `INSPECTION_PHOTO`: `STAFF`/`ADMIN`; `KYC_DOCUMENT`/`AVATAR`: `CUSTOMER`/`STAFF`/`ADMIN`).
   - **Frontend:** `RoleGuard` (`Drivo/frontend/src/components/auth/role-guard.tsx`) checks `user.role`, redirecting unauthenticated users to `/login?next=...` and mismatched roles to `/unauthorized`. Owners track application state (`PENDING`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`) on `/owner` (`Drivo/frontend/src/app/(owner)/owner/page.tsx`), with `/owner/pending` handling email verification and `/owner/rejected` redirecting to `/owner`.

### Frontend Route Groups & Motion Scoping

```text
Drivo/frontend/src/app/layout.tsx (Manrope font, motionInitScript, INTRO_INIT_SCRIPT, QueryProvider, AuthProvider, Navbar)
├── (public)/          -> /, /cars, /privacy, /terms       [0 KB motion/react; RevealRoot IntersectionObserver + CSS]
├── (auth)/            -> /login, /signup, /register, ...  [AppMotionProvider (LazyMotion + domAnimation + Toaster)]
├── (customer)/        -> /customer, /account/security     [AppMotionProvider + RoleGuard(['CUSTOMER'|...])]
├── (owner)/           -> /owner, /owner/pending, ...      [AppMotionProvider + RoleGuard(['OWNER'])]
├── (admin)/           -> /admin, /admin/owners, ...       [AppMotionProvider + RoleGuard(['ADMIN'])]
└── dev/motion/        -> /dev/motion                      [Gated by middleware.ts + server notFound() on MOTION_LAB=1]
```

- **Zero-JS Landing Motion:** `HomePage` (`Drivo/frontend/src/app/(public)/page.tsx`) renders `RevealRoot` (`Drivo/frontend/src/components/motion/RevealRoot.tsx`), which toggles `.is-in` via `IntersectionObserver` to drive CSS transitions (`src/app/motion.css`). `LiveStats` hydrates from SSR `getPublicStatsServer()` and polls `/api/v1/public/stats` every `60s` via TanStack Query.
- **Scoped Product Motion:** `(auth)`, `(customer)`, `(owner)`, `(admin)`, and `dev/motion` wrap pages in `AppMotionProvider` (`Drivo/frontend/src/components/motion/MotionProvider.tsx`), which lazy-loads `domAnimation` (`src/components/motion/features.ts`) with `strict` mode and synchronizes with the `drivo_motion` cookie and `drivo:motion-pref` custom events managed on `/account/security`.

### Observability Architecture

- **Traces (OpenTelemetry → Collector → Tempo):** When `OTEL_ENABLED=true` (and `NODE_ENV !== 'test'`), `Drivo/backend/src/config/telemetry.ts` exports OTLP/HTTP spans from Express, Node HTTP, and Prisma to `OTEL_EXPORTER_OTLP_ENDPOINT` (`:4318`), while `Drivo/frontend/src/instrumentation.ts` registers `@vercel/otel` (`drivo-frontend`). `otel-collector` forwards traces via OTLP/gRPC to `tempo:4317` (`Drivo/infrastructure/observability/otel-collector-config.yaml`).
- **Logs (Pino → stdout / Loki):** `Drivo/backend/src/config/logger.ts` redacts sensitive headers/tokens (`LOG_REDACT_CONFIG`), injects active `traceId`/`spanId` via `mixin()`, and pushes batched JSON logs to `LOKI_URL` via `pino-loki` in non-test environments.
- **Metrics (`prom-client` → Prometheus):** `Drivo/backend/src/config/metrics.ts` exports default Node.js metrics plus `drivo_http_requests_total`, `drivo_http_request_duration_seconds`, `drivo_http_requests_in_flight`, and `drivo_db_up`. `GET /metrics` (`Drivo/backend/src/modules/metrics/metrics.routes.ts`) optionally enforces `Bearer ${METRICS_TOKEN}` and is scraped every `10s` by Prometheus (`Drivo/infrastructure/observability/prometheus.yml`).
- **Unified Visualization (Grafana):** `Drivo/infrastructure/observability/grafana/provisioning/datasources/datasources.yml` cross-links Loki `traceId` → Tempo and Tempo → Loki/Prometheus, surfaced via `drivo-overview.json` on port `3001`.

**State Management:**
- **Server State:** TanStack Query (`Drivo/frontend/src/components/providers/query-provider.tsx`) for cached/polled public data (`LiveStats`), paired with local React state + `apiFetch` in owner/admin/security views.
- **Auth & Loading State:** React Context (`AuthProvider`) for user/session state and module-level subscription sets (`subscribeGlobalLoading` in `client.ts` and `network-progress.ts`) for `GlobalLoadingOverlay` and `NetworkProgressBar`.

## Key Abstractions

**`AppError` & Unified API Envelope:**
- Purpose: Standardized operational error class carrying HTTP status, machine-readable `code`, optional `details`, and `requestId`.
- Examples: `Drivo/backend/src/utils/appError.ts`, `Drivo/backend/src/middleware/errorHandler.ts`, `Drivo/frontend/src/lib/api/client.ts` (`ApiClientError`).

**`apiFetch` & `configureApiAuthBridge`:**
- Purpose: Decouples HTTP transport (`src/lib/api/client.ts`) from React auth state (`src/lib/auth/auth-store.tsx`) via a configured callback bridge (`getAccessToken`, `refreshAccessToken`, `onSessionEnded`, `onReauthRequired`), streaming response bytes for progress tracking.

**`validateRequest` Middleware:**
- Purpose: Declarative Zod validation for `params`, `query`, and `body` before controller invocation.
- Examples: `Drivo/backend/src/middleware/validateRequest.ts`, consumed in `auth.routes.ts`, `owner.routes.ts`, `admin.routes.ts`, `media.routes.ts`.

**Optimistic Concurrency & Review Trail (`OwnerBusiness`):**
- Purpose: Prevents stale admin/owner state transitions using an integer `version` field on `OwnerBusiness` alongside immutable `OwnerReviewEvent` and `AuditLog` records.
- Examples: `Drivo/backend/prisma/schema.prisma`, `Drivo/backend/src/modules/owner/owner.service.ts`, `Drivo/backend/src/modules/admin/admin.service.ts`.

## Entry Points

**Backend Process Entry:**
- Location: `Drivo/backend/src/server.ts`
- Triggers: `npm run dev` (`tsx watch`), `npm start` (`node dist/server.js`), or Docker container entrypoint.
- Responsibilities: Initializes OTel before app imports, checks PostgreSQL and SMTP connectivity, starts Express listener on `env.PORT` (`5000`), and drains Prisma/OTel on `SIGINT`/`SIGTERM`.

**Backend HTTP Factory:**
- Location: `Drivo/backend/src/app.ts`
- Triggers: Imported by `server.ts` and Supertest integration suites (`Drivo/backend/tests/*.test.ts`).
- Responsibilities: Constructs the configured Express application without binding a network port.

**Frontend App Entry & Instrumentation:**
- Location: `Drivo/frontend/src/app/layout.tsx`, `Drivo/frontend/src/instrumentation.ts`, `Drivo/frontend/src/middleware.ts`
- Triggers: Next.js server startup and incoming page requests.
- Responsibilities: Registers `@vercel/otel`, enforces `MOTION_LAB=1` gate at the edge, injects pre-paint motion/intro scripts, and wraps pages in `QueryProvider` + `AuthProvider`.

**CLI & Maintenance Scripts:**
- Location: `Drivo/backend/prisma/seed.ts`, `Drivo/backend/scripts/create-admin.ts`, `Drivo/backend/scripts/auth-cleanup.ts`, `Drivo/scripts/generate-spec-pdf.py`
- Triggers: Manual execution or `Drivo/scripts/seed.ps1` / CI (`npx prisma migrate deploy` + `npm run prisma:seed`).

## Architectural Constraints

- **Single-Instance In-Memory State:** Rate limiters (`Drivo/backend/src/modules/auth/rate-limiters.ts`, `Drivo/backend/src/modules/public/public.routes.ts`) and the `30s` `/api/v1/public/stats` cache (`Drivo/backend/src/modules/public/public.service.ts`) use process-local memory; horizontal scaling requires replacing these with Redis.
- **Strict Import Ordering for Telemetry:** `import './config/telemetry'` must remain line 1 of `Drivo/backend/src/server.ts` so Express and Prisma auto-instrumentation hooks attach before modules load.
- **No Sensitive Token Persistence in Web Storage:** Access tokens must live strictly in memory (`accessTokenRef` in `auth-store.tsx`); refresh tokens must remain `httpOnly`, `sameSite: 'strict'` cookies scoped to `/api/v1/auth`.
- **Body Size & Route Ordering in `app.ts`:** `authRouter` enforces a `10kb` JSON limit and `ownerRouter` enforces `16kb`, while `app.ts` mounts global `express.json({ limit: '1mb' })` after `/api/v1/auth` and `/api/v1/public` (`Drivo/backend/src/app.ts:41-46`). Future webhook routes requiring raw bodies (e.g., Stripe) must mount before `express.json()`.
- **Circular Dependency Prevention:** `mail.service.ts` is leaf-level; `owner.service.ts` and `admin.service.ts` import helpers from `auth` (`session.service.ts`, `token.service.ts`, `auth.schemas.ts`), while `auth.service.ts` does not import `owner` or `admin`.

## Anti-Patterns

### Importing `motion/react` in `(public)/` Routes

**What happens:** Importing `motion` or `AppMotionProvider` in `(public)/` drags client animation JS into the landing page bundle.
**Why it's wrong:** Violates the `0 KB` animation JS budget on `/` (`Drivo/.agents/rules/frontend-architecture.md`, `Drivo/.agents/rules/motion.md`).
**Do this instead:** Use `RevealRoot` (`Drivo/frontend/src/components/motion/RevealRoot.tsx`) + CSS tokens in `Drivo/frontend/src/app/motion.css`, and scope `AppMotionProvider` exclusively to `(auth)`, `(customer)`, `(owner)`, `(admin)`, and `dev/motion`.

### Bypassing `requireApprovedOwner` or Layer Boundaries

**What happens:** Placing Prisma queries in Express route handlers/controllers, or allowing `OWNER` users to mutate fleet/branch resources without checking `OwnerBusiness.status === 'APPROVED'`.
**Why it's wrong:** Breaks module isolation and permits unapproved owners to access operational endpoints (`Drivo/.agents/rules/backend-architecture.md`).
**Do this instead:** Route HTTP through `routes` → `controller` → `service` → `prisma`, validate with `validateRequest`, and gate operational owner endpoints with `requireApprovedOwner` (`Drivo/backend/src/modules/auth/auth.middleware.ts:120-156`).

### Direct `fetch()` Calls Instead of `apiFetch`

**What happens:** Authenticated client components calling native `fetch()` directly miss `X-Requested-With: drivo`, `X-Request-Id`, `Bearer` token injection, and `401 TOKEN_EXPIRED` single-flight refresh retry.
**Why it's wrong:** Causes silent auth failures, CSRF rejections (`403 CSRF_REJECTED`), and missing correlation traces.
**Do this instead:** Route all authenticated API calls through `apiFetch` (`Drivo/frontend/src/lib/api/client.ts`).

## Error Handling

**Strategy:** Centralized operational error propagation via `AppError` (`Drivo/backend/src/utils/appError.ts`) on the backend and `ApiClientError` (`Drivo/frontend/src/lib/api/client.ts`) on the frontend.

**Patterns:**
- Backend async handlers wrap logic in `try { ... } catch (error) { next(error); }` so `errorHandler` formats all errors as `{ success: false, error: { code, message, requestId, details? } }`.
- Non-operational or `5xx` backend errors log stack/context through Pino with `requestId` and hide raw error messages in `production`.
- Frontend `apiFetch` parses error envelopes, handles `TOKEN_EXPIRED` / `SESSION_REVOKED` / `REAUTH_REQUIRED` globally via `AuthClientBridge`, and extracts `Retry-After` / `RateLimit-Reset` headers onto `ApiClientError.retryAfterSeconds`.

## Cross-Cutting Concerns

**Logging:** Backend uses Pino (`Drivo/backend/src/config/logger.ts`) with field redaction (`LOG_REDACT_CONFIG`), `X-Request-Id` correlation (`correlationId.ts`), and OTel `traceId`/`spanId` mixin injection.
**Validation:** Backend validates environment variables at startup (`Drivo/backend/src/config/env.ts`) and HTTP inputs per route via Zod (`validateRequest.ts`). Frontend validates forms with React Hook Form + Zod (`src/lib/auth/auth-validation.ts`) and parses SSR/public responses with Zod (`src/lib/api/public.ts`).
**Authentication & Security:** Helmet headers + strict CORS allowlist + CSRF header/origin checks on cookie routes (`requireCsrf`) + Argon2id password hashing + opaque SHA-256 hashed refresh tokens with rotation/reuse detection + production CSP headers in `Drivo/frontend/next.config.ts`.

---

*Architecture analysis: 2026-12-16*
