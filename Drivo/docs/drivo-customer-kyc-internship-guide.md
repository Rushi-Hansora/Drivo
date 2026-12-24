# Internship Sprint Module: Customer KYC & Free Prahari AI Verification

**Module ID:** `DRIVO-MOD-KYC-01`  
**Role Framing:** Engineering Manager Assignment -> Developer Intern Implementation Playbook  
**Developer:** Hansora Rushibhai Rajeshbhai (`IT042`)  
**Workspace Constraints:** Zero paid third-party AI/storage services (`$0` / 100% free tooling), no AWS/S3, and all source code authored step-by-step after studying each module.  
**Milestone Alignment:** `Phase 05` (`KYC-01`, `KYC-02`) + Booking-Time Handover Hook (`Phase 09/11` Bridge) + Prahari `FR-10` Pre-Screening Add-On.

---

## Welcome to the Sprint

Your task for this sprint is to design and implement **Customer KYC (Know Your Customer)** for **Drivo**. This is **not a simple CRUD profile form** — because Drivo handles high-value physical assets (vehicles) and regulated PII (Driving Licenses & Government IDs), this module enforces:

1. **Full Real-World Rental Verification:** Personal identity & age gate, normalized Driving License (`LMV` vehicle class + strict future expiry), Secondary Government ID (strictly masked), Live Selfie match, Emergency contact, and timestamped legal consent.
2. **Two-Tier Trust Verification Workflow:**
   - **Tier 1 — Early Admin Pre-Verification:** Customers submit KYC early so checkout is fast when they want to rent. **Platform Admins** verify, flag specific fields for changes, reject, or approve once.
   - **Tier 2 — Rental-Time Fleet Owner Check:** When a pre-verified customer rents a car, the **Fleet Owner** of that specific vehicle performs a scoped handover check against the customer's KYC summary & time-limited signed documents, approving handover or flagging a mismatch to Admin before keys leave the lot.
3. **Zero-Trust Private Document Storage:** Using **Cloudinary (`type: 'authenticated'`)** + Express `sharp` EXIF/GPS stripping + short-lived signed delivery URLs (`120s` TTL) — **never** public CDN URLs.
4. **100% Free Prahari AI Pre-Screen (`$0` API Cost):** Combining `sharp` pixel forensics (blur, glare, duplicate-slot perceptual hash) and local open-source **`tesseract.js` WASM OCR** to cross-check typed form fields against uploaded license text cleanly into `verified | mismatch | unverifiable` claim badges.

> **Manager's Rule:** Before touching code on any ticket, read every file listed in **Section 1**, study the engineering principles in **Section 2**, and complete tickets sequentially (**Ticket 1 -> Ticket 6**). Never store public ID URLs or raw government ID numbers in logs or API lists.

---

## 1. Mandatory Pre-Implementation Reading List (Codebase Study)

Study these existing Drivo files first so your new module follows exact project conventions rather than inventing conflicting patterns:

