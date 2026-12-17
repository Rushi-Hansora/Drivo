# Drivo — Car Rental Management System: Project Requirements & Architecture Specification

## 1. Project Concept & Vision

**Drivo** is a full-stack Car Rental Management System designed to streamline end-to-end vehicle rental operations across multi-partner rental fleets. It connects **Customers** looking for a transparent, self-service booking experience with **Fleet Owners** onboarding their rental business, managing vehicles, branches, pickups/returns, and customer handovers once approved, and **Platform Administrators** who verify and approve Owner applications, oversee platform notifications, utilization, pricing, payments, and governance analytics.

### Core Objectives
- Eliminate manual booking conflicts and double-bookings using transactional availability checks.
- Digitize the complete rental lifecycle: owner business onboarding & approval, customer discovery, KYC verification, booking, online payment, pickup/return inspection, maintenance, and invoicing.
- Enforce strict Role-Based Access Control (RBAC) across Customer, Owner, and Admin workflows (plus legacy `STAFF` compatibility in backend APIs).
- Provide a scalable, maintainable architecture built on free and student-friendly cloud tooling.

---

## 2. Complete Car Rental Management Workflow

```text
[1. Registration & KYC]
   Customer creates account & uploads driver's license
          │
          ▼
[2. Discovery & Availability]
   Customer selects branch + pickup/return dates → system checks real-time overlap
          │
          ▼
[3. Quote & Reservation]
   System computes base rate + add-ons + taxes - promo discount (+ deposit)
          │
          ▼
[4. Payment & Confirmation]
   Customer completes online checkout → Webhook confirms booking (CONFIRMED)
          │
          ▼
[5. Pickup & Pre-Rental Inspection]
   Staff verifies KYC/license, logs odometer, fuel, & condition photos → ACTIVE
          │
          ▼
[6. Active Rental (Optional Extension)]
   Customer drives vehicle; may request extension if no downstream conflict exists
          │
          ▼
[7. Return & Post-Rental Inspection]
   Staff logs return odometer, fuel, & damage check → calculates extra fees / deposit refund → COMPLETED
          │
          ▼
[8. Turnaround / Maintenance]
   Vehicle returns to AVAILABLE (or enters MAINTENANCE if servicing/repairs needed)
```

### Booking Status State Machine
- `PENDING_PAYMENT`: Reservation hold created; awaiting payment confirmation (auto-expires after a short TTL, e.g., 15 minutes, if unpaid).
- `CONFIRMED`: Payment succeeded; vehicle is reserved for the selected window.
- `ACTIVE`: Staff has completed pickup inspection and handed over the vehicle.
- `COMPLETED`: Staff has completed return inspection and final settlement.
- `CANCELLED`: Cancelled by customer/staff/admin prior to pickup (subject to cancellation policy) or expired unpaid hold.

---

## 3. User Roles & Permissions (RBAC)

| Capability | Customer | Owner (Approved) | Admin |
| :--- | :---: | :---: | :---: |
| Browse & search available fleet | Yes | Yes | Yes |
| Register, manage own profile & upload KYC/license | Yes | Yes | Yes |
| Register fleet business & submit verification details | — | Yes (even while `PENDING` / `CHANGES_REQUESTED`) | — |
| Create, extend, or cancel own bookings | Yes | — | — |
| Pay online, view/download own invoices | Yes | — | — |
| Submit vehicle review after completed rental | Yes | — | — |
| Manage own fleet vehicles, categories, & branches | — | Yes (when `APPROVED`) | Yes (platform oversight) |
| View daily pickups & returns schedule | — | Yes (own fleet) | Yes (all branches) |
| Verify/approve/reject customer KYC documents | — | Yes | Yes |
| Perform pickup & return vehicle inspections | — | Yes | Yes |
| Update vehicle status (`AVAILABLE`, `MAINTENANCE`) & log maintenance | — | Yes | Yes |
| Review, approve, request changes on, or reject Owner applications | — | — | Yes |
| View in-app Owner approval notifications & audit trail | — | — | Yes |
| Configure platform pricing rules, add-ons, & promo codes | — | — | Yes |
| Process manual refunds, user status controls & view audit logs | — | — | Yes |
| View revenue, utilization, & fleet analytics | — | Yes (own business) | Yes (platform-wide) |

