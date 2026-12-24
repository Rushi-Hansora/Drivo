# Software Requirements Specification (Master SRS)
## Drivo — Multi-Partner Car Rental Platform & Prahari AI Ecosystem

**Document ID:** `DRIVO-SRS-MASTER-v4.0`  
**Standards Compliance:** IEEE Std 830 / ISO/IEC/IEEE 29148  
**Author / Student:** Hansora Rushibhai Rajeshbhai (Roll No: `IT042` — Sem 8, B.Tech IT, FoT, DDU)  
**Faculty Guide:** Prof. Brijesha D. Kothari (Assistant Professor, Department of IT, FoT, DDU)  

---

## 1. Introduction

### 1.1 Purpose
This Master Software Requirements Specification (**SRS**) defines the complete functional, architectural, database, security, analytics, AI verification, and autonomous self-healing requirements for **Drivo** and its companion **Prahari AI** ecosystem. Unlike a narrow milestone summary, this document describes the **full production specification** of the entire project — clearly distinguishing implemented baseline modules from planned implementation phases so faculty evaluators and developers share one complete blueprint.

### 1.2 Vision & Engineering Depth (Beyond Basic CRUD)
Drivo solves two distinct classes of engineering problems:
1. **Multi-Partner Fleet Mobility (`Drivo Core`):** Coordinates three distinct user roles (**Customer**, **Fleet Owner**, **Platform Admin**) across business KYC onboarding, two-tier renter identity verification, privacy-sanitized Cloudinary vehicle & document storage, integer-paise dynamic pricing, concurrency-locked vehicle reservations (`SELECT ... FOR UPDATE`), Stripe webhook payment settlement, physical condition inspections, and role-segmented operational analytics.
2. **AI Verification & Autonomous Self-Healing SRE (`Prahari AI`):**
   - **Embedded Prahari Inside Drivo:** Grounded claim verification for trip Q&A (cross-checking answers against live SQL) plus `$0`-cost KYC document forensics (`sharp` blur/glare/perceptual hashing + offline `tesseract.js` OCR claim diffing).
   - **Dedicated Companion Prahari AI Project (`Prahari AIOps`):** A standalone observability, `k6` stress-testing, and closed-loop autonomous incident-remediation engine that hammers Drivo with synthetic traffic surges, correlates Prometheus/Loki/Tempo telemetry to diagnose root causes, executes guarded automated fixes, and verifies recovery cleanly.

### 1.3 Complete Module Scope & Status Overview

| Domain ID | Module Name | Current Implementation Status | Key Capabilities Covered |
|---|---|---|---|
| **M1 (`FR-01`)** | Dual-JWT Auth & 3-Role RBAC | **Implemented & Tested** | Customer/Owner/Admin roles, Argon2id hashing, 30m RAM access token + 7d rotated `HttpOnly` refresh cookie, CSRF double check, session revocation, reuse detection |
| **M2 (`FR-02`)** | Fleet Owner Verification by Admin | **Implemented & Tested** | 2-step Owner onboarding, non-closable pending gate, Admin alert emails + notifications, field-level change requests, `version` optimistic locking |
| **M3 (`FR-03`)** | Two-Tier Customer KYC Vault | **Planned (`Phase 05` Spec Ready)** | Full rental verification (DL Front/Back + LMV + Masked Secondary ID + Live Selfie + Emergency contact), Cloudinary `type: 'authenticated'` (`120s` TTL URLs), Stage-1 Admin pre-verify + Stage-2 Owner rental check |
| **M4 (`FR-04`)** | Owner Live Car Listing & Cloudinary Media | **Implemented & Tested** | 6-step wizard, plate normalization & masking, state machine (`DRAFT` -> `LIVE`), `sharp` EXIF/GPS strip -> `480/960/1600` WebP, multi-day paise discounts |
| **M5 (`FR-05`)** | Customer Browse Cars & Real-Time Availability | **Catalog Live; Date Overlap Staged** | Studio vehicle cards, gallery + zoom lightbox, filters (branch, price, fuel, transmission, dates), excluding overlapping bookings & maintenance |
| **M6 (`FR-06`)** | Booking Engine, Quotes, Add-Ons & Promos | **Schema Ready (`Phase 08–09`)** | Deterministic quote breakdown, promo validation, `SELECT ... FOR UPDATE` zero-double-booking locks, 15m TTL `PENDING_PAYMENT` holds |
| **M7 (`FR-07`)** | Stripe Payment Integration & Invoicing | **Schema Ready (`Phase 10`)** | Stripe Test Mode Checkout Sessions, raw-body idempotent webhooks (`checkout.session.completed`, `charge.refunded`), refunds, itemized PDF invoices |
| **M8 (`FR-08`)** | Handover Inspections, Maintenance & Reviews | **Schema Ready (`Phase 11`)** | Pickup/return digital checklists (odometer, fuel, damage fees, deposit settlement), maintenance blocking, verified booking reviews |
| **M9 (`FR-09`)** | Multi-Role Analytics & Audit Logs | **Planned (`Phase 12`)** | Custom KPI dashboards & charts for **Customer**, **Fleet Owner**, and **Platform Admin**, plus immutable `audit_logs` |
| **M10 (`FR-10`)** | Embedded Prahari AI Integration | **Client Reducer & Specs Ready** | Claim-level fact verifier (`P-01..P-08`) + `$0` free KYC blur/glare/dHash forensics & `tesseract.js` OCR claim verification |
| **M11 (`FR-11`)** | Dedicated Prahari AI Traffic & Self-Healing Project | **Target Capstone Extension** | Companion `Prahari AIOps` service running `k6` stress surges against Drivo, detecting bottlenecks via Prometheus/Loki/Tempo, and triggering guarded auto-healing |

---

## 2. Complete Technology Stack & Justification

