# Drivo — JWT Authentication & Session Security Specification

**Feature:** Feature 1 — Secure JWT & Session Authentication  
**Status:** Complete (Phases A, B, and C Implemented & Verified)  
**Last Updated:** 2026-12-11  

---

## 1. Architecture & Technology Stack

| Component | Technology Chosen | Role in Authentication |
| :--- | :--- | :--- |
| Password Hashing | `argon2` (Argon2id) | Memory-hard password hashing (`19456` KiB, `t=2`, `p=1`) + constant-time dummy verification |
| Access Token | `jsonwebtoken` (HS256) | Short-lived (30m) stateless bearer JWT containing `sub`, `sid`, `jti`, `iss`, `aud`, `kid` |
| Refresh Token | Node `crypto.randomBytes(32)` + SHA-256 | Opaque cookie (`drivo_rt`, `HttpOnly`, `SameSite=Strict`, `Path=/api/v1/auth`), stored hashed |
| Session & Token Store | PostgreSQL 16 + Prisma ORM | Row-locked token rotation (`updateMany where status=ACTIVE`), 7d absolute session expiry |
| Request Validation | `zod` (`.strict()`) | Rejects unknown fields (including `role` injection) and validates startup env config |
| CSRF Protection | Custom `requireCsrf` middleware | Enforces exact `Origin` allowlist + `X-Requested-With: drivo` on cookie routes |
| Rate Limiting | `express-rate-limit` | IP + normalized-email throttling returning `429 RATE_LIMITED` + `Retry-After` |
| Log Redaction | `pino` / `pino-http` | Redacts `authorization`, `cookie`, `set-cookie`, `password`, `token`, `accessToken` |
| Admin Provisioning | `scripts/create-admin.ts` | Interactive CLI (`npm run create-admin`) — never seeds default admin passwords |
| Email Delivery | `nodemailer` + **Mailpit** | Local SMTP (`1025`) & web inbox (`8025`); supports TLS (`SMTP_SECURE` / port `465`) for real SMTP |
| Token Retention | `scripts/auth-cleanup.ts` | `npm run auth:cleanup` prunes expired sessions, used tokens (>7d), events (>90d) |
| Frontend Proxy & CSP | Next.js `rewrites()` + `headers()` | Same-origin `/api/:path*` → `BACKEND_INTERNAL_URL` (`SameSite=Strict` safe) + prod CSP |
| Frontend Token Store | React Context + `useRef` memory | In-memory access token, `navigator.locks` single-flight refresh, `BroadcastChannel` logout |

---

## 2. Key Technical Decisions & Trade-Offs

1. **Short-lived JWT Access Token + Database-Backed Session & Refresh Rotation (vs. Pure Stateless JWTs):**
   - *Decision:* 30-minute HS256 JWT verified against the `Session` row in PostgreSQL (`requireAuth`) instead of relying on a separate Redis `jti` denylist.
   - *Trade-off:* Adds one primary-key lookup (`sessions` + `users` join) per authenticated API request, in exchange for **instant revocation** (logout, password reset, account suspension, reuse detection) and **live database role checks** without waiting 30 minutes for stale JWT claims to expire.
2. **No PII or Role Inside the JWT Claims:**
   - *Decision:* JWT carries only `sub`, `sid`, `jti`, `iss`, `aud`, `kid`. Role (`CUSTOMER | STAFF | ADMIN`) is loaded from PostgreSQL on each request and returned in `/auth/login`, `/auth/refresh`, `/auth/me` JSON bodies.
   - *Trade-off:* Prevents stale permissions if an admin promotes or suspends a user, and prevents exposing user PII if a JWT payload is decoded client-side.
3. **Opaque SHA-256 Refresh Token in `HttpOnly; SameSite=Strict` Cookie (vs. `localStorage`):**
   - *Decision:* Raw refresh token is never returned in JSON and never stored plaintext in the database (only SHA-256 hex).
   - *Trade-off:* Eliminates XSS exfiltration of long-lived tokens, while requiring frontend and API to share the same origin via Next.js `rewrites()` / CloudFront routing (Phase C).
