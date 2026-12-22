# Drivo — Project Evaluation Roadmap & Feature Walkthrough Guide

**Prepared For:** Guide Project Evaluation & Viva Preparation  
**Repository:** `Drivo/` (Full-Stack Car Rental Management System)  
**Coverage:** All Modules Implemented Through Week 1 → Auth → Owner Onboarding → Landing & Motion → Owner Car Listings & Admin Moderation → Auth 3D GSAP Stage (`2026-12-18`)  
**Note on Scope:** No application source code was changed on evaluation-prep day; every feature, endpoint, command, and metric listed below is verified from the live repository.

---

## 1. Pre-Demo Environment Startup Checklist (Run Before Evaluation)

Run these commands cleanly before meeting your guide so PostgreSQL, Mailpit, Observability, Backend (`:5000`), and Frontend (`:3000`) are ready:

```powershell
# 1. Start PostgreSQL 16 + Mailpit (+ optional Grafana/Prometheus/Loki/Tempo observability stack)
cd "d:\sem 8 project\Drivo\infrastructure"
docker compose --profile observability up -d

# 2. Apply migrations & seed realistic fleet/owner data (idempotent)
cd "d:\sem 8 project\Drivo\backend"
npx prisma migrate deploy
npm run prisma:seed

# 3. Ensure at least one ADMIN user exists (never hardcoded; CLI-created)
# npm run create-admin

# 4. Terminal A — Start Express API Server (http://localhost:5000)
cd "d:\sem 8 project\Drivo\backend"
npm run dev

# 5. Terminal B — Start Next.js 15 Frontend (http://localhost:3000; avoids Grafana on 3001)
cd "d:\sem 8 project\Drivo\frontend"
npm run dev
```

**Browser Tabs to Open Before the Guide Arrives:**
- Main Web App: `http://localhost:3000` (ensure `FRONTEND_URL` & `CORS_ALLOWED_ORIGINS` in `backend/.env` match your active Next.js port; when `--profile observability` is up, Grafana takes port `3001`)
- Mailpit Email Inbox (captures verification/reset/approval emails locally): `http://localhost:8025`
- Grafana Observability Dashboards (Logs + Metrics + Traces): `http://localhost:3001`
- Backend Health & Prometheus Endpoint: `http://localhost:5000/api/v1/health` and `http://localhost:5000/metrics`

---

## 2. Step-by-Step Guide Evaluation Demo Roadmap (8 Stages, ~15–20 Minutes)

Present Drivo in **8 logical stages** — moving from the public user experience, through security/authentication and owner onboarding, into vehicle listings, media processing, admin moderation, and DevOps/QA proof.

---

### Stage 1: Public Landing Page & Motion Engineering (`http://localhost:3000/`)
**Duration:** 2 minutes | **Goal:** Show brand quality, live platform counters, and disciplined UI/motion craft.

**What to Demonstrate:**
1. Open `/` and point out the centered spotlight Hero with SVG route motion and Search Card (`City` + `From` / `To` dates).
2. Scroll slowly down to demonstrate:
   - **Live Platform Numbers (`LiveStats` + `Odometer`):** Real counts (`vehicles`, `owners`, `cities`, `completedTrips`) pulled from `GET /api/v1/public/stats`, animating column digits smoothly on scroll (and hiding gracefully if API is offline — never fake numbers).
   - **Word-by-Word Tagline Reveal (`#tagline-statement`):** Scrubbed GSAP ScrollTrigger illumination.
   - **Popular Cars Grid (`PopularCars`):** Wired to live `LIVE` vehicles of `APPROVED` businesses with transparent studio vector fallbacks when live fleet is empty.
   - **How It Works (`#how-it-works`):** Scroll progress `--p` timeline moving the D mark along the 5 rental steps.
3. Highlight **Scoped Lenis Smooth Scroll** (`(public)/` only, synced to `gsap.ticker`) vs native scrolling on forms/dashboards.

**Key Talking Point for Your Guide:**
> "We avoided heavy 3D canvases or animation runtimes on landing/auth, keeping compositor-only CSS/GSAP motion with `prefers-reduced-motion` support and zero layout shift."

---

### Stage 2: Infrastructure Health, Logging, Metrics & Distributed Traces (`DevOps Showcase`)
**Duration:** 2 minutes | **Goal:** Highlight production readiness and the Three Pillars of Observability.

