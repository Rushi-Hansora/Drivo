# Codebase Concerns

**Analysis Date:** 2026-12-16

## Implemented vs. Unimplemented Roadmap & Schema Coverage

The PostgreSQL schema (`Drivo/backend/prisma/schema.prisma`) models the full 12-week platform, while the implemented backend (`Drivo/backend/src/modules/`) and frontend (`Drivo/frontend/src/app/`) currently cover only Weeks 1–2 plus the Owner onboarding/approval workflow and public stats.

| Schema Model (`Drivo/backend/prisma/schema.prisma`) | Backend Module Status | Frontend UI Status | Notes / Gap |
| :--- | :--- | :--- | :--- |
| `User`, `Session`, `RefreshToken`, `VerificationToken`, `SecurityEvent` | Implemented (`Drivo/backend/src/modules/auth/`) | Implemented (`(auth)/*`, `/account/security`) | Missing `/accept-invite` frontend route for `STAFF_INVITE` emails |
| `OwnerBusiness`, `OwnerReviewEvent`, `Notification` | Implemented (`owner/`, `admin/`) | Implemented (`/owner*`, `/admin/owners*`, `/admin/notifications`) | Complete approval state machine (`PENDING`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`) |
| `CustomerProfile` | **Not implemented** | **Not implemented** | No `/users/profile`, `/users/kyc`, or KYC review queue; Cloudinary `KYC_DOCUMENT` sign-upload only |
| `Branch` | Counted only in `public/public.service.ts` | **Not implemented** | Seeded in `Drivo/backend/prisma/seed.ts`; no `branches` CRUD module or UI |
| `VehicleCategory`, `Vehicle`, `VehicleImage` | Counted only in `public/public.service.ts` | Sample preview only (`/cars`, `PopularCars.tsx`) | Seeded in `seed.ts`; no `vehicles` CRUD, availability filter, or Owner fleet UI |
| `Addon`, `PromoCode` | **Not implemented** | **Not implemented** | No `pricing` module, quote calculator, or Admin CRUD |
| `Booking`, `BookingAddon` | Counted (`COMPLETED`) in `public/public.service.ts` | Sample metrics only (`/customer`); unmounted `HoldCountdown.tsx` | No `bookings` module (`quote`, `SELECT ... FOR UPDATE` hold, `cancel`, `extend`, hold expiry) |
| `Payment` | **Not implemented** | **Not implemented** | No `payments` module, Stripe SDK, checkout session, webhook, refund, or invoice |
| `Inspection` | **Not implemented** | **Not implemented** | No `inspections` module (pickup/return checklists, odometer/fuel/damage fees) |
| `MaintenanceLog` | **Not implemented** | **Not implemented** | No `maintenance` module or availability blocking |
| `Review` | **Not implemented** | Sample ratings only in `content.ts` | No `reviews` module |
| `AuditLog` | **Not implemented** | **Not implemented** | Admin/Owner actions log to `SecurityEvent` and `OwnerReviewEvent`; `audit_logs` has zero writers/readers |

## Tech Debt

**Missing Owner-to-Fleet Relational Ownership in Schema:**
- Issue: `OwnerBusiness` (`Drivo/backend/prisma/schema.prisma`) has no foreign-key relationship to `Branch` or `Vehicle` (lines 285–354, 554–577). Additionally, `Vehicle` links only to `Branch` and `VehicleCategory`.
- Files: `Drivo/backend/prisma/schema.prisma`, `Drivo/docs/project-requirements.md`
- Impact: Upcoming Week 3–4 Owner fleet management (`requireApprovedOwner` in `Drivo/backend/src/modules/auth/auth.middleware.ts`) cannot isolate vehicles, branches, inspections, or revenue analytics per approved Owner without a schema migration.
- Fix approach: Add `ownerBusinessId` (or `ownerId`) FK to `Branch` and/or `Vehicle` with proper indexes and cascade/restrict rules before implementing `branches` and `vehicles` modules.

**Legacy `STAFF` Role Remnants vs. `OWNER` Model:**
- Issue: The platform pivoted from a single-fleet `STAFF` model (`Drivo/docs/development-plan.md`) to a multi-partner `OWNER` + `ADMIN` model (`Drivo/docs/project-requirements.md`), leaving `STAFF` code paths active across backend and frontend.
- Files: `Drivo/backend/prisma/schema.prisma` (line 13), `Drivo/backend/src/modules/admin/admin.routes.ts` (lines 32–37), `Drivo/backend/src/modules/admin/admin.service.ts` (lines 23–95), `Drivo/backend/src/modules/auth/auth.service.ts` (lines 453–530, 679, 704), `Drivo/backend/src/modules/mail/mail.service.ts` (lines 201–219), `Drivo/backend/src/modules/media/media.service.ts` (lines 24, 28, 32, 122), `Drivo/frontend/src/lib/auth/types.ts` (line 1), `Drivo/frontend/src/app/(customer)/account/security/page.tsx` (line 279).
- Impact: `ADMIN` can still invite `STAFF` users and `media.service.ts` authorizes `STAFF` instead of `OWNER`, splitting RBAC semantics between old and new specs.
- Fix approach: Decide whether `STAFF` remains a branch-operator sub-role under `OWNER`/`ADMIN` or is retired; if retained, scope `STAFF` to branches and build UI; if retired, deprecate `/admin/staff/invite` and migrate permissions to `OWNER`.

**Cloudinary Media Role Mismatch for `OWNER`:**
- Issue: `PURPOSE_POLICIES` and `canDeleteAsset` in `Drivo/backend/src/modules/media/media.service.ts` (lines 18–35, 107–127) allow `VEHICLE_IMAGE` only for `['ADMIN']`, `INSPECTION_PHOTO` for `['STAFF', 'ADMIN']`, and `AVATAR` for `['CUSTOMER', 'STAFF', 'ADMIN']`—completely excluding `'OWNER'`.
- Files: `Drivo/backend/src/modules/media/media.service.ts`, `Drivo/backend/tests/media.test.ts`
- Impact: Approved Owners cannot request signed Cloudinary upload URLs for vehicle images, inspection photos, or avatars (403 `FORBIDDEN`).
- Fix approach: Grant `OWNER` access (gated by `requireApprovedOwner` for `VEHICLE_IMAGE` and `INSPECTION_PHOTO`) and scope `canDeleteAsset` to assets owned by the user's business.

**Dummy Car Assets, Hardcoded Sample Data & Currency/Locale Mismatch:**
- Issue: Public showcase pages and the customer dashboard display static sample cars and dummy metrics instead of API-backed inventory, with conflicting locales/currencies across files.
- Files: `Drivo/frontend/src/lib/content.ts` (lines 87–196: Indian cities + INR `₹1,299–₹3,199/day` + `/images/cars/*.svg` & `sedan.jpg`), `Drivo/frontend/src/app/(public)/cars/page.tsx` (lines 59–289), `Drivo/frontend/src/components/landing/PopularCars.tsx` (lines 105–112), `Drivo/frontend/src/app/(public)/page.tsx` (line 24 renders `<PopularCars />` with no props), `Drivo/frontend/src/app/(customer)/customer/page.tsx` (lines 33–112: US-style `$45.00`, `$68 / day`, `#DRV-2041`), `Drivo/backend/prisma/seed.ts` (Austin, TX branches and `$39–$95` rates), `Drivo/backend/prisma/schema.prisma` (line 461: `Payment.currency` defaults to `"USD"`).
- Impact: Clicking "Reserve dates" on `/cars` redirects to `/signup` instead of a vehicle detail/quote page; currency (`INR` vs `USD`) and seed geography (Austin vs Gujarat/India) are inconsistent.
- Fix approach: Standardize platform currency/locale configuration across `schema.prisma`, `seed.ts`, and UI formatters, and wire `PopularCars`, `/cars`, and `/customer` to real `vehicles` and `bookings` APIs once built.

**Monorepo vs. Git Root & Tracked Build Artifacts:**
- Issue: Git root is `d:\sem 8 project\` (containing `.git/`, `.github/`, `.planning/`, proposal `.docx`/`.pdf`), while the app lives in `d:\sem 8 project\Drivo\`. There is no root `.gitignore` (`Drivo/.gitignore` only covers `Drivo/`), and Playwright/TypeScript build outputs (`Drivo/frontend/test-results/.last-run.json`, `error-context.md`, `Drivo/frontend/tsconfig.tsbuildinfo`) are already tracked in git despite being listed in `Drivo/.gitignore` (lines 19–21).
- Files: `Drivo/.gitignore`, `.github/workflows/drivo-ci.yml`
- Impact: Running Playwright or `tsc` dirties `git status` on tracked artifacts; root-level temporary/OS files are unignored.
- Fix approach: Untrack `test-results/` and `tsconfig.tsbuildinfo` via `git rm --cached`, and ensure `.gitignore` rules apply from repo root (`d:\sem 8 project\.gitignore`).

**Dependency & Version Skew:**
- Issue: `Drivo/backend/package.json` uses `zod` `^3.24.2`, whereas `Drivo/frontend/package.json` uses `zod` `^4.6.7`. `stripe` is not yet installed in `Drivo/backend/package.json`.
- Files: `Drivo/backend/package.json`, `Drivo/frontend/package.json`
- Impact: Shared Zod idioms/schemas between frontend and backend cannot be copy-pasted directly due to Zod v3 vs v4 API differences.

## Known Bugs

**`STAFF` Login Redirects to `/unauthorized`:**
- Symptoms: Any `STAFF` user authenticating on the frontend is redirected to `/customer` and immediately rejected by `RoleGuard` to `/unauthorized`.
- Files: `Drivo/frontend/src/lib/auth/redirect.ts` (lines 3–13, 18–29), `Drivo/frontend/src/app/(customer)/customer/page.tsx` (line 255)
- Trigger: Logging in or accepting an invite as `STAFF`, which hits `getDefaultDashboardForRole('STAFF')` falling through to `default: return '/customer'`.
- Workaround: None; `/staff` dashboard route does not exist.

**Broken `/accept-invite` Link in Staff Invite Emails:**
- Symptoms: Clicking "Accept Staff Invite" in the invitation email lands on a Next.js 404 page.
- Files: `Drivo/backend/src/modules/mail/mail.service.ts` (line 206), `Drivo/frontend/src/app/(auth)/` (no `accept-invite/page.tsx` exists)
- Trigger: Admin invokes `POST /api/v1/admin/staff/invite` and recipient opens `${FRONTEND_URL}/accept-invite#token=...`.
- Workaround: Call `POST /api/v1/auth/accept-invite` directly via API client.

**Admin User Status Management Requires Raw UUIDs:**
- Symptoms: Admins cannot browse or search users to suspend/reactivate; `AdminDashboardPage` has a raw `User ID (UUID)` text input.
- Files: `Drivo/frontend/src/app/(admin)/admin/page.tsx` (lines 264–310), `Drivo/backend/src/modules/admin/admin.routes.ts`
- Trigger: Attempting to suspend a customer or owner without querying PostgreSQL directly for their UUID.
- Workaround: Copy UUID from an owner application detail URL or database.

## Security Considerations

**KYC Driver's License Uploads Stored as Public Cloudinary Assets:**
- Risk: `createSignedUpload` in `Drivo/backend/src/modules/media/media.service.ts` (lines 85–104) signs `folder`, `public_id`, `allowed_formats`, and `timestamp` using the default public `image/upload` endpoint without `type: 'authenticated'` or `access_mode: 'authenticated'`. Uploaded `KYC_DOCUMENT` images (`CustomerProfile.licenseFrontUrl` / `licenseBackUrl`) receive permanent public `res.cloudinary.com` URLs, exposing sensitive PII/IDs to anyone with the URL.
- Files: `Drivo/backend/src/modules/media/media.service.ts`, `Drivo/frontend/src/lib/media/cloudinary.ts`
- Current mitigation: Folders are namespaced by `userId` with random UUID `publicId`, and `sign-upload` checks role (`CUSTOMER`, `STAFF`, `ADMIN`).
- Recommendations: Use `type: 'authenticated'` for `KYC_DOCUMENT` uploads, return short-lived signed delivery URLs only to the owning customer and authorized reviewers (`ADMIN` / `OWNER` with active booking), and include `max_file_size` / upload preset enforcement in signed params (currently 5 MB is only checked client-side and in JSON metadata before upload, not enforced by Cloudinary signature).

**Stripe Webhook Raw-Body Middleware Ordering & Idempotency (Upcoming Week 7):**
- Risk: `Drivo/backend/src/app.ts` (line 43) mounts `express.json({ limit: '1mb' })` globally before downstream routers (`admin`, `owner`, `media`). If `/api/v1/payments/webhook` is mounted after `express.json()`, `stripe.webhooks.constructEvent()` will fail signature verification because `req.body` is already parsed. Additionally, duplicate Stripe webhook deliveries (`checkout.session.completed`, `charge.refunded`) can double-confirm bookings, double-increment `PromoCode.currentUses`, or duplicate `Payment` rows if not idempotent.
- Files: `Drivo/backend/src/app.ts`, `Drivo/backend/prisma/schema.prisma` (lines 456–476)
- Current mitigation: `Payment.providerPaymentId` is `@unique` in `schema.prisma`, preventing duplicate rows for the same Stripe PaymentIntent/Charge ID.
- Recommendations: Mount `/api/v1/payments/webhook` *before* `express.json()` using `express.raw({ type: 'application/json' })`; store processed Stripe `event.id` values (or perform conditional `updateMany` where `status: 'PENDING_PAYMENT'`) inside a single `$transaction`.

**Fire-and-Forget Email Delivery & No Provider Fallback:**
- Risk: `sendMail` (`Drivo/backend/src/modules/mail/mail.service.ts`, lines 95–117) catches all SMTP errors and logs them without throwing, and every caller (`auth.service.ts`, `admin.service.ts`, `owner.service.ts`) invokes email functions with `void send...()`. There is no API-based fallback (e.g., Resend) or retry outbox when SMTP (`SMTP_HOST` defaults to `localhost:1025`) is unreachable or rate-limited.
- Files: `Drivo/backend/src/modules/mail/mail.service.ts`, `Drivo/backend/src/config/env.ts` (lines 40–45)
- Current mitigation: `verifyMailTransport()` logs a startup warning in `Drivo/backend/src/server.ts` (line 20).
- Recommendations: Add an email outbox/retry queue or Resend HTTP transport fallback for production, and monitor delivery failures via structured logs/metrics.

**Unauthenticated `/metrics` When `METRICS_TOKEN` Is Unset:**
- Risk: `Drivo/backend/src/modules/metrics/metrics.routes.ts` (lines 12–17) skips Bearer token verification whenever `env.METRICS_TOKEN` is empty (its default in `env.ts` line 51), exposing Prometheus metrics publicly if deployed without setting `METRICS_TOKEN`.
- Files: `Drivo/backend/src/modules/metrics/metrics.routes.ts`, `Drivo/backend/src/config/env.ts`
- Current mitigation: Optional Bearer check when `METRICS_TOKEN` is configured.
- Recommendations: Require `METRICS_TOKEN` in `NODE_ENV === 'production'` via `envSchema.superRefine` in `env.ts`.

**Frontend Production CSP Restrictions & Missing Stripe Origins:**
- Risk: `Drivo/frontend/next.config.ts` (lines 9–19) includes `'unsafe-inline'` in `script-src` and `style-src` and broad `img-src 'self' data: blob: https:`. `connect-src` only allows `'self' https://api.cloudinary.com https://res.cloudinary.com`, which will block client-side Stripe API calls when Stripe Checkout/Elements is added.
- Files: `Drivo/frontend/next.config.ts`
- Recommendations: Tighten `img-src` to explicit hosts (`'self' data: blob: https://res.cloudinary.com`) and add Stripe domains (`https://api.stripe.com`, `https://checkout.stripe.com`) to `connect-src` / `frame-src` when implementing payments.

## Performance & Concurrency Concerns

**Transactional Booking Row-Locking (`SELECT ... FOR UPDATE`) & Hold Expiry (Upcoming Week 6):**
- Problem: Prisma does not provide a typed API for `SELECT ... FOR UPDATE`, and `Booking` overlap checks without a row lock on the target `Vehicle` are vulnerable to race conditions under concurrent requests. Moreover, `PENDING_PAYMENT` holds (`Booking.expiresAt`) will block inventory unless availability queries filter `expiresAt > now()` and expired holds are cleaned up.
- Files: `Drivo/backend/prisma/schema.prisma` (lines 402–439, 500–519), `Drivo/backend/scripts/auth-cleanup.ts`
- Cause: Concurrent transactions reading overlapping dates simultaneously before either inserts a `Booking`.
- Improvement path: Inside `prisma.$transaction`, execute `await tx.$queryRaw\`SELECT id FROM vehicles WHERE id = ${vehicleId}::uuid FOR UPDATE\`` (and reject `MAINTENANCE`/`RETIRED`), then check `bookings` (`CONFIRMED`, `ACTIVE`, or unexpired `PENDING_PAYMENT`) and `maintenance_logs` (`SCHEDULED`, `IN_PROGRESS`), and add a scheduled cleanup job (alongside `auth-cleanup.ts`) to transition expired `PENDING_PAYMENT` holds to `CANCELLED`.

**Single-Instance In-Memory Rate Limiters & Stats Cache:**
- Problem: Auth rate limiters (`Drivo/backend/src/modules/auth/rate-limiters.ts`, lines 5–12) store counters in `express-rate-limit` `MemoryStore`s, and `getPublicStats` (`Drivo/backend/src/modules/public/public.service.ts`, lines 12–35) caches stats in a module-level `let cachedStats` variable. Note also there is no global/API-wide rate limiter yet outside `/api/v1/auth/*` (`app.ts` does not apply rate limiting to `/public`, `/admin`, `/owner`, or `/media`).
- Files: `Drivo/backend/src/modules/auth/rate-limiters.ts`, `Drivo/backend/src/modules/public/public.service.ts`, `Drivo/backend/src/app.ts`
- Cause: Process-local state resets on container restarts/cold starts (e.g., Render free tier) and does not synchronize across multiple instances.
- Improvement path: Add route-level rate limiting on `/api/v1/media/sign-upload` and upcoming `/bookings` / `/payments` endpoints; back stores and stats caching with Redis (e.g., Upstash) before multi-instance horizontal scaling.

## Fragile Areas

**Auth Middleware Performs a Live DB Query on Every Authenticated Request:**
- Files: `Drivo/backend/src/modules/auth/auth.middleware.ts` (lines 35–58)
- Why fragile: `requireAuth` queries `prisma.session.findUnique` + `user` join on every request, creating DB read pressure as traffic scales (acceptable at current scale for instant revocation, but sensitive to DB latency).
- Safe modification: Keep the DB check until Redis session-revocation caching is introduced; ensure `sessions(user_id)` and `sessions(id)` remain indexed.

**Owner Approval Acknowledgment State Stored Only in Browser `localStorage`:**
- Files: `Drivo/frontend/src/app/(owner)/owner/page.tsx` (lines 33, 80–83, 145–150)
- Why fragile: First-approval modal dismissal (`drivo_owner_approved_ack_<id>`) is per-browser `localStorage`, so clearing storage or signing in on another device re-displays the non-dismissible approval celebration modal.
- Safe modification: Persist `approvedAcknowledgedAt` on `OwnerBusiness` if cross-device dismissal is desired.

**Unwired Frontend Primitives (`HoldCountdown`, `Prahari`):**
- Files: `Drivo/frontend/src/components/booking/HoldCountdown.tsx`, `Drivo/frontend/src/lib/prahari/verify-state.ts`, `Drivo/frontend/src/app/dev/motion/MotionLabClient.tsx`
- Why fragile: Both components are built and unit-tested (`Drivo/frontend/tests/motion-and-prahari.unit.ts`), but have no backing backend endpoints yet (`HoldCountdown` has no `/bookings` API; `Prahari` is gated behind `NEXT_PUBLIC_FEATURE_PRAHARI=false` in `Drivo/frontend/.env.example` with no AI verification backend).
- Safe modification: Keep `HoldCountdown` server-skew sync contract (`expiresAt`, `serverNow`) intact when wiring Week 6 checkout.

## CI, Environment & Testing Gaps

**Backend Tests Mock Prisma Instead of Testing Against PostgreSQL:**
- What's not tested: `Drivo/backend/tests/*.test.ts` (`auth.core.test.ts`, `auth.flows.test.ts`, `health.test.ts`, `media.test.ts`, `owner-approval.test.ts`, `public-stats.test.ts`) mock `../src/config/prisma` via `vi.mock`, even though `.github/workflows/drivo-ci.yml` (lines 27–50) provisions a `postgres:16-alpine` service container and sets `TEST_DATABASE_URL`. SQL constraints, migrations, `SELECT ... FOR UPDATE` locking, and transaction isolation are unverified by tests.
- Files: `Drivo/backend/tests/health.test.ts`, `Drivo/backend/tests/media.test.ts`, `.github/workflows/drivo-ci.yml`
- Risk: Double-booking race conditions, Prisma query mismatches, or constraint violations will pass CI and fail at runtime.
- Priority: High (required before Week 6 booking engine).

**Frontend Tests Excluded from CI & Default Port 3001 Collision:**
- What's not tested: `Drivo/frontend/package.json` has no `test` script; `.github/workflows/drivo-ci.yml` (`frontend-ci`, lines 92–124) runs `typecheck`, `lint`, and `build` only—skipping `Drivo/frontend/tests/landing.spec.ts` (Playwright) and `motion-and-prahari.unit.ts` / `motion-tokens.unit.ts`. Additionally, `Drivo/frontend/playwright.config.ts` (line 9) defaults `baseURL` to `http://127.0.0.1:3001`, which conflicts with Grafana (`ports: "3001:3000"`) in `Drivo/infrastructure/docker-compose.yml` (line 102), and `Drivo/backend/.env.example` uses Postgres port `5433` while `.github/workflows/drivo-ci.yml` uses `5432`.
- Files: `Drivo/frontend/package.json`, `Drivo/frontend/playwright.config.ts`, `Drivo/infrastructure/docker-compose.yml`, `.github/workflows/drivo-ci.yml`
- Risk: Frontend regressions, accessibility violations (`@axe-core/playwright`), and motion/state regressions go undetected in PR checks; local E2E runs fail if observability stack is up.
- Priority: Medium.

**Missing Unit/Integration Tests for Upcoming Core Domains:**
- What's not tested: Pricing/quote calculator, promo validation, booking state machine, Stripe webhook idempotency, inspection fee calculation, maintenance blocking, and KYC upload/review flows (all unimplemented).
- Files: `Drivo/docs/development-plan.md` (Week 11)
- Risk: Financial calculation bugs, double-bookings, or missed webhook confirmations.
- Priority: High (implement alongside Weeks 5–8 modules).

---

*Concerns audit: 2026-12-16*