4. **Conditional `updateMany` + 15s Grace Window + Reuse Detection (vs. Single-Use Without Grace):**
   - *Decision:* `prisma.$transaction` claims an `ACTIVE` token via `updateMany({ where: { id, status: 'ACTIVE' } })`. Reusing a `USED` token within 15s while its replacement is still `ACTIVE` reissues cleanly (covering multi-tab races / dropped responses); reusing outside the grace window or presenting a `REVOKED` token revokes the entire session (`REUSE_DETECTED`) and logs `REFRESH_REUSE_DETECTED`.
5. **Argon2id at OWASP Baseline (`19456` KiB) + Startup Dummy Hash:**
   - *Decision:* Tuned to 19 MiB instead of the 64 MiB library default so small containers handle concurrent logins without OOM, while dummy-hash verification ensures unknown emails take the same time as wrong passwords.
6. **Same-Origin Next.js `rewrites()` + In-Memory Access Token + Web Locks + `BroadcastChannel`:**
   - *Decision:* Frontend issues only relative `/api/v1/...` requests with `X-Requested-With: drivo`, keeping `SameSite=Strict` cookies working across dev and production while storing JWT access tokens solely in memory.
   - *Trade-off:* Page reloads require a single silent `/auth/refresh` roundtrip (serialized across tabs via `navigator.locks`), in exchange for eliminating `localStorage`/`sessionStorage` XSS token theft and `SameSite=None` CSRF exposure.

---

## 3. Data Model Changes (Migration `20261211070210_auth_sessions`)

- **Extended `User` (`users`):** Added `status` (`INVITED | ACTIVE | SUSPENDED`), `emailVerifiedAt`, `passwordChangedAt`, nullable `passwordHash` (for `INVITED` staff), and relations to `Session`, `VerificationToken`, and `SecurityEvent`. Kept existing `UserRole` (`CUSTOMER`, `STAFF`, `ADMIN`) and `Branch` relation intact.
- **`Session` (`sessions`):** Tracks `expiresAt` (fixed 7d from login; never extended on refresh), `authenticatedAt` (for `requireRecentAuth`), `lastUsedAt`, `revokedAt`, `revokeReason`, `userAgent` (max 256 chars), `ipAddress`.
- **`RefreshToken` (`refresh_tokens`):** Stores SHA-256 `tokenHash`, `status` (`ACTIVE | USED | REVOKED`), `expiresAt` (`= session.expiresAt`), `usedAt`, and self-relation `replacedById`.
- **`VerificationToken` (`verification_tokens`):** Supports `EMAIL_VERIFY`, `PASSWORD_RESET`, and `STAFF_INVITE` hashed tokens (Phase B).
- **`SecurityEvent` (`security_events`):** Append-only security audit log with plain `sessionId` column so events survive session cleanup.

---

## 4. API Endpoints & Frontend URLs

