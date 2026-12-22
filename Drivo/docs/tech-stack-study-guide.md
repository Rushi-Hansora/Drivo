# Drivo — Complete Technology Stack, Architecture & Alternatives Study Guide

**Purpose:** Deep-dive study material explaining every feature built in Drivo to date (`2026-12-18`), the exact technologies powering it, **why each was chosen**, **alternatives considered**, and **engineering trade-offs** you can explain in evaluations.

---

## 1. System Architecture & Backend Runtime

### Implemented Feature
A RESTful API server exposing versioned endpoints (`/api/v1/health`, `/api/v1/auth/*`, `/api/v1/owner/*`, `/api/v1/admin/*`, `/api/v1/vehicles/*`, `/api/v1/media/*`, `/api/v1/public/*`, `/metrics`, `/media/*`) built as a **Modular Monolith** inside `Drivo/backend/`.

| Dimension | Details |
|---|---|
| **Technologies Used** | **Node.js 22** (TypeScript `5.7.3` strict mode), **Express.js `4.21.2`**, Helmet `8.1.0`, CORS `2.8.5` |
| **Where in Drivo** | `backend/src/app.ts`, `backend/src/server.ts`, `backend/src/modules/{auth,owner,admin,listings,media,mail,health,public,metrics}/` |
| **Why Chosen** | Unified type system across frontend & backend (both TypeScript), mature middleware ecosystem, full control over request lifecycle (`correlationId -> metrics -> requestLogger -> rateLimiter -> validateRequest -> controller -> service -> errorHandler`), and ACID database transactions without network hops. |
| **Alternatives** | 1. **NestJS:** Strong DI/decorators, but heavier boilerplate and steeper abstraction for fast academic/team iteration.<br>2. **Fastify:** Faster JSON serialization benchmark, slightly smaller ecosystem around Express security middlewares (`helmet`, `express-rate-limit`).<br>3. **Microservices (separate Auth/Fleet/Media containers):** Adds service discovery, distributed tracing complexity, network latency, and breaks simple ACID joins before scale demands it.<br>4. **Next.js Route Handlers only:** Tightly couples backend runtime to Next.js server lifecycle; harder to deploy standalone API workers, Prometheus scraping, and long-lived Sharp/Prisma pools cleanly. |
| **Trade-offs** | Must manually enforce module boundaries (resolved cleanly via `routes -> controller -> service -> prisma` convention); CPU-heavy `sharp` work shares the Node event loop (mitigated by limiting concurrent photo processing to a semaphore of `2` and keeping max upload `5 MiB`). |

---

## 2. Database & Persistence Layer

### Implemented Feature
Relational data store modeling the full rental platform (`25` Enums, `25` Models across `4` incremental SQL migrations), including user roles, refresh token families, owner applications + timeline events, in-app admin notifications, vehicle listings, multi-resolution photo JSON maps, multi-day discount rules, and immutable status audit logs.

| Dimension | Details |
|---|---|
| **Technologies Used** | **PostgreSQL 16** (`postgres:16-alpine`), **Prisma ORM `^6.16.0`** (`@prisma/client`), SQL partial unique indexes & `CHECK` constraints |
| **Where in Drivo** | `backend/prisma/schema.prisma`, `backend/prisma/migrations/*/migration.sql`, `backend/prisma/seed.ts`, `backend/src/config/prisma.ts` |
| **Why Chosen** | Car rentals depend on strict ACID guarantees (double-booking prevention, version-locked moderation, atomic token rotation). PostgreSQL supports composite indexes `(vehicleId, status, pickupAt, returnAt)`, native JSONB for photo variants/features, partial unique indexes (`vehicles_active_registration_unique WHERE listingStatus <> 'ARCHIVED'`), and SQL `CHECK` guards. Prisma provides end-to-end compile-time type safety matching Zod contracts. |
| **Alternatives** | 1. **MongoDB (NoSQL):** Flexible documents, but weak multi-collection relational joins and lacks built-in SQL constraints/partial indexes/row locking ergonomics.<br>2. **MySQL 8:** Strong relational DB, but lacks PostgreSQL's native partial unique indexes (`WHERE ...`) and rich JSONB indexing.<br>3. **Drizzle ORM / Raw `pg`:** Lighter SQL control, whereas Prisma gives declarative schema migrations (`prisma migrate`), generated strict client types, and built-in OTel `@prisma/instrumentation`.<br>4. **TypeORM:** Historically decorator-heavy with weaker TypeScript relation inference than Prisma. |
| **Trade-offs** | Prisma Client adds native query engine binary size in containers (handled via `npx prisma generate` inside `backend/Dockerfile` Linux stage) and raw SQL migrations are needed when expressing advanced PostgreSQL `CHECK` rules or partial unique indexes alongside `prisma migrate`. |

