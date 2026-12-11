# Drivo — 3-Month Development & DevOps Implementation Plan

## 1. Development Roadmap (3-Month / 12-Week Timeline)

This roadmap assumes iterative weekly milestones with continuous integration and vertical slices so each module is tested end-to-end as it is built.

---

### Month 1: Foundation, Core Catalog & Authentication (Weeks 1–4)

#### Week 1: Project Setup, Tooling & Database Modeling (Completed)
- [x] Initialize `backend/` (Node.js, Express, TypeScript, Prisma, ESLint, Prettier, Zod) and `frontend/` (Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Lucide Icons).
- [x] Set up local PostgreSQL 16 via Docker Compose (`infrastructure/docker-compose.yml`).
- [x] Author the complete Prisma schema (`users`, `customer_profiles`, `branches`, `vehicle_categories`, `vehicles`, `vehicle_images`, `addons`, `promo_codes`, `bookings`, `booking_addons`, `payments`, `inspections`, `maintenance_logs`, `reviews`, `audit_logs`) and run initial migration + seed script (`backend/prisma/seed.ts`, `scripts/seed.ps1`).
- [x] Implement `GET /api/v1/health` with live PostgreSQL check, centralized error handler, Zod validation middleware, and Pino structured logging.

#### Week 2: Authentication, RBAC & User Profiles
- [x] Implement registration, login, JWT access + HTTP-only refresh token rotation, and logout (plus email verification, password reset/change, staff invite, and session management).
- [x] Implement RBAC middleware (`CUSTOMER`, `STAFF`, `ADMIN`) and route protection on Next.js (`RoleGuard`).
- [x] Build Auth UI pages (`login`, `register`, `verify-email`, `forgot-password`, `reset-password`, `accept-invite`, `account/security`) and Customer/Staff/Admin dashboards.
- [ ] Integrate Cloudinary/Supabase Storage upload flow for KYC driver's license documents + Staff KYC review queue.

#### Week 3: Branch & Fleet Management (Backend + Admin UI)
- Implement Branch CRUD APIs and Vehicle Category CRUD APIs.
- Implement Vehicle CRUD APIs (multi-image upload, features, status management, soft retire).
- Build Admin UI for Branches, Categories, and Fleet Inventory management.

#### Week 4: Public Fleet Discovery & Search Experience
- Build real-time vehicle availability query logic (excluding vehicles with overlapping active/confirmed bookings or maintenance windows).
- Build Public Landing Page, Fleet Catalog with filters (branch, dates, category, transmission, fuel, price), and Vehicle Detail page.
- **Month 1 Milestone Review**: Auth, RBAC, Admin Fleet CRUD, and Public Vehicle Discovery working end-to-end.

---

### Month 2: Booking Engine, Payments & Operations Workflow (Weeks 5–8)

#### Week 5: Pricing Engine, Add-Ons & Promo Codes
- Implement Add-Ons CRUD and Promo Code CRUD + validation endpoint.
- Build deterministic Quote Calculator service (base rate × duration, add-ons, promo discount, taxes, security deposit) with unit tests covering edge cases (partial days, expired promos, usage caps).
- Integrate live quote breakdown into the Vehicle Detail / Checkout UI.

#### Week 6: Concurrency-Safe Booking Engine
- Implement transactional booking creation (`SELECT ... FOR UPDATE` on vehicle row + overlap check + `PENDING_PAYMENT` hold with `expires_at`).
- Implement expired-hold cleanup job (cron/scheduled cleanup or on-demand expiry).
- Build Customer "My Bookings" dashboard with booking timeline, cancellation, and conflict-checked extension requests.

#### Week 7: Stripe Payments, Webhooks & Invoicing
- Integrate Stripe Checkout Sessions / Payment Intents (Test Mode).
- Implement signature-verified Stripe webhook handler (`checkout.session.completed`, `charge.refunded`) to transition bookings from `PENDING_PAYMENT` → `CONFIRMED` idempotently.
- Implement Admin refund endpoint and itemized booking invoice generation (printable/PDF view).

#### Week 8: Staff Operations — Pickup & Return Inspections
- Build Staff Operations Dashboard showing today's scheduled pickups, active rentals, and expected returns per branch.
- Implement Pickup Inspection endpoint & UI (KYC verification check, odometer, fuel level, damage notes, photos → transitions booking to `ACTIVE`, vehicle to `RENTED`).
- Implement Return Inspection endpoint & UI (return odometer, fuel/late/damage fee calculation, deposit settlement → transitions booking to `COMPLETED`, vehicle to `AVAILABLE` or `MAINTENANCE`).
- **Month 2 Milestone Review**: Full customer booking + payment + staff handover/return lifecycle operational.

---

### Month 3: Maintenance, Analytics, Testing & Production Launch (Weeks 9–12)

#### Week 9: Maintenance Tracking, Notifications & Reviews
- Implement Maintenance Logs & scheduling (automatically blocking vehicle availability during scheduled maintenance windows).
- Add transactional email notifications (Resend/Nodemailer) for booking confirmation, KYC approval/rejection, pickup reminders, and return receipts.
- Implement verified Customer Reviews & Ratings on completed bookings and display average ratings on vehicle cards.

