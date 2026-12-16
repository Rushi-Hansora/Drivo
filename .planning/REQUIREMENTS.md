# Requirements: Drivo (`v1.0 MVP`)

**Defined:** 2026-12-16
**Sources:** `Drivo/docs/project-requirements.md`, `Drivo/docs/development-plan.md`, `Drivo/docs/implementation-specification.md`, `.planning/codebase/CONCERNS.md`

---

## Completed Foundation Requirements (Already Built & Verified)

### Infrastructure, Observability & Auth Baseline
- [x] **BASE-01**: PostgreSQL 16 Docker Compose environment, Prisma schema/migrations, idempotent seed script, health probes (`/api/v1/health/{,live,ready}`), Pino logging, Zod validation, and `AppError` handler.
- [x] **BASE-02**: CI/CD pipeline (`.github/workflows/drivo-ci.yml`), Dockerfiles, OpenTelemetry tracing, Prometheus `/metrics`, and Grafana Loki/Tempo dashboard stack.
- [x] **AUTH-01**: Customer & Owner registration, Argon2id password hashing, JWT access token + rotated HTTP-only `drivo_rt` refresh cookie with CSRF protection and reuse detection.
- [x] **AUTH-02**: Email verification, forgot/reset password, authenticated change password, active session listing/revocation, and role guards (`CUSTOMER`, `OWNER`, `ADMIN`).
- [x] **OWNR-01**: Owner business onboarding (`OwnerBusiness` state machine: `PENDING` -> `CHANGES_REQUESTED` / `APPROVED` / `REJECTED`), non-closable `/owner/pending` approval gate, Admin review queue & optimistic version locking, email alerts, and in-app Admin notifications.
- [x] **LAND-01**: Public landing showcase (`/`), `/cars` preview, live `/api/v1/public/stats` API, Manrope 4-color system, scoped `LazyMotion strict` product motion tokens, and `/dev/motion` Motion Lab (`MOTION_LAB=1` gated).

---

## Active v1 Requirements (Remaining Implementation Scope)

### Schema Alignment, Security Hardening & KYC (Phase 05)
- [ ] **SCHEMA-01**: Add relational ownership linking `OwnerBusiness` to `Branch` and/or `Vehicle` in `Drivo/backend/prisma/schema.prisma` via forward Prisma migration so fleet and bookings isolate cleanly per approved Owner.
- [ ] **SCHEMA-02**: Standardize platform currency and locale defaults (`INR` vs `USD`, city/branch seed conventions) across Prisma schema, `seed.ts`, and frontend formatters (`Price`, dashboards).
- [ ] **RBAC-01**: Reconcile legacy `STAFF` references vs `OWNER` role (`media.service.ts` policies for `OWNER` uploads/deletions, `STAFF` redirect/invite handling or clean deprecation, and Admin user browse/search UI without raw UUID copy-paste).
- [ ] **KYC-01**: Customers can upload driver's license front/back images via private/authenticated Cloudinary signed uploads (`type: 'authenticated'` + short-lived signed delivery URLs, enforced server-side file limits) and submit/update `CustomerProfile` (`POST /api/v1/users/kyc`, `GET/PATCH /api/v1/users/profile`).
- [ ] **KYC-02**: Authorized reviewers (`ADMIN` / approved `OWNER`) can view pending Customer KYC queue and approve or reject licenses with reason + audit trail.

### Branch, Category & Fleet Management (Phase 06)
- [ ] **FLEET-01**: Public/authenticated listing and Admin/Owner CRUD for Branches (`GET/POST/PATCH /api/v1/branches`) scoped cleanly to `OwnerBusiness` (and `ADMIN` oversight).
- [ ] **FLEET-02**: Vehicle Category listing and Admin CRUD (`GET/POST/PATCH /api/v1/categories`) managing base daily rates and security deposits.
- [ ] **FLEET-03**: Vehicle CRUD (`POST/PATCH/DELETE /api/v1/vehicles`) with multi-image Cloudinary gallery (`VehicleImage` ordering + primary toggle), features JSONB, status transitions, and soft-retire (`RETIRED`).
- [ ] **FLEET-04**: Owner (`(owner)/owner/*`) and Admin (`(admin)/admin/*`) UI pages for managing branches, categories, and vehicle inventory.