---

## 4. Essential Modules & Features

### 4.1 Authentication & User Management
- Email/password authentication with secure password hashing (`bcrypt` or `argon2`).
- JWT access tokens (short-lived) + HTTP-only refresh tokens (rotated on use).
- Role-based authorization middleware (`CUSTOMER`, `OWNER`, `ADMIN`, with `requireApprovedOwner` enforcing `OwnerApprovalStatus.APPROVED` on fleet management endpoints; legacy `STAFF` retained only at schema/legacy-route level).
- Owner business verification workflow (`PENDING` -> `CHANGES_REQUESTED` -> resubmitted `PENDING` -> `APPROVED` or `REJECTED`) with admin email & in-app notifications.
- Customer KYC module for driver's license upload, expiry tracking, and verification status (`PENDING`, `APPROVED`, `REJECTED`).

### 4.2 Branch & Fleet Catalog Management
- Multi-branch support (branch address, city, operating hours, contact info).
- Vehicle categories (Economy, Sedan, SUV, Luxury, EV, Van) with default daily rates and deposit amounts.
- Individual vehicle records (make, model, year, plate, VIN, transmission, fuel type, seats, mileage, images, features, status).

### 4.3 Real-Time Availability & Booking Engine
- Date-time overlap detection across `CONFIRMED`, `ACTIVE`, and unexpired `PENDING_PAYMENT` bookings, as well as active `MAINTENANCE` schedules.
- Transactional booking creation using database row-level locking to guarantee zero double-bookings under concurrent requests.
- Self-service booking cancellation and rental extension requests (conflict-checked).

### 4.4 Pricing, Add-Ons, Promo Codes & Invoicing
- Dynamic quote engine calculating: `(days * daily_rate) + add-ons - promo_discount + tax + refundable_deposit`.
- Optional add-ons (GPS, child seat, additional driver, full coverage).
- Promo code validation (date window, usage cap, minimum spend, percentage or fixed discount).
- Printable/downloadable PDF or HTML invoice summary per booking.

### 4.5 Payments & Security Deposits
- Integration with **Stripe** (Test Mode) using Checkout Sessions / Payment Intents and verified webhooks.
- Payment ledger recording rental charges, security deposits, late/damage extra charges, and refunds.

### 4.6 Pickup/Return Inspections & Maintenance
- Structured digital inspection checklists at pickup and return (odometer reading, fuel level, exterior/interior condition notes, photo uploads).
- Automatic calculation of late return fees or damage charges during return settlement.
- Maintenance scheduling & service history logs that automatically block vehicle availability during maintenance windows.

### 4.7 Notifications, Reviews & Analytics
- Transactional emails (booking confirmation, KYC status update, pickup reminder, return receipt).
- Verified customer ratings and reviews tied to completed bookings.
- Admin dashboard with KPIs: total revenue, active rentals, fleet utilization rate, top-performing categories/branches, and upcoming maintenance alerts.

---

## 5. Functional & Non-Functional Requirements

### Functional Requirements
1. **FR-1**: Users must be able to register, log in, refresh sessions, and recover passwords.
2. **FR-2**: Customers must be able to filter vehicles by branch, date range, category, transmission, fuel type, and price range.
3. **FR-3**: The system must prevent booking a vehicle whose status is `MAINTENANCE`/`RETIRED` or whose dates overlap an existing active reservation or scheduled maintenance window.
4. **FR-4**: Staff must be able to verify a customer's driver's license before transitioning a booking to `ACTIVE`.
5. **FR-5**: Staff must record pickup and return inspections before changing booking states to `ACTIVE` or `COMPLETED`.
6. **FR-6**: Admins must be able to manage all branches, vehicles, categories, promo codes, staff accounts, and view analytics.

### Non-Functional Requirements
- **Scalability**: Stateless REST API backend so horizontal scaling is straightforward; indexed PostgreSQL queries for availability lookups.
- **Reliability & Concurrency**: ACID transactions and row-level locks (`SELECT ... FOR UPDATE`) during booking creation and payment state transitions.
- **Security**: HTTPS in production, hashed passwords, HTTP-only cookies for refresh tokens, Zod input validation, parameterized ORM queries, rate limiting on auth/booking endpoints, and signed URLs or private access control for KYC license documents.
- **Maintainability**: Strict TypeScript across frontend and backend, modular feature-based folder structure, OpenAPI/Swagger documentation, and automated linting/testing.
- **Accessibility & UX**: Mobile-responsive UI, clear booking status badges, and fast page loads.

