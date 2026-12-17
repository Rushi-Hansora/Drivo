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
