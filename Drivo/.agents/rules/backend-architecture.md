---
trigger: model_decision
description: Backend architecture, Prisma database, RBAC, booking concurrency, and payment rules for backend/.
---

# Drivo — Backend Architecture & Domain Rules

## Modular Monolith Structure

Organize `backend/src/` by domain modules under `modules/` (`auth`, `owner`, `admin`, `mail`, `media`, `branches`, `vehicles`, `pricing`, `bookings`, `payments`, `inspections`, `maintenance`, `reviews`, `analytics`).
- Follow strict layering per module: `routes` → `controller` (HTTP parsing/response) → `service` (business logic & DB transactions) → `Prisma` (data access), with `schema` (Zod) for request validation.
- Keep controllers thin; never place business logic or direct Prisma queries inside route handlers or controllers.
- Route all API endpoints under `/api/v1/...` and expose `GET /api/v1/health`.

## Security & RBAC

- Enforce authentication via short-lived JWT access tokens + rotated HTTP-only refresh tokens.
- Enforce role-based access control (`CUSTOMER`, `OWNER`, `ADMIN`, with legacy `STAFF` retained in DB enum for compatibility) via explicit middleware (`requireAuth`, `requireRole`, `requireApprovedOwner`) on every protected route.
- Scope `OWNER` fleet, branch, and booking operations to their approved `OwnerBusiness` (gated by `requireApprovedOwner`, returning `403 OWNER_NOT_APPROVED` until `APPROVED` by `ADMIN`).
- Validate all incoming params, queries, and bodies with Zod before reaching controllers/services.
- Record critical mutations (KYC approval/rejection, refunds, role changes, vehicle status overrides) in `audit_logs`.

## Booking Concurrency & State Machine

- Booking states: `PENDING_PAYMENT` → `CONFIRMED` → `ACTIVE` → `COMPLETED` (or `CANCELLED`).
- Never rely on a plain read-then-insert for availability. Wrap booking creation and date extensions in a `prisma.$transaction` using row-level locking (`SELECT ... FOR UPDATE` on the target vehicle) to prevent double-bookings.
- Availability checks must exclude vehicles in `MAINTENANCE` or `RETIRED` status, overlapping `CONFIRMED`/`ACTIVE` bookings, unexpired `PENDING_PAYMENT` holds (`expires_at > NOW()`), and overlapping `maintenance_logs`.

## Payments & Inspections

- Treat Stripe webhooks (`POST /api/v1/payments/webhook`) as the source of truth for payment confirmation; always verify Stripe signatures and handle events idempotently.
- Do not transition a booking to `ACTIVE` without a `PICKUP` inspection (and verified `APPROVED` customer KYC), and do not transition to `COMPLETED` without a `RETURN` inspection and fee settlement.