| Priority | Existing File to Read | Specific Patterns to Extract & Reuse |
|---|---|---|
| 1 | `Drivo/backend/prisma/schema.prisma` | Existing `CustomerProfile` (`L308-L327`), `KycStatus`, `Booking` (`L531-L568`), `OwnerBusiness`, `OwnerReviewEvent`, `NotificationType`, `SecurityEventType` |
| 2 | `Drivo/backend/src/modules/owner/` (`routes`, `schemas`, `service`) & `modules/admin/` (`routes`, `service`) | Role middleware (`requireAuth`, `requireRole`, `requireRecentAuth`), Zod `.strict()`, optimistic `version` locking (`409 VERSION_CONFLICT`), `flaggedFields`, transactional review events, and Mailpit email triggers |
| 3 | `Drivo/backend/src/modules/listings/vehicle-photos.service.ts` | Magic-byte validation (`file-type` dynamic ESM import), `createSemaphore(2)` memory throttle, `SHARP_MAX_INPUT_PIXELS`, `sharp` auto-orient + EXIF/GPS metadata stripping -> WebP |
| 4 | `Drivo/backend/src/modules/listings/media-storage.ts` & `src/config/cloudinary.ts` | Swappable `MediaStorage` Strategy pattern, `getConfiguredCloudinary()`, path-traversal guard (`resolveSafePath`), transaction-first asset cleanup |
| 5 | `Drivo/backend/src/modules/media/media.service.ts` | Observe why `type: 'upload'` (current public folder behavior) is unsafe for `KYC_DOCUMENT` and must be upgraded to `type: 'authenticated'` |
| 6 | `Drivo/frontend/src/lib/prahari/verify-state.ts` & `components/owner/PhotoUploader.tsx` | Prahari `Claim` verdict structure (`verified | mismatch | unverifiable`), XHR upload progress events, single `401` refresh retry, `OwnerBusinessGate` status banner UX |
| 7 | `Drivo/frontend/src/components/ui/` | Reusable primitives: `ActionButton`, `stepper.tsx`, `status-chip.tsx`, `confirm-dialog.tsx`, `dialog.tsx`, `form-field.tsx`, `Price.tsx`, `DrivoLoader.tsx` |

---

## 2. Engineering Decisions & Study Concepts (Why We Design It This Way)

### 2.1 Storage Decision: Cloudinary Authenticated vs. Cloudflare (`R2` / `Turnstile`)

| Architecture Question | Decision | Why (Explain This to Your Guide) |
|---|---|---|
| **Where are KYC images stored?** | **Cloudinary (`type: 'authenticated'`)** via server upload stream + **Private `LocalDiskStorage`** in Dev/CI | Unlike car showcase photos, Driving Licenses contain address, DOB, photo, and ID numbers. Default Cloudinary uploads create guessable/permanent public URLs. Using `type: 'authenticated'` blocks unauthenticated CDN fetches (`401/404` unless signed with HMAC `api_secret` + expiry timestamp). It reuses our existing Cloudinary credentials (`$0` extra cost) and requires zero AWS/S3 SDKs. |
| **Why not Cloudflare R2 right now?** | Deferred (`PrivateMediaStorage` adapter keeps it swappable) | Cloudflare R2 requires billing/card activation and an `@aws-sdk/client-s3` SigV4 dependency. Keeping storage behind an interface lets us swap to R2 in one adapter file later if traffic grows. |
| **Where does Cloudflare fit cleanly?** | Optional edge layer (**Cloudflare Turnstile**), not file storage | Turnstile provides free invisible bot mitigation on `/login`, `/register`, and `/kyc/submit` endpoints. It complements Cloudinary rather than replacing document storage. |
| **What about offline Dev & GitHub CI?** | Authenticated local Express stream route | When Cloudinary env vars are absent/test-mode, `PrivateMediaStorage` writes to `UPLOAD_DIR/private/kyc/...` (outside static `/media/*`!) and serves bytes only through an auth-checked, short-lived HMAC token endpoint (`Cache-Control: no-store, private`). |

### 2.2 PII Protection: Encryption & Blind Indexing
- Never log raw `licenseNumber`, `secondaryIdLast4`, `dateOfBirth`, or signed document URLs in Pino request logs.
- **Study Pattern — Dual Storage for Sensitive IDs (`licenseNumber`):**
  1. **Encrypted Value (`licenseNumberEnc`):** Encrypt using Node built-in `crypto` **AES-256-GCM** (`KYC_ENCRYPTION_KEY` 32-byte secret + unique 12-byte IV + 16-byte authTag per record). Decrypted only when the owning Customer, Admin reviewer, or authorized Pickup Owner views detail.
  2. **Masked Display (`licenseNumberMasked`):** Precomputed safe string (e.g., `GJ05-XXXX-1234`) safe for summary lists and notifications.
  3. **Duplicate / Ban Check (`licenseHash`):** Keyed **HMAC-SHA256** (`hmac(KYC_HASH_KEY, normalize(licenseNumber))`) with a DB unique index on approved profiles so two different accounts cannot verify the same Driving License — without exposing plaintext in index scans!