| Layer | Selected Technology | Role in System | Key Rationale & Evaluated Alternative |
|---|---|---|---|
| **Frontend Framework** | Next.js 15 (App Router), React 19, TypeScript 5.7 | SSR/CSR hybrid portals (`(public)`, `(auth)`, `(customer)`, `(owner)`, `(admin)`), `/api/*` same-origin proxy | Eliminates cross-origin `SameSite=Strict` cookie friction and separates heavy dashboards from fast public SEO pages. *Alt:* Plain Vite SPA (loses same-origin proxy & SSR). |
| **Styling & Motion** | Tailwind CSS v4, CSS Tokens, GSAP 3 + Lenis, Motion v15 (`LazyMotion strict`) | 4-color brand palette (`#101D35`, `#00C2B8`, `#64748B`, `#F8FAFC`), scoped animations per route group (`<= 40 KB` gzip on auth) | Prevents bundle bloat on auth/public pages while preserving crisp 60fps tactile feedback. *Alt:* Single global Framer bundle. |
| **Client State & Forms** | TanStack Query v5, React Hook Form v7, Zod v4 | Server cache synchronization, invalidation, and strict schema form validation | Prevents stale fleet/KYC state without writing manual Redux reducers. *Alt:* Redux Toolkit. |
| **Backend Runtime** | Node.js 22 LTS, Express.js 4, TypeScript | Modular monolith REST API under `/api/v1/*`, explicit middleware ordering | Simple transaction orchestration (`$transaction`) with clean route modules and low memory overhead. *Alt:* Microservices (unnecessary network latency for MVP). |
| **Database & ORM** | PostgreSQL 16 + Prisma ORM 6 | 25+ ACID tables, row locks (`FOR UPDATE`), SQL `CHECK` constraints, partial unique indexes | Strong concurrency safety for bookings & financial paise totals. *Alt:* MongoDB (weaker multi-document lock/relational integrity). |
| **Security & Auth** | Argon2id (`argon2`), `jsonwebtoken` (HS256), `helmet`, `express-rate-limit`, Node `crypto` | Memory-hard password hashing, Dual-JWT sessions, CSRF header+Origin checks, AES-256-GCM KYC PII encryption | Resistant to GPU cracking, CSRF, XSS token theft, and refresh replay attacks. *Alt:* bcrypt / session IDs only. |
| **Media & Private Vault** | `sharp` v0.35, `file-type`, Cloudinary SDK v2 (`type: 'authenticated'` for KYC), `LocalDiskStorage` | Magic-byte inspection, EXIF/GPS coordinate stripping, multi-width WebP variants, TTL-signed private KYC URLs | Protects user location privacy and government IDs without AWS S3 setup or cost. *Alt:* AWS S3 / Cloudflare R2. |
| **Payments** | Stripe Node SDK (Test Mode) + Webhooks | Hosted Checkout Sessions, signature-verified settlement webhooks, deposit/refund ledger | Zero PCI-DSS card-handling scope; idempotent payment webhook transitions. *Alt:* Razorpay / manual mock status. |
| **Email Service** | Nodemailer + SMTP / Mailpit (Docker Dev) | Verification links, password resets, Owner approval decisions, KYC status & booking receipts | Instant zero-cost local inbox inspection (`:8025`) and seamless production SMTP swap. *Alt:* Resend paid plan. |
| **Free AI / CV Add-On** | `sharp` pixel forensics + `tesseract.js` WASM OCR + Deterministic Claim Engine | `$0` local blur/glare/dHash checks, offline DL text extraction, SQL-grounded `verified/mismatch/unverifiable` verdicts | Works 100% free with zero API billing or keys, gracefully degrading to `unverifiable` under glare. *Alt:* Paid Cloud Vision APIs. |
| **Observability & Chaos** | OpenTelemetry (`@vercel/otel`, `@prisma/instrumentation`), Prometheus (`prom-client`), Loki, Tempo, Grafana + `k6` | `/metrics` counters/histograms, correlated logs/traces, load-testing stress scenarios, AI SRE auto-remediation inputs | Industry-standard telemetry pipeline already pre-wired in `Drivo/infrastructure/observability/`. *Alt:* Paid Datadog/New Relic. |
| **Testing & CI/CD** | Vitest, Supertest, Playwright, `@axe-core/playwright`, Docker, GitHub Actions, Trivy | Real PostgreSQL integration tests, mobile (`390px`) & desktop E2E, WCAG AA audits, CVE image scans | Verifies correctness, security boundaries, and accessibility continuously on every commit. |

---

## 3. System Architecture & Data Flow Diagrams

### 3.1 Full Ecosystem System Architecture (`Drivo` + `Prahari AIOps`)

```mermaid
flowchart TB
    subgraph Clients["Client Layer (Desktop & 390px Mobile)"]
        Cust["Customer Browser / Next.js UI"]
        Owner["Fleet Owner Portal / Capture"]
        Admin["Platform Admin Workbench"]
        SRE["SRE / Evaluator Console"]
    end

    subgraph WebEdge["Frontend Edge & Proxy Layer (Port 3000)"]
        NextApp["Next.js 15 App Router (Route Groups & RoleGuard)"]
        Proxy["Same-Origin Rewrites (/api/* and /media/*)"]
    end

    subgraph BackendCore["Express.js Modular Monolith (Port 5000)"]
        SecChain["Security Chain (Helmet, CORS, CSRF, RateLimiter, CorrelationId)"]
        AuthMod["Auth & RBAC (Argon2id, Dual-JWT, Reuse Revocation)"]
        GovMod["Governance (Owner Approval + Tier-1 & Tier-2 Customer KYC)"]
        FleetMod["Fleet & Media (6-Step Listings, Sharp EXIF/GPS Strip, Signed Vault)"]
        BookMod["Booking & Stripe Engine (FOR UPDATE Locks, Quotes, Webhooks)"]
        AnalyticMod["Analytics & Audit Aggregator (Customer / Owner / Admin KPIs)"]
        PrahariMod["Embedded Prahari (Claim Verifier + Sharp Forensics + Tesseract OCR)"]
    end

    subgraph DataAndExt["Persistence & External Services"]
        PG["PostgreSQL 16 (ACID Tables, CHECKs, Partial Indexes)"]
        CLD["Cloudinary CDN (Public Vehicles & Authenticated 120s-TTL KYC Vault)"]
        SMTP["SMTP / Mailpit (Transactional & Alert Emails)"]
        Stripe["Stripe Test API & Signed Webhooks"]
    end

    subgraph ObservabilityAndAIOps["Dedicated Prahari AI Observability & Self-Healing Project"]
        Telemetry["Prometheus (:9090) + Loki Logs + Tempo OTel Traces + Grafana (:3001)"]
        K6["k6 Traffic Load Generator (Surge, Race & Flood Scenarios)"]
        AIEngine["Prahari AIOps Engine (Anomaly Detector, RCA Classifier & Auto-Healer)"]
    end

    Cust & Owner & Admin --> NextApp
    NextApp --> Proxy --> SecChain
    SecChain --> AuthMod & GovMod & FleetMod & BookMod & AnalyticMod & PrahariMod
    AuthMod & GovMod & FleetMod & BookMod & AnalyticMod & PrahariMod --> PG
    FleetMod & GovMod --> CLD
    AuthMod & GovMod & BookMod --> SMTP
    BookMod <--> Stripe

    BackendCore --> Telemetry
    K6 -- "Synthetic Traffic Surge" --> WebEdge
    K6 -- "Direct Stress Burst" --> BackendCore
    Telemetry -- "Scrape p95 / 5xx / Pool" --> AIEngine
    AIEngine -- "Guardrailed Remediation (Scale / Shed / Limit / Sweep)" --> BackendCore
    SRE --> AIEngine & Telemetry
```

