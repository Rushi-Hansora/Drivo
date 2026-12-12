# DRIVO — Secure Authentication Implementation Spec (v3)

Implement authentication and authorization for Drivo's existing Express + TypeScript backend and Next.js frontend.
This spec replaces the earlier v1 and v2 auth specs. Where they conflict, follow this one.

**v3 changes:** roles are now CUSTOMER, OWNER and ADMIN (multi-business marketplace). STAFF, staff invitations, the `INVITED` status and `branchId` on User are removed. Owners self-register. Business approval rules live in `docs/roles-and-business-spec.md`.

---

## 0. Before writing any code

1. Inspect the existing project first: `backend/` structure, `prisma/schema.prisma`, app setup, error handler, logger, env validation, `infrastructure/docker-compose.yml`, and the frontend app structure.
2. Some auth code may already exist. **Compare it with this spec and list the differences** before changing anything. Do not overwrite working code without approval.
3. Extend existing models and modules — do not recreate or rename them. Keep the project's naming and table-mapping conventions (`@@map` / `@map`).
4. Present, then **wait for my approval**:
   - files you will create and modify,
   - the Prisma schema diff,
   - new npm dependencies.

Scope: authentication, sessions, account flows and role checks only. Business onboarding, approval, fleet, booking and payments are separate modules.

---

## 1. Stack and libraries

- Backend: existing Node.js + Express + TypeScript (strict mode), PostgreSQL, Prisma
- JWT: `jsonwebtoken`
- Password hashing: `argon2` (Argon2id)
- Validation: `zod`
- Cookies: `cookie-parser`
- Security: `helmet`, `cors`, `express-rate-limit`
- Logging: existing `pino` / `pino-http`
- Email: `nodemailer` over SMTP (Mailpit locally; any SMTP provider such as AWS SES later)
- Tests: Jest + Supertest against a dedicated test PostgreSQL database (use the runner already configured if one exists)

---

## 2. Roles and account model

| Role | How the account is created |
|---|---|
| CUSTOMER | Self-registers via `POST /auth/register` |
| OWNER | Self-registers via `POST /auth/register/owner`. The **account** is active immediately; the **rental business** they create later needs ADMIN approval before anything is public (business module, not auth) |
| ADMIN | **Never through the API.** Created with a CLI script (`npm run create-admin`) that prompts for email and password at runtime. No default admin password anywhere in code, seeds or env files |

Account status: `ACTIVE | SUSPENDED`

- New accounts are `ACTIVE` with `emailVerifiedAt = null`. They can log in. Later modules require a verified email: customers before booking, owners before submitting their business for review.
- Only `ACTIVE` users can log in or use tokens.
- Each register endpoint sets the role **on the server**. Any `role` field in a request body is rejected (Zod `.strict()`). No endpoint creates ADMIN accounts and no endpoint changes a user's role.
- One account has exactly one role. An owner who wants to rent a vehicle uses a separate customer account.

---

## 3. Tokens

### 3.1 Access token

- Format: JWT, algorithm **HS256**, lifetime **30 minutes** (`ACCESS_TOKEN_TTL_SECONDS=1800`).
- Claims: `sub` (user id), `sid` (session id), `jti` (random UUID), `iss` (`JWT_ISSUER`), `aud` (`JWT_AUDIENCE`), `iat`, `exp`. Header includes `kid` (`JWT_KEY_ID`) for future key rotation.
- **Do not put role, business id, email or any personal data in the token.** Role and business come from the database on every request (see 6.2). The frontend gets them from the login/refresh/me response body.
- Sign: `jwt.sign(payload, secret, { algorithm: 'HS256', expiresIn, issuer, audience, subject, jwtid, keyid })`.
- Verify: `jwt.verify(token, secret, { algorithms: ['HS256'], issuer, audience, clockTolerance: 5 })`. Never call `jwt.decode` for authorization.
- Secret: `JWT_ACCESS_SECRET`, at least 64 random characters, validated at startup (app refuses to start otherwise). Generate with:
  `node -e "console.log(require('crypto').randomBytes(64).toString('base64url'))"`
- Returned in the JSON response body. The client sends it as `Authorization: Bearer <token>`.
- **Do not implement a jti denylist.** Revocation works through the session check in 6.2; `jti` is kept for logging and tracing only.

### 3.2 Refresh token