---

## 6. Recommended Technology Stack (Free & Student-Friendly)

| Layer | Technology Choice | Justification & Technical Decision |
| :--- | :--- | :--- |
| **Frontend** | **Next.js (App Router) + TypeScript** | Supports SSR/SSG for fast, SEO-friendly vehicle catalog pages and rich client dashboards in one framework; deploys free on Vercel. |
| **Styling & UI** | **Tailwind CSS + shadcn/ui + Lucide Icons** | Rapid, accessible, consistent component development with zero runtime CSS overhead. |
| **Frontend State & Forms** | **TanStack Query + React Hook Form + Zod** | Clean server-state caching/invalidation and schema-driven form validation. |
| **Backend** | **Node.js + Express + TypeScript** | Lightweight, widely understood, fast to iterate in a 3-month timeline, and shares TypeScript + Zod idioms with the frontend. |
| **ORM & Migrations** | **Prisma ORM** | Type-safe database queries, clear schema modeling, declarative migrations, and built-in transaction support (`$transaction`). |
| **Database** | **PostgreSQL (Neon / Supabase Free Tier; Docker locally)** | Relational integrity and ACID transactions are essential for preventing double-bookings and keeping payment/booking ledgers consistent. |
| **File Storage** | **Cloudinary (Free Tier) or Supabase Storage** | Free image/document hosting with CDN delivery for vehicle photos, KYC uploads, and inspection photos. |
| **Payments** | **Stripe (Test Mode)** | Industry-standard payment flow, Checkout/PaymentIntents, and local webhook testing via Stripe CLI at zero cost. |
| **Emails** | **Resend (Free Tier) / Nodemailer (Mailtrap for dev)** | Reliable transactional email delivery with generous free developer limits. |
| **Testing** | **Vitest/Jest + Supertest (Backend), Playwright (E2E)** | Covers unit logic (pricing/overlap), API integration, and critical booking flows. |
| **CI/CD & Hosting** | **GitHub Actions + Docker + Vercel (FE) + Render (BE)** | Free/student-friendly deployment stack with automated checks on every PR. |

### Key Technical Decisions Explained
1. **PostgreSQL over NoSQL (MongoDB)**: Car rental involves strict relationships (Users ↔ Bookings ↔ Vehicles ↔ Payments ↔ Inspections) and requires atomic concurrency control to prevent two customers from booking the same car simultaneously. PostgreSQL transactions and row locking solve this natively.
2. **Express + TypeScript (Modular Monolith) over Microservices**: A modular monolith gives clean domain separation (`auth`, `vehicles`, `bookings`, `payments`, etc.) without the operational overhead, distributed debugging, and network latency of microservices—ideal for a 3-month project that can still extract modules later if needed.
3. **Database-backed Reservation Holds (`PENDING_PAYMENT` + `expires_at`) over introducing Redis early**: Reduces infrastructure complexity during initial build while still preventing race conditions during checkout. Upstash Redis can be added later for rate limiting or caching if traffic demands it.

---

## 7. System Architecture

### 7.1 Frontend Architecture (`frontend/`)
Organized using Next.js App Router route groups for clean separation of concerns:
- `src/app/(public)/`: Home, Fleet Search & Filters, Vehicle Detail & Quote Estimator.
- `src/app/(auth)/`: Login, Register, Forgot/Reset Password.
- `src/app/(customer)/`: Customer Dashboard, My Bookings, KYC Document Upload, Invoices, Reviews.
- `src/app/(owner)/`: Owner Pending/Changes-Requested/Rejected approval gate (`/owner/pending`, `/owner/rejected`) and Approved Owner Workspace (`/owner`).
- `src/app/(admin)/`: Admin Platform Overview (`/admin`), Owner Application Review Queue & Detail (`/admin/owners`, `/admin/owners/[id]`), Notifications Center (`/admin/notifications`), and Security settings.
- `src/components/`: Reusable UI primitives (`ui/`), layout shells (`Navbar`, `Sidebar`), and domain widgets (`VehicleCard`, `BookingTimeline`, `InspectionChecklist`).
- `src/lib/`: Typed API client with automatic access-token refresh, Zod schemas, currency/date helpers.
- `src/hooks/`: Custom TanStack Query hooks per domain (`useVehicles`, `useBookings`, `useAuth`).