### 3.2 UML Use Case Diagram (All Actors & Feature Boundaries)

```mermaid
flowchart LR
    Customer(["Customer Actor"])
    Owner(["Fleet Owner Actor"])
    Admin(["Platform Admin Actor"])
    PrahariSRE(["SRE / Automated Load Monitor"])

    subgraph Boundary["Drivo + Prahari Ecosystem Boundary"]
        UC1(["Register, Dual-JWT Login & Manage Sessions"])
        UC2(["Submit / Resubmit Full KYC & Selfie"])
        UC3(["Browse /cars, Dates & Live Quotes"])
        UC4(["Reserve Vehicle & Pay via Stripe"])
        UC5(["View Personal Bookings, Invoices & Spend Analytics"])

        UC6(["Apply Owner Business & Track Approval"])
        UC7(["List Vehicles, Upload 4 Photos & Set Discounts"])
        UC8(["Verify Customer KYC on Active Booking Handover"])
        UC9(["Log Pickup/Return Inspections & Maintenance"])
        UC10(["View Fleet Revenue & Utilization Analytics"])

        UC11(["Approve / Flag Fleet Owners & Vehicles"])
        UC12(["Pre-Verify Customer KYC Queue & View Signed Docs"])
        UC13(["Manage Promos, Refunds & Audit Logs"])
        UC14(["View Platform GMV & SLA Analytics"])

        UC15(["Check Auth, RBAC & Signed TTL Guards"])
        UC16(["Run Prahari OCR / Blur Forensics"])
        UC17(["Strip EXIF/GPS & Convert to WebP"])
        UC18(["Flag Mismatch / Escalate to Admin"])
        UC19(["Run k6 Surge Test & Trigger Prahari Auto-Heal"])
    end

    Customer --- UC1 & UC2 & UC3 & UC4 & UC5
    Owner --- UC1 & UC6 & UC7 & UC8 & UC9 & UC10
    Admin --- UC1 & UC11 & UC12 & UC13 & UC14
    PrahariSRE --- UC19

    UC2 -. "<<include>>" .-> UC16
    UC2 -. "<<include>>" .-> UC17
    UC4 -. "<<include>>" .-> UC15
    UC7 -. "<<include>>" .-> UC17
    UC8 -. "<<include>>" .-> UC15
    UC8 -. "<<extend>>" .-> UC18
    UC12 -. "<<include>>" .-> UC16
```

### 3.3 Data Flow Diagram — DFD Level 0 (System Context)

```mermaid
flowchart LR
    Customer["Customer"]
    Owner["Fleet Owner"]
    Admin["Platform Admin"]
    Sys(("0.0 Drivo & Prahari Platform"))
    Cloudinary["Cloudinary Media (Public & Private Vault)"]
    SMTP["SMTP / Mailpit"]
    Stripe["Stripe Payments"]
    PrahariAIOps["Dedicated Prahari AIOps & k6 Engine"]

    Customer -- "Auth, KYC Docs, Search, Booking, Reviews" --> Sys
    Sys -- "Live Catalog, Quotes, Invoices, Verified Replies" --> Customer

    Owner -- "Biz KYC, Car Specs, 4 Photos, Discounts, Handover Check" --> Sys
    Sys -- "Approval State, Rental KYC Brief, Revenue Analytics" --> Owner

    Admin -- "Owner/KYC/Car Decisions, Promos, Refunds" --> Sys
    Sys -- "Alerts, Prahari Claims, Signed KYC Docs, Platform KPIs" --> Admin

    Sys -- "EXIF-Stripped WebP / Authenticated ID Assets" --> Cloudinary
    Cloudinary -- "CDN URLs / 120s Signed URLs" --> Sys
    Sys -- "Verify, Reset, Approval, Receipt Emails" --> SMTP
    Sys -- "Checkout Session / Refunds" --> Stripe
    Stripe -- "Signed Settlement Webhooks" --> Sys
    Sys -- "/metrics, Loki Logs, Tempo OTel Traces" --> PrahariAIOps
    PrahariAIOps -- "k6 Load Surges & Guardrailed Heal Commands" --> Sys
```

### 3.4 Data Flow Diagram — DFD Level 1 (8 Core Processes & 8 Data Stores)

```mermaid
flowchart LR
    subgraph Actors["External Actors"]
        AC["Customer"]
        AO["Fleet Owner"]
        AA["Admin"]
        AK["k6 / SRE"]
    end

    subgraph Procs["Core Processes"]
        P1(("1.0 Auth & Sessions"))
        P2(("2.0 Owner Biz Governance"))
        P3(("3.0 Customer KYC & Prahari OCR"))
        P4(("4.0 Fleet & Sharp Media Pipe"))
        P5(("5.0 Discovery, Booking & Pay"))
        P6(("6.0 Handover, Maint & Reviews"))
        P7(("7.0 3-Role Analytics & Audit"))
        P8(("8.0 Prahari AIOps & Auto-Heal"))
    end

    subgraph Stores["Data Stores"]
        D1[("D1: Users, Sessions & SecurityEvents")]
        D2[("D2: OwnerBiz & Notifications")]
        D3[("D3: CustomerProfile, KycDocs & Reviews")]
        D4[("D4: Branches, Vehicles, Photos & Discounts")]
        D5[("D5: Bookings, Addons, Promos & Payments")]
        D6[("D6: Inspections, Maintenance & Reviews")]
        D7[("D7: AuditLogs & Prahari Incidents")]
    end

    AC --> P1 & P3 & P5 & P7
    AO --> P1 & P2 & P4 & P6 & P7
    AA --> P2 & P3 & P4 & P7
    AK --> P8

    P1 --> D1
    P2 --> D2
    P3 --> D3
    P4 --> D4
    P5 --> D4 & D5
    P6 --> D3 & D5 & D6
    P7 --> D1 & D2 & D3 & D4 & D5 & D6 & D7
    P8 -- "Monitor / Metrics" --> P5 & P4
    P8 --> D7
```

### 3.5 UML Domain Class & Strategy Architecture