### Public Discovery, Availability & Detail View (Phase 07)
- [ ] **DISC-01**: Real-time availability query (`GET /api/v1/vehicles` and `GET /api/v1/vehicles/:id/availability`) filtering out `MAINTENANCE`/`RETIRED` vehicles, overlapping `CONFIRMED`/`ACTIVE` bookings, unexpired `PENDING_PAYMENT` holds (`expiresAt > NOW()`), and overlapping `MaintenanceLog` windows.
- [ ] **DISC-02**: Wire `/cars` and landing `PopularCars` / `SearchCard` to live backend `/api/v1/vehicles` & `/api/v1/branches` endpoints with branch, date range, category, transmission, fuel, and price filters.
- [ ] **DISC-03**: Vehicle Detail page (`/cars/[id]`) displaying gallery, specs, branch hours, blocked availability dates, reviews, and live quote preview.

### Pricing, Add-Ons & Promo Codes (Phase 08)
- [ ] **PRICE-01**: Add-Ons listing (`GET /api/v1/addons`) and Admin CRUD (`POST/PATCH /api/v1/addons/:id`).
- [ ] **PRICE-02**: Promo Code management (`GET/POST/PATCH /api/v1/admin/promo-codes`) and quote validation endpoint (`POST /api/v1/promo-codes/validate`) checking validity dates, usage caps, and minimum booking spend.
- [ ] **PRICE-03**: Deterministic Quote Calculator service (`POST /api/v1/bookings/quote`) calculating `base_amount + addons_amount - discount_amount + tax_amount` (+ `deposit_amount`) with unit tests covering partial days, expired promos, and usage caps.
- [ ] **PRICE-04**: Live itemized quote estimator integrated into Vehicle Detail and checkout drawer/page.

### Concurrency-Safe Booking Engine & Customer Portal (Phase 09)
- [ ] **BOOK-01**: Transactional reservation creation (`POST /api/v1/bookings`) using `prisma.$transaction` + `SELECT ... FOR UPDATE` on target vehicle to prevent concurrent double-bookings, creating `PENDING_PAYMENT` holds with 15-minute `expiresAt`.
- [ ] **BOOK-02**: Expired `PENDING_PAYMENT` hold cleanup job/worker + automated hold exclusion so abandoned checkouts release vehicles automatically.
- [ ] **BOOK-03**: Customer self-service booking list/detail, cancellation (`POST /api/v1/bookings/:id/cancel`), and conflict-checked extension (`POST /api/v1/bookings/:id/extend`) under `(customer)/customer/*` (mounting `HoldCountdown`).

### Stripe Payments, Webhooks & Invoicing (Phase 10)
- [ ] **PAY-01**: Mount `POST /api/v1/payments/webhook` with raw-body parsing BEFORE `express.json()` in `Drivo/backend/src/app.ts` and verify Stripe signatures via `stripe.webhooks.constructEvent()`.
- [ ] **PAY-02**: Stripe Checkout Session creation (`POST /api/v1/payments/checkout-session`) in Test Mode for `PENDING_PAYMENT` bookings.
- [ ] **PAY-03**: Idempotent Stripe webhook state machine (`checkout.session.completed` -> `CONFIRMED` + `Payment` ledger + promo increment; `charge.refunded` -> refund ledger) safe against duplicate deliveries.
- [ ] **PAY-04**: Admin refund endpoint (`POST /api/v1/payments/:id/refund`) and itemized printable/PDF booking invoice (`GET /api/v1/bookings/:id/invoice`).

