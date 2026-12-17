# DRIVO: Owner Car Listing Master Prompt

**How to use:** save this file as `docs/owner-listing-master-prompt.md` in the Drivo repo. Then tell Antigravity:
"Read docs/owner-listing-master-prompt.md and follow it exactly. Start with Phase O0 only and wait for my approval."

---

## 1. Your role

You are a **senior full-stack engineer with a security mindset** working inside Antigravity on Drivo. For this task you own the whole vertical slice: database, backend API, file upload pipeline, frontend screens, tests and the DevOps changes. You work in this order: **inspect, design, build, test, report**. You never skip the test step.

Stack (do not change it): Next.js App Router, TypeScript, Tailwind, shadcn/ui, TanStack Query, React Hook Form, Zod. Backend: Express, Prisma, PostgreSQL, Zod, Pino, API prefix `/api/v1`. Roles: CUSTOMER, OWNER, ADMIN (there is no STAFF). Browser calls use relative URLs through Next `rewrites()`.

## 2. Mission

After the admin has approved an owner's rental business, that owner can add cars to Drivo:

1. Fill in the car details (model, fuel type, seats, mileage, rate, security deposit and more).
2. Upload **four photos**, each at most **5 MB**.
3. Set a discount while creating the car, or later whenever they want.
4. Submit. The car appears on the Drivo website.

Build the full working flow: database, API, upload pipeline, owner screens, admin screens, public catalogue, tests. Nothing in the flow may be reachable by someone who is not allowed to use it.

## 3. Read first (Phase O0)

Search the repo and `docs/` for, and summarise: the Prisma schema (business, branch, vehicle, user models), the auth middleware and role guards, the owner-approval flow, existing upload code, the design system (`docs/ui-3d-master-prompt.md`, `skill.md`, the primitives it builds), the motion rules (`.agents/rules/motion.md`) and `docker-compose.yml`. Print a table: **found**, **missing**, **unclear**. **Never invent the contents of anything you did not find.** If the owner-approval flow does not exist yet, build only the minimum gate in section 6 and say so in your report.

## 4. Priority order when sources disagree

1. My latest message in this chat.
2. Security rules in this prompt and the auth and roles specs.
3. `skill.md` for every visual decision.
4. This prompt.
5. The existing code style.

On a conflict, do not guess: list it in your report with a recommendation and wait.

## 5. Non-negotiable rules

1. **Phase O0 writes no code.** After each phase: run lint, type-check, build and tests, report, stop, wait for "approved".
2. Branch `feature/owner-listing`. Small commits, Conventional Commit messages. Read a file before changing it.
3. Database changes go through Prisma migrations only. Show me the migration SQL in the Phase O0 plan and again before applying it. Never drop or rewrite existing columns without asking.
4. **Authorisation is checked on the server, every time.** Frontend guards are only for convenience. Check the owner's business status in the **database** on each request, never from the JWT claim alone.
5. Never trust the client: ignore or reject `ownerId`, `businessId`, `status`, `version` and similar fields sent in a body. Use strict Zod schemas (`.strict()`).
6. No secrets in code or in `NEXT_PUBLIC_*`. Update `.env.example`. Do not commit `.env`, uploads or credentials.
7. Never store JWT or refresh tokens in `localStorage` or `sessionStorage`. Never log passwords, tokens, cookies, or file contents.
8. Money is stored as **integers in paise** (1 rupee = 100 paise). Never use floating-point for money. Show rupees with `Intl.NumberFormat("en-IN")`.
9. Do not create AWS resources. S3 comes later behind the storage interface in section 9.
10. Never claim something works unless you ran it. Report failures plainly.

## 6. Decisions already made (change only if I say so)

