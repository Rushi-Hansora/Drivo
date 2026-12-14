# Drivo: Owner Approval Flow

Build the complete flow: owner signs up, waits for approval, admin reviews, admin approves or asks for changes, owner gets email.

## 0. Before coding

1. Follow `.agents/rules/*` and update `docs/prompt.md`, the implementation spec and its PDF, as usual.
2. Current state: Owner signup uses `registerOwnerMock`, and the backend roles are `CUSTOMER`, `STAFF`, `ADMIN`. **This task needs real backend work.** Backend changes are allowed for this feature.
3. Drivo's roles are Customer, Owner, Admin. Add `OWNER`. Remove Staff from the UI (quick login, staff pages, staff invite, navbar). Do **not** delete the `STAFF` enum value, data or endpoints; list what is left and ask me. Where the old requirements docs say Staff, tell me before changing behaviour.
4. Show me your plan and migration first. Wait for approval. Never reset the database.

## 1. Flow

```
Signup -> verify email -> PENDING -> Admin reviews
                             |-> APPROVED -> email, full owner dashboard
                             |-> CHANGES_REQUESTED -> email, owner edits, resubmits -> PENDING
                             |-> REJECTED -> email with reason
```

- After signup, go to `/owner/pending`. The owner is not logged in yet, so the dialog says: verify your email, then wait for admin approval.
- Admin is notified when the owner **verifies the email** (stops fake entries), and again on every resubmit.
- After login, an owner who is not approved goes to `/owner` and sees the status dialog **every time** until approved.

## 2. Backend

**Data** (Prisma, new migration)