```mermaid
classDiagram
    class MediaStorage {
        <<interface>>
        +put(key, buffer) Promise~void~
        +delete(keys) Promise~void~
        +publicUrl(key) string
    }
    class CloudinaryMediaStorage {
        -baseFolder string
        +put(key, buffer) Promise~void~
        +delete(keys) Promise~void~
    }
    class LocalDiskStorage {
        -rootDir string
        +put(key, buffer) Promise~void~
        +delete(keys) Promise~void~
    }
    class PrivateKycVault {
        +putAuthenticated(key, buffer) Promise~void~
        +getSignedUrl(key, ttlSeconds) string
    }
    class KycOcrProvider {
        <<interface>>
        +extractLicenseFields(buffer) Promise~OcrResult~
    }
    class TesseractKycOcrProvider {
        +extractLicenseFields(buffer) Promise~OcrResult~
    }
    class RentalPricingEngine {
        +computeRentalPrice(vehicle, rules, days) QuoteBreakdown
        +applyBestOffer(basePaise, rules, days) int
    }
    class PrahariAIOpsOrchestrator {
        +pollTelemetry(windowSec) MetricSnapshot
        +classifyRootCause(snapshot) RootCause
        +executeSafePlaybook(cause) RemediationResult
        +verifyRecovery(incidentId) IncidentOutcome
    }

    MediaStorage <|.. CloudinaryMediaStorage
    MediaStorage <|.. LocalDiskStorage
    MediaStorage <|.. PrivateKycVault
    KycOcrProvider <|.. TesseractKycOcrProvider
```

---

## 4. Visual Database Architecture & Schema Specification

Drivo relies on **PostgreSQL 16** managed via **Prisma ORM 6**. The diagram below captures the complete relational design combining existing baseline tables with upcoming KYC, booking operations, analytics audit, and Prahari AIOps tables.