- Opaque value: `crypto.randomBytes(32).toString('base64url')`.
- Store **only** its SHA-256 hex hash. Never store, log or return the raw value in JSON.
- Absolute session lifetime **7 days** from login (`SESSION_TTL_SECONDS=604800`).
- **Every rotated refresh token gets `expiresAt = session.expiresAt`.** Rotation must never extend the session. After 7 days the user must log in again.
- Sent only as a cookie:

```ts
res.cookie(env.REFRESH_COOKIE_NAME, rawToken, {
  httpOnly: true,
  secure: env.COOKIE_SECURE,          // must be true in production
  sameSite: 'strict',
  path: '/api/v1/auth',
  maxAge: session.expiresAt.getTime() - Date.now(),
});
```

- Clear it with `res.clearCookie(name, { httpOnly, secure, sameSite, path })` using exactly the same options (without `maxAge`), or the browser will not remove it.

### 3.3 Same-site requirement (mandatory)

The browser must see the frontend and the API as the **same site**, otherwise a `SameSite=Strict` cookie is never sent and refresh breaks.

- The frontend always calls relative URLs (`/api/v1/...`).
- Next.js `rewrites()` proxies `/api/:path*` to `BACKEND_INTERNAL_URL` in development and on Vercel.
- On AWS, CloudFront routes `/api/*` to the backend (ALB) and everything else to the frontend.
- Do not use `SameSite=None`.

---

## 4. Data model (Prisma)

Merge these into the existing schema. Field names may follow existing conventions, but keep the semantics. `RentalBusiness` is defined in `roles-and-business-spec.md`.

```prisma
enum Role { CUSTOMER OWNER ADMIN }
enum UserStatus { ACTIVE SUSPENDED }
enum RefreshTokenStatus { ACTIVE USED REVOKED }
enum VerificationPurpose { EMAIL_VERIFY PASSWORD_RESET }
enum SessionRevokeReason {
  LOGOUT LOGOUT_ALL USER_REVOKED PASSWORD_CHANGE PASSWORD_RESET
  REUSE_DETECTED ACCOUNT_SUSPENDED
}
enum SecurityEventType {
  REGISTERED LOGIN_SUCCEEDED LOGIN_FAILED LOGOUT LOGOUT_ALL SESSION_REVOKED
  REFRESH_GRACE_REISSUED REFRESH_REUSE_DETECTED
  PASSWORD_CHANGED PASSWORD_RESET_REQUESTED PASSWORD_RESET_COMPLETED
  EMAIL_VERIFIED ACCOUNT_SUSPENDED ACCOUNT_REACTIVATED
}

model User {
  id                 String     @id @default(uuid())
  fullName           String
  email              String     @unique   // always stored trimmed + lowercase
  passwordHash       String
  role               Role       @default(CUSTOMER)
  status             UserStatus @default(ACTIVE)
  emailVerifiedAt    DateTime?
  passwordChangedAt  DateTime?
  createdAt          DateTime   @default(now())
  updatedAt          DateTime   @updatedAt
  business           RentalBusiness?      // OWNER only (1:1)
  sessions           Session[]
  verificationTokens VerificationToken[]
  securityEvents     SecurityEvent[]
}

model Session {
  id              String               @id @default(uuid())
  userId          String
  user            User                 @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt       DateTime             @default(now())
  expiresAt       DateTime             // login + 7 days, never extended
  authenticatedAt DateTime             // last password verification; NOT updated on refresh
  lastUsedAt      DateTime?            // updated on refresh
  revokedAt       DateTime?
  revokeReason    SessionRevokeReason?
  userAgent       String?              @db.VarChar(256)
  ipAddress       String?              @db.VarChar(45)
  refreshTokens   RefreshToken[]

  @@index([userId])
  @@index([expiresAt])
}

model RefreshToken {
  id           String             @id @default(uuid())
  sessionId    String
  session      Session            @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  tokenHash    String             @unique   // SHA-256 hex of the raw token
  status       RefreshTokenStatus @default(ACTIVE)
  createdAt    DateTime           @default(now())
  expiresAt    DateTime                     // always = session.expiresAt
  usedAt       DateTime?
  replacedById String?            @unique
  replacedBy   RefreshToken?      @relation("TokenRotation", fields: [replacedById], references: [id])
  replaces     RefreshToken?      @relation("TokenRotation")

  @@index([sessionId])
}

model VerificationToken {
  id        String              @id @default(uuid())
  userId    String
  user      User                @relation(fields: [userId], references: [id], onDelete: Cascade)
  purpose   VerificationPurpose
  tokenHash String              @unique
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime            @default(now())

  @@index([userId, purpose])
}

model SecurityEvent {
  id        String            @id @default(uuid())
  userId    String?
  user      User?             @relation(fields: [userId], references: [id], onDelete: SetNull)
  sessionId String?           // plain column (no FK) so events survive session cleanup
  type      SecurityEventType
  ipAddress String?           @db.VarChar(45)
  userAgent String?           @db.VarChar(256)
  metadata  Json?             // never tokens, token hashes or passwords
  createdAt DateTime          @default(now())

  @@index([userId, createdAt])
  @@index([type, createdAt])
}
```