- `Role`: add `OWNER`.
- `OwnerBusiness`: `userId` (unique), `businessName`, `businessAddress`, `phone`, `status` (`PENDING`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`), `reviewMessage`, `flaggedFields[]`, `submittedAt`, `reviewedById`, `reviewedAt`, `version`.
- `OwnerReviewEvent`: `businessId`, `actorId`, `action`, `message`, `fields[]`, `createdAt` (history).
- `Notification`: `recipientId`, `type`, `title`, `body`, `businessId`, `readAt`, `createdAt`.

**Endpoints** (`/api/v1`, Zod validation, existing auth, CSRF, rate limit and error patterns)

| Endpoint | Access | Purpose |
|---|---|---|
| `POST /auth/register-owner` | public | Create user and business. Same uniform reply as customer register |
| `GET /owner/business` | owner | Own details, status, admin message, flagged fields |
| `PATCH /owner/business` | owner | Edit and resubmit. Only in `CHANGES_REQUESTED` |
| `GET /admin/owner-applications?status=` | admin | List with search and pagination |
| `GET /admin/owner-applications/:id` | admin | Full details and history |
| `POST /admin/owner-applications/:id/approve` | admin | Approve |
| `POST /admin/owner-applications/:id/request-changes` | admin | `{ message, fields[] }`, both required |
| `POST /admin/owner-applications/:id/reject` | admin | `{ reason }` required |
| `GET /admin/notifications` | admin | List and unread count |
| `PATCH /admin/notifications/:id/read`, `POST /admin/notifications/read-all` | admin | Mark read |

Rules:

- The server never accepts `role` or `status` from the browser.
- Add a `requireApprovedOwner` middleware. All future owner business APIs (vehicles, bookings) use it. The dialog alone is not security.
- Review actions send `version`; if it changed or status is not `PENDING`, return `409`.
- Send email after the database save. If email fails, log it and keep the action.
- Remove `registerOwnerMock`.

## 3. Emails (existing `mail.service.ts`)

Escape all user text. Use a PNG copy of `public/drivo-logo-horizontal.svg` (many email apps do not show SVG). Links use `FRONTEND_URL`.

| To | Subject | Body |
|---|---|---|
| Admins | New owner waiting for approval: {business} | Owner name, business, date. Button: Review application |
| Admins | {business} resubmitted their details | Changed fields. Button: Review application |
| Owner | Please update your Drivo business details | Admin message and fields to change. Button: Update details |
| Owner | Your Drivo business is approved | "Your information has been verified. You can now start your business on Drivo." Button: Go to dashboard |
| Owner | Update on your Drivo application | Reason. No button |

## 4. Owner screens

**Status dialog** on `/owner` (shadcn Dialog). No close button; Escape and outside click do nothing. Always offer **Sign out**. Check status on window focus and every 60s, without the global loader.

| Status | Illustration | Title | Actions |
|---|---|---|---|
| Not logged in after signup | review-pending | Verify your email | Resend (if the API allows), Back to login |
| PENDING | review-pending | Waiting for admin approval | Check again, Sign out |
| CHANGES_REQUESTED | changes-requested | Some details need changes | Update details, Sign out |
| REJECTED | not-approved | Application not approved | Sign out |
| APPROVED (first visit only) | approved | You can now start your business | Go to dashboard |

- PENDING also shows a 3-step line: Email verified, Under review, Approved; and the submitted date.
- "Update details" opens a form filled with saved values. Show the admin message at the top and highlight flagged fields. Submit returns to PENDING.

## 5. Admin screens

**Navbar:** bell with unread count (refresh every 30s, without the global loader).

**`/admin/notifications`:** list grouped by Today and Earlier. Unread has a teal left bar. Click marks read and opens the application. "Mark all as read". Empty state uses `no-notifications.svg`.

**`/admin/owners`:** tabs Pending, Changes requested, Approved, Rejected. Table: business, owner, submitted, status. Cards on mobile.

**`/admin/owners/[id]`:**

- Left: owner name, email, email verified, phone, business name, address, submitted date.
- Right: history timeline and actions: Approve, Request changes, Reject.
- Request changes: tick the wrong fields and write a message (10 to 500 characters).
- Approve and Reject ask for confirmation. Disable buttons while saving.

## 6. Clean up dashboards

- **Remove** from Admin and Owner: fake KPI numbers, branch utilization, sample data notices, staff invite, and any button that does nothing.
- **Admin keeps:** Overview (real counts per status and the oldest pending applications), Owner approvals, Notifications, Users (suspend/reactivate), Security.
- **Owner keeps:** Approval status, Business profile, Security. Show "Vehicles are coming next" as a simple empty state after approval.
- Do not change the Customer dashboard.
- Login page: the logo appears three times; keep the navbar logo and remove the other two. In dev quick login, replace Staff with Owner (dev only).

## 7. Design rules (must not look AI generated)

- Colors: `#101D35`, `#00C2B8`, `#F8FAFC`, `#64748B`; dark teal `#007A74` for links. Status only: amber `#B45309`, red `#DC2626`, always with text and icon.
- Flat surfaces, 1px `#E2E8F0` borders, 8 to 12px radius. No gradients, glows, glass effects, emoji or big hero banners.
- Left-aligned, compact tables, real data only, short plain wording.
- Lucide icons, one size per area: `Bell`, `Clock`, `CheckCircle2`, `PencilLine`, `XCircle`, `Building2`, `Mail`, `Phone`, `MapPin`.
- Framer Motion: dialog fade and scale (0.96 to 1, 200ms), list items fade in (30ms stagger), tab underline slide. Nothing loops. Respect reduced motion.
- Use `DrivoLoader` for loading; show clear error states with Retry.

## 8. Images

Copy the supplied SVGs to `frontend/public/illustrations/`: `review-pending`, `changes-requested`, `approved`, `not-approved`, `no-notifications`. Do not replace them.

## 9. Test and report

Backend tests: unapproved owner blocked, customer cannot use admin APIs, each status change, double approve returns 409, resubmit only when changes were requested.
Manual test with Mailpit (`http://localhost:8025`): sign up, verify, request changes, resubmit, approve.
Also check 360px and 1440px, keyboard use, and dialog focus.
Report files changed, migration name, test results and anything not done.
