# System Architecture & Technical Design Specification
## Drivo — Multi-Partner Car Rental Platform with Prahari Verification Layer

**Document ID:** `DRIVO-ARCH-v2.0`  
**Student:** Hansora Rushibhai Rajeshbhai (`IT042`) — Semester 8, B.Tech IT, FoT, DDU  
**Guide:** Prof. Brijesha D. Kothari (Assistant Professor, Department of IT, DDU)  
**Date:** 2026-12-22

---

## 1. High-Level System Architecture

Drivo uses a **Decoupled Two-Tier Web Architecture** backed by a **Layered Express Modular Monolith** (`routes -> controller -> service -> Prisma`), PostgreSQL 16, Cloudinary media storage, SMTP mail transport, and an open-source Three-Pillar Observability stack.

```text
+-------------------------------------------------------------------------+
| CLIENT BROWSER (Desktop 1440px / Mobile 390px)                          |
|  - In-Memory 30m Access Token (Zero localStorage tokens)               |
|  - HttpOnly SameSite=Strict 7d Refresh Cookie (first-party via proxy)   |
|  - BroadcastChannel('drivo-auth') multi-tab logout sync                 |
+-------------------------------+-----------------------------------------+
                                | HTTPS / Same-Origin (/api/*, /media/*)
                                v
+-------------------------------------------------------------------------+
| NEXT.JS 15 APP ROUTER FRONTEND (`frontend/`, output: standalone)        |
|  - SSR Route Groups: `(public)` (Lenis+GSAP), `(auth)` (CSS+lazy GSAP), |
|    `(customer)`, `(owner)` (OwnerBusinessGate), `(admin)`, `/dev/motion` |
|  - `next.config.ts` rewrites(): proxies `/api/*` & `/media/*`           |
|  - OpenTelemetry `@vercel/otel` trace context propagation               |
+-------------------------------+-----------------------------------------+
                                | Internal HTTP (`BACKEND_INTERNAL_URL`)
                                v
+-------------------------------------------------------------------------+
| EXPRESS 4 MODULAR MONOLITH (`backend/src/`, Node.js 22 + TypeScript)    |
|  helmet -> cors -> cookieParser -> correlationId -> metricsMiddleware   |
|  -> requestLogger (Pino + traceId) -> rateLimiters -> RBAC/CSRF ->      |
|  Zod validateRequest -> Controller -> Service -> Prisma / ErrorHandler  |
+-------+------------------+--------------------+-------------------------+
        |                  |                    |
        v                  v                    v
+---------------+  +---------------+   +----------------------------------+
| POSTGRESQL 16 |  | MEDIA & MAIL  |   | OBSERVABILITY (`--profile obs`)  |
| 25 Models,    |  | - Sharp WebP  |   | - Pino -> Loki (Logs)            |
| Partial Index,|  | - Cloudinary  |   | - prom-client -> Prometheus      |
| CHECKs, Locks |  |   / LocalDisk |   | - OTel Collector -> Tempo Traces |
|               |  | - Mailpit/SMTP|   | - Grafana Trace <-> Log UI       |
+---------------+  +---------------+   +----------------------------------+
```

### Architectural Pattern Choice: Modular Monolith over Microservices
- **Domain Cohesion:** Authentication, Owner Approvals, Fleet Listings, Pricing, and upcoming Bookings/Payments share single-database ACID transactions (`SELECT ... FOR UPDATE`, token rotation, status audit logs). Splitting these into separate network microservices would add latency and distributed transaction complexity before traffic warrants it.
- **Clean Module Encapsulation:** Each domain (`auth`, `owner`, `admin`, `listings`, `media`, `mail`, `public`, `health`, `metrics`) keeps isolated Zod schemas, controllers, services, serializers, and rate limiters, allowing future extraction if needed.

---

## 2. Backend Request & Middleware Pipeline (`backend/src/app.ts`)

Every incoming request traverses a deterministic security and telemetry chain:

```text
1. `app.set('trust proxy', env.TRUST_PROXY)`  -> accurate IP extraction behind reverse proxy
2. `helmet()`                                 -> strict XSS/clickjacking/CSP defense headers
3. `cors({ origin allowlist, credentials: true, exposedHeaders: ['X-Request-Id'] })`
4. `cookieParser()`                           -> parses `HttpOnly` `drivo_rt` cookie
5. `correlationIdMiddleware`                  -> attaches UUIDv4 `req.correlationId` + `X-Request-Id`
6. `metricsMiddleware`                        -> records Prometheus counter, latency bucket, in-flight gauge
7. `requestLogger` (`pino-http`)              -> structured JSON logs with redacted secrets & OTel `traceId`
8. Route Modules:
     `/api/v1/auth`     (Auth rate limiters, CSRF double-gate, Dual-JWT)
     `/api/v1/public`   (120 req/min/IP cached platform metrics)
     `/api/v1/listings` & `/api/v1/vehicles` (Schema meta + privacy-filtered LIVE fleet)
     `/api/v1/owner`    (`requireAuth` + `OWNER` + `requireApprovedOwner` gate)
     `/api/v1/admin`    (`requireAuth` + `ADMIN` + `requireRecentAuth` on sensitive ops)
     `/api/v1/media`    (Cloudinary signed upload helper)
     `/media/*`         (Static `UPLOAD_DIR` serving: `dotfiles: 'deny'`, `nosniff`, `immutable` cache)
     `/metrics` & `/api/v1/health` (Prometheus exposition & `/live`, `/ready` probes)
9. `notFoundHandler` & `errorHandler`         -> `{ success: false, error: { code, message, requestId } }`
```

---

## 3. Authentication & Security Architecture

### 3.1 Dual-JWT Flow, Single-Flight Restore & Reuse Detection

```text
[Browser AuthProvider]                [Next Proxy]             [Express Auth + PostgreSQL]
        |                                  |                                |
        |-- mount (Strict Mode safe):      |                                |
        |   navigator.locks('drivo-rt') -->| POST /api/v1/auth/refresh ---->| 1. Check Origin +
        |                                  |   Cookie: drivo_rt             |    X-Requested-With
        |                                  |   Header: X-Requested-With     | 2. SHA-256(token) lookup
        |                                  |                                | 3. If USED -> REVOKE ENTIRE
        |                                  |                                |    SESSION FAMILY!
        |                                  |                                | 4. If ACTIVE -> mark USED,
        |                                  |                                |    create new RefreshToken
        |<-- { accessToken (30m), user } --|<-- Set-Cookie: drivo_rt (new) -|    inside $transaction
```

- **Why In-Memory Access Tokens:** Zero `localStorage` or `sessionStorage` secret exposure against XSS payloads.
- **CSRF Protection (`csrf.middleware.ts`):** Mutating cookie routes (`/refresh`, `/logout`) verify both `Origin`/`Referer` allowlist matching and the custom non-simple header `X-Requested-With: drivo`, forcing browser CORS enforcement.
- **Argon2id Hashing:** `argon2` hashes credentials with memory hardness, rejecting breached/common passwords via `common-passwords.ts`.

---

## 4. Secure Media Ingestion & Cloud Storage Architecture

Drivo separates uploaded image ingestion (security boundary) from storage persistence (pluggable `MediaStorage` adapter — zero AWS S3 coupling):

```text
Owner Client (`PhotoUploader`) --[XHR Upload Progress + 5 MiB pre-check + retry on 401]-->
  --> `vehicle-photo-upload.middleware.ts` (Multer `memoryStorage`, 5,767,168 B cap)
  --> `vehicle-photos.service.ts` (In-process semaphore concurrency = 2):
        1. Enforce exact MAX_PHOTO_BYTES = 5,242,880 (413 PHOTO_TOO_LARGE)
        2. Verify magic bytes via `file-type` (reject disguised scripts/SVGs -> 415)
        3. Decode with `sharp`: verify >= 800x600 px, auto-rotate EXIF, STRIP ALL METADATA/GPS
        4. Encode WebP breakpoints: 480w, 960w, 1600w + <1 KB `blurDataUrl`
        5. Persist via `resolveDefaultMediaStorage()`:
             - Production: `CloudinaryMediaStorage` (Cloudinary SDK -> HTTPS CDN URLs)
             - Local/CI Test: `LocalDiskStorage` (`UPLOAD_DIR`, UUID keys, `/media/*`)
        6. Atomic Prisma transaction updates `VehiclePhoto(vehicleId, slot)` & cleans superseded files
```

---

## 5. Frontend Route-Group & Hybrid Motion Architecture

### 5.1 Route Group & Guard Matrix

| Route Group | Purpose | Layout & Security Guards | Motion Engine Policy (Strict 1-Engine Rule) |
|---|---|---|---|
| **`(public)`** | `/`, `/cars`, `/cars/[id]`, `/terms`, `/privacy` | `SmoothScrollProvider` (Lenis synced to `gsap.ticker`), server SSR data fetches with sample fallback | **CSS Tokens + GSAP + ScrollTrigger + Lenis** (zero `motion` runtime; `loading.tsx` omitted at root so SSR flushes single tree cleanly) |
| **`(auth)`** | `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`, `/session-expired`, `/unauthorized` | `AuthSlider` (outer-page scroll, dev-only quick login gate), CSS error/toast/strength components | **Token CSS + Lazy GSAP Core (`23.82 KB` gzip)** (`A-13` 4° tilt/sheen, `A-14` 4-layer parallax, `A-15` `520ms` role turn clearing passwords, `A-16` step `scaleX`, `A-17` idle settle; zero `motion`) |
| **`(owner)`** | `/owner`, `/owner/pending`, `/owner/rejected`, `/owner/vehicles/*` | `RoleGuard(['OWNER'])` + `OwnerBusinessGate` + segment `loading.tsx` | **`motion` (`LazyMotion strict`)** + Layer A `DepthCard` + React Hook Form + XHR `PhotoUploader` |
| **`(admin)`** | `/admin`, `/admin/owners/*`, `/admin/vehicles/*`, `/admin/notifications` | `RoleGuard(['ADMIN'])` + 30s notification polling + segment `loading.tsx` | **`motion` (`LazyMotion strict`)** + quiet productive transitions |
| **`(customer)`** | `/customer`, `/account/security` | `RoleGuard(['CUSTOMER', 'OWNER', 'ADMIN'])` + session revoke & motion cookie control | **`motion` (`LazyMotion strict`)** |
| **`/dev/motion`** | Motion Lab workbench (Sections 1–11) | Server + Middleware `notFound()` **HTTP 404** unless `MOTION_LAB=1` | Full showcase (`ActionButton`, `HoldCountdown`, `Odometer`, GSAP/Lenis sync, Auth 3D) |

### 5.2 Accessibility & Animation Safety Rules
- **First-Paint Usability:** Form inputs, headings, and submit controls render at `opacity: 1` immediately before GSAP loads; zero infinite loops exist on auth routes.
- **Reduced Motion State Machine:** Pre-paint `<Script>` in `app/layout.tsx` inspects cookie `drivo_motion` and `prefers-reduced-motion`, setting `<html data-motion="reduced | full">` synchronously before paint so zero animation flashes occur. Pointer tilt and parallax also auto-disable on `(hover: none)`, `(pointer: coarse)`, viewports `< 1024 px`, and `document.hidden`.

---

## 6. Three Pillars of Observability & DevSecOps CI/CD

### 6.1 Correlated Telemetry Pipeline (`infrastructure/`)
```text
[Express API + Prisma]
   |-- Telemetry (@opentelemetry/sdk-node + @prisma/instrumentation)
   |       --> OTel Collector (:4317/:4318) --> Grafana Tempo (:3200)
   |-- Metrics (`prom-client` `/metrics`)
   |       <-- Prometheus (:9090 scrapes host.docker.internal:5000 every 10s)
   |-- Structured Logs (Pino `mixin` injects active `traceId` + `spanId`)
           --> `pino-loki` / stdout --> Grafana Loki (:3100)
                                              |
                 Grafana (:3001) <------------+  (`derivedFields` Trace <-> Log link)
```

### 6.2 GitHub Actions CI/CD (`.github/workflows/drivo-ci.yml`)
1. **`backend-ci`:** Spins up `postgres:16-alpine`, runs `prisma generate`, `prisma migrate deploy`, `prisma:seed`, Prettier check, `tsc --noEmit`, ESLint, `vitest run` (`64/64`), and `tsc -p tsconfig.build.json`.
2. **`frontend-ci`:** Runs `npm ci`, `tsc --noEmit`, ESLint, and production `next build`.
3. **`docker-validation`:** Validates `docker-compose.yml` (`default` & `--profile observability`), builds Alpine production Dockerfiles (`node:22-alpine`, non-root users `nodejs`/`nextjs`, `/app/uploads` volume), runs `node -e "require('sharp')"` inside the built Linux container, and scans lockfiles + image with **Trivy** (`CRITICAL` fixable gate).

---

## 7. Prahari AI Verification & Planned Booking Extension Architecture

### 7.1 Prahari Verification Pipeline Architecture (Add-On Integration)

```text
[Customer Question / Photo / KYC Upload]
                 |
                 v
+----------------------------------------+
| Drivo Express AI Gateway Module        |  (VerifyState Reducer:
|  1. Retrieve Context / Generate Answer |   idle -> generating -> generated
|  2. Extract Atomic Claims              |   -> verifying -> done | error)
|  3. Ground-Truth Comparator Service:   |
|     - Pricing/Offers -> `pricing.ts`   |
|     - Availability   -> SQL Bookings   |
|     - Photos         -> Sharp/Vision   |
|     - KYC OCR        -> CustomerProfile|
+--------------------+-------------------+
                     | Real-Time Claim Events (`P-01`..`P-08`)
                     v
[Next.js Evidence UI & Verdict Badge]
  - Verified (`teal` draw) / Mismatch (`amber` tooltip) / Unverifiable (`grey`)
  - Evidence Drawer ("Why we trust this") links directly to live Vehicle / Booking ID
```

### 7.2 Upcoming Concurrency-Safe Booking & Payment Flow (Schema & Locks Ready)
1. **Availability Filter:** Query `Vehicle` excluding rows overlapping `Booking(CONFIRMED | ACTIVE | PENDING_PAYMENT where expires_at > NOW())` or `MaintenanceLog(SCHEDULED | IN_PROGRESS)`.
2. **Row-Level Lock:** Execute `SELECT id FROM vehicles WHERE id = $1 FOR UPDATE` inside `prisma.$transaction`, verify `listingStatus = LIVE` & `OwnerBusiness.status = APPROVED`, re-check overlap, run server `computeRentalPrice`, and insert `Booking(PENDING_PAYMENT, expires_at = NOW() + 15m)`.
3. **Webhook & Settlement:** Verified payment webhook marks `Booking` as `CONFIRMED` idempotently using `Payment.providerPaymentId` unique index; Staff/Owner pickup/return inspections finalize settlement into `Inspection` & refund/capture deposit entries in `Payment`.