**What to Demonstrate:**
1. Hit `GET http://localhost:5000/api/v1/health` (and `/health/live`, `/health/ready`) — show live PostgreSQL `SELECT 1` latency check and `X-Request-Id` response correlation header.
2. Hit `GET http://localhost:5000/metrics` — show Prometheus metrics (`drivo_http_requests_total`, `drivo_http_request_duration_seconds`, `drivo_http_requests_in_flight`, `drivo_db_up`).
3. Show Grafana dashboard (`Drivo API & Runtime Observability`), Loki logs carrying injected OpenTelemetry `traceId`/`spanId`, and Tempo trace spans (`Express -> Prisma SQL query`).

**Key Talking Point for Your Guide:**
> "Every HTTP request carries a correlation ID and active OpenTelemetry `traceId` inside Pino structured JSON logs, so Grafana jumps directly from a slow trace span in Tempo to the exact backend log lines in Loki."

---

### Stage 3: Dual-JWT Authentication, Security Controls & Auth 3D Stage (`/login`, `/signup`, `/account/security`)
**Duration:** 3 minutes | **Goal:** Show production-grade authentication security plus the lazy GSAP 3D panel (`A-13` to `A-17`).

**What to Demonstrate:**
1. Visit `/login` on desktop (`>= 1024px`):
   - Move the pointer across the right-hand **3D Illustration Stage** (`Auth3DPanel`) to show max `4°` perspective tilt, pointer light sheen (`A-13`), and 4-layer opposite-direction parallax (`A-14`).
   - Switch between **Customer** and **Owner** tabs (`RoleToggle`): show the **520 ms `rotateY` midpoint turn (`A-15`)**, panel side swap, automatic clearing of any typed password on switch, and keyboard focus moving to the active heading.
   - Note that authentication forms render immediately at `opacity: 1` and `(auth)/` removes the `motion` package completely, loading GSAP core lazily (`23.82 KB` gzip, below the `40 KB` budget).
2. Demonstrate **Customer Signup (`/signup`)**:
   - Type a weak password -> real-time **5-rule password strength meter** + Zod error alerts.
   - Register a new customer -> open **Mailpit (`:8025`)** to show the verification email (`24h` SHA-256 hashed token) and click the verify link -> redirects cleanly to verified login.
3. Log in and visit **`/account/security`**:
   - Show active **Refresh Token Session List** (device/user-agent, revoke single device, revoke all sessions) and the **Animation Preference (`Follow Device / Reduce / Full`)** persisted in `drivo_motion` cookie.
   - Mention dev-only **Quick Login** buttons (`Customer`, `Owner`, `Admin` — strictly stripped by `NODE_ENV === 'development'` in production builds; zero hardcoded admin passwords).

---

### Stage 4: Fleet Owner Onboarding & Admin Business Approval Workflow (`/signup?as=owner`, `/owner`, `/admin/owners`)
**Duration:** 2.5 minutes | **Goal:** Prove multi-role RBAC and admin governance before any vehicle can go public.

**What to Demonstrate:**
1. Open `/signup?as=owner` and show the **2-step Owner application** (`Owner Credentials -> Business Info`), highlighting the `scaleX` progress bar (`A-16`), `aria-valuenow`, and step heading focus.
2. Submit -> redirects to `/owner/pending` showing the **non-closable approval gate dialog** (`PENDING` 3-step tracker). Try visiting `/owner/vehicles` — show that both the frontend (`OwnerBusinessGate`) and backend (`requireApprovedOwner`) block unapproved owners (`403` / pending gate).
3. Switch to **Admin Dashboard (`/admin`)**:
   - Point out the live **Notifications bell** (`30s` polling, unread badge) -> open `/admin/notifications` and `/admin/owners`.
   - Open the pending owner -> demonstrate **"Request Changes"** (flag specific fields with feedback message) -> Owner sees highlighted fields & resubmits -> Admin clicks **"Approve"** -> Owner receives approval email in Mailpit and unlocks full fleet management.

---

### Stage 5: Owner Fleet Portal & 6-Step Mobile Car Listing Wizard (`/owner/vehicles`, `/owner/vehicles/new`)
**Duration:** 3 minutes | **Goal:** Show domain modeling, validation, pricing math, and concurrency protection.