#### Week 10: Admin Analytics, Audit Logs & Hardening
- Build Admin Analytics API & Dashboard (total revenue, monthly revenue chart, fleet utilization %, top categories, branch performance).
- Implement `audit_logs` recording critical mutations (KYC approvals, refunds, vehicle status changes, role updates).
- Security & performance audit: rate limiting, Helmet headers, CORS lockdown, SQL query indexing check, input sanitization.

#### Week 11: Comprehensive Testing & QA
- Backend unit tests (pricing engine, promo validation, overlap detection, state transitions).
- Backend API integration tests with Supertest against a test PostgreSQL instance (including concurrent booking race-condition tests).
- Frontend E2E tests with Playwright covering key journeys: search → quote → book → pay → staff pickup → staff return.
- Bug fixes, UI polish, accessibility & mobile responsiveness pass.

#### Week 12: Production Deployment, Documentation & Final Handover
- Deploy production database (Neon/Supabase), backend (Render), and frontend (Vercel).
- Configure production Stripe webhooks, custom environment variables, and uptime monitoring.
- Finalize `README.md`, API documentation (Swagger/OpenAPI), and project presentation/demo data seeding.
- **Final Milestone**: Production-ready Drivo release.

---

## 2. DevOps Implementation Roadmap

Designed to keep infrastructure **free or student-friendly** while following industry best practices.

### Phase 1: Local Standardization & Containerization (Weeks 1–2)
- **Version Control**: Git branching model (`main` protected, `develop` integration branch, `feature/*` and `fix/*` PR branches) with Conventional Commits.
- **Environment Management**: Strict `.env.example` templates for `frontend/` and `backend/` validated at startup via Zod; `.env*` strictly gitignored.
- **Local Containers**: `infrastructure/docker-compose.yml` running PostgreSQL 16 (and optional Mailpit for local email testing) so all developers have identical local databases.
- **Code Quality Gates**: ESLint, Prettier, TypeScript `tsc --noEmit`, and pre-commit hooks (Husky + lint-staged).

### Phase 2: Continuous Integration (CI) with GitHub Actions (Weeks 3–6)
- Create `.github/workflows/ci.yml` triggered on every Pull Request and push to `main`:
  1. **Frontend Job**: Install deps (cached), `tsc --noEmit`, ESLint, unit tests, Next.js production build check.
  2. **Backend Job**: Spin up ephemeral PostgreSQL service container in GitHub Actions, run `prisma migrate deploy`, `tsc --noEmit`, ESLint, unit + Supertest integration tests.
  3. **Docker Build Check**: Verify `backend/Dockerfile` builds cleanly without errors.

### Phase 3: Staging & Automated Delivery (CD) (Weeks 7–9)
- **Frontend Staging**: Automatic Vercel Preview Deployments on every PR pointing to the staging API.
- **Backend Staging**: Auto-deploy `develop` branch to a Render Free/Student Web Service connected to a separate staging PostgreSQL database (Neon branch).
- **Database Migrations**: Run `npx prisma migrate deploy` automatically as part of the backend release/start pipeline before serving traffic.
- **Secrets Management**: Store API keys (`DATABASE_URL`, `JWT_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `CLOUDINARY_*`) securely in GitHub Secrets, Vercel Env Vars, and Render Env Vars.

### Phase 4: Production Operations, Monitoring & Backups (Weeks 10–12)
- **Production Hosting**:
  - Frontend on **Vercel** (automatic HTTPS, global CDN).
  - Backend on **Render** (HTTPS, `/api/v1/health` health check endpoint).
  - Database on **Neon** or **Supabase** (connection pooling enabled).
- **Observability & Error Tracking**:
  - Structured JSON logging in backend via `pino`.
  - Error tracking via **Sentry** (free developer tier) for both Next.js and Express.
- **Uptime & Keep-Alive Monitoring**:
  - **UptimeRobot** (free tier) pinging `GET /api/v1/health` every 5 minutes to monitor availability and alert on downtime.
- **Database Backups**:
  - Enable automated provider snapshots (Neon point-in-time / Supabase daily backups) plus an optional scheduled GitHub Actions `pg_dump` backup script in `scripts/` for extra safety.

---

## 3. Risks & Mitigation Strategy

| Risk | Impact | Mitigation |
| :--- | :--- | :--- |
| Concurrent double-booking | High | Wrap availability check + booking insert in a PostgreSQL transaction with row-level locking (`SELECT ... FOR UPDATE`). |
| Unpaid `PENDING_PAYMENT` holds blocking cars | Medium | Set a 15-minute `expires_at` timestamp on pending bookings and ignore expired holds in availability queries + periodic cleanup. |
| Free-tier backend cold starts (Render) | Low/Medium | Keep `/health` lightweight; use UptimeRobot pings during demos; show graceful loading states on frontend. |
| Scope creep in 3-month timeline | High | Strictly prioritize MVP core (Weeks 1–8) before nice-to-haves (analytics charts, PDF polish) in Weeks 9–10. |