Notes:
- There is **no `familyId`**. The session is the token family.
- A session's `authenticatedAt` is used for reauthentication checks (6.2).
- If the schema still contains `STAFF`, `INVITED`, `STAFF_INVITE` or `branchId` on User, follow the migration steps in `roles-and-business-spec.md` Section 10.

---

## 5. API endpoints (prefix `/api/v1`)

### Public

| Method | Path | Notes |
|---|---|---|
| POST | `/auth/register` | Creates a CUSTOMER. Always responds `202` with the same body, whether or not the email exists |
| POST | `/auth/register/owner` | Creates an OWNER (account only, no business yet). Same `202` behaviour |
| POST | `/auth/login` | Returns access token + user; sets refresh cookie |
| POST | `/auth/refresh` | Cookie-authenticated. CSRF checks apply. Rotates refresh token |
| POST | `/auth/logout` | Cookie-authenticated. CSRF checks apply. Always `204` |
| POST | `/auth/verify-email` | Body `{ token }` |
| POST | `/auth/forgot-password` | Always `202` with the same body |
| POST | `/auth/reset-password` | Body `{ token, newPassword }` |

### Authenticated (Bearer)

| Method | Path | Notes |
|---|---|---|
| GET | `/auth/me` | Current user (id, fullName, email, role, emailVerified, business) |
| POST | `/auth/resend-verification` | Rate limited |
| GET | `/auth/sessions` | Active sessions of the current user, with `current: true` on this one |
| DELETE | `/auth/sessions/:id` | Own sessions only; another user's session returns `404` |
| POST | `/auth/logout-all` | Revokes all sessions including current; clears cookie |
| POST | `/auth/change-password` | Body `{ currentPassword, newPassword }` |

### Admin (Bearer + role ADMIN + recent authentication)

| Method | Path | Notes |
|---|---|---|
| PATCH | `/admin/users/:id/status` | Body `{ status: 'ACTIVE' \| 'SUSPENDED' }`. Cannot change own status |

Business review endpoints (`/admin/businesses/...`) belong to the business module.

Login, refresh and me response body:

```json
{
  "accessToken": "<jwt>",
  "tokenType": "Bearer",
  "expiresIn": 1800,
  "user": {
    "id": "...", "fullName": "...", "email": "...", "role": "OWNER", "emailVerified": true,
    "business": { "id": "...", "status": "PENDING_REVIEW" }
  }
}
```

`business` is `null` for customers, admins and owners who haven't created a business yet; the frontend uses it to send owners to onboarding. (`/auth/me` returns only the `user` object.)

All auth responses set `Cache-Control: no-store`.

### Error shape and codes

Use the existing error handler with a consistent shape: `{ "error": { "code": "...", "message": "..." } }`.

| Code | HTTP | Meaning |
|---|---|---|
| VALIDATION_ERROR | 400 | Zod validation failed |
| INVALID_OR_EXPIRED_LINK | 400 | Verification or reset token invalid, used or expired |
| INVALID_CREDENTIALS | 401 | Wrong email or password (identical for unknown email) |
| AUTH_REQUIRED | 401 | No or malformed Bearer token |
| TOKEN_EXPIRED | 401 | Access token expired — frontend should refresh |
| INVALID_TOKEN | 401 | Bad signature, algorithm, issuer or audience |
| SESSION_REVOKED | 401 | Session revoked/expired or refresh failed — frontend logs out |
| ACCOUNT_SUSPENDED | 403 | Correct password but account suspended |
| FORBIDDEN | 403 | Role check failed |
| REAUTH_REQUIRED | 403 | Sensitive action needs a fresh login |
| EMAIL_NOT_VERIFIED | 403 | Action requires a verified email |
| BUSINESS_REQUIRED | 403 | Owner route needs a business the owner hasn't created yet |
| CSRF_REJECTED | 403 | Origin or custom header check failed |
| NOT_FOUND | 404 | Missing, or owned by someone else |
| CONFLICT | 409 | Invalid state change |
| RATE_LIMITED | 429 | Too many requests; include `Retry-After` |