### 4.1 Complete Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : owns
    SESSIONS ||--o{ REFRESH_TOKENS : rotates
    USERS ||--o{ SECURITY_EVENTS : triggers
    USERS ||--o| OWNER_BUSINESSES : operates
    OWNER_BUSINESSES ||--o{ OWNER_REVIEW_EVENTS : logs
    OWNER_BUSINESSES ||--o{ BRANCHES : manages
    OWNER_BUSINESSES ||--o{ VEHICLES : owns
    BRANCHES ||--o{ VEHICLES : hosts
    VEHICLES ||--o{ VEHICLE_PHOTOS : has_4_slots
    VEHICLES ||--o{ VEHICLE_DISCOUNTS : offers
    VEHICLES ||--o{ VEHICLE_STATUS_EVENTS : tracks
    VEHICLES ||--o{ MAINTENANCE_LOGS : schedules

    USERS ||--o| CUSTOMER_PROFILES : verifies_kyc
    CUSTOMER_PROFILES ||--o{ KYC_DOCUMENTS : stores_private
    CUSTOMER_PROFILES ||--o{ KYC_REVIEW_EVENTS : records

    USERS ||--o{ BOOKINGS : reserves
    VEHICLES ||--o{ BOOKINGS : booked_in
    PROMO_CODES ||--o{ BOOKINGS : discounts
    BOOKINGS ||--o{ BOOKING_ADDONS : includes
    ADDONS ||--o{ BOOKING_ADDONS : maps
    BOOKINGS ||--o{ PAYMENTS : settles
    BOOKINGS ||--o{ INSPECTIONS : checks
    BOOKINGS ||--o| REVIEWS : receives
    USERS ||--o{ NOTIFICATIONS : reads
    USERS ||--o{ AUDIT_LOGS : writes

    USERS {
        uuid id PK
        string email UK
        string full_name
        string phone
        enum role
        enum status
        datetime email_verified_at
    }
    OWNER_BUSINESSES {
        uuid id PK
        uuid user_id FK
        string business_name
        enum status
        int version
        string_array flagged_fields
    }
    CUSTOMER_PROFILES {
        uuid id PK
        uuid user_id FK
        string license_number_enc
        string license_number_masked
        string license_hash UK
        enum license_vehicle_class
        datetime license_expiry
        datetime date_of_birth
        enum secondary_id_type
        string secondary_id_last4
        enum kyc_status
        jsonb prahari_report
        int version
    }
    KYC_DOCUMENTS {
        uuid id PK
        uuid profile_id FK
        enum slot
        string storage_key
        string sha256
        string d_hash
        float blur_variance
        float glare_ratio
    }
    VEHICLES {
        uuid id PK
        uuid owner_business_id FK
        uuid branch_id FK
        string registration_number
        int daily_rate_paise
        int security_deposit_paise
        enum listing_status
        enum fuel_type
        enum transmission
        int version
    }
    VEHICLE_PHOTOS {
        uuid id PK
        uuid vehicle_id FK
        enum slot
        jsonb variants_urls
        string blur_data_url
    }
    BOOKINGS {
        uuid id PK
        string booking_code UK
        uuid customer_id FK
        uuid vehicle_id FK
        datetime pickup_at
        datetime return_at
        datetime expires_at
        enum status
        enum owner_kyc_status
        decimal total_amount
        decimal deposit_amount
    }
    PAYMENTS {
        uuid id PK
        uuid booking_id FK
        string provider_payment_id UK
        enum payment_type
        enum status
        decimal amount
    }
    PRAHARI_INCIDENTS {
        uuid id PK
        string scenario_name
        string root_cause
        string action_taken
        string outcome
        float p95_before_ms
        float p95_after_ms
        datetime created_at
    }
```

### 4.2 Database Integrity Constraints & Indexing Highlights
- **Monetary Precision:** Fleet rates and discounts store **exact integer paise** (`daily_rate_paise`, `security_deposit_paise`, `value` in `vehicle_discounts`) protected by SQL `CHECK` constraints (`rate > 0`, `deposit >= 0`).
- **Concurrency & Anti-Double-Listing:**
  - Partial unique index `vehicles_active_registration_unique` prevents two non-`ARCHIVED` listings from claiming the same normalized Indian plate (`UPPER(TRIM(...))`).
  - Composite index `bookings(vehicle_id, status, pickup_at, return_at)` supports millisecond overlap checks inside `SELECT ... FOR UPDATE` transactions.
- **PII & Duplicate-ID Protection:**
  - `customer_profiles.license_number_enc` uses AES-256-GCM at application layer; `license_hash` uses keyed HMAC-SHA256 to block multi-account duplicate Driving Licenses without exposing plaintext in logs or queries.

---

## 5. Complete Functional Requirements (`FR-01` to `FR-11`)

### 5.1 `FR-01`: Authentication & Three-Role RBAC (`ADMIN`, `OWNER`, `CUSTOMER`)
- **Description:** Cryptographic session architecture separating volatile browser access JWTs from persistent rotated database sessions across three privilege levels.
- **Core Capabilities:**
  1. Role-locked signup (`CUSTOMER` via `/auth/register`, `OWNER` two-step registration via `/auth/register-owner`); arbitrary `role` tampering returns `400/403`.
  2. Password policy (`12–128` chars, common password blocklist reject), hashed with **Argon2id** (`19 MiB` RAM, cost `2`).
  3. 24-hour email verification token (SHA-256 hashed in `verification_tokens`) dispatched via Nodemailer/Mailpit.
  4. **Dual-JWT Flow:** `30-minute` HS256 JWT stored **strictly in React memory** + `7-day` opaque `drivo_rt` cookie (`HttpOnly`, `SameSite=Strict`) backed by `sessions` + `refresh_tokens`.
  5. **Reuse Family Revocation:** Single-flight refresh rotation (`navigator.locks` + 15s concurrency grace window); replay of an already-used token immediately revokes all tokens in that session family and writes `REFRESH_REUSE_DETECTED`.
  6. **Active Session Control:** Users view active devices/IPs and revoke individual sessions or click **Sign out everywhere** (`/account/security`). Sensitive Admin mutations require fresh authentication (`requireRecentAuth(15)`).

### 5.2 `FR-02`: Owner Verification by Platform Admin
- **Description:** Multi-stage Fleet Partner KYC preventing unvetted accounts from publishing vehicles on public search pages.
- **Workflow (`OwnerApprovalStatus`):**
  1. Owner completes Step 1 (Credentials) + Step 2 (Business Name, Legal Address, Phone) -> lands on non-closable **`PENDING` Approval Gate** (`/owner/pending`), blocked by `requireApprovedOwner` on all fleet/branch writes (`403`).
  2. Admin receives in-app notification bell alert (`notifications`) + transactional Mailpit email -> opens `/admin/owners/[id]`.
  3. Admin executes one of three `version`-locked actions (`409 VERSION_CONFLICT` if stale):
     - **Approve:** Unlocks `/owner/vehicles` + sends activation email.
     - **Request Changes:** Flags specific fields (`flaggedFields`, e.g., `["businessName", "businessAddress"]`) with mandatory guidance message; Owner edits only flagged items and resubmits.
     - **Reject:** Moves to `/owner/rejected` with explicit reason and audit log (`owner_review_events`).

### 5.3 `FR-03`: Two-Tier Customer KYC Verification & Private Vault
- **Description:** Full rental-grade identity verification separating fast platform pre-approval from rental-lot physical confirmation.
- **Submitted Profile Fields:**
  - *Identity:* `fullNameOnLicense`, `dateOfBirth` (server enforces **`age >= 18`**), verified `phone`, residential `addressLine`/`city`/`state`/`postalCode`.
  - *Driving License:* Normalized + AES-256-GCM encrypted `licenseNumber` (masked as `GJ05-XXXX-1234` in UI summaries/logs), HMAC `licenseHash`, `licenseIssuingState`, `licenseVehicleClass` (`LMV` required for 4-wheelers), `licenseIssueDate`, `licenseExpiry` (`> today + 1 day`), plus `LICENSE_FRONT` & `LICENSE_BACK` uploads.
  - *Secondary Proof & Liveness:* `secondaryIdType` (`AADHAAR_MASKED | PAN | PASSPORT | VOTER_ID`), **strictly last-4 digits only** (`12`-digit raw Aadhaar rejected `422`), `SECONDARY_ID` image, `SELFIE` photo (webcam/file), `emergencyContactName`/`Phone`/`Relation` (`Phone !== user phone`), and timestamped consent.
- **Two-Tier Sequence Diagram:**

```mermaid
sequenceDiagram
    actor C as Customer
    participant API as Express KYC Pipe
    participant AI as Free Prahari (Sharp + Tesseract)
    participant CLD as Cloudinary (type = authenticated)
    actor A as Platform Admin (Tier 1)
    actor O as Fleet Owner (Tier 2 - On Booking)

    Note over C,A: Tier 1 — Early One-Time Pre-Verification
    C->>API: Upload 4 Docs + Submit Profile (PUT /customer/kyc)
    API->>AI: Magic-Byte + EXIF/GPS Strip + Blur/Glare/dHash + OCR Diff
    AI-->>API: Claims (verified / mismatch / unverifiable)
    API->>CLD: Upload Authenticated WebP Assets
    API-->>A: Trigger Admin KYC Notification + Mailpit Alert
    A->>API: Request 120s Signed URLs + Review Prahari Claims
    A->>API: POST /admin/kyc/:id/approve (version-locked)
    API-->>C: Status = APPROVED (Eligible for Instant Booking)

    Note over C,O: Tier 2 — Rental Handover Check (When Renting Car)
    C->>API: Creates Booking on Owner Vehicle
    O->>API: GET /owner/bookings/:bookingId/kyc (Scoped Ownership Check)
    API-->>O: Masked Profile + Prahari Match + 90s Signed Docs
    alt Identity & Selfie Match at Pickup
        O->>API: POST /owner/bookings/:id/kyc-verify (VERIFIED)
        API-->>C: Key Handover Proceeds (ACTIVE)
    else Mismatch / Suspicious ID
        O->>API: POST /owner/bookings/:id/kyc-verify (FLAGGED)
        API-->>A: Urgent BOOKING_KYC_FLAGGED Alert + Hold Rental
    end
```

- **Security Invariant:** Editing core ID fields/photos after approval automatically resets `kycStatus = PENDING` for fresh Admin verification.

### 5.4 `FR-04`: Owner Live Car Listing & Cloudinary Image Storage
- **Description:** Production-grade vehicle onboarding workbench converting drafts into moderated public listings without public GPS leaks.
- **Workflow & Rules:**
  - **6-Step Wizard:** (1) Identity & Category/Plate (`make`, `model`, `year`, `registrationNumber` masked publicly as `GJ-05-XX-1234`), (2) Branch & Daily Paise Pricing (`₹300–₹50,000/day`), (3) Multi-Day Non-Stacking Discounts (up to 5 rules: `PERCENT 1–50%` or `FLAT <= 50%` daily rate), (4) 4 Mandatory Photo Slots (`FRONT`, `REAR`, `SIDE`, `INTERIOR`), (5) Amenities & Description, (6) Review & Submit.
  - **Cloudinary Media Pipeline:** Server validates magic bytes, rejects SVG/HTML (`415`), caps file size at `5 MiB` (`413`), enforces `>= 800×600`, runs `Semaphore(2)`, strips ALL EXIF/GPS metadata via `sharp`, renders `480 / 960 / 1600 px` WebP variants + `< 1 KB` `blurDataUrl`, and stores in **Cloudinary** (`CloudinaryMediaStorage`) or **LocalDiskStorage** fallback.
  - **Lifecycle State Machine (`ListingStatus`):**

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Create (Max 10 drafts per business)
    DRAFT --> PENDING_REVIEW: Submit (4 photos required + LISTING_REVIEW=true)
    DRAFT --> LIVE: Submit (4 photos required + LISTING_REVIEW=false)
    PENDING_REVIEW --> LIVE: Admin Approve (version lock)
    PENDING_REVIEW --> REJECTED: Admin Reject (mandatory reason)
    REJECTED --> PENDING_REVIEW: Owner Fix & Resubmit
    LIVE --> PAUSED: Owner Pause
    PAUSED --> LIVE: Owner Resume
    LIVE --> SUSPENDED: Admin Takedown
    SUSPENDED --> LIVE: Admin Reinstate
    DRAFT --> ARCHIVED: Owner Soft-Archive
    PAUSED --> ARCHIVED: Owner Soft-Archive
```

### 5.5 `FR-05`: Customer Browse Cars & Real-Time Availability
- **Description:** High-performance public catalog and interactive detail showcase backed by live PostgreSQL availability filtering.
- **Capabilities:**
  - Multi-parameter filtering on `/cars` (`city`, `branchId`, `pickupAt`, `returnAt`, `bodyCategory`, `transmission`, `fuelType`, `seats`, `minRate`, `maxRate`, `sort`).
  - **Strict Availability Rule:** A vehicle appears ONLY when: `listingStatus = 'LIVE'`, owner business is `APPROVED` (not `SUSPENDED`), zero overlapping bookings in `CONFIRMED | ACTIVE | (PENDING_PAYMENT where expiresAt > NOW())`, and zero overlapping `MaintenanceLog` (`SCHEDULED | IN_PROGRESS`).
  - **Detail Experience (`/cars/[id]`):** Interactive Layer C 4-slot gallery (`VehicleGallery3D`), full-screen lightbox, spec sheet, multi-day best offer preview (`computeRentalPrice`), branch hours, and verified reviews summary.

### 5.6 `FR-06`: Concurrency-Safe Booking Engine, Quotes, Add-Ons & Promos
- **Description:** Guaranteed race-free reservation engine eliminating double-bookings under high concurrency.
- **Transaction & Concurrency Architecture:**
  1. **Quote Endpoint (`POST /api/v1/bookings/quote`):** Computes deterministic integer/decimal totals: `baseAmount = (days × rate) - bestVehicleOffer`, `addonsAmount`, `promoDiscount` (checks validity window, `minBookingAmount`, `maxUses`), `taxAmount`, plus `depositAmount`.
  2. **Booking Hold (`POST /api/v1/bookings`):** Requires verified Customer (`APPROVED` KYC & `licenseExpiry > returnAt`). Executes inside `prisma.$transaction`:
     - Acquires exclusive PostgreSQL row lock: `SELECT id FROM vehicles WHERE id = $1 FOR UPDATE`.
     - Re-verifies availability overlap & maintenance schedules atomically inside the lock.
     - Inserts `Booking` with status `PENDING_PAYMENT` and `expiresAt = NOW() + 15 minutes` (mounted UI `HoldCountdown`).
     - Scheduled cleanup worker / lazy expiration frees unpaid holds automatically.
  3. Customers can cancel (per cancellation cutoff policy) or request conflict-checked date extensions from `/customer/bookings`.

### 5.7 `FR-07`: Stripe Payment Integration & Invoicing
- **Description:** PCI-compliant online checkout with idempotent settlement webhooks and refund reconciliation.
- **Capabilities:**
  - `POST /api/v1/payments/checkout-session`: Creates a Stripe Test Mode Checkout Session for a valid `PENDING_PAYMENT` booking (`metadata.bookingId`, `amount = totalAmount + depositAmount`).
  - **Idempotent Webhook (`POST /api/v1/payments/webhook`):** Mounted with `express.raw()` **before** `express.json()`, verified using `stripe.webhooks.constructEvent()`. Uses unique `providerPaymentId` inside a DB transaction so duplicate Stripe retries settle `PENDING_PAYMENT -> CONFIRMED` **exactly once**, atomically incrementing `promo_codes.currentUses`.
  - Admin manual/partial refunds (`POST /api/v1/payments/:id/refund`) + itemized downloadable/printable rental invoice (`GET /api/v1/bookings/:id/invoice`).

### 5.8 `FR-08`: Pickup/Return Inspections, Maintenance Windows & Reviews
- **Capabilities:**
  - **Pre-Rental Handover (`PENDING_PAYMENT/CONFIRMED -> ACTIVE`):** Requires Tier-2 Owner KYC verification (`VERIFIED`). Staff/Owner logs pickup odometer, fuel `%`, exterior condition notes, and photos (`Inspection(PICKUP)`).
  - **Post-Rental Return (`ACTIVE -> COMPLETED`):** Logs return odometer, fuel deficit calculation, late hours penalty, and damage fee (`damageReported`), computes net security deposit refund, and switches vehicle to `AVAILABLE` or triggers `MaintenanceLog`.
  - **Verified Reviews:** Only customers with a `COMPLETED` booking on a vehicle may post one 1–5 star rating + comment (`Review` table, `bookingId @unique`).

### 5.9 `FR-09`: Analytics Across All Three Roles & Immutable Audit Trail
Every role receives dedicated real-time metrics computed cleanly via indexed SQL aggregations (no placeholder charts):

| Role | Dashboard Route | Core Analytics Metrics & Visuals |
|---|---|---|
| **Customer** | `/customer` & `/customer/analytics` | Total trips completed, total km/days driven, cumulative spend & savings earned (via multi-day offers + promo codes), active booking timeline (`HoldCountdown`), KYC expiration alert countdown |
| **Fleet Owner** | `/owner` & `/owner/analytics` | Monthly/weekly net fleet revenue chart, **Fleet Utilization %** (`booked_days / total_live_car_days`), top-earning car ranking, branch occupancy comparison, inspection damage & turnaround rate, pending Tier-2 KYC queue count |
| **Platform Admin** | `/admin` & `/admin/analytics` | Platform-wide **GMV & Fee Revenue** trends, user & KYC approval funnel (Submission -> Prahari Pre-Check -> Admin SLA time), Owner approval funnel, city/category demand heatmap, fleet listing health breakdown, and filterable **`audit_logs` + `security_events`** forensic viewer |

### 5.10 `FR-10`: Embedded Prahari AI Integration Inside Drivo
1. **Claim-Level Grounded Fact Verifier (`verifyReducer`, `P-01..P-08`):**
   - Structures natural-language customer questions (pricing breakdown, cancellation fees, deposit policies, car availability) into discrete atomic claims cross-checked deterministically against PostgreSQL & `computeRentalPrice`, tagging every claim **`verified`**, **`mismatch`**, or **`unverifiable`**.
2. **100% Free Customer KYC Pre-Screening Pipeline (`$0` API Cost):**
   - **Image Forensics (`sharp`):** Computes Laplacian blur variance (rejects unreadable blurred cards), highlight glare ratio, darkness score, SHA-256 + 64-bit `dHash` across slots to prevent identical or recycled uploads.
   - **Offline OCR (`tesseract.js`):** Extracts text locally via WebAssembly (under 8s timeout budget), parses DL pattern, dates, and name tokens, and displays per-field `verified | mismatch | unverifiable` comparison badges inside Admin `/admin/kyc/[id]` to cut manual review fraud.

### 5.11 `FR-11`: Dedicated Prahari AI Project — Traffic Surge Testing & Autonomous Self-Healing SRE System (`Prahari AIOps`)

After Drivo's core features are operational, a dedicated standalone companion service (**`prahari-aiops`**) connects to Drivo's existing OpenTelemetry + Prometheus + Loki stack to simulate extreme traffic stress and demonstrate **closed-loop autonomous problem diagnosis and self-healing**:

```mermaid
flowchart LR
    Load["k6 Traffic Surge Suite (1500 VUs / Races / Storms)"] -- "Sends Heavy Traffic" --> Drivo["Drivo Web + Express API (3000 / 5000)"]
    Drivo -- "Exposes /metrics, OTel & Pino Logs" --> Obs["Prometheus + Loki + Tempo"]
    Obs -- "Polls Every 5s (p95, 5xx, DB Up, Event Loop)" --> Detector["Prahari AIOps Anomaly Detector (Z-Score & Rules)"]
    Detector --> Classifier["AI Root-Cause Classifier (DB Pool / Sharp / Cache / Flood)"]
    Classifier --> Healer["Guardrailed Auto-Healer (Controls / Scale / IP Shed)"]
    Healer -- "Applies Safe Mitigation" --> Drivo
    Obs -- "Re-Checks 30s Post-Fix" --> Verifier["Recovery Verifier & RCA Logger"]
    Verifier -- "Auto-Resolved / Escalate" --> PrahariDB[("prahari_incidents Table & Grafana")]
```

#### A. Traffic Surge Scenarios Executed by Dedicated Project (`k6` Open-Source Load Engine)
| Scenario | Traffic Profile | Stress Target & Realistic Failure Induced |
|---|---|---|
| **S1 — Catalog Browse Spike** | Ramp `50 -> 1,500` virtual users/sec on `GET /api/v1/vehicles` & `/public/stats` | Exposes uncached SQL sort overhead, raising `drivo_http_request_duration_seconds` `p95 > 800 ms` |
| **S2 — Concurrent Booking Race** | `200` parallel `POST /api/v1/bookings` requests targeting the **same** `vehicleId` & date window | Tests `SELECT ... FOR UPDATE` exclusivity (`1` win, `199` clean `409`), exposes PostgreSQL connection pool exhaustion (`P2024`) |
| **S3 — Photo Upload CPU Storm** | `60` concurrent `POST /photos` multipart streams (`3–5 MiB` JPEGs) | Spikes Sharp worker CPU and Node heap saturation if concurrency semaphore is overloaded |
| **S4 — Auth Credential Flood** | High-rate distributed `POST /auth/login` failures (`> 200 req/s`) | Tests rate-limiter shielding and verifies legitimate customers do not suffer total service degradation |

#### B. How Prahari AI Analyzes & Automatically Solves Each Problem (Closed-Loop Flow)

```mermaid
sequenceDiagram
    participant K6 as k6 Surge Script
    participant API as Drivo Express Backend
    participant PROM as Prometheus / Loki
    participant AI as Prahari AIOps Brain
    participant CTL as Safe Control Plane / Docker

    K6->>API: Surge 1,200 req/s on /vehicles + Upload Storm
    API-->>PROM: p95 shoots 45ms -> 1,350ms, 503 P2024 logs rise
    AI->>PROM: Poll Window (10s) -> Detects Z-Score > 3.5 Anomaly
    AI->>PROM: Correlate Metrics + Loki Error Regex + Tempo Slow Spans
    Note over AI: Diagnosis = DB Pool Saturation + Sharp CPU Contention
    AI->>CTL: Execute Playbook A + B (Enable Graceful Load Shed + Throttle Sharp Semaphore + Scale Replica 1->3)
    CTL->>API: Apply Runtime Controls & Update Upstream Pool
    Note over AI,PROM: Wait 45s Stabilization Window
    AI->>PROM: Re-verify: p95 drops back < 120ms, 5xx < 0.1%
    AI-->>PROM: Record Incident (AUTO_RESOLVED + RCA Summary) & Alert Admin Digest
```

#### C. Automated Remediation Playbook Matrix (Safe, Reversible Controls)
1. **Database Pool Exhaustion / Slow Catalog (`p95 > 500ms` + Prisma `P2024` spikes):**
   - *AI Diagnosis:* Read/query saturation under catalog browse surge.
   - *Automatic Fix:* Activates dynamic short-TTL response caching (`public-stats` / read-heavy `/vehicles` queries) and temporarily sheds non-critical telemetry/background tasks via a guarded internal control endpoint (`X-Prahari-Token`), then clears shedding once `drivo_http_requests_in_flight` normalizes.
2. **Media Processing CPU / Memory Spike (`sharp` latency & heap `> 85%`):**
   - *AI Diagnosis:* Concurrent WebP conversions saturating Node event loop.
   - *Automatic Fix:* Dynamically steps down `Semaphore` concurrency (`2 -> 1`) and returns clean `503 Service Busy (Retry-After: 10)` on `/photos` & `/kyc/documents` **while keeping booking/auth checkout 100% responsive** (priority load shedding!).
3. **Stateless API CPU Saturation (All routes latency elevated, DB healthy):**
   - *AI Diagnosis:* Single Express instance CPU-bound.
   - *Automatic Fix:* Invokes container orchestrator hook (`docker compose up -d --scale backend=3` behind Nginx/Caddy load balancer) and validates latency drop across replicas before scaling down post-surge.
4. **Abusive Flood / Scrapers (`401`/`429` burst ratio `> 40%` from outlier IPs):**
   - *AI Diagnosis:* Automated bot credential stuffing / scraping attack.
   - *Automatic Fix:* Tightens dynamic sliding-window IP blocklist in Express middleware (`15-minute` TTL) and emits `SecurityEvent` alert to Admin dashboard.
5. **Unpaid Hold Lock Contention (Abandoned checkouts holding popular cars):**
   - *AI Diagnosis:* High conflict `409` rate paired with stale `PENDING_PAYMENT` count.
   - *Automatic Fix:* Triggers immediate out-of-band expired-hold reaper job (`DELETE/CANCEL WHERE status='PENDING_PAYMENT' AND expires_at < NOW()`) freeing inventory immediately.

*(Safety Rule: Prahari AIOps uses **idempotent, cooldown-protected, allowlisted control actions** — it never executes unvalidated shell commands or unsupervised production code edits. If post-fix checks fail within 60s, it automatically halts remediation and escalates cleanly to the Platform Admin.)*

---

## 6. Non-Functional Requirements (`NFR-01` to `NFR-07`)

| ID | Category | Measurable Standard / SLA |
|---|---|---|
| **`NFR-01`** | **Performance & Latency** | Catalog/public API `p95 < 150 ms` under baseline load; Next.js landing & `/cars` `LCP < 2.5 s` and `CLS < 0.05` on mobile (`390px`); `(auth)` bundle JS `<= 40 KB` gzip |
| **`NFR-02`** | **Concurrency & ACID Safety** | Zero double-bookings under `>= 50` concurrent booking attempts (`SELECT ... FOR UPDATE`); optimistic `version` locking prevents concurrent Admin overwrites (`409`) |
| **`NFR-03`** | **Security & Privacy (OWASP Top 10)** | Zero JWTs in `localStorage`; Argon2id passwords; magic-byte + EXIF/GPS strip on **all** uploads; AES-256-GCM + HMAC blind-hash for DL PII; Cloudinary `type: 'authenticated'` (`120s` TTL) for KYC documents; raw-body Stripe webhook verification |
| **`NFR-04`** | **Accessibility & Responsive UI** | Full responsive usability from **`390px` mobile** to **`1440px` desktop**; **WCAG 2.1 Level AA** compliance (`0` critical/serious `@axe-core/playwright` violations); reduced-motion parity (`prefers-reduced-motion`) |
| **`NFR-05`** | **Reliability & Graceful Degradation** | Cloudinary auto-fallbacks to `LocalDiskStorage` in Dev/CI; Prahari OCR runs under strict `<= 8 s` timeout degrading cleanly to `unverifiable`; Stripe webhook replays remain idempotent |
| **`NFR-06`** | **Observability & SRE Auditability** | Every HTTP response carries `X-Request-Id` correlating Pino logs (Loki), Prometheus `/metrics`, and OpenTelemetry spans (Tempo), with `prahari_incidents` & `audit_logs` retention |
| **`NFR-07`** | **Maintainability & CI Gates** | Strict TypeScript (`tsc --noEmit`), ESLint, Prettier, Vitest real-DB integration suites, Playwright E2E, multi-stage Alpine Docker builds, and Trivy vulnerability scanning on every push |

---

## 7. External Interface Summary (API Surface Matrix)

| Domain Group | Key Endpoints | Primary Guard |
|---|---|---|
| **Auth & Sessions** | `POST /api/v1/auth/{register, register-owner, login, refresh, logout, logout-all, verify-email, forgot-password, reset-password}`, `GET/DELETE /sessions` | Public / CSRF + `requireAuth` |
| **Owner Governance** | `GET/PATCH /api/v1/owner/business`; `GET/POST /api/v1/admin/owner-applications/*/{approve, request-changes, reject}`, `/admin/notifications/*` | `OWNER` / `ADMIN` + `version` lock |
| **Customer KYC** | `GET/PUT /api/v1/customer/kyc`, `POST/DELETE /api/v1/customer/kyc/documents/:slot`, `GET /kyc/documents/:slot/url`; Admin `/api/v1/admin/kyc/*`; Owner `GET/POST /api/v1/owner/bookings/:bookingId/kyc(-verify)` | `CUSTOMER` / `ADMIN` / Scoped Approved `OWNER` |
| **Fleet & Media** | `GET /api/v1/vehicles/:id?`, `GET /api/v1/public/stats`; Owner `/api/v1/owner/{branches, vehicles, vehicles/:id/{submit, pause, resume, photos, discounts}}`; Admin `/admin/vehicles/:id/{approve, reject, takedown, reinstate}` | Public / Approved `OWNER` / `ADMIN` |
| **Bookings & Stripe** | `POST /api/v1/bookings/quote`, `POST /api/v1/bookings`, `/bookings/:id/{cancel, extend, invoice}`; `POST /api/v1/payments/{checkout-session, webhook, :id/refund}` | Authenticated `CUSTOMER` / Raw Webhook Signature / `ADMIN` |
| **Ops & Analytics** | `POST /api/v1/owner/bookings/:id/inspections/{pickup, return}`, `/api/v1/owner/maintenance/*`, `POST /api/v1/bookings/:id/review`; `/api/v1/{customer, owner, admin}/analytics` | Approved `OWNER` / `CUSTOMER` / `ADMIN` |
| **Observability & AIOps** | `GET /api/v1/health/{,live,ready}`, `GET /metrics`; Dedicated Prahari AIOps `/incidents`, `/surge/status`, `/control/mitigate` | Internal Bearer Token / `X-Prahari-Token` |

---

## 8. Requirement Traceability & Verification Plan

| Requirement | Verification Method | Target Tooling |
|---|---|---|
| `FR-01` Auth & Reuse Defense | Supertest token replay test (`SESSION_REVOKED`) + Password blocklist unit test | Vitest + `drivo_test_db` |
| `FR-02` Owner Governance | Two-step onboarding + Admin `409` concurrency test + `/owner/pending` gate check | Vitest + Playwright |
| `FR-03` Two-Tier KYC Vault | AES-GCM round-trip, GPS EXIF removal, `type: 'authenticated'` signing, Owner IDOR `403`, Prahari OCR mock tests | Vitest + `sharp` metadata + Playwright |
| `FR-04` & `FR-05` Fleet & Browse | 5 MiB / 415 magic-byte boundary tests, Indian plate normalization, date-overlap filter check, WCAG audit | Vitest + Lighthouse + `axe-core` |
| `FR-06` & `FR-07` Booking & Pay | Parallel Promise race (`N=20` concurrent `POST /bookings` yielding exact 1 booking + 19 conflicts), duplicate Stripe webhook replay test | Vitest concurrent test + Stripe Mock |
| `FR-08` & `FR-09` Ops & Analytics | Deposit/damage fee settlement math unit tests + SQL aggregation accuracy assertions across all 3 roles | Vitest + Playwright |
| `FR-10` & `FR-11` Prahari AI & AIOps | `verifyReducer` deterministic state machine tests + `k6` spike test confirming `p95` recovery & automated `prahari_incidents` logging | Vitest + `k6` + Prometheus/Grafana |
