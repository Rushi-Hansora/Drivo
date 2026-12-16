# Codebase Structure

**Analysis Date:** 2026-12-16

## Directory Layout

```text
d:\sem 8 project\
├── .github/                                  # Repository-wide GitHub automation
│   ├── dependabot.yml                        # Weekly npm (backend/frontend) & GitHub Actions updates
│   └── workflows/
│       └── drivo-ci.yml                      # CI/CD: backend, frontend, docker-compose & image validation, Render hook
├── .planning/                                # GSD planning & codebase analysis documents
│   └── codebase/                             # ARCHITECTURE.md, STRUCTURE.md, etc.
├── Drivo_Project_Proposal_with_diagrams.docx # Academic project proposal document
├── Project_Details_Drivo.pdf                 # Project overview PDF
└── Drivo/                                    # Main application monorepo root
    ├── .agents/                              # AI/agent governance rules and design skills
    │   ├── rules/                            # Core, backend, frontend, motion, DevOps rules
    │   └── skills/landing-page-design/       # Public marketing UI/UX guidelines
    ├── docs/                                 # Requirements, roadmap, specs, motion lab & brand assets
    │   └── motion/                           # Motion master prompt, HTML lab, reference TSX/CSS recipes
    ├── backend/                              # Express + TypeScript + Prisma modular monolith API
    │   ├── prisma/                           # PostgreSQL schema, SQL migrations, idempotent seed
    │   ├── scripts/                          # Admin bootstrap & auth table cleanup CLIs
    │   ├── src/
    │   │   ├── config/                       # Env validation, Prisma, Pino, Prom, OTel, Cloudinary
    │   │   ├── middleware/                   # Correlation ID, metrics, request logger, Zod validation, errors
    │   │   ├── modules/                      # Domain modules (admin, auth, health, mail, media, metrics, owner, public)
    │   │   ├── utils/                        # Shared AppError class
    │   │   ├── app.ts                        # Express application factory
    │   │   └── server.ts                     # Process bootstrap & graceful shutdown
    │   └── tests/                            # Vitest + Supertest integration & unit suites
    ├── frontend/                             # Next.js 15 App Router + TypeScript + Tailwind v4 UI
    │   ├── public/                           # Logos, icons, auth photos, status illustrations, car SVGs
    │   ├── src/
    │   │   ├── app/                          # App Router route groups, layouts, global CSS, motion CSS
    │   │   ├── components/                   # Reusable UI, auth, brand, dashboard, landing, layout, motion, providers
    │   │   ├── lib/                          # API client, auth store/API/validation, media, motion, network, prahari
    │   │   ├── types/                        # Shared frontend DTO types
    │   │   ├── instrumentation.ts            # Next.js OpenTelemetry hook (@vercel/otel)
    │   │   └── middleware.ts                 # Edge 404 gate for /dev/motion
    │   └── tests/                            # Playwright E2E specs & Node unit test scripts
    ├── infrastructure/                       # Local Docker Compose & Grafana LGTM observability stack
    │   └── observability/                    # OTel Collector, Prometheus, Loki, Tempo, Grafana provisioning
    ├── scripts/                              # Workspace utility scripts (seed.ps1, generate-spec-pdf.py)
    ├── .editorconfig
    ├── .gitignore
    ├── .nvmrc
    └── README.md
```

## Directory Purposes

