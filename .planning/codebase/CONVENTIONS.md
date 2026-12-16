# Coding Conventions

**Analysis Date:** 2026-12-16

## Naming Patterns

**Files:**
- **Backend modules (`Drivo/backend/src/modules/<domain>/`):** Use `<domain>.<layer>.ts` dot-separated lowercase naming:
  - Routes: `auth.routes.ts`, `admin.routes.ts`, `owner.routes.ts`, `media.routes.ts`, `public.routes.ts`, `health.routes.ts`, `metrics.routes.ts`
  - Controllers: `auth.controller.ts`, `admin.controller.ts`, `owner.controller.ts`, `media.controller.ts`, `public.controller.ts`, `health.controller.ts`
  - Services: `auth.service.ts`, `session.service.ts`, `token.service.ts`, `password.service.ts`, `mail.service.ts`, `admin.service.ts`, `owner.service.ts`, `media.service.ts`, `public.service.ts`, `health.service.ts`
  - Validation schemas: plural `*.schemas.ts` (`auth.schemas.ts`, `admin.schemas.ts`, `owner.schemas.ts`, `media.schemas.ts`, `public.schemas.ts`)
  - Middleware & utilities: camelCase (`validateRequest.ts`, `errorHandler.ts`, `correlationId.ts`, `appError.ts`) or `<purpose>.middleware.ts` (`auth.middleware.ts`, `csrf.middleware.ts`)
  - Tests: `<domain>.test.ts` or `<feature>.<scope>.test.ts` (`Drivo/backend/tests/health.test.ts`, `Drivo/backend/tests/auth.core.test.ts`, `Drivo/backend/tests/owner-approval.test.ts`)
- **Frontend (`Drivo/frontend/src/`):**
  - App Router route segments & pages: lowercase kebab-case (`page.tsx`, `layout.tsx`, `loading.tsx`, `forgot-password/page.tsx`, `verify-email/verify-email-client.tsx`), grouped by route groups `(public)`, `(auth)`, `(customer)`, `(owner)`, `(admin)`, plus `dev/motion/`.
  - Feature & UI components: kebab-case for general/auth/shadcn primitives (`auth-slider.tsx`, `role-toggle.tsx`, `role-guard.tsx`, `button.tsx`, `dialog.tsx`, `cloudinary-image-upload.tsx`) and PascalCase for landing, brand, booking, and motion components (`Hero.tsx`, `LiveStats.tsx`, `ActionButton.tsx`, `Collapsible.tsx`, `Price.tsx`, `DrivoLoader.tsx`, `MotionProvider.tsx`, `RevealRoot.tsx`, `HoldCountdown.tsx`).
  - Libraries & utilities: kebab-case (`auth-validation.ts`, `auth-store.tsx`, `motion-pref.ts`, `use-tab-indicator.ts`, `verify-state.ts`).
  - Tests: `*.unit.ts` for Node unit tests (`motion-tokens.unit.ts`, `motion-and-prahari.unit.ts`) and `*.spec.ts` for Playwright E2E specs (`landing.spec.ts`).

**Functions:**
- Use `camelCase` for functions, services, hooks, and helpers (`createApp`, `validateRequest`, `requireApprovedOwner`, `evaluatePassword`, `saveMotionPref`).
- Suffix Express controller handlers with `Handler` (`getOwnerBusinessHandler`, `resubmitOwnerBusinessHandler`, `loginHandler`, `approveOwnerApplicationHandler`) in `*.controller.ts`.
- Prefix React components with `PascalCase` (`AppMotionProvider`, `ActionButton`, `RoleGuard`, `FadeSlideIn`).

**Variables & Constants:**
- Use `camelCase` for local variables and parameters.
- Use `UPPER_SNAKE_CASE` for module-level constants and configuration objects (`LOG_REDACT_CONFIG`, `MOTION_COOKIE`, `DRIVO_EASE`, `OPTIONS`, `VIEWPORTS`, `INTRO_INIT_SCRIPT`).
- Use lowercase token maps in `Drivo/frontend/src/lib/motion/tokens.ts` (`dur`, `ease`, `stagger`).

