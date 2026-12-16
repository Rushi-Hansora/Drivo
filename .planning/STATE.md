# Project State

**Project:** Drivo — Car Rental Management System
**Milestone:** `v1.0 MVP`
**Last Updated:** 2026-12-16
**Onboarded Via:** GSD Brownfield Onboarding (`gsd-onboard`)

---

## Current Position

- **Completed Baseline:** Phases 01–04 (Week 1 foundation, Week 2 Auth + Owner business approval workflow + Admin notifications, Cloudinary scaffold, Public Stats API, Reference Landing + Studio `/cars` + Scoped Motion Architecture, GitHub Actions CI, OpenTelemetry/Grafana Observability)
- **Current Focus:** Ready to begin **Phase 05: Schema Alignment, Authenticated KYC & Media RBAC Hardening**
- **Progress:** 4 / 12 phases complete (33% of v1.0 roadmap)

---

## Verified Baseline Health (Prompt #40)

- **Backend tests:** 42 / 42 passing across 6 Vitest suites (`Drivo/backend/tests/` — note: currently mocked Prisma; real DB integration tests planned in Phase 09/12)
- **Frontend unit checks:** 3 / 3 passing (`motion-tokens.unit.ts`, `motion-and-prahari.unit.ts`)
- **Frontend E2E + A11y:** 19 / 19 Playwright Chromium tests passing (`Drivo/frontend/tests/landing.spec.ts`)
- **Build & Static Checks:** `tsc --noEmit`, `eslint`, and `next build` (24 routes) passing

---

## Open Decisions & Blockers to Resolve Next (`/gsd-discuss-phase 5`)

1. **`STAFF` Role Disposition:** Decide whether `STAFF` stays as a branch-operator role (fix `/accept-invite` UI + redirect + branch scoping) or is retired cleanly in favor of `OWNER` + `ADMIN`.
2. **Owner-to-Fleet Ownership Model:** Confirm whether `OwnerBusiness` owns `Branch` records (and `Vehicle` inherits via `branchId`) or if `Vehicle` also carries a direct `ownerBusinessId` FK.
3. **Platform Currency & Seed Locale:** Align currency (`INR` `₹` vs `USD` `$`) and seed geography (Gujarat/India cities in `content.ts` vs Austin, TX in `seed.ts`) before implementing Fleet/Pricing APIs.
4. **Git & CI Hygiene:** Cleanly commit current landing/motion edits, untrack `test-results/` and `tsconfig.tsbuildinfo`, and resolve Playwright port `3001` vs Grafana `3001` overlap.

---

## Governance Reminders

- Always adhere to `Drivo/.agents/rules/project-rules.md`: read rules before work, update `Drivo/docs/prompt.md` after each command, and regenerate `Drivo/docs/drivo-implementation-specification.pdf` whenever app features/endpoints/schema/infra change.
- App workspaces reside inside `d:\sem 8 project\Drivo\`; planning and CI files reside at git root `d:\sem 8 project\`.

---

## Next Action

Run `/gsd-discuss-phase 5` to lock Phase 05 decisions (`STAFF` vs `OWNER`, `OwnerBusiness` FK structure, currency/locale standard), or `/gsd-plan-phase 5` to plan Phase 05 directly.
