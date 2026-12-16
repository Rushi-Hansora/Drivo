# Drivo — Car Rental Management System

## What This Is

Drivo is a full-stack, multi-partner Car Rental Management System built under `Drivo/` in this repository (`d:\sem 8 project`). It connects **Customers** discovering and booking available vehicles, **Fleet Owners** onboarding rental businesses and managing vehicles/branches/inspections after Admin verification, and **Platform Administrators** who review and approve Owner applications, oversee platform pricing/promos, and monitor revenue, fleet utilization, and audit logs.

## Core Value

Prevent manual booking conflicts and double-bookings through PostgreSQL transactional row-level locking (`SELECT ... FOR UPDATE`), while providing a transparent, end-to-end digital rental lifecycle (discovery -> quote -> payment -> pickup inspection -> return settlement) on free and student-friendly cloud infrastructure.

## Brownfield Baseline (Already Implemented)

Through Prompts #1–#40 (`Drivo/docs/prompt.md`), the foundational architecture and initial vertical slices are built and verified:
- **Infrastructure & Observability:** Docker Compose PostgreSQL 16 (`5433`), Mailpit SMTP, and `--profile observability` stack (OpenTelemetry Collector, Prometheus, Grafana Loki, Grafana Tempo, Grafana).
- **CI/CD:** `.github/workflows/drivo-ci.yml` running backend checks/tests against ephemeral Postgres 16, frontend typecheck/lint/build, and Docker validation.
- **Prisma Data Model (`Drivo/backend/prisma/schema.prisma`):** Full 22-model / 20-enum schema modeled (Auth, Owner approval, Notifications, Customer KYC, Branches, Categories, Vehicles, Addons, PromoCodes, Bookings, Payments, Inspections, MaintenanceLogs, Reviews, AuditLogs).
- **Backend Foundation (`Drivo/backend/src/`):** Express 4 + TypeScript modular monolith with Zod env/request validation, centralized `AppError` formatting, Pino JSON logging (`X-Request-Id` + OTel trace correlation), `/metrics`, `/api/v1/health/{,live,ready}`, JWT + Argon2id + rotated HTTP-only refresh token auth (`auth/`), Owner registration & Admin review/notifications (`owner/`, `admin/`, `mail/`), signed Cloudinary uploads (`media/`), and live public counters (`public/stats`).
- **Frontend Foundation (`Drivo/frontend/src/`):** Next.js 15 App Router + React 19 + Tailwind CSS v4 + shadcn/ui using Drivo's 4-color Manrope system (`#101D35`, `#00C2B8`, `#F8FAFC`, `#64748B`), role-protected shells (`(customer)`, `(owner)`, `(admin)`), 0-KB-motion-JS public landing & `/cars` showcase (`(public)`), and scoped `LazyMotion strict` product motion tokens + `/dev/motion` lab.

## Active Work (Remaining v1 MVP)

1. Close Week 2 gaps: Customer KYC document upload (authenticated Cloudinary assets) + Owner/Admin KYC review queue, Owner-to-Branch/Vehicle ownership relations in Prisma, `OWNER` media permissions, and legacy `STAFF` role reconciliation.
2. Implement Week 3–4 Fleet & Discovery: Branch/Category/Vehicle CRUD APIs + Owner/Admin UI, live availability overlap queries, `/cars` API integration, and Vehicle Detail page.
3. Implement Week 5–7 Booking & Payments: Add-ons, Promo Codes, deterministic Quote Calculator, concurrency-safe booking holds (`SELECT ... FOR UPDATE`), Stripe Checkout Sessions, raw-body signature-verified idempotent webhooks, refunds, and itemized invoices.
4. Implement Week 8–12 Operations, QA & Launch: Pickup/Return digital inspections, maintenance availability blocking, verified reviews, transactional lifecycle emails, Admin KPIs + `audit_logs`, real-DB race-condition tests + Playwright booking E2E tests, and free-tier deployment readiness (Vercel + Render + Neon/Supabase).

## Constraints & Governance

- **Workspace Governance (`Drivo/.agents/rules/project-rules.md`):** Always read `.agents/rules/*.md`, `Drivo/docs/prompt.md`, `Drivo/docs/project-requirements.md`, and `Drivo/docs/development-plan.md` before coding; append every user command to `Drivo/docs/prompt.md`; update `Drivo/docs/implementation-specification.md` and run `python scripts/generate-spec-pdf.py` whenever app functionality, endpoints, schema, or infrastructure changes.
- **Tech & Cost:** Free/student-friendly services only; keep strict TypeScript (`frontend/` and `backend/`); modular monolith (no microservices); never commit `.env` or secrets.
- **UI & Motion Rules (`Drivo/.agents/rules/frontend-architecture.md`, `motion.md`):** Preserve Manrope + 4-color palette, 0-KB JS animation library on `/`, `LazyMotion strict` (`m.*`) in `(app)` route groups, and accessibility (`prefers-reduced-motion`, WCAG 2.2 AA).
- **Repo Path Split:** Git root is `d:\sem 8 project\` (`.git/`, `.github/`, `.planning/`), while all application workspaces live under `d:\sem 8 project\Drivo\`.

## Key Decisions

| Decision | Rationale | Status |
| :--- | :--- | :--- |
| PostgreSQL 16 + Express Modular Monolith | Relational ACID guarantees (`SELECT ... FOR UPDATE`) for double-booking prevention without microservices overhead | Active & Implemented |
| Memory Access Token + `drivo_rt` HTTP-only Cookie | Mitigates XSS token theft while supporting seamless single-flight refresh via `navigator.locks` | Active & Implemented |
| Multi-Partner `OWNER` + `ADMIN` RBAC | Shifted from single-fleet `STAFF` model to verified Fleet Owners approved by Admin (`OwnerBusiness`); `STAFF` legacy paths need cleanup/decision | Active (Reconciliation needed) |
| Zero-Bloat CSS Landing + Scoped `LazyMotion` | Keeps `/` fast (`0 KB` motion JS, `LCP 288 ms`, `CLS 0.0025`) while enabling rich motion inside authenticated workspaces | Active & Implemented |

---
*Last updated: 2026-12-16 during GSD brownfield onboarding*