**What to Demonstrate:**
1. Click **Add Car** (`/owner/vehicles/new` -> redirects to `/owner/vehicles/[id]/edit`) and resize browser or show 390px mobile layout:
   - **Step 1 (Basics):** Make, Model, Year, Body Category, Transmission, Fuel Type (note Fuel Efficiency auto-switches `km/l`, `km/kg` for CNG, `km range` for EV).
   - **Step 2 (Plate & Specs):** Enter Indian registration (`GJ01AB1234` -> automatically normalized to `GJ-01-XX-1234` in public responses, and database partial unique index blocks duplicates except `ARCHIVED`).
   - **Step 3 (Pricing):** Enter Daily Rate (`₹2,000`) & Deposit (`₹5,000`) — explain integer **paise** storage (`200000` paise) with SQL `CHECK` constraints (`>= 30,000` paise).
   - **Step 4 (Offers):** Create a `PERCENT` or `FLAT` multi-day discount (`OffersManager`) and show the **live server price preview** (1, 3, 7 days, enforcing single best discount & max 5 active rules).
   - **Step 5 (Branch & Insurance):** Pick existing branch or create one inline + set future `insuranceValidUntil`.
   - **Step 6 (Photos & Submit):** Upload photos -> review completeness checklist -> submit for Admin Review.
2. Point out **Optimistic Concurrency (`version`)**: if two tabs edit the same vehicle simultaneously, stale `PATCH` returns `409 VERSION_CONFLICT`.

---

### Stage 6: Secure Photo Upload Pipeline & Cloudinary / WebP Media Processing
**Duration:** 2 minutes | **Goal:** Highlight security engineering in file uploads (beyond basic Multer).

**What to Explain & Show:**
1. In `PhotoUploader` (`Step 6`), attempt uploading an oversized (`> 5 MiB`) or invalid non-image file -> show immediate client rejection & exact message.
2. Upload 4 valid photos (`FRONT`, `REAR`, `SIDE`, `INTERIOR`) -> explain the backend 6-step pipeline (`vehicle-photos.service.ts`):
   - **Multer memory limit (`5,242,880 B` + field overhead)** prevents disk flooding.
   - **`file-type` magic-byte check** rejects spoofed `.jpg` text/SVG payloads.
   - **`sharp` processing** enforces `>= 800×600`, auto-rotates, **strips all EXIF/GPS location tags** (protecting owner home address privacy!), and produces `480`, `960`, and `1600 px` WebP variants plus a `< 1 KB` `blurDataUrl`.
   - **`MediaStorage` Adapter (`media-storage.ts`):** Uses **`CloudinaryMediaStorage`** when Cloudinary credentials are configured in `.env`, with `LocalDiskStorage` (`/media/*` with `Cache-Control: immutable` & `X-Content-Type-Options: nosniff`) for local dev/CI tests (**zero AWS S3 dependencies**).

---

### Stage 7: Admin Vehicle Moderation & Public Catalog (`/admin/vehicles`, `/cars`, `/cars/[id]`)
**Duration:** 2.5 minutes | **Goal:** Complete the end-to-end marketplace moderation loop cleanly.

**What to Demonstrate:**
1. Open **`/admin/vehicles`** -> click the submitted car -> review read-only specs + zoom 1600px photos (**Admin has zero content-edit endpoints** — accountability rule).
2. Test Reject (requires reason -> shows on Owner detail page) or **Approve** (`expectedVersion`-locked -> sets `listingStatus = LIVE` and logs `VehicleStatusEvent`).
3. Visit **`/cars`** -> filter by Category (`SUV`), Fuel (`PETROL`/`ELECTRIC`), Transmission, or City -> show URL query persistence and zero layout shift (`CLS = 0.009`).
4. Click a car to open **`/cars/[id]`**:
   - Interact with **Layer C `<VehicleGallery3D />`**: tilt card, click `FRONT`/`SIDE`/`REAR`/`INTERIOR` thumbnails, click **Enlarge** -> zoom lightbox -> `ArrowRight` / `Escape` to close.
   - Show masked registration (`GJ-01-XX-1234`), branch city/area only (no street address / owner phone exposed), active discount comparison, and upcoming booking placeholder.

---

### Stage 8: Automated Testing, CI/CD & Quality Evidence
**Duration:** 1.5 minutes | **Goal:** Prove everything works reliably with automated verification.

