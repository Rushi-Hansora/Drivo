---
trigger: model_decision
description: Frontend Next.js App Router, UI, state management, and role-guard rules for frontend/.
---

# Drivo — Frontend Architecture & UI Rules

## Brand Color Palette (Mandatory)

Use Drivo's 4 core brand colors consistently across all UI pages, components, and themes (`frontend/src/app/globals.css`):
- **`#101D35`** — Deep Navy (primary brand dark, headings, primary buttons, dark surfaces)
- **`#00C2B8`** — Drivo Teal (brand accent, primary CTAs, active highlights, focus rings, icon accents)
- **`#F8FAFC`** — Ice Slate (page background canvas, light surfaces, text on dark surfaces)
- **`#64748B`** — Cool Slate (muted/secondary text, helper labels, subtle icons)

## App Router & Route Groups

Organize `frontend/src/app/` using clear route groups:
- `(public)/` — Landing page, fleet catalog/search, vehicle detail & quote estimator (SEO-friendly SSR/SSG where appropriate).
- `(auth)/` — Login, registration, password recovery.
- `(customer)/` — Customer dashboard, bookings, KYC document upload, invoices, reviews.
- `(owner)/` — Owner application status gate (`/owner/pending`, `/owner/rejected`), fleet & business dashboard (`/owner` for `APPROVED` owners), vehicles & bookings management.
- `(admin)/` — Admin overview (`/admin`), owner business applications & review drawer (`/admin/owners`, `/admin/owners/[id]`), admin notifications (`/admin/notifications`), platform analytics, fleet oversight, and security controls.

## Component & State Patterns

- Use **Tailwind CSS** and **shadcn/ui** primitives under `src/components/ui/`; keep domain widgets (e.g., `VehicleCard`, `BookingTimeline`, `InspectionChecklist`) modular and reusable.
- Use `DrivoLoader` (`src/components/ui/DrivoLoader.tsx`) as the standard branded loading indicator for route fallbacks, session checks, and async UI states instead of generic text or ad-hoc spinners.
- Use **TanStack Query** for all server state, caching, and optimistic/invalidated mutations via custom hooks in `src/hooks/`.
- Use **React Hook Form + Zod** for all forms, matching backend Zod validation constraints.
- Centralize HTTP calls in `src/lib/api/` with typed DTOs and automatic access-token refresh handling.

## UX, Security & Accessibility

- Protect `(customer)`, `(owner)`, and `(admin)` routes with role-aware guards and redirect unauthorized users (plus non-approved owners to `/owner/pending` or `/owner/rejected`) cleanly.
- Never store sensitive tokens in `localStorage` if HTTP-only cookies can be used for refresh tokens; keep access tokens in memory when possible.
- Ensure responsive layouts across mobile and desktop, clear status badges for booking/KYC/vehicle states, and accessible form labels/keyboard navigation.