---

## 3. Request Validation, Env Safety & Error Handling

### Implemented Feature
Zero-trust boundary validation on every `params`, `query`, `body`, and environment startup variable (`env.ts`), centralized `AppError` formatting with `requestId` correlation, and strict sanitization stripping sensitive keys from errors/logs.

| Dimension | Details |
|---|---|
| **Technologies Used** | **Zod** (`^3.24.2` backend, `^4.6.7` frontend), custom `validateRequest` & `errorHandler` middleware |
| **Where in Drivo** | `backend/src/config/env.ts`, `backend/src/middleware/validateRequest.ts`, `backend/src/middleware/errorHandler.ts`, `backend/src/utils/appError.ts`, `frontend/src/lib/auth/auth-validation.ts` |
| **Why Chosen** | Zod lets us define TypeScript-inferred schemas once (`z.infer<typeof schema>`) and fail fast at startup if `.env` secrets (`JWT_ACCESS_SECRET` length, `MAX_PHOTO_BYTES <= 5_242,880`) are misconfigured, while converting Prisma `P2002`/`P2025` and validation issues into uniform `{ success: false, error: { code, message, requestId } }` JSON envelopes. |
| **Alternatives** | 1. **Joi / Yup:** Mature JS validators, but TypeScript inference is bolted-on rather than native (`z.infer`).<br>2. **class-validator + class-transformer:** Requires runtime reflection metadata and OOP classes, poor fit for functional Express services.<br>3. **JSON Schema / Ajv:** Fastest raw throughput, much noisier authoring and poorer React Hook Form ergonomics. |
| **Trade-offs** | Backend (`zod 3.x`) and frontend (`zod 4.x`) currently use adjacent major versions across packages; keeping explicit Zod schemas per package isolates them cleanly without cross-package coupling. |

---

## 4. Authentication, RBAC & Session Security

### Implemented Feature
Production Dual-JWT authentication supporting `CUSTOMER`, `OWNER`, and `ADMIN` (plus legacy `STAFF` schema support), Argon2id password hashing, common-password blocklist checks, rate limiters, 24h email verification, 30m forgot/reset password, active session inventory/revocation, re-authentication (`403 REAUTH_REQUIRED`), cross-tab `BroadcastChannel` logout, and dev-only quick login.

| Technology Used | Why Chosen in Drivo | Alternatives & Why Rejected |
|---|---|---|
| **Dual JWT (`30m` Access in React Memory + `7d` Refresh in `HttpOnly`, `SameSite=Strict`, `Secure` cookie)** (`jsonwebtoken 9.0.3`, `cookie-parser`) | Prevents XSS `localStorage` token theft; DB-stored SHA-256 refresh hashes enable immediate revocation ("Sign out all devices") and **refresh token reuse detection** (revoking the full session family if a rotated token is replayed). | 1. **`localStorage` JWT:** Trivially stolen by any third-party script/XSS.<br>2. **Server-side session cookie only + Redis:** Requires hosting Redis early; Postgres-backed refresh rows avoid extra infra while keeping stateless 30m access verification on hot API reads.<br>3. **Third-party Auth (Auth0 / Clerk / Firebase Auth):** Fast setup, but hides RBAC/OwnerApproval/session-table control and introduces vendor pricing/lock-in. |
| **Argon2id** (`argon2 0.45.2` — memory-hard `19 MiB`, `t=2`) | OWASP #1 recommended password hashing algorithm; resists GPU/ASIC cracking far better than CPU-only hashes and has no 72-byte silent truncation limit. | **bcrypt** (72-byte input cap, non-memory-hard) or **PBKDF2** (weak GPU resistance). **scrypt** is good, but `argon2` provides cleaner tunable `argon2id` defaults. |
| **Double-Gate CSRF Defense** (`Origin`/`Referer` check + `X-Requested-With: drivo` header on `/refresh` & `/logout`) | Browsers cannot attach custom headers cross-site without passing strict CORS preflight (`CORS_ALLOWED_ORIGINS`), stopping cross-site cookie refresh CSRF attacks without complex CSRF token state sync. | Classic Synchronizer Token stored per form (heavier for SPAs) or relying solely on `SameSite=Lax` (weaker across subdomains). |
| **Single-Flight Silent Restore** (`navigator.locks` + `initialRestorePromise`) | React 19 Strict Mode double-invokes mount effects in development; without single-flight locking, two concurrent `/refresh` calls race and trip refresh-reuse revocation! | Naive `useEffect` fetch without mutex (causes false `SESSION_REVOKED` logouts under Strict Mode or multi-tab startup). |

