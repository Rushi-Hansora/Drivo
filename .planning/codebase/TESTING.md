# Testing Patterns

**Analysis Date:** 2026-12-16

## Test Framework

**Backend Runner & HTTP Client:**
- Vitest `^5.1.2` + Supertest `^7.0.0` (`Drivo/backend/package.json`)
- Config: `Drivo/backend/vitest.config.ts` (`fileParallelism: false` so integration suites sharing `drivo_test_db` run sequentially without row-cleanup races)

**Frontend Runners & Libraries:**
- **Unit tests:** Node.js built-in test runner (`node:test` + `node:assert/strict`) on Node `22` (`Drivo/.nvmrc`), using `--experimental-strip-types` and TypeScript `ts.transpileModule` + `node:vm` in `Drivo/frontend/tests/motion-and-prahari.unit.ts`.
- **E2E & Accessibility tests:** Playwright `^1.66.0` + `@axe-core/playwright` `^4.14.1` (`Drivo/frontend/package.json`)
- Config: `Drivo/frontend/playwright.config.ts` (`testDir: './tests'`, `fullyParallel: false`, `retries: 0`, `reporter: 'list'`, `baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3001'`, Chromium `Desktop Chrome` project).

**Run Commands:**
```bash
# Backend (from Drivo/backend/)
npm test                  # Run all 6 Vitest suites sequentially (vitest run)
npm run format:check      # Prettier check across src, tests, scripts, prisma
npm run typecheck         # tsc --noEmit
npm run lint              # ESLint across src, tests, scripts

# Frontend unit & E2E (from Drivo/frontend/)
node --experimental-strip-types tests/motion-tokens.unit.ts
node --experimental-strip-types tests/motion-and-prahari.unit.ts
npx playwright test       # Run Playwright E2E + axe-core accessibility suite against running server
npm run typecheck         # tsc --noEmit
npm run lint              # ESLint
```

## Test File Organization

**Location:**
- Backend tests live in `Drivo/backend/tests/` (`*.test.ts`), separate from `Drivo/backend/src/`.
- Frontend tests live in `Drivo/frontend/tests/` (`*.unit.ts` for Node unit tests, `*.spec.ts` for Playwright E2E specs).

**Naming & Current Inventory (64 total observed tests):**
```text
Drivo/backend/tests/                   # 6 suites, 42 Vitest tests total
├── auth.core.test.ts                  # 14 tests (register/login/refresh/CSRF/logout/RBAC/Pino redaction)
├── auth.flows.test.ts                 # 7 tests (verification, password reset/change, sessions, admin, cleanup)
├── health.test.ts                     # 8 tests (health/live/ready probes, X-Request-Id, /metrics, CORS, Zod, AppError)
├── media.test.ts                      # 4 tests (Cloudinary config, sign-upload RBAC, signed params, ownership delete)
├── owner-approval.test.ts             # 6 tests (owner signup, admin notifications, changes/approve/reject, version lock)
└── public-stats.test.ts               # 3 tests (live public stats schema/PII, exclusion filters, 120 req/min rate limit)

Drivo/frontend/tests/                  # 2 unit files (3 tests) + 1 E2E spec (19 tests) = 22 tests total
├── motion-tokens.unit.ts              # 1 node:test (CSS motion.css <-> TS tokens.ts parity)
├── motion-and-prahari.unit.ts         # 2 node:test (verifyReducer/verdictOf state machine & drivo_motion cookies)
└── landing.spec.ts                    # 19 Playwright tests (3 x 2 viewports [1440x900, 390x844] + 13 desktop checks)
```

## Test Database Setup (`drivo_test_db` vs CI PostgreSQL)

**Local PostgreSQL (`drivo_test_db`):**
- Local development uses `Drivo/infrastructure/docker-compose.yml` (`postgres:16-alpine` mapped to host port `5433`, default dev database `drivo_db`).
- `Drivo/backend/.env.example` defines a separate `TEST_DATABASE_URL="postgresql://drivo:drivo_dev_password@localhost:5433/drivo_test_db?schema=public"`.
- Integration suites (`auth.core.test.ts`, `auth.flows.test.ts`, `owner-approval.test.ts`, `public-stats.test.ts`) load `.env` inside `vi.hoisted(...)` and override `process.env.DATABASE_URL = process.env.TEST_DATABASE_URL` before importing `createApp` or `prisma`.
- Every DB-backed suite enforces a destructive-cleanup safety guard in `beforeAll`:
  ```typescript
  beforeAll(async () => {
    if (!env.DATABASE_URL.includes('test') && process.env.CI !== 'true') {
      throw new Error(`Refusing destructive cleanup on non-test DB: ${env.DATABASE_URL}`);
    }
    await prisma.$connect();
  });
  ```