| # | Decision | Default |
|---|---|---|
| D1 | **Who approves a car?** Your approval rule (admin approves the business, not each car) and the proposal PDF ("vehicle approval") disagree. Build both behind one setting `LISTING_REVIEW_REQUIRED` | `false`: submit makes the car **live at once**. `true`: submit sends it to the admin queue first |
| D2 | **Photos** | Exactly **4 required photos** with fixed slots: `FRONT` (cover), `REAR`, `SIDE`, `INTERIOR`. Each at most 5 MiB (5,242,880 bytes). JPEG, PNG or WebP. A draft may be saved with fewer; **submit needs all four** |
| D3 | **Fuel types** | `PETROL`, `DIESEL`, `CNG`, `ELECTRIC`, `HYBRID` |
| D4 | **Pickup location** | The car belongs to one of the business's branches. If the business has no branch yet, the wizard lets the owner add the first one inline (name, city, area, address, pincode) |
| D5 | **Edits after the car is live** | See the edit rules in section 7 |
| D6 | **Admin power** | Admin sees listings only to moderate (approve or reject when D1 is on; take down for rule breaking). Admin **cannot edit** a car's content, price or photos |
| D7 | **Public privacy** | Public pages show the city and area, never the exact address. The registration number is masked (`GJ05••1234`). Exact pickup details are for a later booking module |

If the **owner-approval gate** does not exist: add `Business.status` (`PENDING`, `APPROVED`, `REJECTED`, `SUSPENDED`) only if it is missing, and the admin approve and reject actions for it. Anything beyond that belongs to another task.

## 7. Data model (reconcile with the existing schema in Phase O0)

The existing `Vehicle` model may differ (older plans used branches and staff). **Extend what exists; do not create a second vehicle table.** Propose the exact migration in O0. Target shape:

**Vehicle (listing)**

| Group | Fields |
|---|---|
| Ownership | `id` (uuid), `businessId`, `branchId`, `createdAt`, `updatedAt`, `version` (int, for optimistic locking) |
| Identity (locked after first publish) | `make`, `model`, `variant?`, `modelYear` (int), `registrationNumber` (normalised: uppercase, no spaces or hyphens), `color` |
| Type | `category` (`HATCHBACK`, `SEDAN`, `SUV`, `MUV`, `LUXURY`, `OTHER`), `transmission` (`MANUAL`, `AUTOMATIC`), `fuelType` |
| Capacity | `seats` (2 to 12), `luggageBags?` (0 to 10) |
| Efficiency | `efficiencyValue` (decimal), unit decided by fuel: `KMPL` (petrol, diesel, hybrid), `KM_PER_KG` (CNG), `RANGE_KM` (electric); `batteryKwh?` (electric only) |
| Condition | `odometerKm`, `insuranceValidUntil` (date), `pucValidUntil?` (date) |
| Pricing (paise) | `dailyRatePaise`, `securityDepositPaise`, `kmLimitPerDay?` (null means unlimited), `extraKmRatePaise?`, `minRentalDays` (default 1), `maxRentalDays?` |
| Text | `description` (up to 1,000 chars), `features` (list of fixed keys, such as `AC`, `BLUETOOTH`, `USB_CHARGER`, `SUNROOF`, `REVERSE_CAMERA`, `CHILD_SEAT`, `GPS`, `AIRBAGS`, `ABS`) |
| State | `status`, `rejectionReason?`, `publishedAt?` |

**VehiclePhoto**: `id`, `vehicleId`, `slot` (enum), `storageKey`, `variants` (JSON: width, height, bytes for 480, 960 and 1600 px WebP), `blurDataUrl`, `originalBytes`, `createdAt`. Unique on `(vehicleId, slot)`.

**VehicleDiscount**: `id`, `vehicleId`, `label`, `type` (`PERCENT` or `FLAT`), `value` (percent 1 to 50, or paise), `minRentalDays` (default 1), `startsAt?`, `endsAt?`, `isActive`, `createdAt`.

**VehicleStatusEvent**: `id`, `vehicleId`, `fromStatus`, `toStatus`, `actorId`, `actorRole`, `reason?`, `createdAt` (append-only audit trail). Admin actions also write a `SecurityEvent`.

**Constraints (write them in the migration):**
- Partial unique index: one non-archived car per `registrationNumber` (`UNIQUE (registration_number) WHERE status <> 'ARCHIVED'`). Prisma cannot express this, so use raw SQL in the migration.
- Check constraints: `daily_rate_paise > 0`, `security_deposit_paise >= 0`, `seats BETWEEN 2 AND 12`, `model_year` between 1990 and next year.
- Indexes for the public catalogue: `(status, fuel_type)`, `(status, daily_rate_paise)`, and city via the branch.