### 2.3 Security Invariant: Re-Verification on Edit
- **Rule:** If a customer with `APPROVED` KYC uploads a new Driving License or changes their `licenseNumber` / `dateOfBirth` / `licenseExpiry`, the backend **must automatically demote `kycStatus` back to `PENDING`** (clearing `verifiedAt` and setting `ownerKyc` checks to re-verify). A user must never pass verification with Document A and silently swap in Document B.

### 2.4 Free Prahari AI Pre-Screen Design (`100% Free / $0 Cost`)
Study how real document-intelligence pipelines separate deterministic CV checks from OCR extraction:

1. **Layer 1 — Pure Node + `sharp` Image Forensics (`< 40ms`, $0 cost):**
   - **Blur Score (Laplacian Variance):** Convert grayscale crop to raw luminance matrix via `sharp().grayscale().raw()`, convolve 3×3 Laplacian kernel `[0,1,0; 1,-4,1; 0,1,0]`, compute variance. Low variance = blurry card -> reject before saving (`422 KYC_PHOTO_BLURRY`).
   - **Glare & Darkness Check:** Inspect pixel luminance histogram: reject if `> 18%` pixels `>= 252` (flash blowout over text) or mean luminance `< 45` (too dark).
   - **Slot Duplicate & Replay Protection:** Compute SHA-256 + 64-bit **difference hash (dHash)** (`9×8` grayscale resize comparing adjacent horizontal pixels). Block submitting the identical image for both `FRONT` & `BACK` or copying `SECONDARY_ID` into `SELFIE`.
2. **Layer 2 — Offline `tesseract.js` OCR + Claim Verifier (`Apache-2.0`, $0 cost):**
   - Install **`tesseract.js`** in `Drivo/backend` (runs local WASM OCR in Node; zero external API calls, zero billing; cache trained data cleanly or reuse worker pool with `Semaphore(1)` to cap RAM in Docker).
   - Preprocess crop with `sharp` (grayscale, normalize contrast, sharpen, resize width `~1400px`) before feeding to `tesseract.js` to drastically improve recognition accuracy.
   - Extract candidate claims via deterministic Indian DL / ID patterns:
     - Driving License Regex (`^[A-Z]{2}[-\s]?\d{2}[-\s]?(?:19|20)\d{2}[-\s]?\d{6,7}$` normalized)
     - Date extraction (`DD/MM/YYYY`, `DD-MM-YYYY`, `YYYY-MM-DD`) mapped cleanly against `dateOfBirth` and `licenseExpiry`
     - Name token match (normalized uppercase split tokens, fuzzy Levenshtein / token overlap ratio)
   - Emit **Prahari Claim Verdicts** matching `frontend/src/lib/prahari/verify-state.ts`:
     - `verified`: High OCR confidence + normalized match with form input
     - `mismatch`: High OCR confidence + explicit conflict (e.g., typed expiry `2032-05-10`, detected `2026-01-12`!) -> triggers amber/red warning badge for Admin
     - `unverifiable`: OCR confidence `< 60%` or glare obscured text -> **never guesses or hallucinates**; marks human Admin check required.
   - *Resilience Rule:* Run OCR asynchronously (or bounded timeout `<= 8s` behind an `AbortSignal`/timeout wrapper) so if OCR fails on an unusual card format, KYC submission **never crashes** — it records `overallVerdict: 'unverifiable'` and queues cleanly for Admin review.

---

## 3. Complete Data & Schema Specification

### 3.1 Required Form Fields & Server Validation Rules (Zod `.strict()`)

#### Group 1 — Personal Identity & Contact
- `fullNameOnLicense`: `string`, trimmed `2–120` chars (must match legal DL name)
- `dateOfBirth`: `ISO date`, server validates age `>= 18` years on submission date (and configurable minimum age per high-tier booking later)
- `phone`: `string` matching `/^[+\d\s()-]{7,20}$/` (syncs to `User.phone` if empty)
- `addressLine`: `string`, `5–250` chars
- `city`: `string`, `2–80` chars
- `state`: `string`, `2–80` chars
- `postalCode`: `string`, `4–12` chars (`^\d{6}$` supported for Indian PIN codes)

