# Database Schema & Data Integrity Specification
## Drivo — PostgreSQL 16 & Prisma ORM (`backend/prisma/schema.prisma`)

**Document ID:** `DRIVO-DB-v2.0`  
**Database Engine:** PostgreSQL 16 (`postgres:16-alpine`, host port `5433:5432`, Docker volume `drivo_postgres_data`)  
**ORM & Migration Tooling:** Prisma ORM `^6.16.0` (`@prisma/client`)  
**Schema Scale:** **25 Enums** · **25 Models (Tables)** · **4 Applied Migrations** · **4 SQL Check Constraints** · **1 Partial Unique Index**  
**Date:** 2026-12-22

---

## 1. Migration History & Schema Evolution

| Migration ID | Domain Focus | Key DDL Changes |
|---|---|---|
| `20261210094414_init` | Week 1 Core Fleet & Booking Schema | Created base tables (`users`, `customer_profiles`, `branches`, `vehicle_categories`, `vehicles`, `vehicle_images`, `addons`, `promo_codes`, `bookings`, `booking_addons`, `payments`, `inspections`, `maintenance_logs`, `reviews`, `audit_logs`) + core enums & indexes |
| `20261211070210_auth_sessions` | Dual-JWT Sessions & Security Audit | Added `UserStatus`, `RefreshTokenStatus`, `VerificationPurpose`, `SessionRevokeReason`, `SecurityEventType`; added `sessions`, `refresh_tokens`, `verification_tokens`, `security_events` + auth fields on `users` |
| `20261214150152_owner_approval_flow` | Fleet Owner Governance | Added `OWNER` role, `OwnerApprovalStatus`, `OwnerReviewAction`, `NotificationType`; created `owner_businesses`, `owner_review_events`, `notifications` |
| `20261217123733_owner_car_listing` | Owner Car Listing, Photos & Moderation | Added `VehicleBodyCategory`, `EfficiencyUnit`, `ListingStatus`, `VehiclePhotoSlot`, `VehicleDiscountType`, `FuelType.CNG`, `OwnerApprovalStatus.SUSPENDED`, 4 vehicle moderation `SecurityEventType` values; added `vehicle_photos`, `vehicle_discounts`, `vehicle_status_events`; added partial unique index + 4 `CHECK` constraints |

---

## 2. Entity-Relationship (ER) Domain Overview

```text
+-------------------+         1:1         +-------------------------+
|      users        |<------------------->|    customer_profiles    |
|  (CUSTOMER/OWNER/ |                     | (KYC license docs/stat) |
|   ADMIN/STAFF)    |---+                 +-------------------------+
+-------------------+   |
   | 1:N        | 1:1   | 1:N (Notifications / Reviews / Audit)
   v            |       +--------------------------------------------+
+-----------+   |                                                    |
|  sessions |   v                                                    v
+-----------+  +------------------+  1:N   +--------------------+  +---------------+
   | 1:N       | owner_businesses |------->|      branches      |  | notifications |
   v           | (version-locked) |        +--------------------+  +---------------+
+-----------+  +------------------+                  | 1:N
|refresh_   |       | 1:N   | 1:N                    |
|tokens     |       |       v                        v
+-----------+       |  +-------------------+   +------------------+
(tokenHash,         |  |owner_review_events|   |     vehicles     |<-- 1:N -- vehicle_photos (4 slots JSONB)
 rotation link)     |  +-------------------+   | (version-locked, |<-- 1:N -- vehicle_discounts (paise/%)
                    |                          |  CHECK + partial |<-- 1:N -- vehicle_status_events
                    +------------------------->|  unique plate)   |<-- 1:N -- maintenance_logs
                                               +------------------+
                                                     | 1:N
                                                     v
+-------------+    1:N     +------------------+  +------------------+  1:N  +-------------+
| promo_codes |----------->|     bookings     |->| booking_addons   |<------|   addons    |
+-------------+            | (expires_at +    |  +------------------+       +-------------+
                           |  overlap index)  |
                           +------------------+
                              | 1:N     | 1:1
                              v         v
                      +----------+   +---------+   +-------------+
                      | payments |   | reviews |   | inspections | (PICKUP/RETURN)
                      +----------+   +---------+   +-------------+
```