- Each test resets state deterministically in `beforeEach` via ordered `prisma.*.deleteMany()` calls respecting foreign-key constraints, plus `resetAuthRateLimiters()` / `resetPublicRateLimiters()` / `clearPublicStatsCache()`.

**CI PostgreSQL (`.github/workflows/drivo-ci.yml`):**
- The `backend-ci` job provisions an ephemeral `postgres:16-alpine` service container on port `5432` with `POSTGRES_DB: drivo_db` and sets both `DATABASE_URL` and `TEST_DATABASE_URL` to `postgresql://drivo:drivo_dev_password@localhost:5432/drivo_db?schema=public`.
- Because GitHub Actions sets `CI=true`, the `DATABASE_URL.includes('test')` check is bypassed safely on the ephemeral CI database after `npx prisma migrate deploy` and `npm run prisma:seed` run.

## Test Structure & Patterns

**Backend Supertest Integration Pattern (`Drivo/backend/tests/owner-approval.test.ts`):**
```typescript
describe('Owner Business Approval Flow', () => {
  const app = createApp();

  beforeAll(async () => {
    if (!env.DATABASE_URL.includes('test') && process.env.CI !== 'true') {
      throw new Error(`Refusing destructive cleanup on non-test DB: ${env.DATABASE_URL}`);
    }
    await prisma.$connect();
  });

  beforeEach(async () => {
    vi.clearAllMocks();
    resetAuthRateLimiters();
    await prisma.notification.deleteMany();
    await prisma.ownerReviewEvent.deleteMany();
    await prisma.ownerBusiness.deleteMany();
    // ... remaining dependent tables in FK order
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });
});
```

**Frontend Unit Pattern (`Drivo/frontend/tests/motion-tokens.unit.ts`, `Drivo/frontend/tests/motion-and-prahari.unit.ts`):**
- Uses `node:test` (`test(...)`) and `node:assert/strict` with zero external test runner dependencies.
- `motion-and-prahari.unit.ts` compiles target TypeScript modules (`src/lib/prahari/verify-state.ts`, `src/lib/motion/motion-pref.ts`) via `ts.transpileModule` and executes them in an isolated `vm.createContext` with mocked `document`, `window`, `location`, and `CustomEvent`.

**Frontend Playwright & Accessibility Pattern (`Drivo/frontend/tests/landing.spec.ts`):**
- Parameterizes core layout, sticky header, horizontal overflow (`scrollWidth > window.innerWidth`), and `@axe-core/playwright` (`serious` / `critical` violations === `[]`) checks across `desktop-1440` (`1440x900`) and `mobile-390` (`390x844`).
- Verifies motion contracts directly: `data-intro="done"`, `page.emulateMedia({ reducedMotion: 'reduce' })`, `drivo_motion=full` cookie reload override, `document.getAnimations()` infinite-iteration count `=== 0` on `/login`, CSS `--p` scroll progress without idle mutation, and console/page error assertions.

## Mocking

**Framework:** Vitest (`vi.hoisted`, `vi.mock`, `vi.spyOn`) on backend; Playwright `page.route` and `vm` global mocks on frontend.

**Backend Patterns:**
- **Prisma unit-mocking (non-DB suites):** `Drivo/backend/tests/health.test.ts` and `Drivo/backend/tests/media.test.ts` mock `../src/config/prisma` to test HTTP routing, middleware, and RBAC without database calls:
  ```typescript
  vi.mock('../src/config/prisma', () => ({
    prisma: {
      session: { findUnique: (...args: unknown[]) => mockFindSession(...args) },
      $queryRaw: vi.fn(),
      $disconnect: vi.fn(),
    },
    checkDatabaseConnection: vi.fn().mockResolvedValue({ status: 'connected', latencyMs: 1 }),
  }));
  ```
- **External service mocking:** `auth.flows.test.ts` and `owner-approval.test.ts` mock `../src/modules/mail/mail.service` via `vi.hoisted(...)` to assert email dispatch counts/arguments without SMTP calls. `media.test.ts` spies on `cloudinary.uploader.destroy` via `vi.spyOn`.
- **Frontend API mocking:** `landing.spec.ts` intercepts `**/api/v1/public/stats` with `page.route(...)` to test odometer animation targets, `500` error resilience, and mount-only fetch counts.

