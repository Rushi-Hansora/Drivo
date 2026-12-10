# Drivo — Car Rental Management System

**Drivo** is a full-stack, multi-branch Car Rental Management System designed to digitize end-to-end vehicle rental workflows—from online vehicle discovery, KYC verification, and concurrency-safe reservations to Stripe payments, pickup/return inspections, fleet maintenance, and administrative analytics.

> **Current Project Phase:** Project Analysis & Architecture Planning (awaiting approval before implementation).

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
- **CI/CD & Observability:** GitHub Actions, Docker Compose, Sentry (free tier), UptimeRobot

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
│   ├── project-requirements.md       # Requirements, workflow, architecture, schema & APIs
│   ├── development-plan.md           # 3-month roadmap, DevOps plan & risk mitigation
│   └── prompt.md                     # Chronological log of user prompts & order
├── frontend/                         # Next.js TypeScript frontend (planned)
├── backend/                          # Express + TypeScript + Prisma backend (planned)
├── infrastructure/                   # Docker Compose, CI/CD & deployment configs (planned)
├── scripts/                          # Seed, backup & utility scripts (planned)
├── .gitignore
└── README.md
```

---

## Documentation

- [Project Requirements & Architecture Specification](docs/project-requirements.md) — Concept, complete rental workflow, RBAC matrix, modules, tech stack rationale, system architecture, database schema, and REST API endpoints.
- [3-Month Development & DevOps Plan](docs/development-plan.md) — 12-week milestone breakdown, DevOps phases (Docker, GitHub Actions, staging/production), and risk mitigation.
- [Prompt & Command History Log](docs/prompt.md) — Ordered chronological record of all user prompts and completed outputs.