---

## 3. Complete Enum Catalog (25 Enums)

| Domain | Enum Name | Exact Values |
|---|---|---|
| **Auth & RBAC** | `UserRole` | `CUSTOMER`, `OWNER`, `STAFF`, `ADMIN` |
| **Auth & RBAC** | `UserStatus` | `INVITED`, `ACTIVE`, `SUSPENDED` |
| **Auth & Sessions** | `RefreshTokenStatus` | `ACTIVE`, `USED`, `REVOKED` |
| **Auth & Tokens** | `VerificationPurpose` | `EMAIL_VERIFY`, `PASSWORD_RESET`, `STAFF_INVITE` |
| **Auth & Sessions** | `SessionRevokeReason` | `LOGOUT`, `LOGOUT_ALL`, `USER_REVOKED`, `PASSWORD_CHANGE`, `PASSWORD_RESET`, `REUSE_DETECTED`, `ACCOUNT_SUSPENDED` |
| **Security Audit** | `SecurityEventType` | `REGISTERED`, `LOGIN_SUCCEEDED`, `LOGIN_FAILED`, `LOGOUT`, `LOGOUT_ALL`, `SESSION_REVOKED`, `REFRESH_GRACE_REISSUED`, `REFRESH_REUSE_DETECTED`, `PASSWORD_CHANGED`, `PASSWORD_RESET_REQUESTED`, `PASSWORD_RESET_COMPLETED`, `EMAIL_VERIFIED`, `STAFF_INVITED`, `INVITE_ACCEPTED`, `ACCOUNT_SUSPENDED`, `ACCOUNT_REACTIVATED`, `OWNER_REGISTERED`, `OWNER_RESUBMITTED`, `OWNER_APPROVED`, `OWNER_CHANGES_REQUESTED`, `OWNER_REJECTED`, `VEHICLE_APPROVED`, `VEHICLE_REJECTED`, `VEHICLE_TAKEDOWN`, `VEHICLE_REINSTATED` |
| **Owner Governance** | `OwnerApprovalStatus` | `PENDING`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`, `SUSPENDED` |
| **Owner Governance** | `OwnerReviewAction` | `SUBMITTED`, `RESUBMITTED`, `APPROVED`, `CHANGES_REQUESTED`, `REJECTED` |
| **Notifications** | `NotificationType` | `OWNER_PENDING_APPROVAL`, `OWNER_RESUBMITTED` |
| **Customer KYC** | `KycStatus` | `PENDING`, `APPROVED`, `REJECTED` |
| **Vehicle Specs** | `Transmission` | `AUTOMATIC`, `MANUAL` |
| **Vehicle Specs** | `FuelType` | `PETROL`, `DIESEL`, `CNG`, `ELECTRIC`, `HYBRID` |
| **Vehicle Specs** | `VehicleBodyCategory` | `HATCHBACK`, `SEDAN`, `SUV`, `MUV`, `LUXURY`, `OTHER` |
| **Vehicle Specs** | `EfficiencyUnit` | `KMPL`, `KM_PER_KG`, `RANGE_KM` |
| **Listings Lifecycle** | `ListingStatus` | `DRAFT`, `PENDING_REVIEW`, `LIVE`, `PAUSED`, `REJECTED`, `SUSPENDED`, `ARCHIVED` |
| **Listing Photos** | `VehiclePhotoSlot` | `FRONT`, `REAR`, `SIDE`, `INTERIOR` |
| **Listing Offers** | `VehicleDiscountType` | `PERCENT`, `FLAT` |
| **Fleet Runtime** | `VehicleStatus` | `AVAILABLE`, `RENTED`, `MAINTENANCE`, `RETIRED` |
| **Promo Codes** | `DiscountType` | `PERCENT`, `FIXED` |
| **Bookings** | `BookingStatus` | `PENDING_PAYMENT`, `CONFIRMED`, `ACTIVE`, `COMPLETED`, `CANCELLED` |
| **Payments** | `PaymentType` | `RENTAL`, `DEPOSIT`, `EXTRA_CHARGE`, `REFUND` |
| **Payments** | `PaymentProvider` | `STRIPE` |
| **Payments** | `PaymentStatus` | `PENDING`, `SUCCEEDED`, `FAILED`, `REFUNDED` |
| **Operations** | `InspectionType` | `PICKUP`, `RETURN` |
| **Operations** | `MaintenanceStatus` | `SCHEDULED`, `IN_PROGRESS`, `COMPLETED` |

---

## 4. Detailed Table Specifications (25 Tables)

### 4.1 Identity, Session & Security Tables

#### 1. `users` (`User`)
- **Primary Key:** `id` (`UUID`)
- **Columns:** `full_name`, `email` (`UNIQUE`), `password_hash` (nullable for invited staff until activation), `phone`, `role` (`UserRole`, default `CUSTOMER`), `status` (`UserStatus`, default `ACTIVE`), `email_verified_at`, `password_changed_at`, `branch_id` (`FK -> branches.id`, `ON DELETE SET NULL`), `is_active` (`Boolean`, default `true`), `created_at`, `updated_at`.
- **Indexes:** `[role]`, `[status]`, `[branch_id]`.

#### 2. `sessions` (`Session`)
- **Purpose:** Tracks logical authenticated device sessions and supports re-authentication checks (`authenticated_at`) and bulk revocation.
- **Columns:** `id` (`UUID`), `user_id` (`FK -> users.id`, `ON DELETE CASCADE`), `created_at`, `expires_at`, `authenticated_at`, `last_used_at`, `revoked_at`, `revoke_reason` (`SessionRevokeReason?`), `user_agent` (`VarChar(256)`), `ip_address` (`VarChar(45)`).
- **Indexes:** `[user_id]`, `[expires_at]`.

#### 3. `refresh_tokens` (`RefreshToken`)
- **Purpose:** Implements single-use rotated refresh tokens via SHA-256 `token_hash` and self-referential rotation chain (`replaced_by_id`).
- **Columns:** `id` (`UUID`), `session_id` (`FK -> sessions.id`, `ON DELETE CASCADE`), `token_hash` (`UNIQUE`), `status` (`ACTIVE`/`USED`/`REVOKED`), `created_at`, `expires_at`, `used_at`, `replaced_by_id` (`UUID UNIQUE` self-relation `"TokenRotation"`).
- **Indexes:** `[session_id]`.

#### 4. `verification_tokens` (`VerificationToken`)
- **Columns:** `id` (`UUID`), `user_id` (`FK -> users.id`, `ON DELETE CASCADE`), `purpose` (`EMAIL_VERIFY`/`PASSWORD_RESET`/`STAFF_INVITE`), `token_hash` (`UNIQUE`), `expires_at`, `used_at`, `created_at`.
- **Indexes:** `[user_id, purpose]`.

#### 5. `security_events` (`SecurityEvent`)
- **Purpose:** Append-only forensic security log covering login attempts, reuse detections, password changes, owner approvals, and vehicle moderation.
- **Columns:** `id` (`UUID`), `user_id` (`FK -> users.id`, `ON DELETE SET NULL`), `session_id` (`UUID?`), `type` (`SecurityEventType`), `ip_address` (`VarChar(45)`), `user_agent` (`VarChar(256)`), `metadata` (`Json?`), `created_at`.
- **Indexes:** `[user_id, created_at]`, `[type, created_at]`.

#### 6. `audit_logs` (`AuditLog`)
- **Columns:** `id` (`UUID`), `actor_id` (`FK -> users.id`, `ON DELETE RESTRICT`), `action`, `entity_type`, `entity_id`, `payload` (`Json?`), `created_at`.
- **Indexes:** `[entity_type, entity_id]`, `[actor_id]`.

---

### 4.2 Customer KYC, Owner Governance & Notification Tables

#### 7. `customer_profiles` (`CustomerProfile`)
- **Columns:** `id` (`UUID`), `user_id` (`UUID UNIQUE`, `FK -> users.id`, `ON DELETE CASCADE`), `license_number`, `license_expiry`, `license_front_url`, `license_back_url`, `kyc_status` (`KycStatus`, default `PENDING`), `rejection_reason`, `verified_by` (`FK -> users.id`, `ON DELETE SET NULL`), `verified_at`, `created_at`, `updated_at`.
- **Indexes:** `[kyc_status]`.

#### 8. `owner_businesses` (`OwnerBusiness`)
- **Purpose:** Stores verified fleet partner legal/contact profile with optimistic `version` locking and field-level review feedback.
- **Columns:** `id` (`UUID`), `user_id` (`UUID UNIQUE`, `FK -> users.id`, `ON DELETE CASCADE`), `business_name`, `business_address`, `phone`, `status` (`OwnerApprovalStatus`, default `PENDING`), `review_message`, `flagged_fields` (`String[]`), `submitted_at`, `reviewed_by_id` (`FK -> users.id`, `ON DELETE SET NULL`), `reviewed_at`, `version` (`Int`, default `1`), `created_at`, `updated_at`.
- **Indexes:** `[status, submitted_at]`.

#### 9. `owner_review_events` (`OwnerReviewEvent`)
- **Columns:** `id` (`UUID`), `business_id` (`FK -> owner_businesses.id`, `ON DELETE CASCADE`), `actor_id` (`FK -> users.id`, `ON DELETE SET NULL`), `action` (`OwnerReviewAction`), `message`, `fields` (`String[]`), `created_at`.
- **Indexes:** `[business_id, created_at]`.

#### 10. `notifications` (`Notification`)
- **Columns:** `id` (`UUID`), `recipient_id` (`FK -> users.id`, `ON DELETE CASCADE`), `type` (`NotificationType`), `title`, `body`, `business_id` (`FK -> owner_businesses.id`, `ON DELETE CASCADE`), `read_at`, `created_at`.
- **Indexes:** `[recipient_id, read_at, created_at]`, `[business_id]`.

---

### 4.3 Fleet Branches, Vehicles, Photos, Pricing Offers & Moderation Tables

#### 11. `branches` (`Branch`)
- **Columns:** `id` (`UUID`), `business_id` (`FK -> owner_businesses.id`, `ON DELETE RESTRICT`), `name`, `address`, `area`, `city`, `state` (default `""`), `postal_code`, `phone`, `email`, `opening_time` (`08:00`), `closing_time` (`20:00`), `is_active` (`true`), `created_at`, `updated_at`.
- **Constraints & Indexes:** `UNIQUE(name, city)`, `[business_id]`, `[city, is_active]`.

#### 12. `vehicle_categories` (`VehicleCategory`)
- **Columns:** `id` (`UUID`), `name` (`UNIQUE`), `description`, `base_daily_rate` (`Decimal(10,2)`), `deposit_amount` (`Decimal(10,2)`), `created_at`, `updated_at`.

#### 13. `vehicles` (`Vehicle`)
- **Columns:** `id` (`UUID`), `business_id` (`FK -> owner_businesses.id`, `ON DELETE RESTRICT`), `branch_id` (`FK -> branches.id`, `ON DELETE RESTRICT`), `category_id` (`FK -> vehicle_categories.id`, `ON DELETE RESTRICT`), `make`, `model`, `variant`, `year`, `registration_number`, `color`, `body_category` (`VehicleBodyCategory?`), `license_plate` (`UNIQUE?`), `vin` (`UNIQUE?`), `transmission`, `fuel_type`, `seats`, `luggage_bags`, `efficiency_value` (`Decimal(6,2)`), `efficiency_unit` (`EfficiencyUnit?`), `battery_kwh` (`Decimal(6,2)`), `mileage`, `odometer_km`, `insurance_valid_until`, `puc_valid_until`, `daily_rate_override` (`Decimal(10,2)`), `daily_rate_paise` (`Int?`), `security_deposit_paise` (`Int`, default `0`), `km_limit_per_day`, `extra_km_rate_paise`, `min_rental_days` (`1`), `max_rental_days`, `description`, `status` (`VehicleStatus`, default `AVAILABLE`), `listing_status` (`ListingStatus`, default `DRAFT`), `rejection_reason`, `published_at`, `version` (`Int`, default `1`), `features` (`Json`, default `[]`), `created_at`, `updated_at`.
- **Indexes:** `[branch_id, status]`, `[category_id]`, `[listing_status, fuel_type]`, `[listing_status, daily_rate_paise]`, `[business_id, listing_status]`.

#### 14. `vehicle_photos` (`VehiclePhoto`)
- **Purpose:** Stores verified 4-slot responsive WebP media metadata (no user filenames or GPS tags).
- **Columns:** `id` (`UUID`), `vehicle_id` (`FK -> vehicles.id`, `ON DELETE CASCADE`), `slot` (`VehiclePhotoSlot`: `FRONT`/`REAR`/`SIDE`/`INTERIOR`), `storage_key`, `variants` (`JsonB`: `480`, `960`, `1600` width/height/url objects), `blur_data_url`, `original_bytes`, `created_at`.
- **Unique Key:** `UNIQUE(vehicle_id, slot)`.

#### 15. `vehicle_discounts` (`VehicleDiscount`)
- **Columns:** `id` (`UUID`), `vehicle_id` (`FK -> vehicles.id`, `ON DELETE CASCADE`), `label`, `type` (`VehicleDiscountType`: `PERCENT`/`FLAT`), `value` (`Int`: `%` or paise/day), `min_rental_days` (default `1`), `starts_at`, `ends_at`, `is_active` (`true`), `created_at`.
- **Indexes:** `[vehicle_id, is_active]`.

#### 16. `vehicle_status_events` (`VehicleStatusEvent`)
- **Columns:** `id` (`UUID`), `vehicle_id` (`FK -> vehicles.id`, `ON DELETE CASCADE`), `from_status` (`ListingStatus?`), `to_status` (`ListingStatus`), `actor_id` (`FK -> users.id`, `ON DELETE RESTRICT`), `actor_role` (`UserRole`), `reason`, `created_at`.
- **Indexes:** `[vehicle_id, created_at]`.

#### 17. `vehicle_images` (`VehicleImage` — Legacy Sample Fleet Relation)
- **Columns:** `id` (`UUID`), `vehicle_id` (`FK -> vehicles.id`, `ON DELETE CASCADE`), `image_url`, `is_primary`, `sort_order`. Index: `[vehicle_id]`.

---

### 4.4 Booking, Pricing, Payments & Operations Tables (Pre-Modeled Schema for Weeks 5–9)

| Table (`Model`) | Primary Purpose & Critical Keys / Indexes |
|---|---|
| `addons` (`Addon`) | Daily rental extras (`id`, `name` UNIQUE, `daily_price` `Decimal(10,2)`, `is_active`). |
| `promo_codes` (`PromoCode`) | Platform coupon rules (`code` UNIQUE, `discount_type`, `discount_value`, `min_booking_amount`, `valid_from`, `valid_until`, `max_uses`, `current_uses`, `is_active`). |
| `bookings` (`Booking`) | Reservation lifecycle (`booking_code` UNIQUE, `customer_id`, `vehicle_id`, `pickup_branch_id`, `return_branch_id`, `promo_code_id`, `pickup_at`, `return_at`, `actual_returned_at`, `expires_at`, `status`, monetary fields `base/addons/discount/tax/total/deposit_amount`, `cancellation_reason`). **Indexes:** `[vehicle_id, status, pickup_at, return_at]`, `[customer_id, status]`, `[pickup_branch_id, pickup_at]`. |
| `booking_addons` (`BookingAddon`) | Line items joining bookings and add-ons (`UNIQUE(booking_id, addon_id)`, `quantity`, `unit_price`, `total_price`). |
| `payments` (`Payment`) | Financial ledger (`booking_id`, `customer_id`, `amount`, `currency`, `payment_type`, `provider` Stripe, `provider_payment_id` UNIQUE for webhook idempotency, `status`, `paid_at`, `metadata` Json). Index: `[booking_id, status]`. |
| `inspections` (`Inspection`) | Pre/post rental handovers (`UNIQUE(booking_id, type)`, `vehicle_id`, `staff_id`, `odometer_reading`, `fuel_level`, `damage_reported`, `damage_fee`, `photo_urls` Json). |
| `maintenance_logs` (`MaintenanceLog`) | Scheduled repair windows blocking availability (`vehicle_id`, `logged_by`, `scheduled_start`, `scheduled_end`, `status`, `cost`). Index: `[vehicle_id, status, scheduled_start, scheduled_end]`. |
| `reviews` (`Review`) | Verified post-rental feedback (`booking_id` UNIQUE, `customer_id`, `vehicle_id`, `rating`, `comment`). Index: `[vehicle_id]`. |

---

## 5. SQL-Level Constraints, Partial Indexes & Concurrency Controls

Because application code bugs or concurrent workers must never corrupt business invariants, Drivo enforces critical checks directly inside PostgreSQL (`20261217123733_owner_car_listing/migration.sql`):

```sql
-- 1. One active (non-ARCHIVED) vehicle per normalized Indian registration number
CREATE UNIQUE INDEX "vehicles_active_registration_unique"
  ON "vehicles" ("registration_number")
  WHERE "listing_status" <> 'ARCHIVED' AND "registration_number" IS NOT NULL;

