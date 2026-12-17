---
trigger: model_decision
description: Frontend Next.js App Router, UI, state management, and role-guard rules for frontend/.
---

# Drivo — Frontend Architecture & UI Rules

## Brand Color Palette & Typography (Mandatory)

Use Drivo's 4 core brand colors consistently across all UI pages, components, and themes (`frontend/src/app/globals.css`) paired exclusively with **Manrope** (`--font-manrope`) via `next/font/google`:
- **`#101D35`** — Deep Navy (primary brand dark, headings, primary buttons, dark surfaces)
- **`#00C2B8`** — Drivo Teal (brand accent, primary CTAs, active highlights, focus rings, icon accents; `#007A74` dark teal for accessible text/focus states on light surfaces)
- **`#F8FAFC`** — Ice Slate (page background canvas, light surfaces, text on dark surfaces)
- **`#64748B`** — Cool Slate (muted/secondary text, helper labels, subtle icons)

## App Router & Route Groups

Organize `frontend/src/app/` using clear route groups:
- `(public)/` — Landing page (`/`), fleet catalog/search showcase (`/cars`), `/terms`, `/privacy` (uses CSS + GSAP `ScrollTrigger` reveals via `RevealRoot`, `HowItWorks`, and `CarsGridAnimator`, plus Lenis smooth scrolling via `SmoothScrollProvider` in `(public)/layout.tsx`; no `framer-motion` / `AppMotionProvider` on `/`).
- `(auth)/` — Login, registration, password recovery, email verification (`AppMotionProvider` scoped here).
- `(customer)/` — Customer dashboard, bookings, KYC document upload, invoices, reviews, and `/account/security` including browser Motion preference (`AppMotionProvider` scoped here).
- `(owner)/` — Owner application status gate (`/owner/pending`, `/owner/rejected`), fleet & business dashboard (`/owner` for `APPROVED` owners), vehicles & bookings management (`AppMotionProvider` scoped here).
- `(admin)/` — Admin overview (`/admin`), owner business applications & review drawer (`/admin/owners`, `/admin/owners/[id]`), admin notifications (`/admin/notifications`), platform analytics, fleet oversight, and security controls (`AppMotionProvider` scoped here).
- `dev/motion/` — Internal Motion Lab gated strictly behind `MOTION_LAB=1` via both `src/middleware.ts` (`404` on HTTP wire) and server `notFound()`.

## Component & State Patterns

- Follow `.agents/skills/landing-page-design/SKILL.md` for public marketing surfaces (no italics, weights <= 800, crisp hierarchy, `text-wrap: balance/pretty`, honest sample labeling) and `.agents/rules/motion.md` for product motion tokens (`src/app/motion.css`, `src/lib/motion/tokens.ts`, GSAP helpers in `src/lib/motion/gsap.ts`, and Lenis public smooth-scroll in `src/lib/motion/lenis.ts`).
- Use **Tailwind CSS** and shared primitives under `src/components/ui/` (`Button`, `ActionButton`, `Collapsible`, `Price`, `sonner` `Toaster`, `DrivoLoader`); keep domain widgets (`VehicleCard`, `HoldCountdown`, `BookingTimeline`, `InspectionChecklist`) modular and reusable.
- Use `DrivoLoader` (`src/components/ui/DrivoLoader.tsx`) for protected route async loading indicators without flashing full-screen loaders on public landing SSR.
- Use **TanStack Query** (`@tanstack/react-query`) for server state, caching, and polling (`LiveStats` `/api/v1/public/stats`).
- Use **React Hook Form + Zod** for all forms, matching backend Zod validation constraints.
- Centralize HTTP calls in `src/lib/api/` with typed DTOs and automatic access-token refresh handling.

## UX, Security & Accessibility

- Protect `(customer)`, `(owner)`, and `(admin)` routes with role-aware guards and redirect unauthorized users (plus non-approved owners to `/owner/pending` or `/owner/rejected`) cleanly.
- Never store sensitive tokens in `localStorage` if HTTP-only cookies can be used for refresh tokens; keep access tokens in memory when possible.
- Respect `prefers-reduced-motion: reduce` and the `drivo_motion` browser cookie preference (`data-motion` inline init script in `src/app/layout.tsx`), ensure zero infinite animations on auth/landing content, and maintain WCAG 2.2 AA contrast across all states.
