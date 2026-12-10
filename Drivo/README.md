# Drivo — Car Rental Management System

**Drivo** is a full-stack, multi-branch Car Rental Management System designed to digitize end-to-end vehicle rental workflows—from online vehicle discovery, KYC verification, and concurrency-safe reservations to Stripe payments, pickup/return inspections, fleet maintenance, and administrative analytics.

> **Current Project Phase:** Week 1 Foundation, CI/CD & Full Observability Stack Ready (awaiting approval for Week 2).

---

## Key Capabilities & Roles

- **Customer:** Browse and filter available vehicles by branch and dates, get dynamic price quotes, apply promo codes, upload driver's license (KYC), complete online checkout, manage/extend/cancel bookings, download invoices, and submit verified reviews.
- **Staff:** View daily branch pickup/return schedules, verify customer KYC documents, perform digital pickup and return vehicle inspections (odometer, fuel, damage photos/fees), update vehicle statuses, and log maintenance tickets.
- **Admin:** Manage branches, vehicle categories, fleet inventory, pricing rules, add-ons, promo codes, staff accounts, refunds, audit logs, and revenue/utilization analytics.

---

## Planned Technology Stack (Free / Student-Friendly)

- **Frontend:** Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form + Zod (hosted on **Vercel**)
- **Backend:** Node.js, Express, TypeScript, Prisma ORM, Zod (hosted on **Render**)
- **Database:** PostgreSQL (**Docker** locally; **Neon** or **Supabase** free tier in cloud)
- **Media Storage:** Cloudinary or Supabase Storage (free tier)
- **Payments & Email:** Stripe (Test Mode) & Resend / Mailtrap
- **CI/CD & Observability:** GitHub Actions, Dependabot, Docker Compose, OpenTelemetry + Grafana Tempo (Traces), Prometheus (Metrics), Pino + Grafana Loki (Logs), Grafana Dashboards

---

## Project Structure

```text
Drivo/
├── .agents/
│   └── rules/
│       ├── project-rules.md          # Core governance & pre-work protocol
│       ├── backend-architecture.md   # Backend, Prisma, RBAC & booking rules
│       ├── frontend-architecture.md  # Frontend Next.js, UI & state rules
│       └── devops-and-quality.md     # Docker, CI/CD, migrations & testing rules
├── docs/
│   ├── project-requirements.md              # Requirements, workflow, architecture, schema & APIs
│   ├── development-plan.md                  # 3-month roadmap, DevOps plan & risk mitigation
│   ├── implementation-specification.md        # Living technical spec of implemented features
│   ├── drivo-implementation-specification.pdf # Compiled PDF technical specification
│   └── prompt.md                            # Chronological log of user prompts & order
├── frontend/                         # Next.js TypeScript frontend + @vercel/otel
├── backend/                          # Express + TypeScript + Prisma + Pino + Prom + OTel
├── infrastructure/                   # Docker Compose (Postgres 16 + Grafana LGTM + OTel)
├── scripts/                          # Seed & PDF specification generator scripts
├── .editorconfig
├── .nvmrc
├── .gitignore
└── README.md
```

---

## Local Quick Start & Observability

1. **Start PostgreSQL 16** (or include `--profile observability` for Grafana, Prometheus, Loki, Tempo & OTel Collector):
   ```bash
   docker compose -f infrastructure/docker-compose.yml up -d
   # Optional full observability stack:
   docker compose -f infrastructure/docker-compose.yml --profile observability up -d
   ```
2. **Backend (`http://localhost:5000`)**:
   ```bash
   cd backend && npm install && npx prisma migrate deploy && npm run prisma:seed && npm run dev
   ```
   - Health & Probes: `GET /api/v1/health`, `/api/v1/health/live`, `/api/v1/health/ready`
   - Prometheus Metrics: `GET /metrics`
3. **Frontend (`http://localhost:3000`)**:
   ```bash
   cd frontend && npm install && npm run dev
   ```
4. **Observability UIs** (when `--profile observability` is running, set `OTEL_ENABLED=true` & `LOKI_URL=http://localhost:3100` in `.env`):
   - **Grafana:** `http://localhost:3001` (user/pass: `admin` / `admin`)
   - **Prometheus:** `http://localhost:9090`
   - **Loki:** `http://localhost:3100` | **Tempo:** `http://localhost:3200` | **OTel OTLP:** `http://localhost:4318`

---

## Documentation

- [Project Requirements & Architecture Specification](docs/project-requirements.md) — Concept, complete rental workflow, RBAC matrix, modules, tech stack rationale, system architecture, database schema, and REST API endpoints.
- [3-Month Development & DevOps Plan](docs/development-plan.md) — 12-week milestone breakdown, DevOps phases (Docker, GitHub Actions, staging/production), and risk mitigation.
- [Prompt & Command History Log](docs/prompt.md) — Ordered chronological record of all user prompts and completed outputs.
- [Implementation Specification (Markdown)](docs/implementation-specification.md) & [Compiled PDF](docs/drivo-implementation-specification.pdf) — Living technical specification of all implemented functionality (regenerated via `python scripts/generate-spec-pdf.py`).