---

## 6. Core algorithms

All multi-step database writes run inside `prisma.$transaction(async (tx) => { ... })`.

### 6.1 Login

1. Validate with Zod (`.strict()`). Normalize email: trim + lowercase.
2. Find the user by email.
3. If no user: run `argon2.verify` against a **dummy hash computed once at startup** (equal timing), record `LOGIN_FAILED`, return `401 INVALID_CREDENTIALS`.
4. Verify the password. If wrong: record `LOGIN_FAILED`, return `401 INVALID_CREDENTIALS` (same body as step 3).
5. If the password is correct but `status = SUSPENDED`: return `403 ACCOUNT_SUSPENDED`.
6. If `argon2.needsRehash(hash, currentParams)`: rehash and save.
7. In one transaction: create `Session` (`expiresAt = now + 7 days`, `authenticatedAt = now`, user agent truncated to 256 chars, IP), create `RefreshToken` (`expiresAt = session.expiresAt`), record `LOGIN_SUCCEEDED`.
8. Set the refresh cookie, sign the access token, return the response body.

### 6.2 Authorization middleware

`requireAuth`:
1. Read `Authorization: Bearer <token>`. Missing/malformed → `401 AUTH_REQUIRED`.
2. `jwt.verify` with the options in 3.1. `TokenExpiredError` → `401 TOKEN_EXPIRED`; any other error → `401 INVALID_TOKEN`.
3. Load the session **with its user and the owner's business in one query**:

```ts
const session = await prisma.session.findUnique({
  where: { id: payload.sid },
  include: { user: { select: {
    id: true, role: true, status: true, emailVerifiedAt: true,
    business: { select: { id: true, status: true } },   // OWNER only
  } } },
});
if (!session || session.revokedAt || session.expiresAt <= new Date()
    || session.userId !== payload.sub || session.user.status !== 'ACTIVE') {
  throw new AppError(401, 'SESSION_REVOKED');
}
req.auth = {
  userId: session.user.id,
  role: session.user.role,                          // from the database, never from the token
  sessionId: session.id,
  authenticatedAt: session.authenticatedAt,
  emailVerified: session.user.emailVerifiedAt !== null,
  businessId: session.user.business?.id ?? null,     // never taken from the request
  businessStatus: session.user.business?.status ?? null,
};
```

Additional middleware:
- `requireRole(...roles)` → `403 FORBIDDEN` if `req.auth.role` is not allowed.
- `requireRecentAuth(maxAgeMinutes = 15)` → `403 REAUTH_REQUIRED` if `authenticatedAt` is older. Used for admin state changes and sensitive owner actions (e.g. changing business legal details or deleting vehicles).
- `requireVerifiedEmail` → `403 EMAIL_NOT_VERIFIED`.
- `requireOwnerBusiness` → `403 BUSINESS_REQUIRED` if an OWNER has no business yet. Business **status** rules (approved, suspended) are enforced by the business module, not here.
- Data scoping is done in services: owner data is always filtered by `req.auth.businessId`, customer data by `req.auth.userId` (see `roles-and-business-spec.md` Section 5). Return `404` for resources owned by someone else.

### 6.3 Refresh: rotation, grace window and reuse detection

`REFRESH_GRACE_SECONDS=15`.

1. Run CSRF checks (7.4). Read the refresh cookie; missing → `401 SESSION_REVOKED`.
2. Look up the token by `sha256(raw)`, including its session and the session's user.
3. Not found, session revoked or expired, or user not `ACTIVE` → clear cookie, `401 SESSION_REVOKED`.
4. **Token is ACTIVE** → in one transaction:

```ts
const claimed = await tx.refreshToken.updateMany({
  where: { id: token.id, status: 'ACTIVE' },
  data: { status: 'USED', usedAt: new Date() },
});
if (claimed.count !== 1) {
  // another request consumed it first → continue with step 5 (USED path)
}
const next = await tx.refreshToken.create({
  data: { sessionId: session.id, tokenHash: sha256(newRaw), expiresAt: session.expiresAt },
});
await tx.refreshToken.update({ where: { id: token.id }, data: { replacedById: next.id } });
await tx.session.update({ where: { id: session.id }, data: { lastUsedAt: new Date() } });
```

   Then set the new cookie and return a new access token.