**Types & Schemas:**
- Use `PascalCase` for TypeScript interfaces, types, and classes (`AppError`, `AuthContext`, `RequestValidationSchemas`, `ApiClientError`, `MotionPref`).
- Suffix Zod schemas with `Schema` in `camelCase` (`resubmitBusinessSchema`, `loginFormSchema`, `customerSignupSchema`) and infer DTO types via `z.infer<typeof ...>` (`ResubmitBusinessInput`, `LoginFormValues`).
- Derive database enums and model types from `@prisma/client` (`UserRole`, `OwnerApprovalStatus`) rather than duplicating enum unions on the backend.

## Code Style

**Formatting:**
- Root `Drivo/.editorconfig` enforces `utf-8`, `lf` line endings, final newline, `space` indentation with `indent_size = 2`, and `trim_trailing_whitespace = true` (disabled for `*.md`).
- Backend Prettier (`Drivo/backend/.prettierrc`):
  ```json
  {
    "semi": true,
    "singleQuote": true,
    "trailingComma": "all",
    "printWidth": 100,
    "tabWidth": 2
  }
  ```
- Run `npm run format:check` (CI-enforced) or `npm run format` in `Drivo/backend/`. Frontend has no standalone `.prettierrc` file; follow the same 2-space, single-quote, semicolon conventions.

