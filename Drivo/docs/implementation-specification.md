# Drivo — Car Rental Management System: Implementation Specification

**Project:** Drivo – Car Rental Management System  
**Repository Root:** `Drivo/` (inside `sem-8-project`)  
**Current Phase:** Owner Car Listings & Admin Moderation — Phase O6 Complete (Full QA, Lighthouse Mobile & Sign-off)  
**Last Updated:** 2026-12-17  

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
- **Migrations Applied:** `20261210094414_init`, `20261211070210_auth_sessions`, `20261214150152_owner_approval_flow`, `20261217123733_owner_car_listing`
- **26 Enums & 25 Models Implemented:** Extended with `OwnerApprovalStatus.SUSPENDED`, `FuelType.CNG`, vehicle moderation `SecurityEventType` values, `VehicleBodyCategory`, `EfficiencyUnit`, `ListingStatus`, `VehiclePhotoSlot`, `VehicleDiscountType`, partial unique index `vehicles_active_registration_unique`, 4 SQL `CHECK` constraints, and models `VehiclePhoto`, `VehicleDiscount`, `VehicleStatusEvent`.

| Model (Table) | Purpose & Key Fields |
| :--- | :--- |
| `User` (`users`) | Platform accounts (`CUSTOMER`, `OWNER`, `ADMIN`, plus legacy `STAFF`), optional `branchId`, `isActive` |
| `OwnerBusiness` (`owner_businesses`) | Fleet owner business profile (`businessName`, `businessAddress`, `phone`, `status` including `SUSPENDED`, `reviewMessage`, `flaggedFields`, `version`, `reviewedById`) |
| `OwnerReviewEvent` (`owner_review_events`) | Immutable timeline of owner submissions, change requests, resubmissions, approvals, and rejections |
| `Notification` (`notifications`) | In-app Admin notifications (`OWNER_PENDING_APPROVAL`, `OWNER_RESUBMITTED`) with read tracking |
| `CustomerProfile` (`customer_profiles`) | 1:1 KYC details (`licenseNumber`, `licenseExpiry`, front/back URLs, `kycStatus`, `verifiedById`) |
| `Branch` (`branches`) | Rental branch locations, optional `businessId`, `area`, operating hours, contact info (`@@unique([name, city])`) |
| `VehicleCategory` (`vehicle_categories`) | Vehicle classes with `baseDailyRate` and `depositAmount` |
| `Vehicle` (`vehicles`) | Fleet inventory & Indian INR owner listings (`businessId`, nullable `licensePlate`/`vin`, `registrationNumber` with non-`ARCHIVED` partial unique index, `bodyCategory`, `efficiencyValue`/`efficiencyUnit`, `dailyRatePaise`, `securityDepositPaise`, `listingStatus`, `version`, `features` JSONB) |
| `VehicleImage` (`vehicle_images`) | Legacy ordered vehicle gallery images (`isPrimary`, `sortOrder`) |
| `VehiclePhoto` (`vehicle_photos`) | Slot-typed owner listing photos (`FRONT`, `REAR`, `SIDE`, `INTERIOR`) storing `storageKey`, responsive variant URL map (`variants` JSONB), `blurDataUrl`, and `originalBytes` |
| `VehicleDiscount` (`vehicle_discounts`) | Duration & promotional discounts (`PERCENT` or `FLAT` paise) per `Vehicle` with `label`, `minRentalDays`, `startsAt`, `endsAt`, and `isActive` |
| `VehicleStatusEvent` (`vehicle_status_events`) | Immutable listing moderation & lifecycle transition audit trail (`fromStatus`, `toStatus`, `actorId`, `actorRole`, `reason`) |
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
- Idempotent seeding via `prisma.*.upsert(...)` and deterministic listing initialization:
  - **Legacy Seed Rows:** 3 Austin branches (`Downtown Hub`, `Airport Terminal`, `Tech Park Station`), 4 categories (`Economy`, `Sedan`, `SUV`, `Electric`), and 6 legacy vehicles (`DRV-1001` through `DRV-4001`).
  - **Owner Car Listings (Phase O1):** 2 `APPROVED` owner businesses (`Sabarmati Drives` in Ahmedabad with `Hyundai i20` & `Maruti Ertiga` CNG + discounts; `Indiranagar Fleet Co.` in Bengaluru with `Tata Nexon EV` & `Honda City` Hybrid + discount) and 1 `SUSPENDED` owner business (`Deccan Suspended Auto` in Pune with `Tata Punch`), with 4 placeholder `VehiclePhoto` records per car.