**`.github/` (`d:\sem 8 project\.github\`):**
- Purpose: CI/CD pipelines and automated dependency management rooted at the git top level (outside `Drivo/`).
- Key files: `.github/workflows/drivo-ci.yml`, `.github/dependabot.yml`.

**`Drivo/.agents/` (`d:\sem 8 project\Drivo\.agents\`):**
- Purpose: Mandatory workspace governance rules and domain skills enforced across frontend, backend, motion, and DevOps tasks.
- Key files: `Drivo/.agents/rules/project-rules.md`, `Drivo/.agents/rules/backend-architecture.md`, `Drivo/.agents/rules/frontend-architecture.md`, `Drivo/.agents/rules/motion.md`, `Drivo/.agents/rules/devops-and-quality.md`, `Drivo/.agents/skills/landing-page-design/SKILL.md`.

**`Drivo/docs/` (`d:\sem 8 project\Drivo\docs\`):**
- Purpose: Living specifications, prompt history, architecture/auth specs, motion recipes, and brand/illustration source kits.
- Contains: Markdown specs (`project-requirements.md`, `development-plan.md`, `implementation-specification.md`, `auth-architecture-spec.md`, `drivo-owner-approval.md`, `prompt.md`), compiled PDFs (`drivo-implementation-specification.pdf`, `drivo-auth-specification.pdf`), motion kit (`docs/motion/recipes/*.{ts,tsx,css}`), and brand PNG/ZIP archives.

**`Drivo/backend/src/` (`d:\sem 8 project\Drivo\backend\src\`):**
- Purpose: Express modular monolith source code.
- `config/`: Startup environment Zod schema (`env.ts`), OTel SDK (`telemetry.ts`), Pino logger (`logger.ts`), Prometheus registry (`metrics.ts`), Prisma singleton (`prisma.ts`), Cloudinary setup (`cloudinary.ts`).
- `middleware/`: `correlationId.ts`, `metricsMiddleware.ts`, `requestLogger.ts`, `validateRequest.ts`, `errorHandler.ts`.
- `modules/`: Self-contained domain folders:
  - `auth/`: `auth.routes.ts`, `auth.controller.ts`, `auth.service.ts`, `auth.schemas.ts`, `auth.middleware.ts`, `csrf.middleware.ts`, `password.service.ts`, `session.service.ts`, `token.service.ts`, `rate-limiters.ts`, `common-passwords.ts`.
  - `owner/`: `owner.routes.ts`, `owner.controller.ts`, `owner.service.ts`, `owner.schemas.ts`.
  - `admin/`: `admin.routes.ts`, `admin.controller.ts`, `admin.service.ts`, `admin.schemas.ts`.
  - `media/`: `media.routes.ts`, `media.controller.ts`, `media.service.ts`, `media.schemas.ts`.
  - `public/`: `public.routes.ts`, `public.controller.ts`, `public.service.ts`, `public.schemas.ts`.
  - `health/`: `health.routes.ts`, `health.controller.ts`, `health.service.ts`.
  - `metrics/`: `metrics.routes.ts`.
  - `mail/`: `mail.service.ts` (internal SMTP email renderer/sender).
- `utils/`: `appError.ts`.

**`Drivo/backend/prisma/` & `Drivo/backend/scripts/`:**
- Purpose: Database schema, migration history, seeding, and operational CLIs.
- Key files: `Drivo/backend/prisma/schema.prisma`, `Drivo/backend/prisma/seed.ts`, `Drivo/backend/scripts/create-admin.ts`, `Drivo/backend/scripts/auth-cleanup.ts`.

**`Drivo/frontend/src/app/` (`d:\sem 8 project\Drivo\frontend\src\app\`):**
- Purpose: Next.js App Router pages, route groups, layouts, and global stylesheets.
- `(public)/`: `page.tsx` (`/`), `cars/page.tsx`, `privacy/page.tsx`, `terms/page.tsx` (no `AppMotionProvider`).
- `(auth)/`: `layout.tsx` (wraps `AppMotionProvider` + `AuthLayout`), `login/page.tsx`, `signup/page.tsx`, `register/page.tsx`, `register/owner/page.tsx`, `forgot-password/page.tsx`, `reset-password/page.tsx`, `verify-email/page.tsx`, `session-expired/page.tsx`, `unauthorized/page.tsx`.
- `(customer)/`: `layout.tsx` (`AppMotionProvider`), `customer/page.tsx`, `account/security/page.tsx`.
- `(owner)/`: `layout.tsx` (`AppMotionProvider`), `owner/page.tsx`, `owner/pending/page.tsx`, `owner/rejected/page.tsx`.
- `(admin)/`: `layout.tsx` (`AppMotionProvider`), `admin/page.tsx`, `admin/owners/page.tsx`, `admin/owners/[id]/page.tsx`, `admin/notifications/page.tsx`.
- `dev/motion/`: `page.tsx`, `MotionLabClient.tsx` (gated behind `MOTION_LAB=1`).
- Shared root files: `layout.tsx`, `loading.tsx`, `globals.css`, `motion.css`.

**`Drivo/frontend/src/components/` & `Drivo/frontend/src/lib/`:**
- Purpose: UI building blocks and client domain/infrastructure utilities.
- `components/`: Grouped by domain (`auth/`, `booking/`, `brand/`, `dashboard/`, `landing/`, `layout/`, `motion/`, `providers/`, `ui/`, plus `health-status-card.tsx`).
- `lib/`: `api/` (`client.ts`, `public.ts`), `auth/` (`auth-store.tsx`, `auth-api.ts`, `auth-session.ts`, `auth-validation.ts`, `redirect.ts`, `types.ts`), `media/` (`cloudinary.ts`), `motion/` (`motion-pref.ts`, `tokens.ts`, `use-tab-indicator.ts`), `network/` (`network-progress.ts`), `prahari/` (`verify-state.ts`), plus `brand.ts`, `content.ts`, `utils.ts`.

**`Drivo/infrastructure/` (`d:\sem 8 project\Drivo\infrastructure\`):**
- Purpose: Local infrastructure containers and observability configuration.
- Key files: `docker-compose.yml` (PostgreSQL 16, Mailpit, plus `--profile observability` for OTel Collector, Tempo, Loki, Prometheus, Grafana), `observability/otel-collector-config.yaml`, `observability/prometheus.yml`, `observability/loki-config.yaml`, `observability/tempo.yaml`, `observability/grafana/provisioning/*`, `observability/grafana/dashboards/drivo-overview.json`.

**`Drivo/scripts/` (`d:\sem 8 project\Drivo\scripts\`):**
- Purpose: Cross-project developer automation scripts.
- Key files: `Drivo/scripts/seed.ps1` (runs `npm run prisma:seed` in `backend/`), `Drivo/scripts/generate-spec-pdf.py` (compiles Markdown specs in `docs/` to PDFs via Edge/Chrome headless).

## Key File Locations

**Entry Points:**
- `Drivo/backend/src/server.ts`: Backend process bootstrap (telemetry first, DB/SMTP check, HTTP listen, signal handlers).
- `Drivo/backend/src/app.ts`: Express app factory and middleware/router wiring.
- `Drivo/frontend/src/app/layout.tsx`: Next.js root layout (`Manrope`, inline motion/intro scripts, `QueryProvider`, `AuthProvider`, `Navbar`).
- `Drivo/frontend/src/middleware.ts`: Edge request gate for `/dev/motion`.
- `Drivo/frontend/src/instrumentation.ts`: Frontend OpenTelemetry registration.

**Configuration:**
- `Drivo/backend/src/config/env.ts`: Zod-validated backend environment config.
- `Drivo/backend/tsconfig.json`, `Drivo/backend/tsconfig.build.json`, `Drivo/backend/eslint.config.mjs`, `Drivo/backend/.prettierrc`: Backend TS/lint/format configs.
- `Drivo/frontend/next.config.ts`, `Drivo/frontend/tsconfig.json`, `Drivo/frontend/eslint.config.mjs`, `Drivo/frontend/components.json`, `Drivo/frontend/postcss.config.mjs`: Frontend Next/TS/shadcn/Tailwind configs.
- `Drivo/backend/Dockerfile`, `Drivo/frontend/Dockerfile`, `Drivo/infrastructure/docker-compose.yml`: Container and local service definitions.
- `Drivo/backend/.env.example`, `Drivo/frontend/.env.example`, `Drivo/infrastructure/.env.example`: Environment variable templates.

**Core Logic:**
- `Drivo/backend/prisma/schema.prisma`: Canonical relational database schema.
- `Drivo/backend/src/modules/auth/session.service.ts` & `token.service.ts`: Refresh-token rotation, reuse detection, and JWT signing/verification.
- `Drivo/backend/src/modules/auth/auth.middleware.ts`: `requireAuth`, `requireRole`, `requireRecentAuth`, `requireVerifiedEmail`, `requireApprovedOwner`.
- `Drivo/frontend/src/lib/api/client.ts` & `Drivo/frontend/src/lib/auth/auth-store.tsx`: Authenticated fetch client, single-flight refresh, and in-memory session store.

**Testing:**
- `Drivo/backend/vitest.config.ts` & `Drivo/backend/tests/*.test.ts`: Backend integration/unit tests (`auth.core.test.ts`, `auth.flows.test.ts`, `health.test.ts`, `media.test.ts`, `owner-approval.test.ts`, `public-stats.test.ts`).
- `Drivo/frontend/playwright.config.ts` & `Drivo/frontend/tests/`: Playwright landing E2E (`landing.spec.ts`) and motion unit checks (`motion-tokens.unit.ts`, `motion-and-prahari.unit.ts`).

## Naming Conventions

**Files:**
- **Backend modules:** Use `<domain>.<layer>.ts` dot-separated lowercase naming (`admin.routes.ts`, `admin.controller.ts`, `admin.service.ts`, `admin.schemas.ts`) inside `Drivo/backend/src/modules/<domain>/`.
- **Backend config/middleware/tests:** Use camelCase or kebab-case matching role (`correlationId.ts`, `rate-limiters.ts`, `owner-approval.test.ts`).
- **Frontend routes:** Use Next.js App Router conventions (`page.tsx`, `layout.tsx`, `loading.tsx`) inside kebab-case route segments or parenthesized route groups (`(public)`, `verify-email`, `[id]`).
- **Frontend UI & components:** Use PascalCase for domain/brand/motion components (`DrivoLoader.tsx`, `MotionProvider.tsx`, `HoldCountdown.tsx`, `LiveStats.tsx`) and kebab-case for auth/shadcn/shared utility components (`role-guard.tsx`, `auth-layout.tsx`, `network-progress-bar.tsx`, `button.tsx`).
- **Frontend lib modules:** Use kebab-case (`auth-store.tsx`, `motion-pref.ts`, `verify-state.ts`).

**Directories:**
- Use lowercase singular/plural domain names (`modules/auth`, `modules/owner`, `components/landing`, `lib/motion`).
- Group App Router user surfaces by role/concern using parenthesized route groups (`(public)`, `(auth)`, `(customer)`, `(owner)`, `(admin)`).

## Where to Add New Code

**New Backend Domain Module (e.g., `vehicles`, `bookings`, `payments`):**
- Create `Drivo/backend/src/modules/<domain>/` with `<domain>.routes.ts`, `<domain>.controller.ts`, `<domain>.service.ts`, and `<domain>.schemas.ts`.
- Register the router in `Drivo/backend/src/app.ts` under `/api/v1/<domain>` (mount raw-body webhook routes *before* `express.json({ limit: '1mb' })`).
- Add backend Supertest integration tests in `Drivo/backend/tests/<domain>.test.ts`.
- Add Prisma models/enums in `Drivo/backend/prisma/schema.prisma` and generate an additive migration via `npx prisma migrate dev`.

**New Frontend Feature / Protected Page:**
- Public marketing pages: `Drivo/frontend/src/app/(public)/<route>/page.tsx` (keep `0 KB` JS animation libraries).
- Customer/Owner/Admin pages: Place inside `(customer)/`, `(owner)/`, or `(admin)/`, wrap page content with `RoleGuard` (`Drivo/frontend/src/components/auth/role-guard.tsx`), and place reusable feature widgets in `Drivo/frontend/src/components/<domain>/`.
- API DTOs and fetch functions: Add typed helpers using `apiFetch` in `Drivo/frontend/src/lib/api/` or `Drivo/frontend/src/types/`.

**Shared UI & Motion Primitives:**
- Reusable UI primitives: `Drivo/frontend/src/components/ui/`.
- Motion tokens/catalogue items: Define CSS tokens in `Drivo/frontend/src/app/motion.css`, TypeScript tokens in `Drivo/frontend/src/lib/motion/tokens.ts`, showcase in `Drivo/frontend/src/app/dev/motion/MotionLabClient.tsx`, and test in `Drivo/frontend/tests/`.

**Documentation Updates (per `Drivo/.agents/rules/project-rules.md`):**
- Update `Drivo/docs/implementation-specification.md` (and regenerate PDFs with `python Drivo/scripts/generate-spec-pdf.py`), `Drivo/docs/project-requirements.md`, `Drivo/docs/development-plan.md`, and append to `Drivo/docs/prompt.md`.

## Special Directories

**`Drivo/backend/prisma/migrations/`:**
- Purpose: Immutable PostgreSQL migration history (`20261210094414_init`, `20261211070210_auth_sessions`, `20261214150152_owner_approval_flow`).
- Generated: Yes (via `prisma migrate dev`).
- Committed: Yes. Never edit applied migrations in place.

**`Drivo/frontend/test-results/` (and `backend/dist/`, `frontend/.next/`, `node_modules/`):**
- Purpose: Local test artifacts, compiled TypeScript/Next.js build outputs, and dependencies.
- Generated: Yes.
- Committed: Build artifacts and `node_modules` are gitignored; `frontend/test-results/` holds local Playwright output.

**`Drivo/docs/` & `Drivo/.agents/`:**
- Purpose: Specification source of truth, reference motion recipes (`docs/motion/recipes/`), and agent rules.
- Generated: PDF files in `docs/` are generated by `Drivo/scripts/generate-spec-pdf.py`; Markdown sources are hand-maintained.
- Committed: Yes.

---

*Structure analysis: 2026-12-16*
