# Technology Stack

**Analysis Date:** 2026-12-16

## Languages

**Primary:**
- TypeScript `^5.7.3` - Used across backend API (`Drivo/backend/tsconfig.json`, `Drivo/backend/src/**/*.ts`) and frontend web app (`Drivo/frontend/tsconfig.json`, `Drivo/frontend/src/**/*.{ts,tsx}`)

**Secondary:**
- SQL (PostgreSQL dialect) - Prisma migrations under `Drivo/backend/prisma/migrations/`
- CSS - Tailwind CSS v4 styles and custom motion tokens (`Drivo/frontend/src/app/globals.css`, `Drivo/frontend/src/app/motion.css`)
- Python / PowerShell - Utility scripts (`Drivo/scripts/generate-spec-pdf.py`, `Drivo/scripts/seed.ps1`)

## Runtime

**Environment:**
- Node.js `22` (pinned in `Drivo/.nvmrc`, `node:22-alpine` in `Drivo/backend/Dockerfile` and `Drivo/frontend/Dockerfile`, and `node-version: 22` in `.github/workflows/drivo-ci.yml`)

**Package Manager:**
- npm (used across both workspaces: `Drivo/backend/package.json` and `Drivo/frontend/package.json`)
- Lockfiles: Present (`Drivo/backend/package-lock.json`, `Drivo/frontend/package-lock.json`)

## Frameworks

**Core:**
- Express `^4.21.2` - Backend HTTP REST API (`Drivo/backend/src/app.ts`, `Drivo/backend/src/server.ts`), compiled to CommonJS `ES2022` (`Drivo/backend/tsconfig.json`)
- Next.js `^15.2.0` (App Router, `output: 'standalone'`) - Frontend SSR/CSR application and `/api/*` reverse proxy (`Drivo/frontend/next.config.ts`)
- React `^19.0.0` & React DOM `^19.0.0` - Frontend UI runtime (`Drivo/frontend/package.json`)
- Prisma `^6.16.0` (`@prisma/client` & `prisma` CLI) - Database schema, migrations, and ORM (`Drivo/backend/prisma/schema.prisma`, `Drivo/backend/src/config/prisma.ts`)

**UI, Styling & Motion:**
- Tailwind CSS `^4.0.9` with `@tailwindcss/postcss` `^4.0.9` - Utility-first styling (`Drivo/frontend/postcss.config.mjs`, `Drivo/frontend/src/app/globals.css`)
- shadcn/ui (`new-york` style, RSC-enabled) - Component scaffolding configuration (`Drivo/frontend/components.json`, `Drivo/frontend/src/components/ui/`)
- `tw-animate-css` `^1.5.0` - CSS animation utilities (`Drivo/frontend/src/app/globals.css`)
- `motion` `^15.0.3` - Declarative React animations and transitions (`Drivo/frontend/src/components/motion/MotionProvider.tsx`, `Drivo/frontend/src/components/motion/motion-primitives.tsx`)
- `@number-flow/react` `^0.6.2` - Animated numeric odometer/price transitions (`Drivo/frontend/src/components/landing/Odometer.tsx`, `Drivo/frontend/src/components/ui/Price.tsx`)
- `lucide-react` `^0.475.0` - Icon library configured in `Drivo/frontend/components.json`
- `class-variance-authority` `^0.7.1`, `clsx` `^2.1.1`, `tailwind-merge` `^3.0.2` - Variant & className composition
- `sonner` `^2.0.8` - Toast notifications (`Drivo/frontend/src/components/ui/sonner.tsx`)

**Data Fetching & Forms:**
- `@tanstack/react-query` `^5.108.7` - Client server-state caching and queries (`Drivo/frontend/src/components/providers/query-provider.tsx`)
- `react-hook-form` `^7.93.0` + `@hookform/resolvers` `^7.0.14` - Form state management and schema validation
- `zod` `^3.24.2` (backend) / `^4.6.7` (frontend) - Environment, API request, and form schema validation (`Drivo/backend/src/config/env.ts`, `Drivo/backend/src/middleware/validateRequest.ts`)

**Testing:**
- Vitest `^5.1.2` + Supertest `^7.0.0` - Backend API & integration testing with sequential file execution (`Drivo/backend/vitest.config.ts`, `Drivo/backend/tests/*.test.ts`)
- Playwright `^1.66.0` + `@playwright/test` + `@axe-core/playwright` `^4.14.1` - Frontend Chromium E2E, motion, and accessibility testing (`Drivo/frontend/playwright.config.ts`, `Drivo/frontend/tests/`)

**Build/Dev & Quality:**
- `tsx` `^4.19.3` - TypeScript watch runner and script executor (`dev`, `prisma:seed`, `create-admin`, `auth:cleanup` in `Drivo/backend/package.json`)
- ESLint `^9.21.0` with `typescript-eslint` `^8.24.1` & `eslint-config-next` `^15.2.0` (`Drivo/backend/eslint.config.mjs`, `Drivo/frontend/eslint.config.mjs`)
- Prettier `^3.5.2` & `eslint-config-prettier` `^10.0.1` - Backend formatting (`Drivo/backend/.prettierrc`)

## Key Dependencies