---

## 5. Transactional Email System

### Implemented Feature
Asynchronous verification links (`24h`), password reset links (`30m`), staff invites (`48h`), owner submission admin alerts, and owner change-request/approval/rejection emails.

| Dimension | Details |
|---|---|
| **Technologies Used** | **Nodemailer `^10.6.6`** (SMTP / Google App Password in staging/prod) + **Mailpit** (`axllent/mailpit` Docker container on `1025` SMTP / `8025` web inbox in dev) |
| **Where in Drivo** | `backend/src/modules/mail/mail.service.ts`, `infrastructure/docker-compose.yml` |
| **Why Chosen** | Vendor-neutral standard SMTP works locally with zero external internet dependency via Mailpit and switches seamlessly to Gmail App Passwords or any SMTP relay via `.env` without changing application code. |
| **Alternatives** | **Resend / SendGrid / AWS SES:** Better deliverability analytics & high-volume webhooks in production, but require domain DNS verification and external API keys/accounts for students during local dev & CI. |
| **Trade-offs** | Must handle non-blocking background dispatch (`forgot-password` returns `202` regardless of SMTP latency) and requires domain DKIM/SPF or transactional API transport (`Resend`/`Postmark`) before large-scale public launch. |

---

## 6. Frontend Framework, Styling & Component Architecture

### Implemented Feature
30 App Router routes organized cleanly into route groups (`(public)`, `(auth)`, `(customer)`, `(owner)`, `(admin)`, plus gated `/dev/motion`), role-protected wrappers (`RoleGuard`, `OwnerBusinessGate`), same-origin API/media proxy, and responsive mobile-first layouts (`390px` phone through `1440px+` desktop).

| Technology Used | Version | Why Chosen | Alternatives & Trade-offs |
|---|---|---|---|
| **Next.js App Router** | `^15.2.0` (`output: 'standalone'`) | Unified SSR (`/` SEO, `/cars`, `/cars/[id]`) + client dashboards, segment `loading.tsx`, built-in `rewrites()` proxying `/api/*` & `/media/*` so `SameSite=Strict` cookies stay first-party, and small standalone Docker deployment. | **Vite React SPA:** Simpler static hosting, but poor SSR/SEO for public car listings (`/cars/[id]`) and requires CORS cookies across domains. **Remix / SvelteKit:** Great SSR, smaller React shadcn ecosystem. |
| **React** | `^19.0.0` | Server Components for zero-JS SSR data fetching (`getPublicStatsServer`, `getPublicVehiclesServer`) + modern concurrent rendering. | React 18 (lacks latest React 19 Server Component ergonomics) or Vue/Nuxt. |
| **Tailwind CSS v4 + shadcn/ui + Lucide** | `4.0.9` / `0.475.0` | Zero-runtime compiled utility CSS enforcing Drivo's exact 4-color design system (`#101D35`, `#00C2B8`, `#F8FAFC`, `#64748B`), copy-owned WCAG-accessible primitives (`shadcn/ui`), and crisp vector icons. | **Material UI / Ant Design:** Heavy runtime CSS-in-JS / generic aesthetic harder to customize cleanly. **Styled Components:** Extra SSR hydration overhead. |

---

## 7. Client Data Fetching, Forms & UX Infrastructure

### Implemented Feature
Session-aware API client (`apiUploadXhr` with real XHR progress + automatic `401` single retry), global network byte-progress bar, `DrivoLoader`, multi-step Owner Car Wizard, live multi-day pricing calculator, and filterable dashboards.

| Technology Used | Why Chosen | Alternatives & Trade-offs |
|---|---|---|
| **TanStack Query (`@tanstack/react-query ^5.108.7`)** | Declarative caching, stale-time deduplication (`LiveStats`), optimistic UI sync, background refetch control (`30s` admin notifications), and clean loading/error state hooks without global store boilerplate. | **Redux Toolkit + RTK Query:** Overkill boilerplate for server-cache data when local client auth lives cleanly in React Context. **SWR:** Lighter, but weaker mutation invalidation and devtools ecosystem. |
| **React Hook Form (`^7.93.0`) + `@hookform/resolvers` + Zod** | Uncontrolled inputs avoid full-form re-renders per keystroke, preserve autofill stability, focus the first invalid field automatically (`shouldFocusError: true`), and share the exact Zod validation model cleanly across 6 wizard steps. | **Formik:** Triggers full React state updates per keypress and heavier bundle. **Plain `useState`:** Leads to fragile repetitive validation code across 25+ vehicle fields. |
| **XMLHttpRequest (`apiUploadXhr`)** | Native `fetch` lacks reliable outbound upload byte progress events across browsers; XHR `upload.onprogress` drives real per-slot percentage bars in `PhotoUploader` while reusing Drivo's `401 TOKEN_EXPIRED` refresh-and-retry logic. | **Axios:** Works, but adds an extra HTTP library just for upload progress when 40 lines of typed XHR wrapper suffice. |