5. **Token is USED**:
   - If `usedAt` is within the grace window **and** its replacement is still `ACTIVE` (unused): in one transaction, conditionally revoke the replacement (`updateMany where status = ACTIVE` → `REVOKED`; if count ≠ 1 treat as reuse), create a new token, link `replacement.replacedById` to it, record `REFRESH_GRACE_REISSUED`. Return new tokens. This covers multi-tab races and lost responses.
   - Otherwise → **reuse detected** (step 7).
6. **Token is REVOKED** and its session is still active → **reuse detected** (step 7). (A grace-revoked token presented later means two parties held tokens from the same chain.)
7. **Reuse detected**: in one transaction set `session.revokedAt = now`, `revokeReason = REUSE_DETECTED`, mark all `ACTIVE` tokens of the session `REVOKED`, record `REFRESH_REUSE_DETECTED` with IP and user agent. Clear the cookie, return `401 SESSION_REVOKED`. Send the user a "suspicious sign-in activity" email.

The conditional `updateMany ... where status = ACTIVE` is what makes rotation safe under concurrency: PostgreSQL's row lock guarantees only one request can claim a token.

### 6.4 Logout

- Identify the session **from the refresh cookie**, not the access token (logout must work after the access token expires).
- Revoke the session (`LOGOUT`) and all its active tokens, record `LOGOUT`, clear the cookie.
- Always return `204`, even with a missing or invalid cookie.

### 6.5 Logout all / revoke one session

- `logout-all`: revoke every session of the user (`LOGOUT_ALL`), clear the cookie.
- `DELETE /auth/sessions/:id`: only if the session belongs to `req.auth.userId` (else `404`); reason `USER_REVOKED`.

### 6.6 Change password

1. Verify `currentPassword` (this is the reauthentication). Wrong → `401 INVALID_CREDENTIALS`.
2. Validate the new password (7.1); it must differ from the current one.
3. In one transaction: save the new hash and `passwordChangedAt`, revoke **all other** sessions (`PASSWORD_CHANGE`), set the current session's `authenticatedAt = now`, record `PASSWORD_CHANGED`.
4. Send a "your password was changed" email.

### 6.7 Forgot password

1. Always return `202` with the same body: "If an account exists for this email, we've sent a reset link."
2. If an `ACTIVE` user exists: invalidate their unused `PASSWORD_RESET` tokens, create a new one (expires in **30 minutes**), record `PASSWORD_RESET_REQUESTED`.
3. Send the email **without awaiting it in the request path**, so response time doesn't reveal whether the account exists.
4. Link format uses a URL fragment so the token never reaches server logs or `Referer` headers: `${FRONTEND_URL}/reset-password#token=<raw>`.

### 6.8 Reset password

1. Find the token by hash with `purpose = PASSWORD_RESET`, unused and unexpired; otherwise `400 INVALID_OR_EXPIRED_LINK`.
2. In one transaction: claim it with `updateMany where usedAt = null` (count must be 1), save the new hash and `passwordChangedAt`, revoke **all** sessions (`PASSWORD_RESET`), set `emailVerifiedAt` if null (they proved email ownership), record `PASSWORD_RESET_COMPLETED`.
3. Send a confirmation email. Do not log the user in automatically.

### 6.9 Registration and email verification (customer and owner)

- Both register endpoints take `{ fullName, email, password }` (`.strict()`), and set the role on the server: `CUSTOMER` for `/auth/register`, `OWNER` for `/auth/register/owner`.
- Registering with an email that already exists returns the same `202` and creates nothing; optionally email the existing account holder "someone tried to register with your email".
- On success, create an `EMAIL_VERIFY` token (expires in **24 hours**) and email `${FRONTEND_URL}/verify-email#token=<raw>`. Record `REGISTERED`.
- Owner registration does **not** create a business. After login, an owner with no business is sent to onboarding, where the business module creates the `RentalBusiness` in `DRAFT`.
- `POST /auth/verify-email` claims the token and sets `emailVerifiedAt`. Record `EMAIL_VERIFIED`.
- Resending invalidates previous unused verification tokens.

### 6.10 Suspend / reactivate

