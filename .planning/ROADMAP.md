# Roadmap: Drivo — Car Rental Management System

**Milestone:** `v1.0 MVP` (12-Week Delivery Plan)
**Created:** 2026-12-16
**Source:** Adapted from `Drivo/docs/development-plan.md`, `Drivo/docs/project-requirements.md`, and `.planning/codebase/`

---

## Milestone Baseline (Completed Before GSD Onboarding)

- [x] **Phase 01: Foundation, Database Schema, CI/CD & Observability** — `Drivo/` monorepo structure, Docker PostgreSQL 16 (`5433`), 22-model Prisma schema + seed, Express health probes, OpenTelemetry + Prometheus + Loki/Tempo stack, GitHub Actions CI, living spec PDF generator (`BASE-01`, `BASE-02`).
- [x] **Phase 02: JWT Authentication, RBAC, Mail & Security Controls** — Argon2id login/signup, HS256 JWT + rotated `drivo_rt` HTTP-only cookies with CSRF & reuse detection, email verification, password recovery, session management UI (`AUTH-01`, `AUTH-02`).
- [x] **Phase 03: Cloudinary Media Setup & Owner Approval Workflow** — Signed upload service (`/api/v1/media`), `OwnerBusiness` state machine (`PENDING`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`), non-closable `/owner/pending` dialog, Admin review queue & notifications (`OWNR-01`).
- [x] **Phase 04: Reference Landing, Live Stats & Scoped Motion System** — `/api/v1/public/stats`, 0-KB-motion-JS landing `/` & studio `/cars` showcase, Manrope 4-color palette, scoped `LazyMotion strict` tokens, `/dev/motion` lab (`MOTION_LAB=1` gated), Playwright & CodeRabbit hardening (`LAND-01`).

---

## Remaining Phases to Complete `v1.0 MVP`

### Phase 05: Schema Alignment, Authenticated KYC & Media RBAC Hardening
- **Goal:** Finish remaining Week 2 deliverables and unblock multi-owner fleet isolation and secure customer driver's license verification.
- **Depends on:** Phases 01–04
- **Requirements:** `SCHEMA-01`, `SCHEMA-02`, `RBAC-01`, `KYC-01`, `KYC-02`
- **Key Deliverables:**
  - Prisma migration linking `OwnerBusiness` to `Branch`/`Vehicle`, plus standardized currency/locale config (`INR` vs `USD`).
  - Reconcile legacy `STAFF` paths vs `OWNER` role (`media.service.ts` upload/delete RBAC, `/accept-invite` & login redirect cleanup, Admin user directory UI).
  - Private/authenticated Cloudinary KYC uploads (`type: 'authenticated'`, short-lived signed delivery URLs) + `CustomerProfile` endpoints & UI + Admin/Owner KYC verification queue.
- **Success Criteria:** Customers can upload license front/back privately and view status; Admin/Owner can approve/reject KYC; approved Owners can sign vehicle/inspection uploads and own scoped branches/vehicles.

### Phase 06: Branch, Category & Owner Fleet Management
- **Goal:** Enable approved Owners and Admins to manage rental branches, categories, and multi-image vehicle inventory (`Week 3`).
- **Depends on:** Phase 05
- **Requirements:** `FLEET-01`, `FLEET-02`, `FLEET-03`, `FLEET-04`
- **Key Deliverables:**
  - Backend `branches` and `vehicles` modules (`categories` CRUD, `vehicles` CRUD, `VehicleImage` gallery ordering, status management, soft-retire) gated by `requireApprovedOwner` / `ADMIN`.
  - Frontend workspaces under `(owner)/owner/*` and `(admin)/admin/*` with Cloudinary multi-image uploader.
- **Success Criteria:** Approved Owners manage only their own branches/vehicles (`403 OWNER_NOT_APPROVED` while pending); Admins oversee all fleet inventory.

### Phase 07: Public Fleet Discovery, Availability Queries & Locale Alignment
- **Goal:** Replace static sample car catalogs with real database-backed vehicle search, overlap availability checks, and vehicle detail views (`Week 4`).
- **Depends on:** Phase 06
- **Requirements:** `DISC-01`, `DISC-02`, `DISC-03`
- **Key Deliverables:**
  - Real-time availability filtering (`GET /api/v1/vehicles`, `GET /api/v1/vehicles/:id/availability`) excluding blocked statuses, active/confirmed bookings, unexpired pending holds, and maintenance logs.
  - Wire `/` `PopularCars`, `/cars` filters, and new `/cars/[id]` Vehicle Detail page to live backend APIs.
- **Success Criteria:** Searching dates on `/` or `/cars` accurately hides unavailable vehicles and links to live vehicle detail pages.

### Phase 08: Pricing Engine, Add-Ons & Promo Codes
- **Goal:** Build deterministic, unit-tested pricing quotes supporting optional add-ons, taxes, deposits, and validated promo codes (`Week 5`).
- **Depends on:** Phase 07
- **Requirements:** `PRICE-01`, `PRICE-02`, `PRICE-03`, `PRICE-04`
- **Key Deliverables:**
  - Backend `pricing` module (`addons` CRUD, `promo-codes` CRUD & `/validate`, deterministic quote calculator + edge-case unit tests).
  - Itemized quote breakdown integrated into Vehicle Detail `/cars/[id]` and checkout UI using `Price` component.
- **Success Criteria:** Quotes match deterministic math across multi-day/partial-day rentals, valid/expired/capped promo codes, and add-ons.

### Phase 09: Concurrency-Safe Booking Engine & Customer Bookings
- **Goal:** Guarantee zero double-bookings under concurrent requests and build customer booking management (`Week 6`).
- **Depends on:** Phase 08
- **Requirements:** `BOOK-01`, `BOOK-02`, `BOOK-03`
- **Key Deliverables:**
  - Backend `bookings` module (`POST /api/v1/bookings` inside `prisma.$transaction` with `SELECT ... FOR UPDATE`, 15-min `PENDING_PAYMENT` hold, expired-hold cleanup, cancel, and conflict-checked extend).
  - Customer My Bookings pages with `BookingTimeline`, mounted `HoldCountdown`, cancellation, and extension flows.
- **Success Criteria:** Simultaneous booking requests for the same vehicle/window never double-book (verified by concurrent test); expired unpaid holds release vehicles automatically.

### Phase 10: Stripe Checkout, Idempotent Webhooks & Invoicing
- **Goal:** Complete online checkout via Stripe Test Mode, idempotent webhook state transitions, refunds, and printable invoices (`Week 7`).
- **Depends on:** Phase 09
- **Requirements:** `PAY-01`, `PAY-02`, `PAY-03`, `PAY-04`
- **Key Deliverables:**
  - Raw-body webhook middleware registered before `express.json()` in `Drivo/backend/src/app.ts`.
  - Backend `payments` module (Stripe Checkout Sessions, signature-verified idempotent webhooks, Admin refunds, itemized invoice endpoint) and frontend checkout/invoice views.
- **Success Criteria:** Stripe webhook transitions `PENDING_PAYMENT` -> `CONFIRMED` exactly once even under duplicate webhook replays; invoices render accurate payment ledger totals.

### Phase 11: Pickup/Return Inspections, Maintenance Blocking & Verified Reviews
- **Goal:** Digitize rental handover/return workflows, scheduled maintenance blocking, customer reviews, and transactional rental emails (`Weeks 8–9`).
- **Depends on:** Phase 10
- **Requirements:** `OPS-01`, `OPS-02`, `OPS-03`, `OPS-04`, `OPS-05`
- **Key Deliverables:**
  - `inspections` module & Owner/Admin Operations UI (pickup checklist gated on `APPROVED` KYC -> `ACTIVE`; return checklist calculating late/damage fees -> `COMPLETED`).
  - `maintenance` module blocking availability windows, `reviews` module for completed rentals, and `mail` templates for booking/KYC/handover events.
- **Success Criteria:** Vehicles cannot go `ACTIVE` without verified KYC and pickup inspection; return settles fees and updates vehicle availability; maintenance logs block bookings.

### Phase 12: Admin Analytics, Audit Logs, Full E2E QA & Production Readiness
- **Goal:** Complete observability/audit compliance, real-DB + Playwright E2E coverage, CI alignment, and production deployment readiness (`Weeks 10–12`).
- **Depends on:** Phase 11
- **Requirements:** `QUAL-01`, `QUAL-02`, `QUAL-03`, `QUAL-04`
- **Key Deliverables:**
  - `audit_logs` writers across all critical mutations + Admin viewer; `analytics` API & dashboard charts (revenue, fleet utilization, branch/category breakdown).
  - Real PostgreSQL concurrency tests (`drivo_test_db`), full booking E2E Playwright suite, Playwright/Grafana port `3001` separation, git artifact cleanup (`test-results/`, `*.tsbuildinfo`), OpenAPI/Swagger docs, and production deploy runbooks (Vercel + Render + Neon/Supabase).
- **Success Criteria:** Full CI passes with real DB race-condition tests + Playwright booking E2E; production deployment checklist & updated `drivo-implementation-specification.pdf` verified.

---

## Progress Overview

| Phase | Name | Status |
| :--- | :--- | :--- |
| 01–04 | Foundation, Auth, Owner Approval & Reference Landing | Complete (Baseline) |
| 05 | Schema Alignment, Authenticated KYC & Media RBAC | Not Started |
| 06 | Branch, Category & Owner Fleet Management | Not Started |
| 07 | Public Fleet Discovery & Availability | Not Started |
| 08 | Pricing Engine, Add-Ons & Promo Codes | Not Started |
| 09 | Concurrency-Safe Booking Engine | Not Started |
| 10 | Stripe Payments, Webhooks & Invoicing | Not Started |
| 11 | Inspections, Maintenance, Reviews & Emails | Not Started |
| 12 | Analytics, Audit Logs, E2E QA & Launch | Not Started |