---

## 8. Hybrid 3D & Motion System

### Implemented Feature
Coordinated motion system spanning Landing hero/odometer/tagline/HowItWorks (`/`), `/cars` scroll reveal stagger, Layer A `DepthCard`, Layer C 4-photo `<VehicleGallery3D />`, Auth 3D GSAP panel (`A-13`–`A-17`), reduced-motion preference cookie (`drivo_motion`), Motion Lab (`/dev/motion`), and unit tests asserting CSS/TS token parity.

| Layer / Route Group | Engine Used & Cost | Why Chosen | Disallowed Alternatives & Why |
|---|---|---|---|
| **Core Motion Tokens (`app/motion.css`, `tokens.ts`)** | Pure CSS Custom Properties (`0 KB` JS) | Single timing/easing system shared across CSS transitions and GSAP; instant switch under `[data-motion="reduced"]` & `prefers-reduced-motion`. | Raw hardcoded `ms` / `bezier` values scattered in JSX; unmaintainable and violates reduced-motion consistency. |
| **Public Scroll Storytelling (`(public)/`)** | **GSAP `3.15.1` + ScrollTrigger + `@gsap/react` + Lenis `1.3.31`** | Tight ticker sync between smooth scrolling (`lenis`) and scrub timelines (`HowItWorks` `--p`, `TaglineReveal`, `CarsGridAnimator`), with clean `gsap.context()` teardown across Next.js route changes. | **ScrollMagic / AOS / Animate.css:** Unmaintained, weak scrub support, or encourage layout-thrashing animations. Global Lenis on portals/auth breaks inner scroll & autofill. |
| **Auth 3D Stage (`(auth)/`)** | **CSS Tokens + Lazy GSAP Core (`23.82 KB` gzip combined)** | One engine rule: removed `motion` (`-23 KB` First Load JS per auth page) and lazy-loaded GSAP core after first paint only (`4°` tilt, 4-layer parallax `6/12/20/32 px`, `520 ms` `rotateY` turn, `700 ms` settle), strictly disabled on `<1024px`, touch, or reduced motion. | **Three.js / React Three Fiber (`245 KB+` JS + WebGL)** or **Lottie/Rive (`0.5–1 MB` WASM):** Massive battery/LCP cost while users type credentials. **`vanilla-tilt`:** Replaced cleanly by 40 lines of `gsap.quickTo`. |
| **Portal UI Transitions (`(owner)`, `(admin)`, `(customer)`)** | **`motion` `LazyMotion strict` + `m.*`** | Conditional mount/unmount dialogs and animated tabs cleanly isolated from `/` and `(auth)` so showcase and sign-in pages never pay dual-engine overhead. | Mixing `motion` and GSAP in the same route group (doubles bundle cost). |

---

## 9. Vehicle Photo Pipeline & Cloud Storage

### Implemented Feature
End-to-end secure image ingestion handling up to 4 fixed slots (`FRONT`, `REAR`, `SIDE`, `INTERIOR`), client size/dimension pre-validation, 5 MiB server ceiling, `file-type` verification, Sharp WebP transcoding into `480`/`960`/`1600 px` variants + `< 1 KB` `blurDataUrl`, EXIF/GPS metadata removal, atomic DB replacement, and pluggable storage backend (`CloudinaryMediaStorage` or `LocalDiskStorage`).