- `PATCH /admin/users/:id/status` (ADMIN + `requireRecentAuth`). An admin cannot change their own status.
- Suspending: in one transaction set `status = SUSPENDED` and revoke all of that user's sessions (`ACCOUNT_SUSPENDED`). If the user is an OWNER with a business, set the business to `SUSPENDED` in the same transaction. Record `ACCOUNT_SUSPENDED`.
- Reactivating sets `status = ACTIVE` and records `ACCOUNT_REACTIVATED`. It does **not** reinstate the owner's business; the admin does that separately.

---

## 7. Security requirements

### 7.1 Passwords

- Argon2id with `{ type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 }` (OWASP minimum), configurable through env. Benchmark on the deployment size before raising memory — the library default (~64 MiB per hash) can exhaust a small container under concurrent logins.
- Policy (Zod): minimum 12, maximum 128 characters. No forced symbol/number rules. Reject passwords found in a bundled common-password list (e.g., top 10,000) and passwords containing the email's local part.
- Never store, log or return passwords. Never encrypt passwords for recovery.

### 7.2 Rate limiting (`express-rate-limit`, registered after the JSON body parser)

| Endpoint | Limits |
|---|---|
| login | 20 / 15 min per IP; 5 failed / 15 min per normalized email (`skipSuccessfulRequests: true`) |
| register and register/owner (shared limiter) | 5 / hour per IP |
| refresh | 60 / 15 min per IP |
| forgot-password | 5 / hour per IP; 3 / hour per normalized email |
| reset-password, verify-email, resend-verification | 10 / 15 min per IP |

- Per-email limits apply equally to existing and non-existing emails, so they don't reveal which accounts exist. Do not add a database lockout flag.
- Use the library's IPv6-safe IP key handling. Return `429 RATE_LIMITED` with `Retry-After`.
- The in-memory store is acceptable while running one backend instance. Note in docs that a shared store (e.g., Redis) is needed before running multiple instances.

### 7.3 Proxy and transport

- `app.set('trust proxy', env.TRUST_PROXY)` — the number of proxy hops in front of Express. Document the correct value per environment. Without this, every user shares the proxy's IP in rate limits.
- In production, `COOKIE_SECURE` must be `true`; the app must refuse to start if `NODE_ENV=production` and it is `false`.

### 7.4 CSRF (only for cookie-authenticated routes: `/auth/refresh`, `/auth/logout`)

1. Refresh cookie is `SameSite=Strict`.
2. The `Origin` header must be present and exactly match an entry in `CORS_ALLOWED_ORIGINS`.
3. The request must include the header `X-Requested-With: drivo`.

Any failure → `403 CSRF_REJECTED`. Bearer-authenticated routes don't need CSRF tokens. **Do not use the deprecated `csurf` package.**

### 7.5 Headers, CORS and input

- `helmet()` defaults on the API.
- CORS: exact allowlist from `CORS_ALLOWED_ORIGINS`, `credentials: true`, no wildcard, allowed headers `Authorization`, `Content-Type`, `X-Requested-With`.
- `express.json({ limit: '10kb' })` for auth routes.
- Every request body, param and query is validated with Zod `.strict()` schemas.

### 7.6 Logging

Configure `pino-http` redaction:

```ts
redact: [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password', '*.currentPassword', '*.newPassword', '*.token', '*.accessToken',
]
```

Never put raw tokens, token hashes or passwords in logs, error messages or `SecurityEvent.metadata`.

### 7.7 Data retention

Create `scripts/auth-cleanup.ts` with an npm script `auth:cleanup` that deletes: sessions expired more than 7 days ago (tokens cascade), used or expired verification tokens older than 7 days, and security events older than 90 days. Scheduling it is a later DevOps task.

---

## 8. Frontend (Next.js)

### 8.1 API client

- All requests use relative URLs `/api/v1/...` through Next.js `rewrites()` to `BACKEND_INTERNAL_URL`.
- Every request sends `X-Requested-With: drivo`. Cookies are sent automatically for same-origin requests.
- Attach `Authorization: Bearer <accessToken>` from in-memory state.
- On `401 TOKEN_EXPIRED`: refresh, then retry the original request **once**.
- On `401 SESSION_REVOKED` or a failed refresh: clear auth state, redirect to `/login` with a "session ended" message.
- On `403 REAUTH_REQUIRED`: send the user to log in again, then return them to the page.

### 8.2 Token handling