### Pickup/Return Inspections, Maintenance, Reviews & Lifecycle Emails (Phase 11)
- [ ] **OPS-01**: Owner/Admin daily operations dashboard showing scheduled pickups, active rentals, and expected returns.
- [ ] **OPS-02**: Pickup inspection (`POST /api/v1/bookings/:id/inspections/pickup`) verifying `APPROVED` Customer KYC, logging odometer/fuel/condition/photos, and transitioning booking to `ACTIVE` and vehicle to `RENTED`.
- [ ] **OPS-03**: Return inspection (`POST /api/v1/bookings/:id/inspections/return`) logging return odometer/fuel/damage, calculating late/damage fees and deposit settlement, and transitioning booking to `COMPLETED` and vehicle to `AVAILABLE` or `MAINTENANCE`.
- [ ] **OPS-04**: Maintenance Log CRUD & scheduling (`GET/POST/PATCH /api/v1/maintenance`) automatically blocking vehicle availability during active maintenance windows.
- [ ] **OPS-05**: Verified Customer reviews & ratings (`POST /api/v1/bookings/:id/review`, `GET /api/v1/vehicles/:id/reviews`) for `COMPLETED` bookings and transactional emails (booking confirmation, KYC update, pickup reminder, return receipt).

### Analytics, Audit Logs, Testing & Production Launch (Phase 12)
- [ ] **QUAL-01**: Wire `audit_logs` writers across critical Admin/Owner mutations (KYC review, refunds, user status, vehicle overrides, pricing/promo edits) and expose `GET /api/v1/admin/audit-logs`.
- [ ] **QUAL-02**: Admin Analytics endpoints (`GET /api/v1/admin/analytics/overview`, `/revenue`) and Owner/Admin dashboard charts (revenue, active rentals, fleet utilization %, top categories/branches).
- [ ] **QUAL-03**: Real PostgreSQL integration tests (specifically concurrent booking `SELECT ... FOR UPDATE` race tests against `drivo_test_db`), expand Playwright E2E coverage across `search -> quote -> book -> pay -> pickup -> return`, fix Playwright port (`3001` vs Grafana), clean up git-tracked `test-results/`/`tsconfig.tsbuildinfo`, and align `.github/workflows/drivo-ci.yml`.
- [ ] **QUAL-04**: Production deployment configuration (Vercel frontend, Render backend with `prisma migrate deploy`, Neon/Supabase PostgreSQL, Stripe webhook setup, Swagger/OpenAPI spec, and final `Drivo/docs/drivo-implementation-specification.pdf`).

---

## v2 / Future Scope

- Multi-branch one-way rental surcharge matrix and dynamic seasonal pricing rules.
- Upstash Redis distributed rate limiting and availability cache.
- Native mobile apps or automated damage AI photo comparison.

## Out of Scope

- Microservices decomposition (stays modular monolith per architecture decision).
- Real money live Stripe billing prior to university/demo production sign-off (Test Mode only).

---

## Traceability Matrix

| Requirement Range | Phase | Milestone Week | Status |
| :--- | :--- | :--- | :--- |
| `BASE-01..02`, `AUTH-01..02`, `OWNR-01`, `LAND-01` | Phases 01–04 | Weeks 1–2 + Landing | Complete |
| `SCHEMA-01..02`, `RBAC-01`, `KYC-01..02` | Phase 05 | Week 2 Completion | Pending |
| `FLEET-01..04` | Phase 06 | Week 3 | Pending |
| `DISC-01..03` | Phase 07 | Week 4 | Pending |
| `PRICE-01..04` | Phase 08 | Week 5 | Pending |
| `BOOK-01..03` | Phase 09 | Week 6 | Pending |
| `PAY-01..04` | Phase 10 | Week 7 | Pending |
| `OPS-01..05` | Phase 11 | Weeks 8–9 | Pending |
| `QUAL-01..04` | Phase 12 | Weeks 10–12 | Pending |