### 7.2 Backend Architecture (`backend/`)
A **Feature-Sliced Modular Layered Architecture**:
```text
backend/src/
├── config/          # Environment validation (Zod), DB client (Prisma), logger, Stripe/Cloudinary clients
├── middleware/      # authGuard, requireRole, validateRequest, errorHandler, rateLimiter
├── modules/
│   ├── auth/        # routes, controller, service, schema
│   ├── owner/       # owner business profile, approval status, resubmission
│   ├── admin/       # owner application review, notifications, user status, staff compatibility
│   ├── mail/        # HTML + plain-text transactional & approval emails
│   ├── media/       # Cloudinary signed upload params & media management
│   ├── branches/    # branch CRUD
│   ├── vehicles/    # categories, vehicles, images, availability check
│   ├── pricing/     # add-ons, promo codes, quote calculator
│   ├── bookings/    # booking creation (transactional), extensions, cancellation
│   ├── payments/    # Stripe checkout, webhook handler, refunds, invoices
│   ├── inspections/ # pickup & return checklists, fee adjustments
│   ├── maintenance/ # maintenance logs & schedule blocking
│   ├── reviews/     # ratings & reviews
│   └── analytics/   # admin KPIs & reports
├── utils/           # AppError, pagination, date overlap helpers
└── app.ts / server.ts
```

**Request Lifecycle**:
`Request → CORS/Helmet/RateLimit → Auth & RBAC Middleware → Zod Validation → Controller → Service (Business Logic & Prisma Transactions) → PostgreSQL → Centralized Response/Error Formatter`

---

## 8. Database Schema & Relationships

### Entity-Relationship Overview
- **Branch 1 ── N Users (Staff)**: Staff members are assigned to a primary branch.
- **Branch 1 ── N Vehicles**: Each vehicle belongs to a home branch.
- **VehicleCategory 1 ── N Vehicles**: Categories define baseline rates and deposits.
- **User 1 ── 1 CustomerProfile**: Stores KYC and driver's license details.
- **User (Customer) 1 ── N Bookings**: Customers can have many bookings over time.
- **Vehicle 1 ── N Bookings**: A vehicle has many non-overlapping bookings.
- **Branch 1 ── N Bookings**: Separate `pickup_branch_id` and `return_branch_id` support one-way rentals in the future.
- **Booking M ── N Addons** (via `BookingAddon`): Selected extras per booking.
- **PromoCode 1 ── N Bookings**: Optional promo applied to a booking.
- **Booking 1 ── N Payments**: Rental charge, security deposit, extra fees, and refunds.
- **Booking 1 ── N Inspections** (up to 2: `PICKUP` and `RETURN`): Recorded by Staff.
- **Vehicle 1 ── N MaintenanceLogs**: Scheduled or ad-hoc servicing windows.
- **Booking 1 ── 1 Review**: One verified review per completed booking.

### Core Tables & Key Columns