**What to Mock vs NOT Mock:**
- **Mock:** Outbound SMTP (`mail.service`), third-party media deletion (`cloudinary.uploader.destroy`), Stripe/payment gateways in unit tests, and external browser APIs in Node unit tests.
- **Do NOT Mock (use real `drivo_test_db`):** Auth sessions, refresh token rotation, CSRF checks, owner approval state transitions, optimistic locking (`version`), rate limiting, and future transactional booking locks (`SELECT ... FOR UPDATE`).

## Coverage & CI Gaps

**Coverage Tooling:**
- **Not configured:** Neither `Drivo/backend/package.json` nor `Drivo/frontend/package.json` defines a coverage script or `@vitest/coverage-v8` dependency; no coverage threshold is enforced in CI.

**CI Pipeline Gaps (`.github/workflows/drivo-ci.yml`):**
- `backend-ci` executes `format:check`, `typecheck`, `lint`, `npm test`, and `npm run build` against live PostgreSQL.
- `frontend-ci` executes only `typecheck`, `lint`, and `npm run build` — **neither** the `node --experimental-strip-types tests/*.unit.ts` unit checks **nor** `npx playwright test` run in GitHub Actions yet.
- Pre-commit hooks (Husky + lint-staged mentioned in `Drivo/docs/development-plan.md`) are not installed.

## Test Coverage Gaps for Upcoming Modules

Based on `Drivo/docs/development-plan.md` and unimplemented models in `Drivo/backend/prisma/schema.prisma`:

- **KYC Document Upload & Review Queue (`CustomerProfile`):**
  - What's untested: Driver's license Cloudinary upload linkage, status transitions (`PENDING` / `APPROVED` / `REJECTED`), and blocking pickup transitions for unverified customers.
  - Priority: **High** (security & compliance gate).
- **Branches, Vehicle Categories & Fleet CRUD (`Branch`, `VehicleCategory`, `Vehicle`, `VehicleImage`):**
  - What's untested: Branch/category/vehicle endpoints, owner-scoped fleet isolation via `requireApprovedOwner` (`403 OWNER_NOT_APPROVED`), multi-image ordering, and soft-retire rules.
  - Priority: **High** (Month 1 core domain).
- **Public Fleet Discovery & Availability Queries:**
  - What's untested: Date-range availability filtering excluding `MAINTENANCE`/`RETIRED` vehicles, overlapping `CONFIRMED`/`ACTIVE` bookings, unexpired `PENDING_PAYMENT` holds (`expires_at > NOW()`), and overlapping `MaintenanceLog` windows.
  - Priority: **High**.
- **Pricing Engine, Add-Ons & Promo Codes (`Addon`, `PromoCode`):**
  - What's untested: Deterministic quote calculation (base rate x duration, partial-day rounding, add-ons, promo percentage/flat caps, expiration, usage limits, taxes, security deposit).
  - Priority: **High** (financial accuracy).
- **Concurrency-Safe Booking Engine (`Booking`, `BookingAddon`):**
  - What's untested: Concurrent `Promise.all` Supertest race-condition tests verifying `prisma.$transaction` + `SELECT ... FOR UPDATE` prevents double-bookings, `PENDING_PAYMENT` hold expiration cleanup, and conflict-checked booking extensions.
  - Priority: **Critical**.
- **Stripe Payments, Webhooks & Refunds (`Payment`):**
  - What's untested: Stripe webhook signature verification, idempotent `checkout.session.completed` (`PENDING_PAYMENT` -> `CONFIRMED`) and `charge.refunded` transitions, and admin refund flows.
  - Priority: **Critical**.
- **Pickup/Return Inspections, Maintenance, Reviews & Analytics (`Inspection`, `MaintenanceLog`, `Review`, `AuditLog`):**
  - What's untested: `PICKUP` inspection gate for `ACTIVE` transition, `RETURN` inspection + late/fuel/damage fee settlement for `COMPLETED`, maintenance window blocking, verified-booking reviews, admin analytics aggregations, and `audit_logs` mutation coverage.
  - Priority: **Medium–High**.
- **Authenticated Frontend E2E Journeys:**
  - What's untested: Playwright coverage only covers `/`, `/cars`, `/login`, and `/signup` (`Drivo/frontend/tests/landing.spec.ts`); no E2E tests exist yet for `/owner/pending`, `/owner/rejected`, `/owner`, `/admin/owners/[id]`, `/admin/notifications`, `/account/security`, or future booking/checkout/inspection journeys.
  - Priority: **Medium–High**.

---

*Testing analysis: 2026-12-16*