**Critical:**
- `argon2` `^0.45.2` - Argon2id password hashing following OWASP baseline (`Drivo/backend/src/modules/auth/password.service.ts`)
- `jsonwebtoken` `^9.0.3` - HS256 JWT access token signing/verification (`Drivo/backend/src/modules/auth/token.service.ts`)
- `helmet` `^8.1.0`, `cors` `^2.8.5`, `cookie-parser` `^1.4.7`, `express-rate-limit` `^8.7.6` - HTTP security headers, credentialed CORS, cookie parsing, and per-IP/per-email rate limiting (`Drivo/backend/src/app.ts`, `Drivo/backend/src/modules/auth/rate-limiters.ts`)
- `cloudinary` `^2.11.0` - Signed direct-upload generation and asset deletion (`Drivo/backend/src/config/cloudinary.ts`, `Drivo/backend/src/modules/media/media.service.ts`)
- `nodemailer` `^10.6.6` - Transactional SMTP email delivery (`Drivo/backend/src/modules/mail/mail.service.ts`)
- `dotenv` `^16.4.7` - Backend `.env` loading (`Drivo/backend/src/config/env.ts`)

**Infrastructure & Observability:**
- `pino` `^9.6.0`, `pino-http` `^10.4.0`, `pino-pretty` `^13.0.0`, `pino-loki` `^3.0.0` - Structured JSON logging with sensitive-field redaction, traceId injection, and Loki transport (`Drivo/backend/src/config/logger.ts`)
- `prom-client` `^15.1.3` - Prometheus metrics registry and HTTP/DB instrumentation (`Drivo/backend/src/config/metrics.ts`, `Drivo/backend/src/middleware/metricsMiddleware.ts`)
- `@opentelemetry/sdk-node` `^0.302.0`, `@opentelemetry/api` `^1.10.0`, `@opentelemetry/auto-instrumentations-node` `^0.84.1`, `@opentelemetry/exporter-trace-otlp-http` `^0.302.0`, `@prisma/instrumentation` `^7.10.1` - Backend distributed tracing (`Drivo/backend/src/config/telemetry.ts`)
- `@vercel/otel` `^2.3.0` - Frontend server-side OpenTelemetry instrumentation (`Drivo/frontend/src/instrumentation.ts`)

## Configuration

**Environment:**
- Backend environment validated at startup via Zod (`Drivo/backend/src/config/env.ts`), documented in `Drivo/backend/.env.example`
- Frontend environment documented in `Drivo/frontend/.env.example`
- Docker Compose defaults documented in `Drivo/infrastructure/.env.example`

**Build & Containerization:**
- Backend build: `tsc -p tsconfig.build.json` outputs to `Drivo/backend/dist/` (`Drivo/backend/tsconfig.build.json`)
- Backend container: multi-stage `node:22-alpine` image exposing port `5000`, running `npx prisma migrate deploy && node dist/server.js` (`Drivo/backend/Dockerfile`)
- Frontend container: multi-stage `node:22-alpine` standalone Next.js image exposing port `3000`, running `node server.js` (`Drivo/frontend/Dockerfile`)
- Local infrastructure orchestration (`Drivo/infrastructure/docker-compose.yml`):
  - Default services: `postgres:16-alpine` (host port `5433` -> `5432`) and `axllent/mailpit:latest` (SMTP `1025`, Web UI `8025`)
  - Optional `observability` profile: `otel/opentelemetry-collector-contrib:0.119.0`, `grafana/tempo:2.7.1`, `grafana/loki:3.3.2`, `prom/prometheus:v3.1.0`, `grafana/grafana:11.5.2` (port `3001`)

**CI/CD:**
- GitHub Actions workflow `.github/workflows/drivo-ci.yml`:
  - `backend-ci`: PostgreSQL 16 service container, `prisma generate`, `prisma migrate deploy`, `prisma:seed`, `format:check`, `typecheck`, `lint`, `npm test`, `npm run build`
  - `frontend-ci`: `typecheck`, `lint`, `npm run build`
  - `docker-validation`: `docker compose config --quiet` (default & `observability` profile) + Docker Buildx image builds for backend and frontend
  - `deploy-production`: Conditional Render deploy webhook trigger on pushes to `main`
- Dependabot weekly dependency updates for `/Drivo/backend`, `/Drivo/frontend`, and `github-actions` (`.github/dependabot.yml`)

## Platform Requirements

**Development:**
- Node.js `22` and npm
- Docker & Docker Compose for PostgreSQL 16 (`localhost:5433`), Mailpit (`localhost:1025`/`8025`), and optional Grafana LGTM + OTel stack (`--profile observability`)
- Backend runs on `http://localhost:5000`; Frontend runs on `http://localhost:3000`

**Production:**
- Target deployment architecture (`Drivo/README.md`, `Drivo/docs/development-plan.md`, `.github/workflows/drivo-ci.yml`):
  - Backend: Containerized Node.js/Express service targeted for **Render** (`COOKIE_SECURE=true` enforced in `Drivo/backend/src/config/env.ts` when `NODE_ENV=production`)
  - Frontend: Next.js standalone app targeted for **Vercel** (with production CSP & security headers in `Drivo/frontend/next.config.ts`)
  - Database: PostgreSQL 16 (targeted for **Neon** or **Supabase** in cloud)

---

*Stack analysis: 2026-12-16*