1. **`users`**: `id (UUID PK)`, `full_name`, `email (UNIQUE)`, `password_hash`, `phone`, `role (CUSTOMER | STAFF | OWNER | ADMIN)`, `branch_id (FK -> branches, nullable)`, `is_active`, `created_at`, `updated_at`
2. **`owner_businesses`**: `id (UUID PK)`, `user_id (UNIQUE FK -> users)`, `business_name`, `business_address`, `phone`, `status (PENDING | CHANGES_REQUESTED | APPROVED | REJECTED | SUSPENDED)`, `review_message`, `flagged_fields`, `version`, `reviewed_by_id (FK -> users, nullable)`
3. **`customer_profiles`**: `id (UUID PK)`, `user_id (UNIQUE FK -> users)`, `license_number`, `license_expiry`, `license_front_url`, `license_back_url`, `kyc_status (PENDING | APPROVED | REJECTED)`, `rejection_reason`, `verified_by (FK -> users, nullable)`, `verified_at`
4. **`branches`**: `id (UUID PK)`, `business_id (FK -> owner_businesses, nullable)`, `name`, `address`, `area`, `city`, `state`, `postal_code`, `phone`, `email`, `opening_time`, `closing_time`, `is_active`, `created_at`
5. **`vehicle_categories`**: `id (UUID PK)`, `name (UNIQUE)`, `description`, `base_daily_rate`, `deposit_amount`
6. **`vehicles`**: `id (UUID PK)`, `business_id (FK -> owner_businesses, nullable)`, `branch_id (FK -> branches)`, `category_id (FK -> vehicle_categories, nullable)`, `make`, `model`, `variant`, `year`, `license_plate (UNIQUE, nullable)`, `registration_number` (partial unique when non-`ARCHIVED`), `vin (UNIQUE, nullable)`, `color`, `body_category (HATCHBACK | SEDAN | SUV | MUV | LUXURY | OTHER)`, `transmission (AUTOMATIC | MANUAL)`, `fuel_type (PETROL | DIESEL | ELECTRIC | HYBRID | CNG)`, `seats`, `luggage_bags`, `mileage`, `efficiency_value`, `efficiency_unit (KMPL | KM_PER_KG | RANGE_KM)`, `battery_kwh`, `odometer_km`, `insurance_valid_until`, `puc_valid_until`, `daily_rate_paise`, `security_deposit_paise`, `km_limit_per_day`, `extra_km_rate_paise`, `min_rental_days`, `max_rental_days`, `daily_rate_override (nullable)`, `status (AVAILABLE | RENTED | MAINTENANCE | RETIRED)`, `listing_status (DRAFT | PENDING_REVIEW | LIVE | PAUSED | REJECTED | SUSPENDED | ARCHIVED)`, `rejection_reason`, `published_at`, `version`, `features (JSONB)`, `description`, `created_at`, `updated_at`
7. **`vehicle_images`**: `id (UUID PK)`, `vehicle_id (FK -> vehicles)`, `image_url`, `is_primary`, `sort_order`
8. **`vehicle_photos`**: `id (UUID PK)`, `vehicle_id (FK -> vehicles)`, `slot (FRONT | REAR | SIDE | INTERIOR)`, `storage_key`, `variants (JSONB)`, `blur_data_url`, `original_bytes`, `created_at`
9. **`vehicle_discounts`**: `id (UUID PK)`, `vehicle_id (FK -> vehicles)`, `label`, `type (PERCENT | FLAT)`, `value`, `min_rental_days`, `starts_at`, `ends_at`, `is_active`, `created_at`
10. **`vehicle_status_events`**: `id (UUID PK)`, `vehicle_id (FK -> vehicles)`, `from_status`, `to_status`, `actor_id (FK -> users, nullable)`, `actor_role`, `reason`, `created_at`
11. **`addons`**: `id (UUID PK)`, `name`, `description`, `daily_price`, `is_active`
12. **`promo_codes`**: `id (UUID PK)`, `code (UNIQUE)`, `discount_type (PERCENT | FIXED)`, `discount_value`, `min_booking_amount`, `valid_from`, `valid_until`, `max_uses`, `current_uses`, `is_active`
13. **`bookings`**: `id (UUID PK)`, `booking_code (UNIQUE)`, `customer_id (FK -> users)`, `vehicle_id (FK -> vehicles)`, `pickup_branch_id (FK -> branches)`, `return_branch_id (FK -> branches)`, `promo_code_id (FK -> promo_codes, nullable)`, `pickup_at`, `return_at`, `actual_returned_at (nullable)`, `expires_at (nullable)`, `status (PENDING_PAYMENT | CONFIRMED | ACTIVE | COMPLETED | CANCELLED)`, `base_amount`, `addons_amount`, `discount_amount`, `tax_amount`, `total_amount`, `deposit_amount`, `cancellation_reason`, `created_at`, `updated_at`
   - *Key Index*: `(vehicle_id, status, pickup_at, return_at)` for fast overlap queries.