**Show Verified Numbers:**
- **Backend Vitest Suite:** **64 / 64** tests passing across 9 suites (`auth.core`, `auth.flows`, `owner-approval`, `listings-domain`, `listings-api`, `vehicle-photos` including GPS EXIF removal & exact `5,242,880` byte boundary, `media`, `public-stats`, `health`) against PostgreSQL `drivo_test_db`.
- **Frontend Playwright E2E + `@axe-core/playwright`:** **29 / 29** Chromium tests passing across `1440×900` desktop, `1280×620` short screens, and `390×844` mobile (`landing.spec.ts` `21/21`, `listings-e2e.spec.ts` `5/5`, `auth-3d-motion.spec.ts` `3/3`) with **0 serious/critical WCAG accessibility violations**.
- **Frontend Unit & Quality Checks:** `tsc --noEmit`, `eslint` (`0` errors/warnings), `motion-tokens.unit.ts` (`3/3`), `motion-and-prahari.unit.ts` (`3/3`), and `next build` (30 routes).
- **Mobile Lighthouse Audit on `/cars`:** Accessibility **`100/100`**, Best Practices **`92/100`**, SEO **`92/100`**, Performance **`87/100`**, `LCP = 2.1 s` (`< 2.5 s` target), `CLS = 0.009`.
- **CI/CD Pipeline (`.github/workflows/drivo-ci.yml`):** Automated Postgres 16 CI migrations, build & tests, Docker Compose validation (`default` & `observability`), Linux Alpine `sharp` native binary verification, and Trivy vulnerability scans on lockfiles and images.

---

## 3. Complete Inventory of Implemented Scope vs Future Roadmap

| Status | Implemented Features (Ready to Show Tomorrow) |
|---|---|
| **Done** | Project monorepo & governance, Docker Compose (`postgres:16-alpine`, `mailpit`, OTel/Prometheus/Loki/Tempo/Grafana), GitHub Actions CI/CD, Multi-stage Node 22 Alpine Dockerfiles |
| **Done** | 25-Model / 25-Enum PostgreSQL schema across 4 migrations (`init`, `auth_sessions`, `owner_approval_flow`, `owner_car_listing`) + deterministic seed script |
| **Done** | Full Dual-JWT Auth (`30m` access + `7d` refresh cookie rotation & reuse detection), Argon2id, CSRF checks, Session Manager UI, Email Verification, Forgot/Reset Password, Staff Invite, `create-admin` CLI |
| **Done** | Owner Onboarding & Admin Approval Loop (`PENDING` -> `CHANGES_REQUESTED` -> `APPROVED`/`REJECTED`/`SUSPENDED`), Admin Notifications + Emails |
| **Done** | Owner Fleet Portal & 6-Step Wizard, `MoneyInput` (paise), Multi-day Discount Engine + Live Preview, `Sharp` EXIF/GPS-strip 480/960/1600 WebP + Cloudinary/`LocalDiskStorage` pipeline |
| **Done** | Admin Vehicle Moderation (`/admin/vehicles`), Public Catalog (`/cars`), Layer C 4-Photo Gallery (`/cars/[id]`), Hybrid GSAP/ScrollTrigger/Lenis/CSS Landing & Auth 3D Stage (`A-13`–`A-17`), Motion Lab (`/dev/motion`) |
| **Future Weeks** | Customer Booking engine (`SELECT ... FOR UPDATE` row locking), Date availability calendar, Payment gateway integration + webhooks, Customer KYC verification review, Pickup/Return inspections, Reviews, Prahari AI photo checks |

---

## 4. Top 12 Viva / Guide Evaluation Questions & Model Answers

1. **Why a Modular Monolith in Express instead of Microservices?**  
   *Answer:* Drivo shares ACID database transactions across Users, OwnerBusinesses, Vehicles, and Bookings. A clean layered modular monolith (`routes -> controller -> service -> Prisma`) gives strict domain separation without distributed transaction latency, network overhead, or multi-service deployment cost—while still keeping modules extractable later.

2. **Why store JWT Access Tokens in React memory instead of `localStorage`, and Refresh Tokens in `HttpOnly` `SameSite=Strict` cookies?**  
   *Answer:* Anything in `localStorage` is readable by injected XSS scripts. Keeping `30m` access tokens strictly in memory protects them from XSS storage theft, while storing the `7d` refresh token as a SHA-256 hash in PostgreSQL inside an `HttpOnly` `SameSite=Strict` cookie (plus Next.js `/api/*` rewrite for same-origin + `Origin`/`X-Requested-With` CSRF validation) enables single-use token rotation, reuse detection (revoking the entire token family if stolen), and cross-tab session revocation.