- Access token lives **only in memory** (auth store/context). Never in `localStorage`, `sessionStorage`, readable cookies or console logs.
- **Silent restore on app start:** call `/auth/refresh` once on load; show a loading state until it resolves; a `401` means logged out.
- **Single-flight refresh across tabs:**

```ts
let inFlight: Promise<AuthResult> | null = null;

export function refreshSession(): Promise<AuthResult> {
  if (!inFlight) {
    const run = () => callRefreshEndpoint();
    inFlight = ('locks' in navigator
      ? navigator.locks.request('drivo-auth-refresh', run)
      : run()
    ).finally(() => { inFlight = null; });
  }
  return inFlight;
}
```

  The in-tab promise prevents duplicate calls within one tab; the Web Lock serializes refreshes across tabs (the cookie is shared, so the next tab automatically sends the newest token).
- **Cross-tab logout:** on logout, post a message on `BroadcastChannel('drivo-auth')`; other tabs clear their in-memory token and redirect to `/login`.

### 8.3 Pages and route guards

- Pages: login, customer register, owner register ("List your rental business"), verify-email, forgot-password, reset-password, account security (change password, list/revoke sessions, logout all), and placeholder dashboards for CUSTOMER, OWNER and ADMIN.
- After login, an OWNER whose `business` is `null` goes to the onboarding page; an owner whose business is not yet APPROVED sees its status (draft, pending review, rejected with reason, suspended) on the dashboard.
- Verify-email and reset-password pages read the token from `window.location.hash`, then remove it from the URL with `history.replaceState`.
- Route protection is **client-side** (guard component per role area: `/account`, `/owner`, `/admin`) for user experience only; the backend is the real enforcement. Do not rely on Next.js middleware for auth decisions — it cannot see the in-memory token or the path-restricted cookie.
- Redirect targets (`/login?next=...`) must be validated as relative paths to prevent open redirects.

### 8.4 Content Security Policy

Add a baseline CSP in `next.config` headers for production builds only (dev needs `unsafe-eval`):

```
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob: https:; connect-src 'self'; object-src 'none';
base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

Never render user-supplied content with `dangerouslySetInnerHTML`. Upgrading `script-src` to nonces is planned for Week 10 hardening.

---

## 9. Environment variables

### `backend/.env.example` (no real secrets)

```
NODE_ENV=development
PORT=4000
DATABASE_URL=postgresql://drivo:change-me@localhost:5432/drivo

JWT_ACCESS_SECRET=generate-with-node-crypto-min-64-chars
JWT_KEY_ID=v1
JWT_ISSUER=drivo-api
JWT_AUDIENCE=drivo-web
ACCESS_TOKEN_TTL_SECONDS=1800
SESSION_TTL_SECONDS=604800
REFRESH_GRACE_SECONDS=15

REFRESH_COOKIE_NAME=drivo_rt
COOKIE_SECURE=false
CORS_ALLOWED_ORIGINS=http://localhost:3000
FRONTEND_URL=http://localhost:3000
TRUST_PROXY=1

ARGON2_MEMORY_KIB=19456
ARGON2_TIME_COST=2
ARGON2_PARALLELISM=1