#### Group 2 — Driving License
- `licenseNumber`: `string`, normalized (uppercase, strip spaces/hyphens for blind hash comparison), `6–24` chars matching `/^[A-Z0-9-]{6,24}$/`
- `licenseIssuingState`: `string`, `2–60` chars
- `licenseVehicleClass`: enum `['LMV', 'LMV_NT', 'MCWG_LMV', 'HMV_LMV']` (must authorize 4-wheel passenger cars)
- `licenseIssueDate`: `ISO date` (`<= today`, optionally warning/flag if held `< 1` year)
- `licenseExpiry`: `ISO date` (strictly **`> today + 1 day`**)
- `licenseFront` & `licenseBack`: uploaded authenticated WebP slots (`>= 600×400`, `<= 5 MiB`, EXIF/GPS stripped)

#### Group 3 — Secondary Government ID & Live Selfie
- `secondaryIdType`: enum `['AADHAAR_MASKED', 'PAN', 'PASSPORT', 'VOTER_ID']`
- `secondaryIdLast4`: exact `4` alphanumeric chars (`^[A-Z0-9]{4}$` — **strictly last 4 digits only**, never accept 12-digit raw Aadhaar in backend!)
- `secondaryIdFront`: uploaded authenticated WebP slot (`>= 600×400`, `<= 5 MiB`)
- `selfie`: uploaded authenticated WebP slot (`>= 480×480`, `<= 5 MiB`, supports webcam capture in browser UI + file upload fallback)

#### Group 4 — Emergency Contact & Legal Consent
- `emergencyContactName`: `string`, `2–100` chars
- `emergencyContactPhone`: `string`, valid phone, Zod `.refine()` **cannot equal applicant's `phone`**
- `emergencyContactRelation`: enum `['PARENT', 'SPOUSE', 'SIBLING', 'FRIEND', 'COLLEAGUE', 'OTHER']`
- `consentAccepted`: boolean literal `true` -> persists server `consentAcceptedAt = new Date()`

### 3.2 Database Schema Changes (`prisma/schema.prisma`)

Study your existing `CustomerProfile` & `Booking` models before writing a forward migration (`npx prisma migrate dev --name customer_kyc_two_tier_prahari`):