| Method & URL | Auth / Middleware | Rate Limit | Response & Behavior |
| :--- | :--- | :--- | :--- |
| `POST /api/v1/auth/login` | Public + Zod `.strict()` | 20/15m IP; 5 fails/15m email | `200` `{ accessToken, tokenType, expiresIn, user }`, sets `drivo_rt` cookie, `Cache-Control: no-store` |
| `POST /api/v1/auth/dev-login` | **Dev-only** (`NODE_ENV=development`) | — | `200` quick-login by role (`CUSTOMER`, `STAFF`, `ADMIN`); returns `404` outside development |
| `POST /api/v1/auth/refresh` | Cookie + `requireCsrf` | 60/15m IP | `200` rotated `accessToken` + new cookie (`expiresAt = session.expiresAt`), or `401 SESSION_REVOKED` |
| `POST /api/v1/auth/logout` | Cookie + `requireCsrf` | — | `204`, revokes session (`LOGOUT`) & clears cookie (works even with expired access token) |
| `POST /api/v1/auth/logout-all` | `requireAuth` | — | `204`, revokes all active user sessions (`LOGOUT_ALL`) & clears cookie |
| `GET /api/v1/auth/me` | `requireAuth` | — | `200` `{ user: { id, fullName, email, role, emailVerified } }` |
| `POST /api/v1/auth/register` | Public + Zod `.strict()` | 5/hr IP | `202` uniform body (creates `CUSTOMER`, sends 24h verification email) |
| `POST /api/v1/auth/verify-email` | Public + Zod `.strict()` | 10/15m IP | `200` marks `emailVerifiedAt`, or `400 INVALID_OR_EXPIRED_LINK` |
| `POST /api/v1/auth/resend-verification` | `requireAuth` | 10/15m IP | `202` invalidates old unused tokens & sends new 24h link (or `200` if verified) |
| `POST /api/v1/auth/forgot-password` | Public + Zod `.strict()` | 5/hr IP; 3/hr email | `202` uniform body; non-blocking 30m reset email for `ACTIVE` accounts |
| `POST /api/v1/auth/reset-password` | Public + Zod `.strict()` | 10/15m IP | `200` updates password, verifies email if null, revokes all sessions |
| `POST /api/v1/auth/accept-invite` | Public + Zod `.strict()` | 10/15m IP | `200` activates `INVITED` staff account with password & `emailVerifiedAt` |
| `GET /api/v1/auth/sessions` | `requireAuth` | — | `200` `{ sessions }` active sessions with `current: true` flag |
| `DELETE /api/v1/auth/sessions/:id` | `requireAuth` | — | `204` revokes own session (`404` for other users' sessions) |
| `POST /api/v1/auth/change-password` | `requireAuth` | — | `200` verifies current password, revokes other sessions, refreshes `authenticatedAt` |
| `POST /api/v1/admin/staff/invite` | `ADMIN` + `requireRecentAuth` | — | `201` creates `INVITED` `STAFF`, sends 48h invite (`409` on existing email) |
| `PATCH /api/v1/admin/users/:id/status` | `ADMIN` + `requireRecentAuth` | — | `200` suspends/reactivates user (`403` on self; suspends revoke all sessions) |

### Implemented Frontend Routes (Phase C)

| Route Path | Access / Guard | Purpose & Security Behavior |
| :--- | :--- | :--- |
| `/` | Public | Landing page + live health check through `/api/v1/health` proxy |
| `/login` | Public | Email/password sign-in, dev-only 3-role quick-login buttons (`Customer`/`Staff`/`Admin`), session banners, safe `?next=` |
| `/register` | Public | Customer self-registration (`202` uniform response) |
| `/verify-email` | Public | Extracts `#token=...` from URL hash, strips hash via `history.replaceState`, calls `/auth/verify-email` |
| `/forgot-password` | Public | Uniform `202` reset email request |
| `/reset-password` | Public | Extracts `#token=...` from URL hash, strips hash, sets new password |
| `/accept-invite` | Public | Extracts `#token=...` from URL hash, strips hash, activates invited Staff account |
| `/customer` | `RoleGuard(['CUSTOMER'])` | Customer placeholder dashboard + unverified-email banner + resend verification |
| `/staff` | `RoleGuard(['STAFF'])` | Staff operations placeholder dashboard |
| `/admin` | `RoleGuard(['ADMIN'])` | Admin console with Staff Invite & User Status forms (`403 REAUTH_REQUIRED` redirects to re-login) |
| `/account/security` | `RoleGuard(['CUSTOMER','STAFF','ADMIN'])` | Change password, list active sessions (`Current` badge), revoke single session, sign out all devices |

---

## 5. Security Controls & Verification (Phases A, B & C)

- **Middleware Guards:** `requireAuth`, `requireRole(...roles)`, `requireRecentAuth(15)`, `requireVerifiedEmail`, `requireCsrf` (`Origin` allowlist + `X-Requested-With: drivo`).
- **Automated Tests (`backend/tests/auth.core.test.ts` + `auth.flows.test.ts` against `drivo_test_db`):** `20/20` auth tests passing (`13/13` core + `7/7` account flows & admin controls) covering registration, email verification, resend invalidation, forgot/reset password, change password, session list/revoke, staff invite/accept, suspension/reactivation, `requireRecentAuth`, `auth:cleanup`, and Pino log redaction.