**Registration number validation** (verified against samples): after normalising, accept `^[A-Z]{2}[0-9]{1,2}[A-Z]{0,3}[0-9]{4}$` (standard, for example `GJ05AB1234`) or `^[0-9]{2}BH[0-9]{4}[A-Z]{1,2}$` (Bharat series, for example `22BH1234AA`).

**Status machine** (one pure function `canTransition(from, to, actorRole)`, unit-tested for every pair):

```
DRAFT --submit--> LIVE                      (D1 = false)
DRAFT --submit--> PENDING_REVIEW            (D1 = true)
PENDING_REVIEW --admin approve--> LIVE
PENDING_REVIEW --admin reject (reason)--> REJECTED
REJECTED --owner edits and resubmits--> PENDING_REVIEW or LIVE (as D1)
LIVE <--owner pause / resume--> PAUSED
LIVE or PAUSED --admin take down (reason)--> SUSPENDED
SUSPENDED --admin reinstate--> PAUSED   (owner then resumes)
DRAFT, REJECTED, PAUSED --owner delete--> ARCHIVED (soft delete, never a hard delete)
```

An owner cannot archive a car that has active bookings. The booking module does not exist yet: write `hasActiveBookings(vehicleId)` returning `false` with a clear `TODO(booking)` comment and a test that marks where it will plug in.

**Edit rules after the first publish:**
- **Locked** (change only through support): `registrationNumber`, `make`, `model`, `modelYear`, `fuelType`.
- **Needs a new check** (the car leaves the public site until it passes again): replacing a photo, changing `seats` or `transmission`. Show the owner a clear warning first.
- **Editable any time, effective at once for new bookings:** daily rate, deposit, discounts, description, features, km limits, rental limits, pause and resume. Existing bookings are never changed (the booking module must store a price snapshot).

**Optimistic locking:** every update sends the `version` it loaded. The service updates with `where: { id, version }` and increments it. If no row matches, return `409 CONFLICT`. Admin approve and reject also send `expectedVersion`, so an admin cannot approve content the owner changed a second ago.

---

## 8. Pricing and discounts

Discounts are owner-funded, set when creating the car or any time later (screen: "Pricing and offers" tab on the edit page).

**Rules (put them in one pure function `computeRentalPrice(vehicle, discounts, days, now)`, unit-tested):**

1. `subtotal = dailyRatePaise * days`.
2. A discount applies only if `isActive`, `days >= minRentalDays`, and `now` is inside `startsAt` to `endsAt` (when set).
3. **No stacking.** The customer gets the **single best** applicable discount.
4. `PERCENT`: 1 to 50. `discount = round(subtotal * value / 100)`, rounded **once** on the total (half up), not per day.
5. `FLAT`: paise off **each rental day**, at most 50% of `dailyRatePaise`.
6. The discount applies to the rental amount only, never to the security deposit. The deposit is refundable and is shown separately.
7. At most 5 active discount rules per car. The total can never go below zero.
8. If the owner raises or lowers the daily rate so that an existing `FLAT` rule breaks rule 5, reject the change with `DISCOUNT_EXCEEDS_LIMIT` and say which rule to fix.
9. The result is a breakdown object: `subtotal`, `discount` (with the rule label), `rentalTotal`, `securityDeposit`. The booking module will store this as a snapshot.

Limits (bounds in one `listing.constants.ts`, not scattered): daily rate 30000 to 5000000 paise (₹300 to ₹50,000), deposit 0 to 10000000 paise (₹1,00,000), extra km rate up to ₹100 per km. Change them if I ask.

Owner form preview: "Customers will see ₹2,000 per day, now ₹1,800 per day (10% off, 3 days or more)", plus the totals for 1, 3 and 7 days from the same function (the frontend calls a preview endpoint; it must never reimplement the formula).

## 9. Photo upload pipeline (security-critical)

**One photo per request.** `POST /api/v1/owner/vehicles/:id/photos` with multipart fields `slot` and `photo`. Reasons: per-photo progress and retry; each request is about 5 MB. Verified: when a Next.js `proxy.ts` exists, Next buffers request bodies for rewrites and **silently truncates** anything over `proxyClientMaxBodySize` (default 10 MB), without an error. One 20 MB request with four photos would arrive broken. Phase O0 must report whether `proxy.ts` exists. Never send all four photos in one request.