**TypeScript Strictness:**
- Node.js `22` pinned in `Drivo/.nvmrc` and CI (`.github/workflows/drivo-ci.yml`).
- Backend (`Drivo/backend/tsconfig.json`): `strict: true`, `target: "ES2022"`, `module: "CommonJS"`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noImplicitReturns: true`, `forceConsistentCasingInFileNames: true`.
- Frontend (`Drivo/frontend/tsconfig.json`): `strict: true`, `noEmit: true`, `module: "esnext"`, `moduleResolution: "bundler"`, `isolatedModules: true`, `jsx: "preserve"`.
- Both workspaces run `npm run typecheck` (`tsc --noEmit`).

**Linting:**
- Backend (`Drivo/backend/eslint.config.mjs`): Flat ESLint 9 config combining `@eslint/js` recommended, `typescript-eslint` recommended, and `eslint-config-prettier`. Unused arguments prefixed with `_` are allowed (`argsIgnorePattern: '^_'`); explicit return types are optional (`@typescript-eslint/explicit-function-return-type: 'off'`). `dist/**`, `node_modules/**`, and `prisma/**` are ignored.
- Frontend (`Drivo/frontend/eslint.config.mjs`): Flat ESLint 9 config using `FlatCompat` extending `next/core-web-vitals` and `next/typescript`, ignoring `.next/**`, `out/**`, `build/**`, `node_modules/**`, and `next-env.d.ts`.

## Import Organization

**Order:**
1. External packages (`express`, `zod`, `next/*`, `lucide-react`, `motion/react`).
2. Internal path-aliased modules on frontend (`@/*` -> `./src/*`, configured in `Drivo/frontend/tsconfig.json` and `Drivo/frontend/components.json`) or relative parent modules on backend (`../../config/prisma`, `../../utils/appError`).
3. Sibling module files (`./owner.controller`, `./owner.schemas`, `./owner.service`).
4. Type-only imports (`import type { ... }`) are preferred for Express, Next.js, React, and schema types.

**Path Aliases:**
- Frontend uses `@/*` mapped to `Drivo/frontend/src/*` (`@/components/*`, `@/lib/*`, `@/types/*`).
- Backend uses relative imports without path aliases so `tsc -p tsconfig.build.json` emits clean CommonJS `dist/` output.

## Backend Layering, Validation & Error Conventions

**Strict Modular Monolith Layering (`.agents/rules/backend-architecture.md`):**
- Organize domain features under `Drivo/backend/src/modules/<domain>/`.
- Enforce strict separation: `routes` -> `controller` -> `service` -> `Prisma`, with Zod `schemas` for boundary validation:
  - **Routes (`*.routes.ts`):** Mount router-level JSON body size limits (`express.json({ limit: '10kb' })` in `auth.routes.ts`, `'16kb'` in `owner.routes.ts`, `'1mb'` globally in `Drivo/backend/src/app.ts` for `/api/v1/admin`, `/api/v1/owner`, `/api/v1/media`), attach auth/RBAC/CSRF/rate-limit middleware, run `validateRequest(...)`, and dispatch to controller handlers.
  - **Controllers (`*.controller.ts`):** Keep thin — extract `req.auth`, `req.body`, `req.params`, `req.query`, and `RequestMeta` (`ipAddress`, `userAgent`), invoke a single service function, set response headers (e.g. `Cache-Control: no-store` on sensitive endpoints), return `{ success: true, data: ... }`, and forward any thrown error via `next(error)`. Never place business logic or direct `prisma.*` calls in routes or controllers.
  - **Services (`*.service.ts`):** Own business rules, transactions (`prisma.$transaction`), optimistic locking (`version`), and audit/review logging.
  - **Schemas (`*.schemas.ts`):** Validate all `body`, `query`, and `params` with `zod` before controllers execute using `validateRequest` (`Drivo/backend/src/middleware/validateRequest.ts`). Use `.strict()` on mutation payloads (e.g., `resubmitBusinessSchema` in `Drivo/backend/src/modules/owner/owner.schemas.ts`) to reject unexpected fields like `role` injection (`400 VALIDATION_ERROR`).

**Authentication, RBAC & Security Middleware:**
- Apply `requireAuth`, `requireRole(...)`, `requireRecentAuth(15)`, `requireVerifiedEmail`, and `requireApprovedOwner` from `Drivo/backend/src/modules/auth/auth.middleware.ts` explicitly on protected routes.
- Apply `requireCsrf` (`Drivo/backend/src/modules/auth/csrf.middleware.ts`) on cookie-authenticated endpoints (`/api/v1/auth/refresh`, `/api/v1/auth/logout`), verifying both `Origin` allowlist and `X-Requested-With: drivo`.
- Validate all environment variables at startup via `envSchema` in `Drivo/backend/src/config/env.ts`; exit with code `1` on invalid config.

**`AppError` & Centralized Error Response Format:**
- Throw operational errors using `AppError` (`Drivo/backend/src/utils/appError.ts`):
  ```typescript
  throw new AppError('Owner business profile not found', 404, 'NOT_FOUND');
  ```
- `errorHandler` (`Drivo/backend/src/middleware/errorHandler.ts`) normalizes `ZodError` (`400 VALIDATION_ERROR` with `{ path, message }[]` details), `AppError`, malformed JSON `SyntaxError` (`400 VALIDATION_ERROR`), Prisma `P2002` (`409 CONFLICT`) / `P2025` (`404 NOT_FOUND`), and unknown errors (`500 INTERNAL_SERVER_ERROR`) into a uniform envelope containing `requestId` (`X-Request-Id` from `correlationIdMiddleware`):
  ```json
  {
    "success": false,
    "error": {
      "code": "CONFLICT_ERROR",
      "message": "Conflict detected",
      "requestId": "err-999"
    }
  }
  ```

## Frontend Styling, Typography, Motion & `LazyMotion strict` Rules

**Brand Palette & Typography (`Drivo/frontend/src/app/globals.css`, `Drivo/frontend/src/app/layout.tsx`):**
- Use **Manrope** (`--font-manrope`) via `next/font/google` without a discrete `weight` array (so Linux CI loads the full variable font cleanly). Never use italics on public marketing surfaces; keep font weights `<= 800`.
- Enforce Drivo's 4 core brand colors across CSS custom properties (`:root` and `@theme inline` in `globals.css`) and Tailwind classes:
  - `#101D35` (`--drivo-navy`, `--primary`, `--foreground`)
  - `#00C2B8` (`--drivo-teal`, `--brand`, `--ring`; `#007A74` `--drivo-teal-dark` for WCAG AA text/strokes on light surfaces)
  - `#F8FAFC` (`--drivo-cloud`, `--background`, `--primary-foreground`)
  - `#64748B` (`--drivo-slate`, `--muted-foreground`)
- Use `cn(...)` from `Drivo/frontend/src/lib/utils.ts` (`clsx` + `tailwind-merge`) and `class-variance-authority` (`cva`) for UI variants (`Drivo/frontend/src/components/ui/button.tsx`, `shadcn/ui` `new-york` style in `Drivo/frontend/components.json`).

**Motion Tokens & `LazyMotion strict` Governance (`.agents/rules/motion.md`, `.agents/rules/frontend-architecture.md`):**
- **Token Synchronization:** Define all motion durations and easings in `Drivo/frontend/src/app/motion.css` (`--dur-instant: 80ms` to `--dur-expressive: 800ms`, `--ease-out`, `--ease-in`, `--ease-io`, `--ease-pop`, `--move-xs..lg`, `--press-scale`) and keep them synchronized with `Drivo/frontend/src/lib/motion/tokens.ts` (`dur`, `ease`, `exitMs`, `stagger`), verified by `Drivo/frontend/tests/motion-tokens.unit.ts`. Do not hardcode raw `ms` or `cubic-bezier` values in UI components.
- **Scoped `AppMotionProvider` & `LazyMotion strict`:**
  - Public `(public)/` routes (`/` and `/cars`) MUST load **0 KB** of JS animation libraries; use CSS transitions/keyframes in `globals.css` plus `IntersectionObserver` via `RevealRoot` (`Drivo/frontend/src/components/motion/RevealRoot.tsx`).
  - Wrap `(auth)`, `(customer)`, `(owner)`, `(admin)`, and `dev/motion` layouts in `AppMotionProvider` (`Drivo/frontend/src/components/motion/MotionProvider.tsx`), which renders `<LazyMotion features={loadFeatures} strict>` (async-loading `domAnimation` from `Drivo/frontend/src/components/motion/features.ts`) + `<MotionConfig reducedMotion={...}>` + `<Toaster />`.
  - Under `LazyMotion strict`, import `m` (never `motion`) from `motion/react` (`Drivo/frontend/src/components/motion/motion-primitives.tsx`). Uninstalled `framer-motion` must never be imported.
- **Reduced Motion & Cookie Preference:** Initialize `data-motion` before first paint via `motionInitScript` (`Drivo/frontend/src/lib/motion/motion-pref.ts`) in `Drivo/frontend/src/app/layout.tsx`. Support `drivo_motion` cookie (`system` | `reduced` | `full`) overriding OS `prefers-reduced-motion` when explicitly set, and guarantee base CSS equals final visible state under `[data-motion="reduced"]`.
- **Forbidden Motion Patterns:** Zero infinite animations on auth/landing/checkout pages (`animation-iteration-count` must stop cleanly, e.g., `.drivo-live-dot::after` runs 3 times, `.skeleton::after` runs 6 times); never use AOS, Animate.css, ScrollMagic, Lottie, Rive, smooth-scroll JS libraries, or background videos. Gate `/dev/motion` behind `MOTION_LAB=1` in both `Drivo/frontend/src/middleware.ts` and `Drivo/frontend/src/app/dev/motion/page.tsx`.

**Forms & API Client (`Drivo/frontend/src/lib/`):**
- Build all forms with `react-hook-form` + `zodResolver` (`@hookform/resolvers/zod`) using schemas in `Drivo/frontend/src/lib/auth/auth-validation.ts` aligned with backend constraints. Do not guard `handleSubmit` callbacks with `if (formState.isSubmitting) return;` because `react-hook-form` sets `isSubmitting = true` before invoking `onSubmit`.
- Centralize API calls in `Drivo/frontend/src/lib/api/` (`client.ts`, `public.ts`) with `X-Request-Id` propagation, `X-Requested-With: drivo` CSRF header, `credentials: 'include'`, `ApiClientError`, and single-flight `initialRestorePromise` token refresh in `Drivo/frontend/src/lib/auth/auth-store.tsx`.

## Logging

**Framework:** Pino (`Drivo/backend/src/config/logger.ts`) + `pino-http` (`Drivo/backend/src/middleware/requestLogger.ts`)

**Patterns:**
- Automatically redact `authorization`, `cookie`, `set-cookie`, `password`, `currentPassword`, `newPassword`, `passwordHash`, `token`, `accessToken`, and `refreshToken` via `LOG_REDACT_CONFIG`.
- Inject OpenTelemetry `traceId` and `spanId` via Pino `mixin()`, and include `requestId` (`req.correlationId`) on all error/request logs.
- Silence logs when `NODE_ENV=test`; use `pino-pretty` in development and JSON stdout (plus optional `pino-loki` when `LOKI_URL` is set) in production.

## `.agents/rules/` & Documentation Governance

**Mandatory Pre-Work & Post-Work Protocol (`.agents/rules/project-rules.md`):**
- Read all relevant rules in `Drivo/.agents/rules/` (`project-rules.md`, `backend-architecture.md`, `frontend-architecture.md`, `devops-and-quality.md`, `motion.md`) plus `Drivo/docs/prompt.md`, `Drivo/docs/project-requirements.md`, and `Drivo/docs/development-plan.md` before any implementation or refactor.
- After completing any user command:
  1. Append a sequential numbered entry (`### N. Title` with Date, Status, Prompt, and Actions/Output) to `Drivo/docs/prompt.md`.
  2. Update `Drivo/docs/implementation-specification.md` whenever any functionality, module, endpoint, schema model, or infrastructure feature is added or changed.
  3. Regenerate `Drivo/docs/drivo-implementation-specification.pdf` by running `python scripts/generate-spec-pdf.py` (which converts Markdown to PDF via headless Edge/Chrome from `Drivo/scripts/generate-spec-pdf.py`).
  4. Update `Drivo/docs/project-requirements.md` on model/role/API changes and `Drivo/docs/development-plan.md` as milestones finish.

## Git & PR Conventions

- **Branching Model (`Drivo/docs/development-plan.md`):** Protected `main` branch, `develop` integration branch, and `feature/*` / `fix/*` / `dependabot/*` PR branches.
- **Commit Messages:** Use Conventional Commits with optional scope (`feat(landing): ...`, `feat: ...`, `build(deps): ...`) as observed in repository history (`62f7b38`, `e9590c0`, `8cd55cf`).
- **PR & CI Gates (`.github/workflows/drivo-ci.yml`):** Every push/PR to `main` or `develop` modifying `Drivo/**` must pass `backend-ci` (`prisma generate`, `prisma migrate deploy`, `prisma:seed`, `format:check`, `typecheck`, `lint`, `npm test`, `npm run build`), `frontend-ci` (`typecheck`, `lint`, `npm run build`), and `docker-validation` (Compose config check + backend/frontend Docker image builds).
- **Hygiene:** Never commit `.env`, `.env.local`, `test-results/`, `playwright-report/`, `.next/`, `.next-pw/`, `dist/`, or `*.tsbuildinfo` (enforced by `Drivo/.gitignore`). Keep `.env.example` templates updated across `Drivo/backend/`, `Drivo/frontend/`, and `Drivo/infrastructure/`.

---

*Convention analysis: 2026-12-16*