3. **Why did you choose `Argon2id` over `bcrypt`?**  
   *Answer:* `Argon2id` (winner of the Password Hashing Competition) is memory-hard as well as time-hard (`19 MiB`, `t=2`), making GPU/ASIC brute-force attacks drastically more expensive than `bcrypt` (which also silently truncates passwords at 72 bytes).

4. **Why store vehicle prices in integer `paise` instead of `FLOAT` / `DECIMAL` rupees?**  
   *Answer:* Floating-point arithmetic causes rounding bugs (`0.1 + 0.2 !== 0.3`). Storing exact integer `paise` (`₹2,000 = 200,000`) ensures deterministic math across server discount rules (`PERCENT` vs `FLAT`), future payment gateways (which operate in smallest currency units), and database `CHECK` constraints.

5. **How does your image pipeline protect user privacy and server security?**  
   *Answer:* Five layers: (1) Multer memory limit (`5 MiB` hard ceiling via Zod), (2) `file-type` magic-byte header inspection rejecting renamed scripts or SVG XSS vectors, (3) `sharp` server-side decoding (`>= 800×600`), (4) stripping all EXIF metadata including GPS coordinates so owners don't leak home addresses, and (5) generating 480/960/1600 WebP variants with random UUID storage keys before storing in Cloudinary or `LocalDiskStorage`.

6. **Why did you choose Cloudinary over AWS S3?**  
   *Answer:* We built a `MediaStorage` interface so storage stays swappable, and selected `CloudinaryMediaStorage` because it provides student-friendly free-tier delivery, global CDN URLs, and signed upload credentials without provisioning AWS IAM/S3 buckets or incurring S3 egress management overhead—while keeping `LocalDiskStorage` for offline dev and automated tests.

7. **How do you prevent race conditions when two admins moderate or two tabs edit a vehicle at the same time?**  
   *Answer:* Optimistic concurrency locking via an integer `version` column on both `OwnerBusiness` and `Vehicle`. Every update/approve/reject checks `version` atomically inside a Prisma transaction (`updateMany ... where: { id, version }`), incrementing `version` or throwing `409 VERSION_CONFLICT` if another actor changed the row first.

8. **Why PostgreSQL 16 + Prisma ORM instead of MongoDB?**  
   *Answer:* Car rentals require strict relational integrity, multi-table ACID transactions, partial unique indexes (`vehicles_active_registration_unique` allowing re-listing after `ARCHIVED`), SQL `CHECK` constraints, and future `SELECT ... FOR UPDATE` row locks to guarantee zero double bookings. PostgreSQL enforces these invariants at the database engine level.

9. **Why use hybrid GSAP + CSS + scoped Motion (`LazyMotion`) instead of Three.js / React Three Fiber or Lottie on auth pages?**  
   *Answer:* Auth screens exist to help users sign in quickly. Adding Three.js (`245 KB+` JS + WebGL context) or Lottie WASM (`0.5–1 MB`) hurts mobile battery and LCP. On `(auth)`, we removed `motion` completely (`-23 KB` First Load JS), used token-driven CSS for feedback/errors, and lazy-loaded GSAP core (`23.82 KB` gzip) after first paint for subtle compositor-only tilt/parallax (`prefers-reduced-motion` compliant), reserving Lenis strictly for `(public)` showcase pages.

10. **Why can't an Admin edit an Owner's vehicle price or specs during moderation?**  
    *Answer:* Accountability and non-repudiation. Admin moderation endpoints are strictly read + approve/reject/takedown/reinstate with logged `VehicleStatusEvent` audit records. If something is wrong, Admin must reject with a reason so the Owner edits and resubmits cleanly.

11. **How does your Three-Pillar Observability stack work without paid SaaS tools?**  
    *Answer:* All three pillars use open-source containers under Docker Compose `--profile observability`: **Pino** JSON logs (`pino-loki` -> **Grafana Loki**), **`prom-client`** metrics scraped by **Prometheus**, and **OpenTelemetry Node SDK** Express + Prisma SQL spans pushed via **OTel Collector** to **Grafana Tempo**, all unified in **Grafana** with trace-to-log correlation.

12. **How do you verify accessibility and UI quality automatically?**  
    *Answer:* Every critical user journey (`/`, `/login`, `/signup`, 390px 6-step Owner Wizard, `/cars`, `/cars/[id]`) runs in headless Chromium under **Playwright** combined with **`@axe-core/playwright`** across desktop (`1440px`) and mobile (`390px`), alongside **Lighthouse** mobile performance audits (`Accessibility: 100`, `LCP: 2.1 s`, `CLS: 0.009`).