14. **`booking_addons`**: `id (UUID PK)`, `booking_id (FK -> bookings)`, `addon_id (FK -> addons)`, `quantity`, `unit_price`, `total_price`
15. **`payments`**: `id (UUID PK)`, `booking_id (FK -> bookings)`, `customer_id (FK -> users)`, `amount`, `currency`, `payment_type (RENTAL | DEPOSIT | EXTRA_CHARGE | REFUND)`, `provider (STRIPE)`, `provider_payment_id`, `status (PENDING | SUCCEEDED | FAILED | REFUNDED)`, `paid_at`, `metadata (JSONB)`
16. **`inspections`**: `id (UUID PK)`, `booking_id (FK -> bookings)`, `vehicle_id (FK -> vehicles)`, `staff_id (FK -> users)`, `type (PICKUP | RETURN)`, `odometer_reading`, `fuel_level`, `exterior_notes`, `damage_reported`, `damage_fee`, `photo_urls (JSONB)`, `inspected_at`
17. **`maintenance_logs`**: `id (UUID PK)`, `vehicle_id (FK -> vehicles)`, `logged_by (FK -> users)`, `title`, `description`, `cost`, `scheduled_start`, `scheduled_end`, `status (SCHEDULED | IN_PROGRESS | COMPLETED)`, `completed_at`
18. **`reviews`**: `id (UUID PK)`, `booking_id (UNIQUE FK -> bookings)`, `customer_id (FK -> users)`, `vehicle_id (FK -> vehicles)`, `rating (1-5)`, `comment`, `created_at`
19. **`audit_logs`**: `id (UUID PK)`, `actor_id (FK -> users)`, `action`, `entity_type`, `entity_id`, `payload (JSONB)`, `created_at`

---

## 9. API Endpoint Structure (REST `/api/v1`)

### Health & System
- `GET /api/v1/health` — Service & database connectivity check

### Authentication (`/auth`)
- `POST /api/v1/auth/register` — Register a new customer
- `POST /api/v1/auth/login` — Authenticate user & issue tokens
- `POST /api/v1/auth/refresh` — Rotate refresh token & issue new access token
- `POST /api/v1/auth/logout` — Revoke refresh token
- `GET /api/v1/auth/me` — Get current authenticated user

### Users & KYC (`/users`, `/staff`, `/admin`)
- `GET /api/v1/users/profile` — Get customer profile & KYC status
- `PATCH /api/v1/users/profile` — Update profile details
- `POST /api/v1/users/kyc` — Submit/update driver's license documents
- `GET /api/v1/staff/kyc/pending` — List pending KYC reviews *(Staff, Admin)*
- `PATCH /api/v1/staff/kyc/:userId` — Approve or reject KYC *(Staff, Admin)*
- `GET /api/v1/admin/users` — List all users & filter by role *(Admin)*
- `POST /api/v1/admin/staff` — Create staff account & assign branch *(Admin)*
- `PATCH /api/v1/admin/users/:id/status` — Activate/deactivate user *(Admin)*

### Branches (`/branches`)
- `GET /api/v1/branches` — List active branches *(Public)*
- `GET /api/v1/branches/:id` — Get branch details *(Public)*
- `POST /api/v1/branches` — Create branch *(Admin)*
- `PATCH /api/v1/branches/:id` — Update branch *(Admin)*