---

## 4. Backend API Foundation (`backend/`)

### 4.1 Core Stack & Middleware Pipeline
- **Runtime & Framework:** Node.js 22+, Express 4, TypeScript (`strict: true`), Prisma Client 6, Zod, Helmet, CORS.
- **Startup Environment Validation (`src/config/env.ts`):** Validates `NODE_ENV`, `PORT`, `LOG_LEVEL`, `CORS_ORIGIN`, `DATABASE_URL`, `OTEL_ENABLED`, `OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `LOKI_URL`, `METRICS_TOKEN`, plus listing storage/moderation flags (`UPLOAD_DIR`, `MEDIA_PUBLIC_BASE_URL`, `LISTING_REVIEW_REQUIRED`, `MAX_PHOTO_BYTES` capped at `5_242_880`) via Zod; fails fast on invalid configuration.
- **Listings Domain Layer (`src/modules/listings/`):** Pure business-logic modules for Phase O1: constants (`listing.constants.ts`), Indian plate normalization & masking (`registration.ts`), listing lifecycle state machine (`status-machine.ts` with `canTransition`, `getSubmitTargetStatus`, and `hasActiveBookings` stub), and integer-paise multi-day discount pricing engine (`pricing.ts` with `computeRentalPrice` and `findViolatingFlatDiscountRule`).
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
| `GET /api/v1/listings/meta` | Single source of truth for listing enums, fuel efficiency units, features, and limits (120 req/min/IP) | `200` `{ success: true, data }` |
| `GET /api/v1/vehicles` | Public `LIVE` listings of `APPROVED` businesses with filters (`city`, `fuel`, `transmission`, `seats`, `minPricePaise`, `maxPricePaise`, `category`, `search`, `sort`, max 24/page) & masked registration | `200` `{ success: true, data }` |
| `GET /api/v1/vehicles/:id` | Single public `LIVE` listing detail (D7 privacy-filtered, best discount summary) | `200` `{ success: true, data }` or `404` |
| `POST /api/v1/owner/vehicles` | Create car listing draft (`APPROVED` `OWNER` only, max 10 drafts, strict mass-assignment guard) | `201` `{ success: true, data }` or `409 MAX_DRAFTS_EXCEEDED` |
| `GET /api/v1/owner/vehicles` | List business vehicles with status filter, search, pagination, and status counts (`OWNER` + `APPROVED`) | `200` `{ success: true, data }` |
| `GET /api/v1/owner/vehicles/:id` | Fetch single owned car detail with photos, discounts, branch, and status events (`404` if not own business) | `200` `{ success: true, data }` or `404` |
| `PATCH /api/v1/owner/vehicles/:id` | Update car fields (`version` required; enforces `LISTING_LOCKED` post-publish, D1 seat/transmission re-check, and flat discount checks) | `200` or `409 VERSION_CONFLICT` / `LISTING_LOCKED` / `422` |
| `POST /api/v1/owner/vehicles/:id/submit` | Validate all fields, future `insuranceValidUntil`, and 4 photos; transition to `LIVE` (`D1=false`) or `PENDING_REVIEW` (`D1=true`) idempotently | `200` or `422 LISTING_INCOMPLETE` |
| `POST /api/v1/owner/vehicles/:id/photos` | Secure single-photo upload (`5 MiB` ceiling, `file-type`, `sharp` EXIF/GPS strip, `480`/`960`/`1600` WebP variants + `<1 KB` `blurDataUrl`) via `LocalDiskStorage` | `200` or `400`/`413`/`415`/`422` |
| `DELETE /api/v1/owner/vehicles/:id/photos/:photoId` | Remove vehicle photo row & WebP disk variants (blocked with `409 LISTING_LOCKED` when `LIVE`) | `200` or `404`/`409` |
| `GET /media/*` | Static WebP vehicle photo endpoint from `UPLOAD_DIR` (`dotfiles: 'deny'`, `Cache-Control: public, max-age=31536000, immutable`, `nosniff`, proxied by Next rewrite) | `200` image/webp or `403`/`404` |
| `POST /api/v1/owner/vehicles/:id/pause` / `resume` | Owner visibility toggle (`LIVE` <-> `PAUSED`) with `VehicleStatusEvent` | `200` or `409 INVALID_STATUS_TRANSITION` |
| `DELETE /api/v1/owner/vehicles/:id` | Soft-archive car (`DRAFT`/`REJECTED`/`PAUSED` -> `ARCHIVED`), checking `hasActiveBookings` | `200` or `409` |
| `GET / POST / PATCH / DELETE /api/v1/owner/vehicles/:id/discounts` | Manage up to 5 active percentage/flat duration discounts; `GET .../price-preview` returns single-best breakdown & 1/3/7 day presets | `200`/`201` or `409`/`422` |
| `GET / POST /api/v1/owner/branches` | List accessible branches & create owner pickup branch (`OWNER` + `APPROVED`) | `200`/`201` or `409` |
| `GET /api/v1/admin/vehicles` & `GET /api/v1/admin/vehicles/:id` | Moderation queue (paginated + status counts) and read-only detail (`ADMIN` only; no content edit endpoints) | `200` or `404` |
| `POST /api/v1/admin/vehicles/:id/approve` / `reject` / `takedown` / `reinstate` | Version-locked admin moderation (`approve`/`reject` require `expectedVersion`) logging `VehicleStatusEvent` & `SecurityEvent` | `200` or `409 VERSION_CONFLICT` / `INVALID_STATUS_TRANSITION` |

---

## 5. Frontend Web Foundation (`frontend/`)

### 5.1 App Router & UI Architecture
- **Framework:** Next.js 15 App Router (`output: 'standalone'`), React 19, TypeScript (`strict: true`), Tailwind CSS v4, `shadcn/ui` (`new-york` style), `lucide-react`, `motion` (`v15.0.3` via `LazyMotion` + `domAnimation`), `gsap` (`^3.15.1` + `@gsap/react@^2.1.2`), `lenis` (`^1.3.31`), `@number-flow/react` (`v0.6.2`), `sonner` (`v2.0.8`), `tw-animate-css` (`v1.5.0`), `react-hook-form`, `zod`, `@hookform/resolvers`, `@tanstack/react-query`.
- **Brand Color Palette & Typography (`src/app/globals.css`, `src/app/layout.tsx`, `.agents/rules/frontend-architecture.md`):** `#101D35` (Deep Navy), `#00C2B8` (Drivo Teal), `#007A74` (Dark Teal accessible links/focus), `#F8FAFC` (Ice Slate background), `#64748B` (Cool Slate muted text), `#DC2626` (Error), `#15803D` (Success), paired exclusively with `Manrope` variable font (`--font-manrope`) via `next/font/google` (omitting static weight lists so Linux/CI builds succeed cleanly).
- **Hybrid Motion Architecture (`src/app/motion.css`, `src/lib/motion/`, `src/components/motion/`, `.agents/rules/motion.md`):**
  - Token-synchronized CSS (`--dur-instant: 80ms` through `--dur-expressive: 800ms`, single cubic-bezier easing family, `--ease-pop` CSS `linear()` curve) mirrored in `src/lib/motion/tokens.ts` and `src/lib/motion/gsap.ts` (`gsapDur`, `gsapEase`, `cappedStagger`), guarded by `tests/motion-tokens.unit.ts`.
  - **Scroll & Storytelling (`gsap` + `ScrollTrigger` + `@gsap/react` + `lenis`):** `src/lib/motion/gsap.ts` exposes `ensureGsapRegistered()` and `useDrivoGsap` (`gsap.context()` teardown, `isReducedMotionActive()` + live `drivo:motion-pref` handling) powering `RevealRoot` (filtering `[hidden]` streaming fragments), `HowItWorks` (`--p` scrubbed `ScrollTrigger`), `CarsGridAnimator` (`ScrollTrigger.batch` transform stagger on `/cars`), and `/dev/motion` Section 9 (`GSAP Route Timeline & TimeScale`). `src/lib/motion/lenis.ts` + `SmoothScrollProvider` (`src/app/(public)/layout.tsx`) adds `lenis` smooth scrolling scoped strictly to `(public)/` (`/`, `/cars`, `/terms`, `/privacy`) and `/dev/motion` Section 10, synced with `ScrollTrigger.update` and `gsap.ticker` with `-68px` header anchor offset while keeping `(auth)`, `(customer)`, `(owner)`, and `(admin)` native.
  - **UI Transitions (`motion` `LazyMotion strict`):** `AppMotionProvider` (`LazyMotion` `domAnimation` + `<Toaster />`) remains excluded from `/` and `(auth)` (which uses zero-runtime CSS tokens + lazy GSAP core chunks `23.82 KB` gzip), and is scoped exclusively to `(customer)`, `(owner)`, `(admin)`, and `/dev/motion`.
  - Pre-paint `motionInitScript` reads the `drivo_motion` cookie / `prefers-reduced-motion` media query onto `<html data-motion="...">` before hydration; users can override (`system | reduced | full`) in `/account/security`.
- **Same-Origin Proxy & Production CSP (`frontend/next.config.ts`):** `rewrites()` forwards `/api/:path*` and `/media/:path*` to `BACKEND_INTERNAL_URL` so `SameSite=Strict` refresh cookies and uploaded vehicle photos work natively; `images.remotePatterns` permits `res.cloudinary.com`; production `headers()` enforces a baseline Content Security Policy (`connect-src 'self' https://api.cloudinary.com https://res.cloudinary.com`, `frame-ancestors 'none'`, `object-src 'none'`); optional `NEXT_DIST_DIR` override supports isolated production builds.
- **Route Groups & Pages:**
  - `src/app/layout.tsx`: Root layout wrapped in `QueryProvider` + `AuthProvider`, CSS-driven `NetworkProgressBar`, CSS-driven `GlobalLoadingOverlay` (suppressed on public SSR), global `Navbar`, `Manrope` variable font, inline pre-paint `motionInitScript` + `INTRO_INIT_SCRIPT`, and Drivo SVG favicon (`public/drivo-icon.svg`).
  - `src/app/(public)/`:
    - `layout.tsx`: Wraps public routes in `SmoothScrollProvider` (`lenis` synced to `gsap.ticker`, `ScrollTrigger.update`, and `-68px` anchor offset). Segment-scoped `(auth)/loading.tsx`, `(customer)/loading.tsx`, `(owner)/loading.tsx`, and `(admin)/loading.tsx` provide `<DrivoLoader />` on authenticated/portal routes while public routes flush clean single-tree SSR HTML.
    - `page.tsx` (`/`): Centered radial spotlight `Hero` (animated `DrivoLockup`, 1440x460 sweeping SVG route, click-safe `IntroControl`, `SearchCard` with city `<datalist>` & date check), live `LiveStats` (`Odometer` gradient columns synced to `GET /api/v1/public/stats`), `TaglineReveal` (word-by-word WCAG-compliant scroll illumination), `PopularCars` (wired to real `LIVE` listings via `getPublicVehiclesServer` with studio SVG sample fallback, category filters, and transparent labeling), sticky hairline-ruled `WhyDrivo`, scroll-tracked 5-step `HowItWorks` with riding D mark, watermarked `OwnerCta` clip wipe, and `#0A1224` 3-column `LandingFooter`.
    - `cars/page.tsx` (`/cars`) & `cars/[id]/page.tsx` (`/cars/[id]`): Live backend-backed public fleet catalog (city, body category, fuel, transmission filters, pagination, studio sample fallback when live fleet is empty) and dedicated public vehicle detail page featuring Layer C `<VehicleGallery3D />` (`FRONT`, `SIDE`, `REAR`, `INTERIOR` crossfade + keyboard Escape/arrow zoom lightbox), privacy-safe masked registration & city/branch display, active multi-day discount breakdown, and upcoming booking placeholder.
    - `/terms` and `/privacy` legal pages.
  - `src/app/(auth)/`: Route-level `loading.tsx` (`AuthLoader`) with outer-page `min-h-dvh` scrolling split card (`max-w-[940px]`), zero `motion` bundle dependency (`CSS + lazy GSAP`), GSAP 3D decorative `Auth3DPanel` (**A-13** `4°` tilt + sheen, **A-14** `6/12/20/32 px` 4-layer parallax, **A-15** `520 ms` `rotateY` midpoint role turn clearing passwords and focusing `<h1>`, **A-16** `240 ms` Owner 2-step `scaleX` + focus transition, **A-17** `700 ms` one-time idle settle while forms render immediately at `opacity: 1`), `BRAND.tagline` wiring, dev-only Quick Login (`process.env.NODE_ENV === 'development'`), plus `login`, `signup`, `/register`, `forgot-password`, `reset-password`, `verify-email`, `session-expired`, and `unauthorized`.
  - `src/app/(owner)/`: Owner approval gate & fleet portal: `/owner/pending` / `/owner` (non-closable status dialog showing 3-step `PENDING` progress, `CHANGES_REQUESTED` resubmission form, `REJECTED` reason, `SUSPENDED` notice, first-visit `APPROVED` confirmation, plus `APPROVED` partner dashboard with live status counts & quick car previews), `/owner/rejected`, `/owner/vehicles` (searchable/filterable fleet cards with Pause/Resume/Archive controls), `/owner/vehicles/new` (auto draft initializer), `/owner/vehicles/[id]` (read-only spec overview, pricing & status audit timeline), and `/owner/vehicles/[id]/edit` (6-step mobile-first listing wizard using React Hook Form + Zod, XHR per-photo uploader with client dimension/size checks, multi-day offers manager with live server price preview, inline pickup branch creation, optimistic `version` conflict handling, and completeness checklist).
  - `src/app/(customer)/`: `customer` sample dashboard + `account/security` (change password, active session list/revoke, sign out all devices, and Animation Preference radio selector).
  - `src/app/(admin)/`: Admin console featuring `/admin`, `/admin/owners`, `/admin/owners/[id]`, `/admin/notifications` (`30s` unread polling in `Navbar`), `/admin/vehicles` (moderation queue across `PENDING_REVIEW`, `LIVE`, `REJECTED`, `SUSPENDED`, `ALL`), and `/admin/vehicles/[id]` (read-only vehicle specs, 1600px photo lightbox, optimistic `version`-checked Approve, Reject/Takedown reason dialogs, and Reinstate action).
  - `src/app/dev/motion/` & `src/middleware.ts`: Interactive Motion Lab workbench (`/dev/motion`) showcasing `ActionButton`, `HoldCountdown`, `Price`, `Collapsible`, `useTabIndicator`, skeleton/checkmark, native `<dialog className="sheet">` with `@starting-style`, odometer, car roll-in, GSAP/Lenis sync, and Auth 3D `A-13`–`A-17` Section 11 demo with `1x / 0.5x / 0.25x` playback speed selector; strictly returns HTTP `404` via `middleware.ts` + server `notFound()` when `MOTION_LAB !== '1'` (`docs/design/tooling-log.md` records GSAP licensing & measured gzip size).
- **Auth Store & API Client (`src/lib/auth/auth-store.tsx`, `src/lib/auth/auth-session.ts`, `src/lib/auth/redirect.ts`, `src/lib/api/client.ts`):** In-memory access token only, React Strict Mode single-flight `navigator.locks` + `initialRestorePromise` silent restore on startup, cross-origin/same-origin cookie credentials (`credentials: 'include'`), `BroadcastChannel('drivo-auth')` cross-tab logout, role-validated post-login redirect (`resolvePostLoginRedirect`, `isPathAllowedForRole`), `X-Requested-With: drivo`, `401 TOKEN_EXPIRED` single retry, `401 SESSION_REVOKED` -> `/session-expired`, `403 REAUTH_REQUIRED` redirect, unauthorized -> `/unauthorized` via `RoleGuard`, and active-request pub/sub (`subscribeGlobalLoading`, `skipGlobalLoader`) + byte stream telemetry driving `<GlobalLoadingOverlay />` and `<NetworkProgressBar />`.
- **UI Primitives & Listing Components (`src/components/ui/`, `src/components/media/`, `src/components/owner/`, `src/components/auth/`):** `Button`, `Card`, `Badge`, `Input`, `Label`, `Alert`, `PageHeader`, `StatusChip`, `Stepper`, `FormField`, `MoneyInput`, `EmptyState`, `ErrorState`, `ListingSkeleton`, `ConfirmDialog`, Layer A `DepthCard`, `<CarImage>` (responsive `480`/`960`/`1600` WebP `srcSet` + `blurDataUrl` + silhouette fallback), Layer C `<VehicleGallery3D />` (`FRONT`/`SIDE`/`REAR`/`INTERIOR` crossfade + keyboard zoom lightbox), `src/lib/format.ts` (`formatRupeesFromPaise`), `src/lib/api/public-vehicles.ts`, `OwnerBusinessGate`, `PhotoUploader` (`XMLHttpRequest` per-photo progress, camera capture, `aria-live`), `OffersManager`, `VehicleListingWizard`, `DrivoLoader`, `GlobalLoadingOverlay`, `NetworkProgressBar`, `CloudinaryImageUpload`, auth components, and `RoleGuard`.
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
  - `docker-validation`: Validates both default and `--profile observability` Compose configs (including `drivo_uploads` volume), builds `backend/Dockerfile` (`UPLOAD_DIR=/app/uploads`) + `frontend/Dockerfile` via Buildx (`load: true` on backend), verifies `require('sharp')` inside the built Linux Alpine container, and runs Trivy HIGH/CRITICAL reports + fixable CRITICAL gates on lockfiles and the backend image.
  - `deploy-production`: Conditionally triggers `RENDER_DEPLOY_HOOK_URL` on `main` pushes when configured.
- **Containerization:** Multi-stage non-root Node 22 Alpine Dockerfiles (`backend/Dockerfile`, `frontend/Dockerfile`) with `.dockerignore` files and named `drivo_uploads` volume.
- **Storage Architecture Note:** `docs/storage-cloudinary.md` documents the `MediaStorage` abstraction using `CloudinaryMediaStorage` (EXIF/GPS-stripped WebP variants uploaded directly to Cloudinary when configured) with `LocalDiskStorage` fallback for offline local development and tests (zero AWS/S3 services).
- **Repository Hygiene:** `.nvmrc` (`22`), `.editorconfig`, `.gitignore`, `.env.example` templates across `backend/`, `frontend/`, and `infrastructure/`, and `.github/dependabot.yml` for weekly dependency & GitHub Actions updates.

---

## 8. Verification Status (Current Build)

- **Backend Automated Tests:** `64/64` tests passing across 9 suites (`tests/health.test.ts` `8/8`, `tests/auth.core.test.ts` `14/14`, `tests/auth.flows.test.ts` `7/7`, `tests/listings-domain.test.ts` `12/12`, `tests/listings-api.test.ts` `6/6`, `tests/vehicle-photos.test.ts` `4/4`, `tests/media.test.ts` `4/4`, `tests/owner-approval.test.ts` `6/6`, `tests/public-stats.test.ts` `3/3` against PostgreSQL `drivo_test_db`).
- **Backend Quality Gates:** `prettier --check`, `tsc --noEmit`, `eslint`, and `npm run build` all passing.
- **Frontend Quality & Motion Gates:**
  - `node --experimental-strip-types tests/motion-tokens.unit.ts` (`3/3`: CSS/TS token parity, GSAP wrapper alignment, and Lenis + ScrollTrigger integration) and `tests/motion-and-prahari.unit.ts` (`3/3`: `verifyReducer`, `verdictOf`, `parseMotionPref`, `saveMotionPref`, `isReducedMotionActive` override, and `route-loading.ts` transition store) passing.
  - `tsc --noEmit` and `eslint` passing with zero warnings/errors.
  - `npm run build` compiled all 30 App Router routes (including `/owner/vehicles`, `/owner/vehicles/[id]/edit`, `/admin/vehicles`, `/admin/vehicles/[id]`, `/cars`, and `/cars/[id]`) cleanly.
  - `npx playwright test`: `29/29` Chromium tests passing across `landing.spec.ts` (`21/21` landing/motion/a11y checks), `listings-e2e.spec.ts` (`5/5`: unapproved owner gate, 390px 6-step listing wizard + 6 MB photo guard + `@axe-core/playwright`, admin reject/fix/approve loop, `/cars` desktop & 390px filters + `@axe-core/playwright`, and `/cars/[id]` Layer C 4-photo zoom lightbox + Escape close + `@axe-core/playwright`), and `auth-3d-motion.spec.ts` (`3/3`: immediate form paint + role switch password clear/focus + zero infinite loops, short-viewport Owner 2-step scroll & `aria-valuenow` progress, and `390px` / `reducedMotion` `@axe-core/playwright`).
  - Motion Lab & Web Vitals: `/dev/motion` returns HTTP `404` when `MOTION_LAB` is unset and HTTP `200` when `MOTION_LAB=1`; landing Chromium Web Vitals (`CLS = 0.0025`, `LCP = 288 ms` standard).
  - Lighthouse Mobile Audit (`/cars`, standalone production build, `lighthouse@13.9.0`): Performance `87/100`, Accessibility `100/100`, Best Practices `92/100`, SEO `92/100`, `FCP = 0.9 s`, `LCP = 2.1 s` (`2085 ms`, under `< 2.5 s` target), `CLS = 0.009`, `Speed Index = 1.7 s`.
  - DevOps & Security Audits: `docker-compose -f infrastructure/docker-compose.yml config -q` (default and `--profile observability`) passing; `npm audit --omit=dev` shows `0` critical production vulnerabilities (`10` moderate/high in backend `prisma` transitive CLI/Zod graph and `2` moderate/high in frontend `next`/`postcss` requiring breaking major bumps); Trivy container & lockfile scans run on push/PR in `.github/workflows/drivo-ci.yml`.