| Technology Used | Why Chosen | Alternatives & Trade-offs |
|---|---|---|
| **Multer (`2.5.0`, `memoryStorage`) + `file-type` (`22.3.0`)** | Enforces exact byte cap (`5,242,880 B`) in RAM before hitting disk and inspects true binary file headers (rejecting `.exe`/`.svg`/text disguised as `.jpg`). | Direct `fs` temp disk streaming without magic-byte verification risks malicious payload writes and path traversal. |
| **Sharp (`0.35.6` / `libvips`)** | Fastest C++ `libvips` image engine for Node.js: auto-rotates via EXIF before stripping all metadata (removing GPS home coordinates), resizes responsive WebP breakpoints cleanly, and creates instant blur placeholders. | **ImageMagick CLI (`exec`)** (shell injection risk + slower process spawning) or **Client-only Canvas resize** (untrusted client can bypass EXIF stripping & MIME checks). |
| **Cloudinary SDK (`2.11.0`) + `LocalDiskStorage` (`/media/*`)** | Free-tier friendly CDN delivery, signed upload support, and zero AWS billing/IAM configuration (matching user's explicit no-AWS decision), while `MediaStorage` abstraction lets CI and offline local setups run deterministically on disk. | **AWS S3 + CloudFront + Presigned URLs:** Industry standard at large scale, rejected here per project decision to avoid AWS provisioning/costs and keep server-side EXIF stripping simpler. |

---

## 10. DevOps, CI/CD & Three Pillars of Observability

### Implemented Feature
Complete containerized local stack, automated GitHub Actions verification pipeline, dependency hygiene, and correlated Logs + Metrics + Traces.

| Pillar / Tool | Version / Image | Why Chosen | Alternatives & Trade-offs |
|---|---|---|---|
| **Logs: Pino (`9.6.0`) + `pino-http` + Grafana Loki (`3.3.2`)** | JSON logs with secret redaction (`authorization`, `cookie`, `password`) + automatic `traceId`/`spanId` mixin injection | Lowest CPU overhead logger in Node; Loki indexes labels cheaply instead of indexing every full log body JSON field like Elasticsearch. | **Winston** (slower JSON throughput) or **ELK Stack / Datadog** (heavy JVM RAM footprint or paid SaaS). |
| **Metrics: `prom-client` (`15.1.3`) + Prometheus (`v3.1.0`)** | Exposes HTTP counters/histograms, in-flight gauge, DB health gauge, and Node event-loop lag at `/metrics` | Pull-based industry standard time-series metrics with low setup overhead and tight Grafana alerting support. | **StatsD / InfluxDB / New Relic** (extra agent or commercial license tiers). |
| **Traces: OpenTelemetry Node SDK + `@vercel/otel` + OTel Collector (`0.119.0`) + Tempo (`2.7.1`)** | Vendor-neutral Express, HTTP, and Prisma SQL span capture across frontend and backend | Prevents vendor lock-in; `traceId` correlates spans directly with Loki logs inside **Grafana (`11.5.2`)**. | **Jaeger standalone** (no native Loki log-to-trace correlation without extra setup) or **Sentry Performance** (SaaS quota limits). |
| **CI/CD & Quality: GitHub Actions + Docker Compose + Alpine + Trivy + Playwright + `@axe-core/playwright` + Lighthouse** | Automates Postgres migrations, seeding, `sharp` Alpine native binary test, Trivy CVE scans (`CRITICAL` gate), E2E WCAG audits (`29/29`), and mobile Web Vitals (`LCP 2.1s`) | Catches native Alpine binding issues (e.g. `sharp`), migrations, type drift, accessibility regressions, and CVEs on every PR before merge. | **Jenkins** (self-hosted maintenance) or manual pre-merge testing (error-prone). **Note:** Local Windows lacks `trivy` binary so Trivy scans execute in GitHub Actions CI + supplemented locally by `npm audit`. |

---

## 11. Master Verification Metrics Summary (As Built)

- **Schema:** `25` Enums, `25` Models, `4` Prisma migrations + idempotent seed script (`seed.ts`).
- **Backend Verification:** `prettier --check`, `tsc --noEmit`, `eslint`, `tsc -p tsconfig.build.json`, and **`64 / 64` Vitest tests** passing across 9 suites.
- **Frontend Verification:** `tsc --noEmit`, `eslint` (`0` errors), **`6 / 6` motion unit tests**, **`29 / 29` Playwright E2E + `@axe-core/playwright` tests** across desktop & `390px` mobile, and **`30` Next.js App Router routes** compiling cleanly (`output: 'standalone'`).
- **Auth Bundle Discipline:** Removed `motion` from `(auth)/` (`-23 kB` First Load JS per auth page) + lazy GSAP core chunks measured at **`23.82 KB` gzip** (`<= 40 KB` budget).
- **Mobile Lighthouse (`/cars`):** Performance **`87`**, Accessibility **`100`**, Best Practices **`92`**, SEO **`92`**, **`LCP = 2.1 s`**, **`CLS = 0.009`**.