### Vehicles, Listings & Moderation (`/listings`, `/vehicles`, `/owner`, `/admin`)
- `GET /api/v1/listings/meta` — Listing enums, feature catalog, fuel efficiency units, and bounds *(Public)*
- `GET /api/v1/vehicles` — Browse `LIVE` cars of `APPROVED` owner businesses (masked plate, city/area only, filters, max 24/page) *(Public)*
- `GET /api/v1/vehicles/:id` — Public car detail with photos & best discount summary *(Public)*
- `POST /api/v1/owner/vehicles` / `GET /api/v1/owner/vehicles` / `GET /api/v1/owner/vehicles/:id` / `PATCH /api/v1/owner/vehicles/:id` / `DELETE /api/v1/owner/vehicles/:id` — Owner fleet draft creation (max 10 drafts), optimistic `version` editing, and soft archival *(Approved Owner)*
- `POST /api/v1/owner/vehicles/:id/photos` & `DELETE /api/v1/owner/vehicles/:id/photos/:photoId` — Single-photo multipart WebP pipeline (`5 MiB` max, `file-type`, `sharp` EXIF/GPS strip) & deletion (`409 LISTING_LOCKED` while live) *(Approved Owner)*
- `GET /media/*` — Static immutable WebP vehicle photo serving (`dotfiles: deny`, `X-Content-Type-Options: nosniff`, Next.js `/media/:path*` rewrite) *(Public)*
- `POST /api/v1/owner/vehicles/:id/submit` / `pause` / `resume` — Completeness validation, D1-governed submission, and visibility toggles *(Approved Owner)*
- `GET /api/v1/owner/vehicles/:id/discounts` / `POST` / `PATCH /:discountId` / `DELETE /:discountId` & `GET .../price-preview` — Duration discounts & quote preview *(Approved Owner)*
- `GET /api/v1/owner/branches` / `POST /api/v1/owner/branches` — Owner pickup branches *(Approved Owner)*
- `GET /api/v1/admin/vehicles` / `GET /api/v1/admin/vehicles/:id` — Vehicle moderation queue and read-only detail *(Admin)*
- `POST /api/v1/admin/vehicles/:id/approve` / `reject` / `takedown` / `reinstate` — Version-checked moderation actions with audit trail *(Admin)*

### Pricing, Add-Ons & Promo Codes (`/addons`, `/promo-codes`)
- `GET /api/v1/addons` — List active rental add-ons *(Public)*
- `POST /api/v1/addons` / `PATCH /api/v1/addons/:id` — Manage add-ons *(Admin)*
- `POST /api/v1/promo-codes/validate` — Validate promo code for a quote *(Authenticated)*
- `GET /api/v1/admin/promo-codes` / `POST /api/v1/admin/promo-codes` / `PATCH /api/v1/admin/promo-codes/:id` — Manage promo codes *(Admin)*

### Bookings (`/bookings`)
- `POST /api/v1/bookings/quote` — Calculate itemized price quote without locking *(Public/Auth)*
- `POST /api/v1/bookings` — Create reservation (`PENDING_PAYMENT`) inside DB transaction *(Customer, Staff)*
- `GET /api/v1/bookings` — List bookings (own for Customer, branch for Staff, all for Admin)
- `GET /api/v1/bookings/:id` — Get single booking with inspections & payments *(Owner, Staff, Admin)*
- `POST /api/v1/bookings/:id/cancel` — Cancel booking *(Owner, Staff, Admin)*
- `POST /api/v1/bookings/:id/extend` — Request rental extension *(Owner, Staff, Admin)*

### Inspections (`/inspections`)
- `POST /api/v1/bookings/:id/inspections/pickup` — Log pickup inspection & transition booking to `ACTIVE` *(Staff, Admin)*
- `POST /api/v1/bookings/:id/inspections/return` — Log return inspection, settle extra charges, & transition to `COMPLETED` *(Staff, Admin)*

### Payments & Invoices (`/payments`)
- `POST /api/v1/payments/checkout-session` — Create Stripe Checkout session for booking *(Customer)*
- `POST /api/v1/payments/webhook` — Stripe webhook handler (signature-verified) *(Stripe)*
- `POST /api/v1/payments/:id/refund` — Trigger refund *(Admin)*
- `GET /api/v1/bookings/:id/invoice` — Retrieve itemized invoice data/PDF *(Owner, Staff, Admin)*

### Maintenance (`/maintenance`)
- `GET /api/v1/maintenance` — List maintenance schedules & logs *(Staff, Admin)*
- `POST /api/v1/maintenance` — Schedule maintenance window *(Staff, Admin)*
- `PATCH /api/v1/maintenance/:id` — Update/complete maintenance log *(Staff, Admin)*

### Reviews & Analytics (`/reviews`, `/admin/analytics`)
- `POST /api/v1/bookings/:id/review` — Submit review for completed booking *(Customer)*
- `GET /api/v1/vehicles/:id/reviews` — List vehicle reviews *(Public)*
- `GET /api/v1/admin/analytics/overview` — Revenue, bookings count, fleet utilization, active rentals *(Admin)*
- `GET /api/v1/admin/analytics/revenue` — Time-series revenue breakdown *(Admin)*
- `GET /api/v1/admin/audit-logs` — View system audit trail *(Admin)*