-- 2. Financial & physical domain bounds enforced at the database engine layer
ALTER TABLE "vehicles"
  ADD CONSTRAINT "vehicles_daily_rate_paise_check" CHECK ("daily_rate_paise" IS NULL OR "daily_rate_paise" > 0),
  ADD CONSTRAINT "vehicles_security_deposit_paise_check" CHECK ("security_deposit_paise" >= 0),
  ADD CONSTRAINT "vehicles_seats_check" CHECK ("seats" IS NULL OR ("seats" BETWEEN 2 AND 12)),
  ADD CONSTRAINT "vehicles_year_check" CHECK ("year" IS NULL OR ("year" BETWEEN 1990 AND 2027));
```

### Optimistic Locking Pattern (`OwnerBusiness` & `Vehicle`)
```text
Read row (version = 3) -> Update / Moderate with WHERE id = $1 AND version = 3, SET version = 4
  |-- affected rows === 1 -> COMMIT transaction + append Audit/StatusEvent
  '-- affected rows === 0 -> ROLLBACK + throw 409 VERSION_CONFLICT
```

---

## 6. Planned Prahari Schema Extensions (Non-Destructive Additive Hook)

To integrate **Prahari** verification cleanly without altering existing booking/listing invariants:
- Extend `vehicle_photos` with nullable `ai_check_status` (`PENDING | PASSED | FLAGGED`), `ai_flags` (`JsonB`), and `ai_checked_at` (`PhotoVerifier` hook).
- Add an append-only `prahari_audit_logs` table storing prompt session ID, extracted claim array, SQL ground-truth citations (`entity_type`, `entity_id`), computed `verdict` (`verified | partial | flagged | unverifiable`), and latency ms for evaluator inspection.