1. **Expand Enums:**
   - `KycStatus`: `NOT_SUBMITTED`, `PENDING`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED` (plus computed `EXPIRED` detection when `licenseExpiry <= NOW()`)
   - `OwnerKycCheckStatus` (New — for Booking Tier 2): `NOT_REQUIRED`, `PENDING_CHECK`, `VERIFIED`, `FLAGGED`
   - `KycDocumentSlot` (New): `LICENSE_FRONT`, `LICENSE_BACK`, `SECONDARY_ID`, `SELFIE`
   - `SecondaryIdType` (New): `AADHAAR_MASKED`, `PAN`, `PASSPORT`, `VOTER_ID`
   - `LicenseVehicleClass` (New): `LMV`, `LMV_NT`, `MCWG_LMV`, `HMV_LMV`
   - `KycReviewAction` (New): `SUBMITTED`, `RESUBMITTED`, `APPROVED`, `CHANGES_REQUESTED`, `REJECTED`, `OWNER_VERIFIED`, `OWNER_FLAGGED`
   - Add to `NotificationType`: `KYC_PENDING_APPROVAL`, `KYC_RESUBMITTED`, `BOOKING_KYC_FLAGGED`
   - Add to `SecurityEventType`: `KYC_SUBMITTED`, `KYC_RESUBMITTED`, `KYC_APPROVED`, `KYC_CHANGES_REQUESTED`, `KYC_REJECTED`, `KYC_DOC_VIEWED`, `BOOKING_KYC_VERIFIED`, `BOOKING_KYC_FLAGGED`

2. **Expand `CustomerProfile` (`customer_profiles`):**
   - Personal & DL text/metadata columns listed in Section 3.1 (`licenseNumberEnc`, `licenseNumberMasked`, `licenseHash` partial/conditional unique check, `flaggedFields String[]`, `reviewMessage`, `prahariReport Json?`, `submittedAt`, `version Int @default(1)`).
   - Replace plain public URL strings (`licenseFrontUrl` / `licenseBackUrl`) with private storage keys (or keep columns clearly typed as private `storageKey` identifiers + `blurDataUrl` thumbnails cleanly).

3. **Create `KycDocument` (`kyc_documents`) or Structured Slot Table:**
   - Columns: `id`, `profileId` (`FK`), `slot` (`KycDocumentSlot`), `storageKey`, `sha256`, `dHash`, `width`, `height`, `blurVariance`, `glareRatio`, `createdAt`. `@@unique([profileId, slot])`.
   - *Why a child table?* Tracks per-slot forensic metrics (SHA-256, dHash, blur score) without bloating `CustomerProfile`, and cleans up cleanly on replacement.

4. **Create `KycReviewEvent` (`kyc_review_events`):**
   - Columns: `id`, `profileId`, `bookingId?`, `actorId`, `action` (`KycReviewAction`), `message`, `fields String[]`, `createdAt`. Mirrors `OwnerReviewEvent` for audit traceability.

5. **Add Tier-2 Booking Verification Columns on `Booking` (`bookings`):**
   - `ownerKycStatus OwnerKycCheckStatus @default(PENDING_CHECK)`
   - `ownerKycVerifiedById String? @db.Uuid`
   - `ownerKycVerifiedAt DateTime?`
   - `ownerKycNotes String?`
   - *Why add to `Booking` now?* Keeps your schema migration forward-compatible with Phase 09 Bookings and lets us test the full Tier-2 Owner verification flow cleanly right away via automated integration tests and Owner UI!

---

## 4. Access Control & Security Matrix (Strict Least Privilege)

| Capability / Resource | `CUSTOMER` | `ADMIN` (Tier 1 Pre-Verify) | Approved `OWNER` (Tier 2 Rental Check) |
|---|---|---|---|
| **View/Edit Own KYC Profile** | Yes (edit allowed only in `NOT_SUBMITTED`, `CHANGES_REQUESTED`, `REJECTED`; editing an `APPROVED` profile resets to `PENDING`) | Read-only profile + full review decision | Read-only summary **ONLY** for customers with an active/upcoming `Booking` (`CONFIRMED` / `PENDING_PAYMENT` / `ACTIVE`) on **this Owner's vehicle** |
| **View Signed Document Photos (`120s` TTL)** | Own docs only | Any pending/under-review customer (`SecurityEventType.KYC_DOC_VIEWED` audit logged!) | Customer docs **ONLY** while booking status requires check (`CONFIRMED` / `PENDING_CHECK`), expires after return (`COMPLETED`/`CANCELLED`) |
| **Modify Customer KYC Text/Photos** | Own profile only | **NO** (read-only rule matches Admin Vehicle Moderation) | **NO (`403 FORBIDDEN`)** |
| **Approve / Request Changes / Reject Global KYC** | **NO** | **YES** (optimistic `version` lock + mandatory reason/fields + email & audit trail) | **NO** (Owner cannot globally reject a customer across the whole platform) |
| **Verify or Flag Customer on Specific Rental Booking** | **NO** | Oversight if flagged | **YES** (`VERIFIED` clears pickup check; `FLAGGED` blocks pickup & alerts Admin immediately!) |

---

## 5. Step-by-Step Implementation Tickets (Sprint Roadmap)

Work through these **6 tickets in order**. Complete the study task and verification gate before moving to the next ticket.

### Ticket KYC-01: Database Migration, Crypto Helpers & Validation Contracts
- **Objective:** Upgrade `schema.prisma` for full KYC fields, `KycDocument`, `KycReviewEvent`, and Tier-2 `Booking` check columns; implement AES-256-GCM + HMAC blind-index utilities and Zod schemas.
- **Files to Create / Update:**
  - `Drivo/backend/prisma/schema.prisma` + new migration folder
  - `Drivo/backend/src/config/env.ts` & `.env.example` (add `KYC_ENCRYPTION_KEY`, `KYC_HASH_KEY`, `PRAHARI_OCR_ENABLED=true`, `KYC_MIN_DRIVER_AGE=18`)
  - `Drivo/backend/src/modules/kyc/kyc.crypto.ts` (encrypt, decrypt, blindHash, maskId)
  - `Drivo/backend/src/modules/kyc/kyc.schemas.ts` (Zod `.strict()` validators + age & future-expiry checks)
- **Key Edge Cases to Handle:**
  - Reject 12-digit Aadhaar patterns in `secondaryIdLast4` (`422` explicit privacy error).
  - Verify `emergencyContactPhone !== userPhone` after normalizing digits.
  - Validate `encryptionKey` length cleanly in dev/test with safe fallback warning only in `test`, hard requirement in `production`.
- **Acceptance Gate:** `npx prisma migrate dev` succeeds, existing `64/64` Vitest tests remain green, unit tests pass on round-trip encryption + masking + age `< 18` rejection.

### Ticket KYC-02: Private Authenticated Media Vault (`Cloudinary` + Secure `LocalDisk`)
- **Objective:** Ensure KYC documents can NEVER be accessed without short-lived cryptographic authorization.
- **Files to Create / Update:**
  - `Drivo/backend/src/modules/kyc/private-media-storage.ts` (`PrivateMediaStorage` interface extending `MediaStorage` concept with `putPrivate(key, buffer)` + `getSignedUrl(key, ttlSeconds, options?)` using Cloudinary `type: 'authenticated'` + `cloudinary.utils.private_download_url` / signed `cloudinary.url(..., { type: 'authenticated', sign_url: true, expires_at })`, and HMAC-token local streaming fallback)
  - `Drivo/backend/src/modules/kyc/kyc-upload.middleware.ts` (`multer` memoryStorage, `5 MiB` cap, single-file multipart `413` guard)
  - `Drivo/backend/src/modules/media/media.service.ts` (reconcile `KYC_DOCUMENT` RBAC & deprecate unsafe unsigned public signing for KYC slots)
- **Security Checks:**
  - Reuse `file-type` magic bytes + SVG/XML block + `sharp` auto-orient + **strip ALL EXIF/GPS tags** + convert to WebP (`max width 1600px`, preserve legible DPI for OCR!).
  - Signed URL endpoint sets `Cache-Control: no-store, private` and logs `KYC_DOC_VIEWED` on Admin/Owner opens.
- **Acceptance Gate:** Uploading non-image or SVG returns `415`; uploading a photo with GPS EXIF strips GPS completely (verify via `sharp(buf).metadata()`); unauthenticated `GET` to local private file fails `401/403`.

### Ticket KYC-03: 100% Free Prahari AI Pre-Screen Engine (`sharp` + `tesseract.js`)
- **Objective:** Add deterministic computer-vision quality checks, anti-replay hashing, and local WASM OCR claim comparison (`$0` API cost).
- **Dependency Setup (Backend):** Install `tesseract.js` (`Apache-2.0`). Pre-configure language data path / worker reuse with concurrency limit (`1`) so memory stays bounded.
- **Files to Create:**
  - `Drivo/backend/src/modules/kyc/prahari-forensics.ts` (Laplacian blur variance, highlight glare %, darkness mean, 64-bit dHash, duplicate SHA-256 across slots)
  - `Drivo/backend/src/modules/kyc/prahari-ocr.service.ts` (`KycOcrProvider` interface + `TesseractKycOcrProvider` with `sharp` threshold/contrast preprocessing + `compareKycClaims(profile, ocrText)` emitting `Claim[]` `{ field, expected, detected, status: 'verified' | 'mismatch' | 'unverifiable', confidence }`)
- **Design Rules:**
  - **Mockable Provider Pattern:** Inject `KycOcrProvider` into tests so Vitest suite runs fast (`< 50ms`) with deterministic OCR text fixtures, while live dev/prod runs real `tesseract.js` cleanly!
  - **Strict Boundary:** OCR runs under timeout (`<= 8000ms`); any OCR failure gracefully records `unverifiable` so legitimate customers are never blocked if Tesseract cannot read a weathered laminate card.
- **Acceptance Gate:** Blurry synthetic PNG fails quality check (`422`); uploading identical image to `LICENSE_FRONT` and `LICENSE_BACK` is rejected (`422 DUPLICATE_DOCUMENT_IMAGE`); unit tests verify `verified`, `mismatch` (date/DL mismatch), and `unverifiable` (low confidence) claim outputs.

### Ticket KYC-04: Backend APIs — Customer Submit, Admin Pre-Verify & Owner Booking Check
- **Objective:** Implement the complete Two-Tier REST API + Mailpit emails + Admin Notifications + Reusable Rental Eligibility Gate.
- **Files to Create / Update:**
  - `Drivo/backend/src/modules/kyc/kyc.service.ts` (Customer submit/resubmit, slot management, `requireVerifiedCustomerKyc` eligibility guard checking `APPROVED && expiry > untilDate`, Tier-1 Admin queue/approve/request-changes/reject with `version` lock, Tier-2 Owner booking verification + escalation notification)
  - `Drivo/backend/src/modules/kyc/kyc.controller.ts` & `kyc.routes.ts`
  - `Drivo/backend/src/modules/kyc/kyc.rate-limiters.ts` (e.g. submit/upload `30 / 15m`, signed doc view `60 / 15m`)
  - `Drivo/backend/src/modules/mail/mail.service.ts` (Customer KYC approved / changes-requested / rejected templates + Owner flagged escalation alert to Admin)
  - Wire routes in `Drivo/backend/src/app.ts`, `modules/admin/admin.routes.ts`, and `modules/owner/owner.routes.ts`:
    - **Customer:** `GET /api/v1/customer/kyc`, `POST /api/v1/customer/kyc/documents/:slot`, `DELETE /api/v1/customer/kyc/documents/:slot`, `PUT /api/v1/customer/kyc` (submit/resubmit), `GET /api/v1/customer/kyc/documents/:slot/url`
    - **Admin (Tier 1):** `GET /api/v1/admin/kyc`, `GET /api/v1/admin/kyc/:profileId`, `GET /api/v1/admin/kyc/:profileId/documents`, `POST /api/v1/admin/kyc/:profileId/{approve, request-changes, reject}`
    - **Owner (Tier 2, `requireApprovedOwner`):** `GET /api/v1/owner/bookings/:bookingId/kyc`, `POST /api/v1/owner/bookings/:bookingId/kyc-verify` (`decision: 'VERIFIED' | 'FLAGGED'`, optimistic lock, scopes strictly via `vehicle.ownerBusinessId === req.ownerBusiness.id`)
- **Acceptance Gate:** `409` on stale `version`, `403` when Owner requests KYC for a customer with no booking on that Owner's fleet, email verified in Mailpit on Admin decision & Owner flag.

### Ticket KYC-05: Frontend Customer Stepper, Admin Review Workbench & Owner Check Drawer
- **Objective:** Build clean, responsive (`390px` mobile + `1440px` desktop), WCAG AA UI reusing Drivo's `LazyMotion strict`, `stepper.tsx`, `ActionButton`, and 4-color palette (`#64748B`, `#F8FAFC`, `#00C2B8`, `#101D35`).
- **Routes & Components to Build:**
  - **Customer Dashboard (`/customer`):** Persistent status card (`Complete KYC for Instant Rentals` / `Pending Review` / `Action Required — X flagged fields` / `Verified until <expiry>`).
  - **Customer KYC Wizard (`/customer/kyc`):** 4-step stepper using `components/ui/stepper.tsx`:
    1. *Personal Details & Emergency Contact* (with age `>= 18` hint)
    2. *Driving License Details & Private Front/Back Upload* (live XHR progress bar + instant blur/duplicate feedback)
    3. *Masked Secondary ID (`last 4 digits` auto-enforced) & Live Selfie Upload / Webcam Capture*
    4. *Consent & Final Review* (clear indication of flagged fields if resubmitting after `CHANGES_REQUESTED`)
  - **Admin KYC Review Queue (`/admin/kyc` & `/admin/kyc/[id]`):** Filter tabs (`PENDING`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`, `FLAGGED_BOOKINGS`), side-by-side **Secure Document Viewer** (`Zoom / Rotate / Slot switcher`, fetching `120s` URLs), **Prahari Claim Comparison Panel** (`verified` green / `mismatch` red / `unverifiable` slate pills), per-field flag checkboxes, and `ConfirmDecision` modal.
  - **Owner Rental Verification Panel (`components/owner/BookingCustomerKycPanel.tsx` + preview route `/owner/bookings`):** Scoped read-only customer card showing `Admin Verified Badge`, Customer DL masked number, Expiry vs Return Date green check, live Selfie vs DL comparison viewer, and `[Verify & Allow Handover]` / `[Flag Mismatch to Admin]` buttons.
- **Acceptance Gate:** `tsc --noEmit`, `eslint`, and `next build` clean; mobile `390px` layout verified with zero horizontal overflow; `useEffect` timers/signed URLs refresh cleanly without stale image breaks.

### Ticket KYC-06: End-to-End Verification, Concurrency & Accessibility Sign-Off
- **Objective:** Prove correctness through automated tests against real PostgreSQL (`drivo_test_db`) and headless browser QA.
- **Test Suites to Write:**
  - `Drivo/backend/tests/kyc.test.ts` (Supertest + Vitest): Customer submission, age/expiry guards, EXIF GPS removal, duplicate-slot rejection, PII masking + blind hash collision detection, Admin optimistic lock `409`, Tier-2 Owner IDOR (`403` across unrelated vehicles/bookings), Owner flag escalating to Admin notification, Prahari claim verdict cases.
  - `Drivo/frontend/tests/kyc.spec.ts` (Playwright + `@axe-core/playwright`): Full Customer upload/submit -> Admin request-changes -> Customer resubmit -> Admin approve -> Seeded Booking Owner Tier-2 check; zero `axe` WCAG serious/critical violations across `1440px` and `390px`.

---

## 6. Manager's Code Review Checklist (Must Pass Before Merging Any Ticket)

- [ ] **No Public ID URLs:** Zero raw `res.cloudinary.com/.../image/upload/...` URLs stored or returned for KYC slots; all Cloudinary ID assets use `type: 'authenticated'` + TTL-signed URLs.
- [ ] **EXIF/GPS Stripped:** Confirmed via `sharp(buffer).metadata()` test asserting no `exif` / GPS location leakage on persisted images.
- [ ] **No Raw PII in Logs/DTOs:** `licenseNumber` masked (`XXXX`) in Pino logs and summary APIs; Aadhaar strictly capped to masked last-4 chars.
- [ ] **Two-Tier Boundary Enforced:** Customer cannot rent until Tier-1 Admin approves; Tier-2 Owner can only inspect KYC for active bookings on their own fleet and cannot mutate global `CustomerProfile`.
- [ ] **100% Free Prahari Verified:** Zero paid API dependencies; OCR timeout handled cleanly with `unverifiable` fallback.
- [ ] **UI Token & Motion Discipline:** `(customer)`, `(admin)`, and `(owner)` UI uses shared `LazyMotion strict` (`m.*` only) + Drivo 4-color palette (`#64748B`, `#F8FAFC`, `#00C2B8`, `#101D35`) + zero console errors + `0` axe WCAG AA violations.

---

## 7. Next Action (When You Are Ready to Build)

Reply with **"Start Ticket KYC-01"** when you want to begin coding. Following your **Vanish / Mentor Workflow**, I will walk you through **one file at a time**, explaining every line's purpose before you write it into your codebase.