SMTP_HOST=localhost
SMTP_PORT=1025
SMTP_USER=
SMTP_PASS=
MAIL_FROM="Drivo <no-reply@drivo.local>"
```

All variables are validated with Zod at startup; the app exits with a clear message if any are missing or invalid.

### `frontend/.env.example`

```
BACKEND_INTERNAL_URL=http://localhost:4000
```

No secrets in any `NEXT_PUBLIC_*` variable.

### Docker Compose

Add a **Mailpit** service to `infrastructure/docker-compose.yml` (SMTP on 1025, web UI on 8025) for local email testing.

---

## 10. Tests (Jest + Supertest, dedicated test database)

**Registration and login**
- `POST /auth/register` → `202`, user is CUSTOMER, verification email sent.
- `POST /auth/register/owner` → `202`, user is OWNER with no business.
- A body containing `role` (e.g. `"ADMIN"`) is rejected on both register endpoints → `400`.
- Register with an existing email → identical `202` body, no second user.
- Login sets the refresh cookie with `HttpOnly`, `SameSite=Strict`, `Path=/api/v1/auth` (and `Secure` under production config); the raw refresh token never appears in the JSON body.
- Login response includes `business: null` for a new owner and the business id/status once one exists.
- Wrong password and unknown email → identical `401` body.
- Suspended user with correct password → `403 ACCOUNT_SUSPENDED`.
- 6th failed login for the same email within 15 minutes → `429`.

**Access tokens and authorization**
- Missing token → `401 AUTH_REQUIRED`.
- Token with `alg: none`, wrong secret, wrong `iss` or wrong `aud` → `401 INVALID_TOKEN`.
- Expired token → `401 TOKEN_EXPIRED`.
- Token of a revoked session → `401` immediately.
- Suspended user's still-valid token → `401`.
- CUSTOMER calling an OWNER or ADMIN route → `403`; OWNER calling an ADMIN or customer booking route → `403`.
- OWNER without a business calling a business route → `403 BUSINESS_REQUIRED`.
- `req.auth.businessId` cannot be influenced by any header, param, query or body value.
- Role is read from the database: change a user's role in the DB, reuse the same token, the new role applies.
- Admin status change with an old `authenticatedAt` → `403 REAUTH_REQUIRED`.

**Refresh**
- Successful rotation: new cookie, old token `USED`, new token `expiresAt` equals session `expiresAt`.
- Missing `Origin`, wrong `Origin`, or missing `X-Requested-With` → `403 CSRF_REJECTED`.
- Old token reused after the grace window → `401`, session revoked, `REFRESH_REUSE_DETECTED` recorded.
- Old token reused within the grace window while its replacement is unused → `200`, session alive.
- Grace-revoked token presented later → reuse detected.
- Two concurrent refreshes with the same token (`Promise.all`) → session survives, exactly one `ACTIVE` token remains.
- Refresh after the session's 7 days → `401`.
- Refresh after logout → `401`.

**Logout and sessions**
- Logout revokes the session and clears the cookie; works with an expired access token.
- Logout-all revokes all sessions.
- Revoking another user's session → `404`.

**Passwords and links**
- Change password with wrong current password → `401`; success revokes other sessions and keeps the current one.
- Forgot-password for known and unknown emails → identical response.
- Reset token works once; second use and expired tokens → `400 INVALID_OR_EXPIRED_LINK`; successful reset revokes all sessions.
- Email verification succeeds once and rejects reuse.

**Admin user status**
- Non-admin cannot change user status; admin cannot suspend themselves.
- Suspending revokes the target's sessions; suspending an OWNER also suspends their business; reactivating does not reinstate the business.

**Logging**
- Log output for login and refresh requests contains no password, cookie, refresh token or access token.

---

## 11. Implementation order — stop after each phase

**Phase A — Backend core**
Schema + migration, env validation, password and token services, login, refresh (rotation, grace window, reuse detection), logout, logout-all, `requireAuth` / `requireRole`, `/auth/me`, CSRF checks, rate limiting, log redaction, `create-admin` script, and the tests for these.

**Phase B — Account flows**
Customer and owner registration + email verification (Mailpit), forgot/reset password, change password, session list/revoke, suspend/reactivate, `requireRecentAuth`, `requireVerifiedEmail`, `requireOwnerBusiness`, cleanup script, and their tests.

**Phase C — Frontend**
Rewrites, API client, auth store, silent restore, cross-tab refresh lock and logout sync, pages (including owner register and onboarding redirect), route guards, CSP.

After each phase: run migrations, lint, type-check and tests; report results; **wait for my approval** before the next phase.

### Code organization

```
backend/src/modules/auth/
  auth.routes.ts        auth.controller.ts     auth.schemas.ts
  auth.service.ts       session.service.ts     token.service.ts
  password.service.ts   auth.middleware.ts     csrf.middleware.ts
  rate-limiters.ts
backend/src/modules/mail/
backend/src/modules/admin/      (user status)
backend/scripts/create-admin.ts
backend/scripts/auth-cleanup.ts
```

Rules:
- Controllers stay thin; database access lives in services.
- TypeScript strict; no `any` in auth code.
- Reuse the existing error handler and logger.
- Never hardcode or commit secrets.
- MFA (TOTP) for OWNER and ADMIN is out of scope now, but don't design login in a way that prevents adding a second step later.

---

## 12. Report after each phase

1. Files created and modified.
2. Schema changes and migration name.
3. Endpoints implemented.
4. Environment variables added.
5. Test results (passed / failed, with failure details).
6. Any deviation from this spec, and why.
7. Commands to run it locally.
8. Known limitations still open.

Do not claim the system is production-secure; report what was implemented and tested.