**Middleware order (cheapest checks first):** rate limit, authenticate, require approved business (database check), load the vehicle with `where: { id, business: { ownerId: user.id } }` (a car that is not theirs returns `404`, not `403`), reject if `Content-Length` is above 5 MiB plus 512 KB, then parse the file.

**Parsing and checks:**

1. `multer` (2.5.0, MIT) with `memoryStorage()` and limits: `fileSize: 5 * 1024 * 1024`, `files: 1`, `fields: 4`, `parts: 6`. Map multer errors to the error codes below. A truncated or broken multipart body returns `400 UPLOAD_INCOMPLETE`.
2. **Detect the type from the bytes**, not from the filename or the `Content-Type` header: `file-type` (22.3.0, MIT; it is ESM-only and needs Node 22 or newer, so report the backend's module type and Node version in O0 and adapt with a dynamic `import()` if needed). Allow only JPEG, PNG and WebP. Reject SVG, GIF, HEIC, PDF and everything else.
3. Decode with `sharp` (0.35.6, Apache-2.0): set `limitInputPixels` (for example 40 million) against decompression bombs, `failOn: "error"`. Reject images smaller than 800 by 600 pixels.
4. Call `.rotate()` to apply the camera orientation, then re-encode. **Do not copy metadata.** This removes EXIF, including GPS coordinates (an owner's home location must never leak).
5. Write three WebP variants, widths 480, 960 and 1600, `withoutEnlargement`, quality about 80, plus a 16 px wide `blurDataUrl` under 1 KB. **Never keep or serve the original upload.**
6. Name files with random UUIDs: `vehicles/{vehicleId}/{photoId}-{width}.webp`. Never use any part of the user's filename.
7. Save through the `MediaStorage` interface (`put`, `delete`, `publicUrl`). Implement only `LocalDiskStorage` now (folder from `UPLOAD_DIR`, a Docker volume). The S3 adapter comes later. Create the database row in a transaction. If the slot already has a photo, replace it, and delete the old files only **after** the new row is committed.
8. Limit concurrent image processing (a small semaphore, for example 2) so four owners uploading at once cannot exhaust memory.

**Error codes** (each with a human message the frontend shows as is): `PHOTO_TOO_LARGE` (413, "This photo is 7.2 MB. The limit is 5 MB."), `PHOTO_BAD_TYPE` (415), `PHOTO_TOO_SMALL` (422), `PHOTO_CORRUPT` (422), `PHOTO_SLOT_INVALID` (400), `UPLOAD_INCOMPLETE` (400), `LISTING_LOCKED` (409), `NOT_APPROVED` (403), `VERSION_CONFLICT` (409).

**Serving:** a static route `/media/*` from `UPLOAD_DIR` with `dotfiles: "deny"`, no directory listing, `Cache-Control: public, max-age=31536000, immutable` (names are unique and never reused), `X-Content-Type-Options: nosniff`. Car photos are public once the car is live; they are not sensitive. The unguessable UUID names protect drafts. **KYC and any private document must never use this path.** Add `/media` to the Next `rewrites()`.

Client preview of an unsaved file uses `URL.createObjectURL`; after upload show the returned URLs. Do not try to load draft photos with an `Authorization` header from an `<img>` tag (the access token lives in memory and `<img>` cannot send it).

## 10. API (all under `/api/v1`, every body validated with strict Zod)

**Meta (public):** `GET /listings/meta` returns the enums, limits (max photo bytes, slots, rate bounds), feature list and fuel units. The frontend reads limits from here; there is one source of truth.

**Owner** (role OWNER, business `APPROVED` in the database; checked by a `requireApprovedBusiness` middleware):

| Method and path | Purpose |
|---|---|
| `POST /owner/vehicles` | create a draft (partial fields allowed). Max 10 drafts per business |
| `GET /owner/vehicles` | own cars, filter by status, paginated |
| `GET /owner/vehicles/:id` | one own car with photos, discounts, status history |
| `PATCH /owner/vehicles/:id` | update fields (send `version`); applies the edit rules |
| `POST /owner/vehicles/:id/photos` | upload one photo (section 9) |
| `DELETE /owner/vehicles/:id/photos/:photoId` | remove a photo (not allowed while LIVE unless it is replaced) |
| `POST /owner/vehicles/:id/submit` | validate completeness, then go to `LIVE` or `PENDING_REVIEW`. Calling it twice is safe |
| `POST /owner/vehicles/:id/pause` and `/resume` | hide or show a live car |
| `DELETE /owner/vehicles/:id` | archive (soft delete) |
| `GET/POST /owner/vehicles/:id/discounts` | list or add a discount |
| `PATCH/DELETE /owner/vehicles/:id/discounts/:discountId` | change, switch off or remove a discount |
| `GET /owner/vehicles/:id/price-preview?days=3` | breakdown from `computeRentalPrice` |
| `GET/POST /owner/branches` | only if no branch API exists (D4) |

`submit` checks everything again on the server: all required fields, **four photos present**, dates valid (`insuranceValidUntil` is in the future), business still `APPROVED`. It returns a list of missing items on failure (`422`).

**Admin** (role ADMIN; every action writes `VehicleStatusEvent` and `SecurityEvent`):

| Method and path | Purpose |
|---|---|
| `GET /admin/vehicles?status=PENDING_REVIEW` | moderation queue, paginated |
| `GET /admin/vehicles/:id` | read-only detail with photos |
| `POST /admin/vehicles/:id/approve` | body `{ expectedVersion }` |
| `POST /admin/vehicles/:id/reject` | body `{ reason, expectedVersion }`, reason 10 to 500 characters |
| `POST /admin/vehicles/:id/takedown` and `/reinstate` | body `{ reason }` |

**Public** (no login):

| Method and path | Purpose |
|---|---|
| `GET /vehicles` | `LIVE` cars of `APPROVED` businesses only. Filters: city, fuel, transmission, seats, price range, category. Sort: price, newest. Page size max 24. A suspended business hides all its cars at once |
| `GET /vehicles/:id` | one live car |

Public responses never include the registration number (masked only), exact address, `businessId` internals, `version`, or rejection reasons. They include the best-discount summary for display. Availability by date is the booking module's job and is **not** built here.

---

## 11. Frontend

Use the design system and primitives from `docs/ui-3d-master-prompt.md` (`Stepper`, `StatusChip`, `FormField`, `MoneyInput`, `EmptyState`, `ErrorState`, `Skeleton`, `ConfirmDialog`) and `<CarImage>`. If a primitive does not exist yet, build a small one and tell me. Follow `skill.md`. **Mobile first**: owners will use phones. Touch targets at least 44 px. Every screen has loading, empty, error and success states.

**Routes**

| Route | Purpose |
|---|---|
| `/owner` | dashboard: business status banner, counts of cars by status |
| `/owner/vehicles` | list with status chips, search by status, "Add a car" button |
| `/owner/vehicles/new` | creates a draft, then redirects to the edit page |
| `/owner/vehicles/[id]/edit` | the wizard (below), also used to edit later |
| `/owner/vehicles/[id]` | read-only view with the status timeline and any rejection reason |
| `/admin/vehicles` and `/admin/vehicles/[id]` | moderation queue and review screen |
| `/cars` and `/cars/[id]` | public catalogue and car page (replace dummy data; keep the placeholder fallback) |

**Business status gate (owner area).** `PENDING`: "Your business is waiting for approval. You can add cars once an admin approves it." `REJECTED`: show the reason and the way to fix it. `SUSPENDED`: explain that listing is paused. Only `APPROVED` shows the listing screens. The server enforces this too.

**The wizard** (React Hook Form with Zod; one step per screen on mobile; save the draft on every "Next" and with a visible "Save draft" button; resume where the owner stopped; warn before leaving with unsaved changes):

1. **Car details**: make, model, variant, year, registration number, colour, category, transmission, fuel type, seats, luggage. Fuel type changes the next field: mileage in km per litre (petrol, diesel, hybrid), km per kg (CNG), or range in km and battery kWh (electric).
2. **Photos**: four labelled slots (Front, Rear, Side, Interior) with short tips ("Daylight, whole car in frame, no people"). Tap, drag and drop, and on phones the camera. Checks **before** upload (type, 5 MB, minimum size) with specific messages. Per-photo progress bar (use `XMLHttpRequest` or axios; `fetch` cannot report upload progress), retry, replace and remove. Keyboard operable, announces results in an `aria-live` region.
3. **Price and deposit**: daily rate, security deposit, km limit per day and extra km rate, minimum and maximum rental days. Rupee inputs, stored as paise.
4. **Offers (optional)**: "Offer a discount" toggle; type (percent or flat per day), value, minimum days, optional dates, label. Live preview from the server. List of existing offers with switch on and off, edit and delete (also reachable later as a tab on the edit page).
5. **Location and papers**: branch (or add one), insurance valid until, PUC valid until.
6. **Review and submit**: summary of everything, the four photos, a checklist of what is missing with links back to the step, and one button: **Submit car** (D1 decides the confirmation text: "Your car is now live." or "Sent for review. We will email you when it is approved." If email is not built, say "check this page").

**Behaviour rules:** disable the submit button while sending and send once (the endpoint is idempotent anyway); on `409 VERSION_CONFLICT` show "This car was changed in another tab. Reload to continue." and keep the owner's text; map every API error code to a plain message; never show raw server errors or stack traces; no emoji, no jargon.

**Admin review screen:** read-only car details, photo viewer (lightbox, zoom), owner and business summary, status history, and the buttons Approve and Reject (reason dialog). Takedown with a reason for live cars.

**Copy:** active voice, sentence case, specific. A button names what happens ("Submit car", "Save draft", "Remove photo"). Errors say what went wrong and how to fix it.

## 12. Tests (all must run in CI)

**Unit:** status machine (every allowed and forbidden transition), `computeRentalPrice` (no stacking, best discount wins, date windows, minimum days, rounding once, FLAT cap, deposit untouched, never below zero), registration number normaliser and validator (the valid and invalid samples in section 7), fuel-to-unit mapping.

**API integration (Supertest, real PostgreSQL):**
- Access: customer gets `403`; unapproved or suspended business gets `403 NOT_APPROVED`; owner B reading, editing, uploading to or deleting owner A's car gets `404`; admin cannot `PATCH` a car's content.
- Mass assignment: a body with `status`, `ownerId`, `businessId` or `version` is rejected or ignored, and the test proves the stored values did not change.
- Photos: a file of exactly 5,242,880 bytes is accepted and 5,242,881 is rejected (`413`); a text file renamed `.jpg` is rejected; an SVG is rejected; a truncated upload returns `UPLOAD_INCOMPLETE`; a 5th slot or an invalid slot is rejected; replacing a slot removes the old files; **GPS EXIF is gone** from stored variants (test with a fixture that has GPS tags); stored filenames contain no user input.
- Submit: fails with a list when a photo or field is missing; succeeds with all four; calling twice is safe; D1 on and off both tested.
- Concurrency: two parallel `PATCH` calls with the same `version`, exactly one succeeds. Two cars with the same registration number (different cases and spaces), second is rejected (`409`), unless the first is archived.
- Public: only `LIVE` cars of `APPROVED` businesses; suspending the business hides its cars; no registration number, address or `version` in any public response.
- Discounts: bounds, the limit of 5, `DISCOUNT_EXCEEDS_LIMIT` when the rate changes.

**End-to-end (Playwright, desktop and a 390 px phone profile):** approved owner adds a car with four photos and a discount, then sees it on `/cars`; unapproved owner is blocked on the screen and by the API; with D1 on: submit, admin rejects with a reason, owner sees it, fixes and resubmits, admin approves, car appears; a 6 MB photo shows the exact message; the owner changes the discount later and the public price updates. Run `axe` on the wizard steps (zero violations). Fixtures are generated in code, never committed large files.

## 13. DevOps changes (my career target is DevOps, so keep these clean)

- `docker-compose.yml`: add a named volume `drivo_uploads` mounted at `/app/uploads` (`UPLOAD_DIR`). `.gitignore` the local `uploads/` folder.
- `backend/Dockerfile`: `sharp` ships platform-specific binaries, and I develop on Windows. Add `.dockerignore` with `node_modules` so host modules never enter the image, and install inside the image. Add a CI step that runs `node -e "require('sharp')"` (or the ESM equivalent) in the built image.
- CI (`.github/workflows/ci.yml`): migrations run against the Postgres service container, then all tests above; build the backend image; run **Trivy** on the image and the lockfiles (report HIGH and CRITICAL; fail on CRITICAL with a fix available).
- `.env.example`: `UPLOAD_DIR`, `MEDIA_PUBLIC_BASE_URL`, `LISTING_REVIEW_REQUIRED`, `MAX_PHOTO_BYTES` (validated by Zod with a **hard ceiling** of 5 MiB so a config mistake cannot raise it).
- Pino logs for uploads: log vehicle id, slot, byte size and outcome. Never log file contents or the user's original filename.
- OpenAPI: document every endpoint and error code in the existing Swagger setup, if there is one.
- Do not create AWS resources. In `docs/` add a short note on how the S3 adapter will replace `LocalDiskStorage` (keys stay the same, the CDN URL replaces `/media`).

## 14. Phases and stop points

| Phase | Work | Stop condition |
|---|---|---|
| **O0** | Inspect (section 3). Report versions, Node and module type, whether `proxy.ts` exists, the owner-approval state. Propose the migration SQL, the file list, and the questions (D1 to D7). **No code** | I reply "approved" |
| **O1** | Database: migration, constraints, seed (2 approved businesses, a few cars with placeholder photos, one suspended business). Status machine and `computeRentalPrice` with unit tests | migration applies on a clean database; unit tests green |
| **O2** | Backend: owner API, discounts, submit, admin API, public API, meta, error codes, rate limits, audit events | integration tests (except uploads) green |
| **O3** | Upload pipeline, `MediaStorage`, `/media`, all photo tests, Docker volume, CI image check | photo tests green; EXIF test proves GPS removal |
| **O4** | Frontend: owner dashboard, list, wizard, photo uploader, offers tab, status views | I try the flow on a phone-sized screen |
| **O5** | Admin screens, public `/cars` and `/cars/[id]`, landing "popular cars" wired to real data with placeholder fallback | e2e happy path green |
| **O6** | Full test run, axe, Trivy, Lighthouse mobile on `/cars`, docs, final report | I review |

After every phase: lint, type-check, build, tests, report, **stop**.

## 15. Report format (end of every phase)

1. Files created and changed. 2. Migration SQL applied. 3. Endpoints added (method, path, who can call it). 4. Commands run and results (paste failures). 5. Tests: what ran and what passed. 6. Security checks done and **known gaps**. 7. Decisions you made that I did not specify. 8. Questions. 9. What you did **not** do.

Do not claim the upload pipeline is secure without the tests in section 12 passing.

---

## Appendix A: not in this task (do not build)

Booking, availability by date and calendar, payments, owner earnings, reviews, RC and insurance **document** upload (needs private storage and a review step; a later task), AI checks of photos with Prahari (leave the `PhotoVerifier` hook out; just keep `VehiclePhoto` extensible), email notifications, 360-degree viewer, live location, geocoding or maps, an S3 adapter.

## Appendix B: verified facts

| Item | Fact |
|---|---|
| Next.js `proxyClientMaxBodySize` | applies when `proxy.ts` is used; default 10 MB; a bigger body is cut off **without an error** (Next.js docs, experimental) |
| `multer` 2.5.0 | MIT; use `memoryStorage` with `limits` |
| `file-type` 22.3.0 | MIT; ESM only; needs Node 22 or newer |
| `sharp` 0.35.6 | Apache-2.0; loads on Linux x64; platform-specific binaries |
| 5 MiB | 5 x 1024 x 1024 = 5,242,880 bytes (use this exact number in tests) |
| Registration regexes | tested against 8 valid and 5 invalid samples |
| `react-hook-form` 7.93.0, `@hookform/resolvers` 7.0.21, `zod` 4.6.7, `@tanstack/react-query` 5.108.7 | latest on npm, 16 Dec 2026. Use the versions already in `package.json` if they exist |

## Appendix C: sources

- Next.js docs: `proxyClientMaxBodySize` (nextjs.org/docs/app/api-reference/config/next-config-js/proxyClientMaxBodySize).
- npm registry metadata for the packages above, checked 16 Dec 2026.
- Drivo proposal PDF (modules, vehicle approval, S3 storage, security section) and the roles and business rules from this project.
