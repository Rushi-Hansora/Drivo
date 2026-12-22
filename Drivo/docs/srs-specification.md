# Software Requirements Specification (SRS)
## Drivo — Multi-Partner Car Rental Management System (with Prahari AI Verification Add-On)

**Standard Alignment:** IEEE Std 830 / ISO/IEC/IEEE 29148  
**Document ID:** `DRIVO-SRS-v3.0`  
**Student:** Hansora Rushibhai Rajeshbhai (Roll No: `IT042`) — Semester 8, B.Tech IT, FoT, DDU  
**Faculty Guide:** Prof. Brijesha D. Kothari (Assistant Professor, Department of IT, FoT, DDU)  
**Date:** 2026-12-22

---

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) establishes the complete functional, behavioral, data, interface, security, and non-functional specification for **Drivo**, a full-stack multi-partner Car Rental Management System integrated with **Prahari** verification capabilities. It serves both as the formal academic submission for evaluation and as the authoritative blueprint linking implemented production modules (`Week 1`–`Listings & Auth 3D`) with upcoming operational modules (`Bookings`, `Payments`, `Inspections`, `Prahari Live AI`).

### 1.2 Scope & Engineering Philosophy (Beyond Basic CRUD)
Drivo is intentionally engineered beyond a standard database CRUD application. Key architectural problems addressed include:
1. **Race-Condition Prevention:** Optimistic `version` locking across owner onboarding and vehicle moderation (`409 VERSION_CONFLICT`), combined with PostgreSQL row-level locking (`SELECT ... FROM vehicles WHERE id = $1 FOR UPDATE`) designed for reservation holds.
2. **Cryptographic Session Security:** Dual-JWT sessions with React memory-only access tokens (`30 min`), PostgreSQL-backed single-use `HttpOnly` refresh token rotation (`7 days`), **refresh token family reuse revocation**, Argon2id memory-hard hashing, and CSRF double-gate checks.
3. **Zero-Trust Privacy Media Pipeline:** Server-side `file-type` magic-byte inspection, `sharp` decoding (`>= 800×600`), **complete EXIF/GPS coordinate stripping**, deterministic `480/960/1600 px` WebP generation, `< 1 KB` `blurDataUrl` previews, concurrency semaphore throttling, and swappable `CloudinaryMediaStorage` / `LocalDiskStorage` adapters.
4. **Financial Precision:** Integer **paise** calculations (`computeRentalPrice`), PostgreSQL `CHECK` constraints, partial unique registration indexing (`WHERE listing_status <> 'ARCHIVED'`), and masked public registration plates.
5. **Prahari Claim-Level Trust Layer:** Extensible verification reducer (`VerifyState`) and `PhotoVerifier` / KYC inspection hooks designed to verify natural-language trip answers against live SQL ground truth and screen uploaded images before human review.

### 1.3 Definitions, Acronyms & Scope Boundary

| Term / Module | Definition & Current Repository Status |
|---|---|
| **Drivo Core (`Implemented`)** | Express modular monolith + Next.js 15 App Router + PostgreSQL 16 (`25` models, `25` enums, `64/64` backend tests, `29/29` Playwright E2E + `axe` tests). |
| **RBAC Gates (`Implemented`)** | Role guards for `CUSTOMER`, `OWNER` (`requireApprovedOwner`), and `ADMIN` (`requireRecentAuth`), plus legacy `STAFF` schema compatibility. |
| **Staged Operations (`Schema Ready`)** | Date-range availability search, `Booking` row locking, `Stripe` webhook settlement, `Inspection` logs, `MaintenanceLog`, `Review`, and `CustomerProfile` KYC upload UI. |
| **Prahari Add-On (`Foundation + Planned`)** | Grounded RAG fact-verification engine (`verify-state.ts`, `NEXT_PUBLIC_FEATURE_PRAHARI`, Motion Lab `P-01`–`P-08` implemented; LLM claim extractor & `PhotoVerifier` service staged). |

---

## 2. Overall Description (Product Perspective & Architecture)

### 2.1 Product Perspective & System Architecture Diagram
Drivo operates as a two-tier decoupled web application behind a Next.js same-origin proxy (`/api/*` and `/media/*` forwarded to Express via `BACKEND_INTERNAL_URL`), preserving first-party `SameSite=Strict` cookies while communicating with PostgreSQL 16, Cloudinary, SMTP/Mailpit, and an open-source Grafana observability stack.

<figure class="srs-diagram">
  <svg viewBox="0 0 840 430" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Drivo System Architecture and Context Diagram">
    <defs>
      <marker id="arch-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#101D35"/>
      </marker>
      <marker id="arch-teal" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#007A74"/>
      </marker>
    </defs>
    <!-- Outer Boundary -->
    <rect x="8" y="8" width="824" height="414" rx="12" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1.5"/>
    <text x="22" y="30" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="700" fill="#101D35">Drivo System Architecture &amp; External Service Context</text>

    <!-- Client Layer -->
    <rect x="24" y="54" width="180" height="316" rx="10" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <rect x="24" y="54" width="180" height="30" rx="10" fill="#101D35"/>
    <text x="114" y="74" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#F8FAFC">Client Browsers</text>
    <rect x="38" y="100" width="152" height="58" rx="6" fill="#E6FAF9" stroke="#007A74"/>
    <text x="114" y="122" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">Desktop &amp; 390px Mobile</text>
    <text x="114" y="140" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" fill="#334155">GSAP 3D / Lenis / WCAG AA</text>

    <rect x="38" y="176" width="152" height="84" rx="6" fill="#F8FAFC" stroke="#94A3B8"/>
    <text x="114" y="198" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">Browser Security State</text>
    <text x="114" y="216" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">Access JWT (30m RAM only)</text>
    <text x="114" y="232" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">HttpOnly Cookie (7d Refresh)</text>
    <text x="114" y="248" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">BroadcastChannel Sync</text>

    <rect x="38" y="278" width="152" height="72" rx="6" fill="#FFFBEB" stroke="#D97706"/>
    <text x="114" y="300" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#92400E">Prahari Client UI Hook</text>
    <text x="114" y="317" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#78350F">VerifyState Reducer</text>
    <text x="114" y="333" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#78350F">Claim Citations (P-01..P-08)</text>

    <!-- Next.js Frontend -->
    <rect x="234" y="54" width="175" height="316" rx="10" fill="#FFFFFF" stroke="#007A74" stroke-width="1.5"/>
    <rect x="234" y="54" width="175" height="30" rx="10" fill="#007A74"/>
    <text x="321" y="74" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">Next.js 15 App Router</text>
    <rect x="248" y="100" width="147" height="90" rx="6" fill="#F8FAFC" stroke="#94A3B8"/>
    <text x="321" y="120" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#101D35">Route Groups</text>
    <text x="321" y="137" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">(public), (auth), (customer)</text>
    <text x="321" y="153" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">(owner), (admin), /dev/motion</text>
    <text x="321" y="169" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">RoleGuard + OwnerGate</text>

    <rect x="248" y="206" width="147" height="68" rx="6" fill="#E6FAF9" stroke="#00C2B8"/>
    <text x="321" y="226" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#101D35">Same-Origin Rewrites</text>
    <text x="321" y="243" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#334155">/api/* -&gt; :5000/api/*</text>
    <text x="321" y="259" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#334155">/media/* -&gt; :5000/media/*</text>

    <rect x="248" y="290" width="147" height="60" rx="6" fill="#F8FAFC" stroke="#94A3B8"/>
    <text x="321" y="311" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#101D35">TanStack Query + XHR</text>
    <text x="321" y="328" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">@vercel/otel + RHF + Zod</text>

    <!-- Express Backend Monolith -->
    <rect x="438" y="54" width="192" height="316" rx="10" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <rect x="438" y="54" width="192" height="30" rx="10" fill="#101D35"/>
    <text x="534" y="74" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#F8FAFC">Express Modular Monolith</text>
    <rect x="450" y="98" width="168" height="68" rx="6" fill="#F1F5F9" stroke="#64748B"/>
    <text x="534" y="116" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#101D35">Security &amp; Observability Chain</text>
    <text x="534" y="132" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" fill="#334155">Helmet + CORS + CSRF + RateLimit</text>
    <text x="534" y="147" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" fill="#334155">CorrelationId + Pino + Prom Metrics</text>

    <rect x="450" y="178" width="168" height="106" rx="6" fill="#E6FAF9" stroke="#007A74"/>
    <text x="534" y="196" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#101D35">Domain Modules</text>
    <text x="534" y="213" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">Auth &amp; Sessions (Argon2id/JWT)</text>
    <text x="534" y="229" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">Owner Approval &amp; Admin Mod</text>
    <text x="534" y="245" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">Listings, Paise Pricing &amp; State</text>
    <text x="534" y="261" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">Sharp + Magic-Byte Media Pipe</text>
    <text x="534" y="276" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" fill="#007A74">+ Staged Booking / Stripe / Prahari</text>

    <rect x="450" y="296" width="168" height="54" rx="6" fill="#F8FAFC" stroke="#94A3B8"/>
    <text x="534" y="315" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#101D35">Prisma ORM 6 + errorHandler</text>
    <text x="534" y="332" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" fill="#475569">Uniform JSON + @prisma/otel</text>

    <!-- External & Data Systems -->
    <rect x="658" y="54" width="158" height="72" rx="8" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <text x="737" y="79" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">PostgreSQL 16</text>
    <text x="737" y="96" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">25 Models, CHECK, Partial</text>
    <text x="737" y="111" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">Unique, FOR UPDATE Locks</text>

    <rect x="658" y="140" width="158" height="62" rx="8" fill="#FFFFFF" stroke="#007A74" stroke-width="1.5"/>
    <text x="737" y="164" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">Cloudinary CDN</text>
    <text x="737" y="182" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">Signed Upload + WebP CDN</text>
    <text x="737" y="195" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" fill="#64748B">(LocalDisk fallback in Dev/CI)</text>

    <rect x="658" y="216" width="158" height="52" rx="8" fill="#FFFFFF" stroke="#64748B" stroke-width="1.5"/>
    <text x="737" y="238" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">SMTP / Mailpit</text>
    <text x="737" y="255" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">Verification &amp; Approval Mails</text>

    <rect x="658" y="282" width="158" height="88" rx="8" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <text x="737" y="304" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#101D35">Observability &amp; Staged AI</text>
    <text x="737" y="321" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" fill="#475569">Prometheus /metrics (:9090)</text>
    <text x="737" y="336" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" fill="#475569">Loki Logs + Tempo OTel</text>
    <text x="737" y="351" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" fill="#007A74">Prahari LLM / Vision / Stripe</text>

    <!-- Arrows -->
    <line x1="204" y1="150" x2="232" y2="150" stroke="#101D35" stroke-width="1.5" marker-end="url(#arch-arrow)" marker-start="url(#arch-arrow)"/>
    <line x1="409" y1="230" x2="436" y2="230" stroke="#007A74" stroke-width="1.5" marker-end="url(#arch-teal)" marker-start="url(#arch-teal)"/>
    <line x1="630" y1="90" x2="656" y2="90" stroke="#101D35" stroke-width="1.5" marker-end="url(#arch-arrow)" marker-start="url(#arch-arrow)"/>
    <line x1="630" y1="170" x2="656" y2="170" stroke="#007A74" stroke-width="1.5" marker-end="url(#arch-teal)"/>
    <line x1="630" y1="242" x2="656" y2="242" stroke="#101D35" stroke-width="1.5" marker-end="url(#arch-arrow)"/>
    <line x1="630" y1="322" x2="656" y2="322" stroke="#101D35" stroke-width="1.5" stroke-dasharray="4,3" marker-end="url(#arch-arrow)"/>

    <text x="420" y="400" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" fill="#64748B">Solid lines: Active production data paths | Dashed paths: OTLP telemetry &amp; staged Prahari/Stripe integrations</text>
  </svg>
  <figcaption>Figure 1: System Architecture &amp; External Service Context Diagram for Drivo</figcaption>
</figure>

### 2.2 User Classes & Operating Constraints
- **Operating Environment:** Node.js `22+` (`node:22-alpine` containers), Next.js `15.2+` standalone server, PostgreSQL `16-alpine` (Docker port `5433`), Mailpit dev SMTP (`1025`/`8025`), Grafana/Prometheus/Loki/Tempo observability stack (`--profile observability`).
- **Design & Security Constraints:** No AWS S3 resources (Cloudinary + local disk fallback per deployment spec), zero JWTs in browser `localStorage`, mandatory EXIF/GPS stripping before media persistence, single animation engine per Next.js route group (`CSS + lazy GSAP` on `(auth)` <= `40 KB` gzip; `GSAP + Lenis` on `(public)`; `LazyMotion` on portals).

---

## 3. Data Flow Diagrams (DFD Level 0 & Level 1)

### 3.1 DFD Level 0 — Context Diagram
Level 0 establishes the single system boundary (`0.0 Drivo Platform`) and illustrates every external actor and external system data exchange.

<figure class="srs-diagram">
  <svg viewBox="0 0 840 370" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="DFD Level 0 Context Diagram">
    <defs>
      <marker id="dfd0-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#101D35"/>
      </marker>
    </defs>
    <rect x="8" y="8" width="824" height="354" rx="10" fill="#F8FAFC" stroke="#CBD5E1"/>

    <!-- Center Process -->
    <circle cx="420" cy="185" r="84" fill="#E6FAF9" stroke="#007A74" stroke-width="2.5"/>
    <text x="420" y="169" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="700" fill="#101D35">0.0</text>
    <text x="420" y="188" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="700" fill="#101D35">Drivo Rental</text>
    <text x="420" y="206" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="700" fill="#101D35">&amp; Prahari System</text>

    <!-- External Entities Left -->
    <rect x="28" y="34" width="132" height="46" fill="#FFFFFF" stroke="#101D35" stroke-width="1.8"/>
    <text x="94" y="62" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#101D35">Customer</text>

    <rect x="28" y="162" width="132" height="46" fill="#FFFFFF" stroke="#101D35" stroke-width="1.8"/>
    <text x="94" y="190" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#101D35">Fleet Owner</text>

    <rect x="28" y="290" width="132" height="46" fill="#FFFFFF" stroke="#101D35" stroke-width="1.8"/>
    <text x="94" y="318" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#101D35">Platform Admin</text>

    <!-- External Entities Right -->
    <rect x="680" y="34" width="132" height="46" fill="#FFFFFF" stroke="#007A74" stroke-width="1.8"/>
    <text x="746" y="62" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#101D35">Cloudinary Media</text>

    <rect x="680" y="162" width="132" height="46" fill="#FFFFFF" stroke="#64748B" stroke-width="1.8"/>
    <text x="746" y="190" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#101D35">SMTP / Mailpit</text>

    <rect x="680" y="290" width="132" height="46" fill="#FFFFFF" stroke="#64748B" stroke-width="1.8"/>
    <text x="746" y="310" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#101D35">Stripe &amp; Telemetry</text>
    <text x="746" y="325" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">(Staged / OTel)</text>

    <!-- Data Flows Left (Orthogonal L-paths + white badge labels to prevent line-over-text) -->
    <path d="M 160 48 L 368 48 L 368 118" fill="none" stroke="#101D35" stroke-width="1.3" marker-end="url(#dfd0-arrow)"/>
    <rect x="174" y="36" width="150" height="18" rx="4" fill="#F8FAFC"/>
    <text x="249" y="49" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">Search, Booking, Prahari Q&amp;A</text>

    <path d="M 346 144 L 250 144 L 250 70 L 160 70" fill="none" stroke="#007A74" stroke-width="1.3" marker-end="url(#dfd0-arrow)"/>
    <rect x="174" y="102" width="152" height="18" rx="4" fill="#FFFFFF" stroke="#E2E8F0"/>
    <text x="250" y="115" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#007A74">Catalog, Quotes, Verified Replies</text>

    <path d="M 160 175 L 336 175" fill="none" stroke="#101D35" stroke-width="1.3" marker-end="url(#dfd0-arrow)"/>
    <text x="248" y="169" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">KYC Biz, Specs, 4 Photos, Discounts</text>
    <path d="M 336 196 L 160 196" fill="none" stroke="#007A74" stroke-width="1.3" marker-end="url(#dfd0-arrow)"/>
    <text x="248" y="210" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#007A74">Approval Status, Review Flags, Version</text>

    <path d="M 160 302 L 252 302 L 252 232 L 348 232" fill="none" stroke="#101D35" stroke-width="1.3" marker-end="url(#dfd0-arrow)"/>
    <rect x="170" y="256" width="166" height="18" rx="4" fill="#FFFFFF" stroke="#E2E8F0"/>
    <text x="253" y="269" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">Approve/Reject/Takedown Decisions</text>

    <path d="M 372 254 L 372 324 L 160 324" fill="none" stroke="#007A74" stroke-width="1.3" marker-end="url(#dfd0-arrow)"/>
    <rect x="188" y="314" width="158" height="18" rx="4" fill="#F8FAFC"/>
    <text x="267" y="327" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#007A74">Queues, Notifications, Audit Logs</text>

    <!-- Data Flows Right -->
    <path d="M 472 118 L 472 48 L 680 48" fill="none" stroke="#101D35" stroke-width="1.3" marker-end="url(#dfd0-arrow)"/>
    <rect x="514" y="36" width="128" height="18" rx="4" fill="#F8FAFC"/>
    <text x="578" y="49" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">EXIF-Stripped WebP</text>

    <path d="M 680 70 L 588 70 L 588 144 L 494 144" fill="none" stroke="#007A74" stroke-width="1.3" marker-end="url(#dfd0-arrow)"/>
    <rect x="526" y="102" width="120" height="18" rx="4" fill="#FFFFFF" stroke="#E2E8F0"/>
    <text x="586" y="115" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#007A74">CDN Variant URLs</text>

    <path d="M 504 185 L 680 185" fill="none" stroke="#101D35" stroke-width="1.3" marker-end="url(#dfd0-arrow)"/>
    <text x="592" y="177" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">Verify/Reset/Approval Emails</text>

    <path d="M 494 232 L 588 232 L 588 302 L 680 302" fill="none" stroke="#101D35" stroke-width="1.3" marker-end="url(#dfd0-arrow)"/>
    <rect x="510" y="256" width="156" height="18" rx="4" fill="#FFFFFF" stroke="#E2E8F0"/>
    <text x="588" y="269" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">Payment Intent / OTLP Telemetry</text>

    <path d="M 680 324 L 470 324 L 470 254" fill="none" stroke="#007A74" stroke-width="1.3" marker-end="url(#dfd0-arrow)"/>
    <rect x="514" y="314" width="132" height="18" rx="4" fill="#F8FAFC"/>
    <text x="580" y="327" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#007A74">Signed Webhook Events</text>
  </svg>
  <figcaption>Figure 2: Data Flow Diagram (DFD) Level 0 — System Context</figcaption>
</figure>

### 3.2 DFD Level 1 — System Process Decomposition
Level 1 decomposes `0.0` into Drivo's **7 core processes** (`1.0`–`7.0`) and **6 data stores** (`D1`–`D6`), highlighting exact data inputs, transformations, and persistence points.

<figure class="srs-diagram">
  <svg viewBox="0 0 840 470" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="DFD Level 1 Process and Data Store Diagram">
    <defs>
      <marker id="dfd1-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#101D35"/>
      </marker>
    </defs>
    <rect x="8" y="8" width="824" height="454" rx="10" fill="#F8FAFC" stroke="#CBD5E1"/>

    <!-- External Entities -->
    <rect x="20" y="54" width="108" height="36" fill="#FFFFFF" stroke="#101D35" stroke-width="1.6"/>
    <text x="74" y="77" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">Customer</text>

    <rect x="20" y="194" width="108" height="36" fill="#FFFFFF" stroke="#101D35" stroke-width="1.6"/>
    <text x="74" y="217" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">Fleet Owner</text>

    <rect x="20" y="352" width="108" height="36" fill="#FFFFFF" stroke="#101D35" stroke-width="1.6"/>
    <text x="74" y="375" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">Platform Admin</text>

    <!-- Processes (Left Column aligned to Customer -> Owner -> Admin order) -->
    <rect x="180" y="24" width="166" height="50" rx="22" fill="#E6FAF9" stroke="#007A74" stroke-width="1.6"/>
    <text x="263" y="45" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">1.0 Auth &amp; Session</text>
    <text x="263" y="61" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#334155">Argon2id, Rotation, CSRF</text>

    <rect x="180" y="96" width="166" height="50" rx="22" fill="#E6FAF9" stroke="#007A74" stroke-width="1.6"/>
    <text x="263" y="117" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">4.0 Discovery &amp; Quote</text>
    <text x="263" y="133" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#334155">Filter LIVE Cars &amp; Best Offer</text>

    <rect x="180" y="168" width="166" height="50" rx="22" fill="#E6FAF9" stroke="#007A74" stroke-width="1.6"/>
    <text x="263" y="189" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">2.0 Owner Governance</text>
    <text x="263" y="205" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#334155">Pending/Resubmit/Alerts</text>

    <rect x="180" y="242" width="166" height="50" rx="22" fill="#E6FAF9" stroke="#007A74" stroke-width="1.6"/>
    <text x="263" y="263" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">3.0 Listing &amp; Media Pipe</text>
    <text x="263" y="279" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#334155">Plate Norm, Sharp EXIF Strip</text>

    <rect x="180" y="344" width="166" height="50" rx="22" fill="#E6FAF9" stroke="#007A74" stroke-width="1.6"/>
    <text x="263" y="365" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">5.0 Admin Moderation</text>
    <text x="263" y="381" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#334155">Version-Locked Decisions</text>

    <!-- Middle Staged / Add-on Processes (Placed directly adjacent to their data stores) -->
    <rect x="424" y="168" width="170" height="52" rx="22" fill="#FEF3C7" stroke="#D97706" stroke-width="1.6"/>
    <text x="509" y="190" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#92400E">7.0 Prahari AI Verifier</text>
    <text x="509" y="206" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#78350F">Claim Cross-Check &amp; Vision</text>

    <rect x="424" y="294" width="170" height="52" rx="22" fill="#FEF3C7" stroke="#D97706" stroke-width="1.6"/>
    <text x="509" y="316" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#92400E">6.0 Booking &amp; Pay (Staged)</text>
    <text x="509" y="332" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#78350F">FOR UPDATE + Stripe Webhook</text>

    <!-- Data Stores (Open-right rectangles) -->
    <g font-family="Segoe UI, Arial, sans-serif" font-size="10.5" fill="#101D35">
      <rect x="650" y="28" width="170" height="42" fill="#FFFFFF" stroke="none"/>
      <path d="M 820 28 L 650 28 L 650 70 L 820 70" fill="none" stroke="#101D35" stroke-width="1.6"/>
      <line x1="680" y1="28" x2="680" y2="70" stroke="#101D35" stroke-width="1.2"/>
      <text x="665" y="53" text-anchor="middle" font-weight="700">D1</text>
      <text x="750" y="53" text-anchor="middle">Users &amp; Sessions</text>

      <rect x="650" y="96" width="170" height="42" fill="#FFFFFF" stroke="none"/>
      <path d="M 820 96 L 650 96 L 650 138 L 820 138" fill="none" stroke="#101D35" stroke-width="1.6"/>
      <line x1="680" y1="96" x2="680" y2="138" stroke="#101D35" stroke-width="1.2"/>
      <text x="665" y="121" text-anchor="middle" font-weight="700">D2</text>
      <text x="750" y="121" text-anchor="middle">OwnerBiz &amp; Notifs</text>

      <rect x="650" y="164" width="170" height="42" fill="#FFFFFF" stroke="none"/>
      <path d="M 820 164 L 650 164 L 650 206 L 820 206" fill="none" stroke="#101D35" stroke-width="1.6"/>
      <line x1="680" y1="164" x2="680" y2="206" stroke="#101D35" stroke-width="1.2"/>
      <text x="665" y="189" text-anchor="middle" font-weight="700">D3</text>
      <text x="750" y="189" text-anchor="middle">Vehicles &amp; Discounts</text>

      <rect x="650" y="232" width="170" height="42" fill="#FFFFFF" stroke="none"/>
      <path d="M 820 232 L 650 232 L 650 274 L 820 274" fill="none" stroke="#101D35" stroke-width="1.6"/>
      <line x1="680" y1="232" x2="680" y2="274" stroke="#101D35" stroke-width="1.2"/>
      <text x="665" y="257" text-anchor="middle" font-weight="700">D4</text>
      <text x="750" y="257" text-anchor="middle">Photos &amp; Cloudinary</text>

      <rect x="650" y="300" width="170" height="42" fill="#FFFFFF" stroke="none"/>
      <path d="M 820 300 L 650 300 L 650 342 L 820 342" fill="none" stroke="#101D35" stroke-width="1.6"/>
      <line x1="680" y1="300" x2="680" y2="342" stroke="#101D35" stroke-width="1.2"/>
      <text x="665" y="325" text-anchor="middle" font-weight="700">D5</text>
      <text x="750" y="325" text-anchor="middle">Bookings &amp; Payments</text>

      <rect x="650" y="368" width="170" height="42" fill="#FFFFFF" stroke="none"/>
      <path d="M 820 368 L 650 368 L 650 410 L 820 410" fill="none" stroke="#101D35" stroke-width="1.6"/>
      <line x1="680" y1="368" x2="680" y2="410" stroke="#101D35" stroke-width="1.2"/>
      <text x="665" y="393" text-anchor="middle" font-weight="700">D6</text>
      <text x="750" y="393" text-anchor="middle">Audit &amp; Security Log</text>
    </g>

    <!-- Entity to Process Arrows (Clean non-crossing left rail) -->
    <polyline points="128,66 154,66 154,48 178,48" fill="none" stroke="#101D35" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>
    <polyline points="128,78 154,78 154,116 178,116" fill="none" stroke="#101D35" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>
    <polyline points="128,200 144,200 144,58 178,58" fill="none" stroke="#101D35" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>
    <polyline points="128,212 162,212 162,193 178,193" fill="none" stroke="#101D35" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>
    <polyline points="128,222 154,222 154,267 178,267" fill="none" stroke="#101D35" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>
    <line x1="128" y1="370" x2="178" y2="370" stroke="#101D35" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>

    <!-- Process to Process & Data Store Flows (Routed through clear horizontal gaps & vertical x=384 corridor) -->
    <line x1="346" y1="49" x2="648" y2="49" stroke="#101D35" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>
    <polyline points="346,112 612,112 612,174 648,174" fill="none" stroke="#101D35" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>
    <polyline points="346,128 509,128 509,166" fill="none" stroke="#D97706" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#dfd1-arrow)"/>
    <polyline points="346,138 398,138 398,320 422,320" fill="none" stroke="#D97706" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>
    <polyline points="346,193 372,193 372,124 648,124" fill="none" stroke="#101D35" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>
    <polyline points="346,256 648,256" fill="none" stroke="#101D35" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>
    <polyline points="346,248 386,248 386,228 622,228 622,190 648,190" fill="none" stroke="#101D35" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>
    <line x1="594" y1="184" x2="648" y2="184" stroke="#D97706" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#dfd1-arrow)"/>
    <polyline points="594,202 612,202 612,244 648,244" fill="none" stroke="#D97706" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#dfd1-arrow)"/>
    <line x1="594" y1="320" x2="648" y2="320" stroke="#D97706" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>
    <polyline points="346,360 364,360 364,234 628,234 628,198 648,198" fill="none" stroke="#007A74" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>
    <line x1="346" y1="384" x2="648" y2="384" stroke="#101D35" stroke-width="1.2" marker-end="url(#dfd1-arrow)"/>

    <text x="420" y="446" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" fill="#475569">Teal Processes (1.0-5.0): Implemented &amp; Verified | Amber Processes (6.0-7.0): Staged Booking &amp; Prahari Verification Engine</text>
  </svg>
  <figcaption>Figure 3: Data Flow Diagram (DFD) Level 1 — Processes &amp; Data Stores</figcaption>
</figure>

---

## 4. Functional Requirements, Use Cases & Workflow Modeling

### 4.1 UML Use Case Diagram
Three actors sit outside the `Drivo System` boundary. Reusable mandatory checks use dashed **`<<include>>`** arrows, while conditional or exceptional behaviors use dashed **`<<extend>>`** arrows.

<figure class="srs-diagram">
  <svg viewBox="0 0 840 500" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="UML Use Case Diagram">
    <defs>
      <marker id="uc-solid" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#101D35"/>
      </marker>
      <marker id="uc-dash" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#007A74"/>
      </marker>
    </defs>

    <!-- System Boundary -->
    <rect x="175" y="16" width="516" height="468" rx="14" fill="#F8FAFC" stroke="#101D35" stroke-width="2"/>
    <text x="433" y="38" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="700" fill="#101D35">Drivo Car Rental &amp; Prahari System Boundary</text>

    <!-- Stick Actors Left -->
    <!-- Customer -->
    <circle cx="70" cy="82" r="14" fill="#FFFFFF" stroke="#101D35" stroke-width="2"/>
    <line x1="70" y1="96" x2="70" y2="132" stroke="#101D35" stroke-width="2"/>
    <line x1="48" y1="110" x2="92" y2="110" stroke="#101D35" stroke-width="2"/>
    <line x1="70" y1="132" x2="52" y2="156" stroke="#101D35" stroke-width="2"/>
    <line x1="70" y1="132" x2="88" y2="156" stroke="#101D35" stroke-width="2"/>
    <text x="70" y="174" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#101D35">Customer</text>

    <!-- Fleet Owner -->
    <circle cx="70" cy="242" r="14" fill="#FFFFFF" stroke="#101D35" stroke-width="2"/>
    <line x1="70" y1="256" x2="70" y2="292" stroke="#101D35" stroke-width="2"/>
    <line x1="48" y1="270" x2="92" y2="270" stroke="#101D35" stroke-width="2"/>
    <line x1="70" y1="292" x2="52" y2="316" stroke="#101D35" stroke-width="2"/>
    <line x1="70" y1="292" x2="88" y2="316" stroke="#101D35" stroke-width="2"/>
    <text x="70" y="334" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#101D35">Fleet Owner</text>

    <!-- Platform Admin (Right) -->
    <circle cx="775" cy="242" r="14" fill="#FFFFFF" stroke="#101D35" stroke-width="2"/>
    <line x1="775" y1="256" x2="775" y2="292" stroke="#101D35" stroke-width="2"/>
    <line x1="753" y1="270" x2="797" y2="270" stroke="#101D35" stroke-width="2"/>
    <line x1="775" y1="292" x2="757" y2="316" stroke="#101D35" stroke-width="2"/>
    <line x1="775" y1="292" x2="793" y2="316" stroke="#101D35" stroke-width="2"/>
    <text x="775" y="334" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#101D35">Platform Admin</text>

    <!-- Primary Use Cases (Ovals Left/Center) -->
    <ellipse cx="305" cy="76" rx="95" ry="22" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <text x="305" y="80" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="600" fill="#101D35">Browse /cars &amp; Quotes</text>

    <ellipse cx="305" cy="134" rx="95" ry="22" fill="#FEF3C7" stroke="#D97706" stroke-width="1.5"/>
    <text x="305" y="138" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="600" fill="#92400E">Reserve &amp; Pay (Staged)</text>

    <ellipse cx="305" cy="194" rx="95" ry="22" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <text x="305" y="198" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="600" fill="#101D35">Manage Active Sessions</text>

    <ellipse cx="305" cy="256" rx="95" ry="22" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <text x="305" y="260" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="600" fill="#101D35">Apply / Resubmit Business</text>

    <ellipse cx="305" cy="318" rx="95" ry="22" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <text x="305" y="322" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="600" fill="#101D35">Create Listing &amp; Discounts</text>

    <ellipse cx="305" cy="380" rx="95" ry="22" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <text x="305" y="384" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="600" fill="#101D35">Upload 4-Slot Car Photos</text>

    <!-- Admin & Shared Include/Extend Use Cases (Right Column inside boundary) -->
    <ellipse cx="555" cy="96" rx="98" ry="22" fill="#E6FAF9" stroke="#007A74" stroke-width="1.5"/>
    <text x="555" y="100" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="600" fill="#101D35">Verify Dual-JWT &amp; RBAC</text>

    <ellipse cx="555" cy="164" rx="98" ry="22" fill="#FEF3C7" stroke="#D97706" stroke-width="1.5"/>
    <text x="555" y="168" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="600" fill="#92400E">Prahari Claim Verification</text>

    <ellipse cx="555" cy="242" rx="98" ry="22" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <text x="555" y="246" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="600" fill="#101D35">Approve / Flag Owners</text>

    <ellipse cx="555" cy="316" rx="98" ry="22" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <text x="555" y="320" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="600" fill="#101D35">Moderate Vehicle Queue</text>

    <ellipse cx="555" cy="384" rx="84" ry="22" fill="#E6FAF9" stroke="#007A74" stroke-width="1.5"/>
    <text x="555" y="388" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="600" fill="#101D35">Strip EXIF/GPS &amp; WebP</text>

    <ellipse cx="430" cy="446" rx="115" ry="21" fill="#FEF2F2" stroke="#DC2626" stroke-width="1.4"/>
    <text x="430" y="450" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="600" fill="#991B1B">Rate Limit / Lockout / 409 Conflict</text>

    <!-- Solid Associations -->
    <line x1="94" y1="106" x2="210" y2="76" stroke="#101D35" stroke-width="1.3"/>
    <line x1="94" y1="114" x2="210" y2="134" stroke="#101D35" stroke-width="1.3"/>
    <line x1="94" y1="122" x2="210" y2="194" stroke="#101D35" stroke-width="1.3"/>

    <line x1="94" y1="264" x2="210" y2="194" stroke="#101D35" stroke-width="1.3"/>
    <line x1="94" y1="270" x2="210" y2="256" stroke="#101D35" stroke-width="1.3"/>
    <line x1="94" y1="278" x2="210" y2="318" stroke="#101D35" stroke-width="1.3"/>
    <line x1="94" y1="286" x2="210" y2="380" stroke="#101D35" stroke-width="1.3"/>

    <line x1="750" y1="268" x2="653" y2="242" stroke="#101D35" stroke-width="1.3"/>
    <line x1="750" y1="278" x2="653" y2="316" stroke="#101D35" stroke-width="1.3"/>

    <!-- Include & Extend Dashed Arrows -->
    <line x1="394" y1="125" x2="462" y2="104" stroke="#007A74" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#uc-dash)"/>
    <text x="430" y="103" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-style="italic" fill="#007A74">&lt;&lt;include&gt;&gt;</text>

    <line x1="394" y1="142" x2="462" y2="158" stroke="#D97706" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#uc-solid)"/>
    <text x="430" y="170" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-style="italic" fill="#92400E">&lt;&lt;extend&gt;&gt;</text>

    <line x1="400" y1="380" x2="469" y2="383" stroke="#007A74" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#uc-dash)"/>
    <text x="434" y="373" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-style="italic" fill="#007A74">&lt;&lt;include&gt;&gt;</text>

    <path d="M 632 330 C 680 352, 680 426, 545 445" fill="none" stroke="#DC2626" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#uc-solid)"/>
    <text x="634" y="428" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-style="italic" fill="#991B1B">&lt;&lt;extend&gt;&gt;</text>
  </svg>
  <figcaption>Figure 4: UML Use Case Diagram with &lt;&lt;include&gt;&gt; and &lt;&lt;extend&gt;&gt; Relationships</figcaption>
</figure>

### 4.2 Core Functional Requirements (`FR-1` to `FR-10`)
- **`FR-1` Dual-JWT Auth & Sessions (`Implemented`):** Email/password registration (`role` mass-assignment blocked), Argon2id password hashing + common password reject, 24h SHA-256 verification links via SMTP/Mailpit, single-use `HttpOnly` refresh token rotation + reuse-family revocation, active session list/revocation (`/account/security`), and `requireRecentAuth` elevated admin guard.
- **`FR-2` Owner Onboarding & Approval (`Implemented`):** Two-step registration (`Owner Credentials -> Business Info`) creating `OwnerBusiness(PENDING)` + Admin notifications + Mailpit emails; Admin Approve / Request Changes (flagged fields) / Reject with optimistic `version` locking.
- **`FR-3` Vehicle Fleet Lifecycle (`Implemented`):** Max 10 drafts per approved business; state transitions (`DRAFT` -> `PENDING_REVIEW` -> `LIVE` <-> `PAUSED` / `REJECTED` / `SUSPENDED` / `ARCHIVED`); core identity fields locked post-publish; Indian registration plate normalization & public masking (`GJ-05-XX-1234`).
- **`FR-4` Paise Multi-Day Offer Engine (`Implemented`):** Exact integer paise (`30,000–5,000,000`/day), up to 5 active discounts (`PERCENT` `1–50%` or `FLAT <= 50%` daily rate), applying single best savings offer without stacking.
- **`FR-5` Secure Photo Pipeline (`Implemented`):** `5 MiB` hard cap (`413`), magic-byte inspection (`415`), `>= 800×600` check, `sharp` EXIF/GPS strip, `480/960/1600` WebP variants + `<1 KB` `blurDataUrl`, semaphore concurrency (`2`), `CloudinaryMediaStorage` / `LocalDiskStorage`.
- **`FR-6` Read-Only Admin Moderation & `/cars` Discovery (`Implemented`):** Admin cannot alter owner rates/specs; suspends/rejects require explicit reason. Public catalog hides non-`LIVE` cars or `SUSPENDED` businesses; `/cars/[id]` renders Layer C `<VehicleGallery3D />`.
- **`FR-7` to `FR-9` Staged Rental Operations (`Schema Ready`):** Real-time date availability search, transactional booking hold (`SELECT ... FOR UPDATE`, 15m TTL), idempotent `Stripe` payment webhooks, staff pickup/return condition inspections, maintenance schedule blocking, customer KYC verification, and verified booking reviews.
- **`FR-10` Prahari AI Verification Add-On (`Foundation + Planned`):** Zero-hallucination claim-level Q&A verification (`verifyReducer`, `P-01`–`P-08`) cross-checked against live SQL + `computeRentalPrice`, `PhotoVerifier` vehicle/inspection damage screening, and OCR KYC license verification.

### 4.3 Activity Diagram (Listing, Media Validation, Moderation & Booking Flow)

<figure class="srs-diagram">
  <svg viewBox="0 0 840 420" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Activity Diagram for Vehicle Listing and Moderation">
    <defs>
      <marker id="act-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#101D35"/>
      </marker>
    </defs>
    <rect x="8" y="8" width="824" height="404" rx="10" fill="#F8FAFC" stroke="#CBD5E1"/>

    <!-- Swimlane Headers -->
    <line x1="280" y1="8" x2="280" y2="412" stroke="#CBD5E1" stroke-dasharray="4,3"/>
    <line x1="560" y1="8" x2="560" y2="412" stroke="#CBD5E1" stroke-dasharray="4,3"/>
    <text x="144" y="30" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#101D35">Fleet Owner</text>
    <text x="420" y="30" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#007A74">Drivo API &amp; Sharp Media Pipe</text>
    <text x="700" y="30" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="12" font-weight="700" fill="#101D35">Admin &amp; Customer (Staged)</text>

    <!-- Start -->
    <circle cx="48" cy="70" r="10" fill="#101D35"/>
    <line x1="58" y1="70" x2="90" y2="70" stroke="#101D35" stroke-width="1.5" marker-end="url(#act-arr)"/>

    <rect x="92" y="50" width="166" height="40" rx="8" fill="#FFFFFF" stroke="#101D35" stroke-width="1.4"/>
    <text x="175" y="74" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="600" fill="#101D35">Fill 6-Step Vehicle Wizard</text>

    <!-- Upload & Sharp Validation -->
    <line x1="258" y1="70" x2="322" y2="70" stroke="#101D35" stroke-width="1.5" marker-end="url(#act-arr)"/>
    <rect x="324" y="48" width="192" height="44" rx="8" fill="#E6FAF9" stroke="#007A74" stroke-width="1.4"/>
    <text x="420" y="66" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#101D35">Magic-Byte, &lt;=5MiB, 800x600</text>
    <text x="420" y="81" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#334155">Sharp EXIF/GPS Strip -&gt; WebP</text>

    <!-- Decision 1: Photo Valid? -->
    <line x1="420" y1="92" x2="420" y2="116" stroke="#101D35" stroke-width="1.5" marker-end="url(#act-arr)"/>
    <polygon points="420,118 470,144 420,170 370,144" fill="#FFFFFF" stroke="#101D35" stroke-width="1.4"/>
    <text x="420" y="147" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" font-weight="700" fill="#101D35">Valid?</text>

    <!-- Invalid loop back -->
    <path d="M 370 144 L 175 144 L 175 92" fill="none" stroke="#DC2626" stroke-width="1.3" marker-end="url(#act-arr)"/>
    <text x="240" y="138" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="600" fill="#DC2626">[No] 413/415/422 Error</text>

    <!-- Valid Submit -->
    <line x1="420" y1="170" x2="420" y2="202" stroke="#101D35" stroke-width="1.5" marker-end="url(#act-arr)"/>
    <text x="434" y="190" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="600" fill="#007A74">[Yes: 4 Slots]</text>

    <!-- Decision 2: D1 Review Required? -->
    <polygon points="420,204 494,234 420,264 346,234" fill="#FFFFFF" stroke="#101D35" stroke-width="1.4"/>
    <text x="420" y="232" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#101D35">D1 Review?</text>
    <text x="420" y="244" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" fill="#475569">LISTING_REVIEW</text>

    <!-- Branch D1 = true -> Admin -->
    <path d="M 494 234 L 592 234 L 592 140 L 624 140" fill="none" stroke="#101D35" stroke-width="1.4" marker-end="url(#act-arr)"/>
    <text x="530" y="227" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="600" fill="#101D35">[true]</text>

    <rect x="626" y="116" width="174" height="48" rx="8" fill="#FFFFFF" stroke="#101D35" stroke-width="1.4"/>
    <text x="713" y="137" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#101D35">Admin Moderation</text>
    <text x="713" y="152" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" fill="#475569">Version Lock &amp; Read-Only Check</text>

    <line x1="713" y1="164" x2="713" y2="194" stroke="#101D35" stroke-width="1.4" marker-end="url(#act-arr)"/>
    <polygon points="713,196 763,222 713,248 663,222" fill="#FFFFFF" stroke="#101D35" stroke-width="1.4"/>
    <text x="713" y="225" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" font-weight="700" fill="#101D35">Approve?</text>

    <!-- Rejected feedback to owner -->
    <path d="M 663 222 L 615 222 L 615 352 L 175 352 L 175 92" fill="none" stroke="#DC2626" stroke-width="1.2" stroke-dasharray="4,3" marker-end="url(#act-arr)"/>
    <text x="395" y="344" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="600" fill="#DC2626">[Reject with Reason] Owner Fixes &amp; Resubmits</text>

    <!-- LIVE state -->
    <line x1="713" y1="248" x2="713" y2="274" stroke="#007A74" stroke-width="1.5" marker-end="url(#act-arr)"/>
    <path d="M 420 264 L 420 296 L 624 296" fill="none" stroke="#007A74" stroke-width="1.4" marker-end="url(#act-arr)"/>
    <text x="505" y="289" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="600" fill="#007A74">[false] Instant LIVE</text>

    <rect x="626" y="276" width="174" height="42" rx="8" fill="#E6FAF9" stroke="#007A74" stroke-width="1.6"/>
    <text x="713" y="294" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#101D35">LIVE on /cars Catalog</text>
    <text x="713" y="309" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" fill="#007A74">Staged: Booking Lock &amp; Pay</text>

    <!-- End Node -->
    <line x1="713" y1="318" x2="713" y2="364" stroke="#101D35" stroke-width="1.5" marker-end="url(#act-arr)"/>
    <circle cx="713" cy="380" r="11" fill="#FFFFFF" stroke="#101D35" stroke-width="2"/>
    <circle cx="713" cy="380" r="6" fill="#101D35"/>
  </svg>
  <figcaption>Figure 5: Activity Diagram — Owner 6-Step Listing, Media Security, Moderation &amp; Discovery Flow</figcaption>
</figure>

### 4.4 Sequence Diagrams (Session Rotation & Secure Upload / Prahari Flow)

<figure class="srs-diagram">
  <svg viewBox="0 0 840 440" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Sequence Diagrams for Dual-JWT Rotation and Media/Prahari Pipeline">
    <defs>
      <marker id="seq-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#101D35"/>
      </marker>
    </defs>
    <rect x="8" y="8" width="824" height="424" rx="10" fill="#F8FAFC" stroke="#CBD5E1"/>

    <!-- Top Half: 6A Refresh Rotation & Reuse Detection -->
    <text x="24" y="29" font-family="Segoe UI, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#101D35">6A. Single-Flight Refresh Token Rotation &amp; Family Reuse Detection (Implemented)</text>
    <rect x="30" y="40" width="120" height="26" rx="5" fill="#101D35"/><text x="90" y="57" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#F8FAFC">Next.js AuthStore</text>
    <rect x="240" y="40" width="120" height="26" rx="5" fill="#007A74"/><text x="300" y="57" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#FFFFFF">CSRF &amp; Auth API</text>
    <rect x="460" y="40" width="120" height="26" rx="5" fill="#101D35"/><text x="520" y="57" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#F8FAFC">PostgreSQL Tx</text>
    <rect x="670" y="40" width="130" height="26" rx="5" fill="#64748B"/><text x="735" y="57" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#FFFFFF">SecurityEvent Log</text>

    <line x1="90" y1="66" x2="90" y2="205" stroke="#94A3B8" stroke-dasharray="4,3"/>
    <line x1="300" y1="66" x2="300" y2="205" stroke="#94A3B8" stroke-dasharray="4,3"/>
    <line x1="520" y1="66" x2="520" y2="205" stroke="#94A3B8" stroke-dasharray="4,3"/>
    <line x1="735" y1="66" x2="735" y2="205" stroke="#94A3B8" stroke-dasharray="4,3"/>

    <line x1="90" y1="86" x2="298" y2="86" stroke="#101D35" stroke-width="1.3" marker-end="url(#seq-arr)"/>
    <text x="194" y="81" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">1. POST /auth/refresh (navigator.locks + X-Requested-With)</text>

    <line x1="300" y1="108" x2="518" y2="108" stroke="#101D35" stroke-width="1.3" marker-end="url(#seq-arr)"/>
    <text x="410" y="103" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">2. Check Origin + Lookup SHA-256(drivo_rt)</text>

    <!-- Alt box -->
    <rect x="215" y="118" width="590" height="78" rx="6" fill="#FFFFFF" stroke="#CBD5E1"/>
    <text x="225" y="133" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#007A74">[ACTIVE Token]: Mark USED -&gt; Issue New Token Pair -&gt; Set HttpOnly Cookie -&gt; 200 AccessJWT (RAM)</text>
    <line x1="215" y1="145" x2="805" y2="145" stroke="#CBD5E1" stroke-dasharray="3,2"/>
    <text x="225" y="160" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#DC2626">[USED / Replayed Token]: REVOKE ENTIRE SESSION FAMILY -&gt; Clear Cookie -&gt; 401 SESSION_REVOKED</text>
    <line x1="520" y1="175" x2="733" y2="175" stroke="#DC2626" stroke-width="1.3" marker-end="url(#seq-arr)"/>
    <text x="628" y="187" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" fill="#DC2626">3. Record REFRESH_REUSE_DETECTED Audit Event</text>

    <!-- Divider -->
    <line x1="20" y1="220" x2="820" y2="220" stroke="#94A3B8" stroke-width="1.2"/>

    <!-- Bottom Half: 6B Media Upload + Prahari Fact Check -->
    <text x="24" y="242" font-family="Segoe UI, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#101D35">6B. Photo EXIF/GPS Stripping Pipeline &amp; Prahari Grounded Claim Verification Flow</text>
    <rect x="30" y="254" width="120" height="26" rx="5" fill="#101D35"/><text x="90" y="271" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#F8FAFC">Drivo UI Client</text>
    <rect x="240" y="254" width="120" height="26" rx="5" fill="#007A74"/><text x="300" y="271" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#FFFFFF">Upload / AI Pipe</text>
    <rect x="460" y="254" width="120" height="26" rx="5" fill="#101D35"/><text x="520" y="271" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#F8FAFC">Sharp / Pricing</text>
    <rect x="670" y="254" width="130" height="26" rx="5" fill="#007A74"/><text x="735" y="271" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#FFFFFF">Cloudinary / Postgres</text>

    <line x1="90" y1="280" x2="90" y2="412" stroke="#94A3B8" stroke-dasharray="4,3"/>
    <line x1="300" y1="280" x2="300" y2="412" stroke="#94A3B8" stroke-dasharray="4,3"/>
    <line x1="520" y1="280" x2="520" y2="412" stroke="#94A3B8" stroke-dasharray="4,3"/>
    <line x1="735" y1="280" x2="735" y2="412" stroke="#94A3B8" stroke-dasharray="4,3"/>

    <line x1="90" y1="302" x2="298" y2="302" stroke="#101D35" stroke-width="1.3" marker-end="url(#seq-arr)"/>
    <text x="194" y="297" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">1. XHR Photo Upload / Prahari Ask Event</text>

    <line x1="300" y1="326" x2="518" y2="326" stroke="#101D35" stroke-width="1.3" marker-end="url(#seq-arr)"/>
    <text x="410" y="321" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">2. Semaphore(2): Strip EXIF/GPS + 3 WebP | Extract Claims</text>

    <line x1="520" y1="350" x2="733" y2="350" stroke="#007A74" stroke-width="1.3" marker-end="url(#seq-arr)"/>
    <text x="626" y="345" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#007A74">3. Upload Variants / Query Live DB Truth</text>

    <line x1="735" y1="374" x2="302" y2="374" stroke="#007A74" stroke-width="1.3" stroke-dasharray="4,3" marker-end="url(#seq-arr)"/>
    <text x="518" y="369" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#007A74">4. Variant URLs + BlurDataUrl | Verified / Mismatch Citations</text>

    <line x1="300" y1="398" x2="92" y2="398" stroke="#101D35" stroke-width="1.3" stroke-dasharray="4,3" marker-end="url(#seq-arr)"/>
    <text x="196" y="393" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#101D35">5. Update Photo Slot / Render Prahari Verdict Stamp</text>
  </svg>
  <figcaption>Figure 6: Sequence Diagrams — (6A) Refresh Token Reuse Defense &amp; (6B) Media / Prahari Verification Flow</figcaption>
</figure>

---

## 5. External Interfaces & Exact Validation Contracts

### 5.1 REST API Endpoint Groups
- **Health & Observability:** `GET /api/v1/health` (`/live`, `/ready`), `GET /metrics` (Prometheus exposition).
- **Auth & Sessions:** `/api/v1/auth/{register, register-owner, login, dev-login, refresh, logout, logout-all, me, verify-email, resend-verification, forgot-password, reset-password, accept-invite, sessions, change-password}`.
- **Owner Onboarding & Governance:** `GET/PATCH /api/v1/owner/business`; Admin endpoints `/api/v1/admin/{owner-applications, notifications, staff/invite, users/:id/status}`.
- **Listings, Media & Moderation:** `GET /api/v1/listings/meta`, `GET /api/v1/public/stats`, `GET /api/v1/vehicles/:id?`, Owner `/api/v1/owner/{branches, vehicles, vehicles/:id/submit, pause, resume, photos, discounts, discounts/price-preview}`, Admin `/api/v1/admin/vehicles/:id/{approve, reject, takedown, reinstate}`, and `/api/v1/media/{config, sign-upload}` + `GET /media/*`.

### 5.2 Strictly Enforced Input Validation & Rate-Limit Rules

| Domain | Validation Rule (Zod `.strict()` + Constants) | Rate Limiting Policy |
|---|---|---|
| **Auth** | Name `2–100`; Email lowercase max `255`; Password `12–128` + blocklist check; arbitrary `role` rejected | Login: `20/15m` IP, `5` failed/`15m` Email; Register: `5/hr` IP; Forgot: `5/hr` IP, `3/hr` Email; Refresh: `60/15m` |
| **Owner Profile** | `businessName` `2–120`, `businessAddress` `5–250`, Phone `/^[+\d\s()-]{7,20}$/`, `message` `10–500` + `>= 1` flagged field | JWT RBAC + optimistic `version` check (`409` on conflict) |
| **Vehicles & Pricing** | Indian state/BH registration regex (`6–20`), Year `1990–current+1`, Seats `2–12`, `dailyRatePaise` `30k–5M` (`₹300–₹50k`), Deposit `0–10M`, Max `10` drafts, Max `5` active discounts (`PERCENT 1–50%`, `FLAT <= 50%` daily rate) | Owner writes: `120 / 15 min`; Public `/vehicles`, `/meta`, `/stats`: `120 / 1 min` per IP |
| **Photos** | Size `<= 5,242,880 B` (`5 MiB`), `file-type` magic bytes JPEG/PNG/WebP, `>= 800×600`, 4 required slots (`FRONT`/`REAR`/`SIDE`/`INTERIOR`) | Semaphore concurrency `2`; XHR `401` single retry |

---

## 6. Logical Database Schema (ERD) & Domain Class Architecture

### 6.1 Logical Entity-Relationship Diagram (ERD)
Backed by **PostgreSQL 16** across **25 Enums** and **25 Models** (full column DDL documented in `drivo-database-schema.pdf`).

<figure class="srs-diagram">
  <svg viewBox="0 0 840 460" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Drivo Entity-Relationship Diagram">
    <rect x="8" y="8" width="824" height="444" rx="10" fill="#F8FAFC" stroke="#CBD5E1"/>

    <!-- Top Left: sessions & refresh_tokens (belongs 1:N to users directly below) -->
    <rect x="24" y="28" width="168" height="82" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <rect x="24" y="28" width="168" height="22" rx="6" fill="#334155"/>
    <text x="108" y="43" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">sessions &amp; refresh_tokens</text>
    <text x="32" y="64" font-family="Consolas, monospace" font-size="9" fill="#101D35">PK id | FK user_id</text>
    <text x="32" y="78" font-family="Consolas, monospace" font-size="9" fill="#334155">token_hash (SHA-256 UNQ)</text>
    <text x="32" y="92" font-family="Consolas, monospace" font-size="9" fill="#334155">status, replaced_by_id</text>

    <!-- Mid Left: users (hub connecting sessions, customer_profiles, owner_businesses, bookings, audit) -->
    <rect x="24" y="148" width="168" height="96" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.8"/>
    <rect x="24" y="148" width="168" height="24" rx="6" fill="#101D35"/>
    <text x="108" y="164" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#F8FAFC">users</text>
    <text x="32" y="186" font-family="Consolas, monospace" font-size="9" fill="#101D35">PK id (UUID)</text>
    <text x="32" y="200" font-family="Consolas, monospace" font-size="9" fill="#334155">email (UNIQUE), role</text>
    <text x="32" y="214" font-family="Consolas, monospace" font-size="9" fill="#334155">password_hash (Argon2id)</text>
    <text x="32" y="228" font-family="Consolas, monospace" font-size="9" fill="#334155">status, email_verified_at</text>

    <!-- Bottom Left: customer_profiles (belongs 1:0..1 directly up to users) -->
    <rect x="24" y="286" width="168" height="84" rx="6" fill="#FFFFFF" stroke="#64748B" stroke-width="1.5"/>
    <rect x="24" y="286" width="168" height="22" rx="6" fill="#64748B"/>
    <text x="108" y="301" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">customer_profiles</text>
    <text x="32" y="322" font-family="Consolas, monospace" font-size="9" fill="#101D35">PK id | FK user_id (UNQ)</text>
    <text x="32" y="336" font-family="Consolas, monospace" font-size="9" fill="#334155">license_number, expiry</text>
    <text x="32" y="350" font-family="Consolas, monospace" font-size="9" fill="#334155">kyc_status, front/back URL</text>

    <!-- Top Mid: branches (belongs 1:N to owner_businesses below; connects right to vehicles) -->
    <rect x="246" y="28" width="176" height="82" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <rect x="246" y="28" width="176" height="22" rx="6" fill="#101D35"/>
    <text x="334" y="43" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">branches</text>
    <text x="254" y="64" font-family="Consolas, monospace" font-size="9" fill="#101D35">PK id | FK business_id</text>
    <text x="254" y="78" font-family="Consolas, monospace" font-size="9" fill="#334155">name, city (UNIQUE pair)</text>
    <text x="254" y="92" font-family="Consolas, monospace" font-size="9" fill="#334155">opening/closing_time</text>

    <!-- Mid Mid: owner_businesses (1:0..1 from users; 1:N to branches up & vehicles right) -->
    <rect x="246" y="148" width="176" height="96" rx="6" fill="#FFFFFF" stroke="#007A74" stroke-width="1.6"/>
    <rect x="246" y="148" width="176" height="24" rx="6" fill="#007A74"/>
    <text x="334" y="164" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">owner_businesses</text>
    <text x="254" y="186" font-family="Consolas, monospace" font-size="9" fill="#101D35">PK id | FK user_id (UNQ)</text>
    <text x="254" y="200" font-family="Consolas, monospace" font-size="9" fill="#334155">business_name, address</text>
    <text x="254" y="214" font-family="Consolas, monospace" font-size="9" fill="#334155">status (OwnerApproval)</text>
    <text x="254" y="228" font-family="Consolas, monospace" font-size="9" fill="#007A74">version (Opt. Lock), flagged</text>

    <!-- Bottom Mid: audit, notifications & status events (connected cleanly from users & owner/vehicles) -->
    <rect x="246" y="294" width="176" height="76" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <rect x="246" y="294" width="176" height="22" rx="6" fill="#101D35"/>
    <text x="334" y="309" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#FFFFFF">audit, notifs &amp; events</text>
    <text x="254" y="329" font-family="Consolas, monospace" font-size="8.5" fill="#101D35">FK user_id / biz_id / veh_id</text>
    <text x="254" y="343" font-family="Consolas, monospace" font-size="8.5" fill="#334155">security_events, owner_review</text>
    <text x="254" y="357" font-family="Consolas, monospace" font-size="8.5" fill="#334155">vehicle_status_events, notifs</text>

    <!-- Top Center-Right: vehicles -->
    <rect x="470" y="28" width="184" height="122" rx="6" fill="#FFFFFF" stroke="#007A74" stroke-width="1.8"/>
    <rect x="470" y="28" width="184" height="24" rx="6" fill="#101D35"/>
    <text x="562" y="44" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#00C2B8">vehicles</text>
    <text x="478" y="66" font-family="Consolas, monospace" font-size="9" fill="#101D35">PK id | FK business, branch</text>
    <text x="478" y="80" font-family="Consolas, monospace" font-size="9" fill="#334155">registration_number (Part UNQ)</text>
    <text x="478" y="94" font-family="Consolas, monospace" font-size="9" fill="#334155">daily_rate_paise (CHECK &gt;0)</text>
    <text x="478" y="108" font-family="Consolas, monospace" font-size="9" fill="#334155">security_deposit_paise (&gt;=0)</text>
    <text x="478" y="122" font-family="Consolas, monospace" font-size="9" fill="#334155">listing_status, fuel_type</text>
    <text x="478" y="136" font-family="Consolas, monospace" font-size="9" fill="#007A74">version (Opt. Lock)</text>

    <!-- Right Column Top: vehicle_photos -->
    <rect x="688" y="28" width="132" height="74" rx="6" fill="#FFFFFF" stroke="#007A74" stroke-width="1.5"/>
    <rect x="688" y="28" width="132" height="22" rx="6" fill="#007A74"/>
    <text x="754" y="43" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">vehicle_photos</text>
    <text x="695" y="63" font-family="Consolas, monospace" font-size="8.5" fill="#101D35">PK id | FK vehicle_id</text>
    <text x="695" y="76" font-family="Consolas, monospace" font-size="8.5" fill="#334155">slot (UNQ pair)</text>
    <text x="695" y="89" font-family="Consolas, monospace" font-size="8.5" fill="#334155">variants JsonB, blur</text>

    <!-- Right Column Upper-Mid: vehicle_discounts -->
    <rect x="688" y="118" width="132" height="72" rx="6" fill="#FFFFFF" stroke="#007A74" stroke-width="1.5"/>
    <rect x="688" y="118" width="132" height="22" rx="6" fill="#007A74"/>
    <text x="754" y="133" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">vehicle_discounts</text>
    <text x="695" y="153" font-family="Consolas, monospace" font-size="8.5" fill="#101D35">PK id | FK vehicle_id</text>
    <text x="695" y="166" font-family="Consolas, monospace" font-size="8.5" fill="#334155">type (PERCENT|FLAT)</text>
    <text x="695" y="179" font-family="Consolas, monospace" font-size="8.5" fill="#334155">value, min_rental_days</text>

    <!-- Bottom Center-Right: bookings -->
    <rect x="470" y="218" width="184" height="108" rx="6" fill="#FFFBEB" stroke="#D97706" stroke-width="1.6"/>
    <rect x="470" y="218" width="184" height="24" rx="6" fill="#D97706"/>
    <text x="562" y="234" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">bookings (Schema Ready)</text>
    <text x="478" y="256" font-family="Consolas, monospace" font-size="9" fill="#101D35">PK id | booking_code UNQ</text>
    <text x="478" y="270" font-family="Consolas, monospace" font-size="9" fill="#334155">FK customer_id, vehicle_id</text>
    <text x="478" y="284" font-family="Consolas, monospace" font-size="9" fill="#334155">pickup_at, return_at, exp</text>
    <text x="478" y="298" font-family="Consolas, monospace" font-size="9" fill="#334155">status, total/deposit_amt</text>
    <text x="478" y="312" font-family="Consolas, monospace" font-size="8.5" fill="#92400E">IDX(vehicle,status,pickup,ret)</text>

    <!-- Right Column Lower: payments & inspections/reviews -->
    <rect x="688" y="214" width="132" height="72" rx="6" fill="#FFFFFF" stroke="#64748B" stroke-width="1.5"/>
    <rect x="688" y="214" width="132" height="22" rx="6" fill="#64748B"/>
    <text x="754" y="229" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">payments</text>
    <text x="695" y="249" font-family="Consolas, monospace" font-size="8.5" fill="#101D35">PK id | FK booking_id</text>
    <text x="695" y="262" font-family="Consolas, monospace" font-size="8.5" fill="#334155">provider_payment_id UNQ</text>
    <text x="695" y="275" font-family="Consolas, monospace" font-size="8.5" fill="#334155">type, status, amount</text>

    <rect x="688" y="302" width="132" height="72" rx="6" fill="#FFFFFF" stroke="#64748B" stroke-width="1.5"/>
    <rect x="688" y="302" width="132" height="22" rx="6" fill="#64748B"/>
    <text x="754" y="317" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">inspections &amp; reviews</text>
    <text x="695" y="337" font-family="Consolas, monospace" font-size="8.5" fill="#101D35">FK booking, vehicle</text>
    <text x="695" y="350" font-family="Consolas, monospace" font-size="8.5" fill="#334155">odometer, fuel, damageFee</text>
    <text x="695" y="363" font-family="Consolas, monospace" font-size="8.5" fill="#334155">rating (1-5), photo_urls</text>

    <!-- Exact Verified FK Relationship Lines + Cardinalities -->
    <!-- users -> sessions & refresh_tokens (up) -->
    <line x1="108" y1="148" x2="108" y2="110" stroke="#101D35" stroke-width="1.3"/>
    <text x="122" y="133" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#101D35">1 : N</text>

    <!-- users -> customer_profiles (down) -->
    <line x1="108" y1="244" x2="108" y2="286" stroke="#101D35" stroke-width="1.3"/>
    <text x="124" y="269" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#101D35">1 : 0..1</text>

    <!-- users -> owner_businesses (right) -->
    <line x1="192" y1="190" x2="246" y2="190" stroke="#007A74" stroke-width="1.4"/>
    <text x="219" y="183" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#007A74">1:0..1</text>

    <!-- owner_businesses -> branches (up) -->
    <line x1="334" y1="148" x2="334" y2="110" stroke="#101D35" stroke-width="1.3"/>
    <text x="350" y="133" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#101D35">1 : N</text>

    <!-- users -> audit, notifs & events (L-corridor) -->
    <polyline points="192,232 214,232 214,332 246,332" fill="none" stroke="#101D35" stroke-width="1.3"/>
    <text x="228" y="346" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#101D35">1:N</text>

    <!-- users (customer_id) -> bookings (open corridor y=268 between owner_businesses & audit) -->
    <polyline points="192,216 226,216 226,268 470,268" fill="none" stroke="#D97706" stroke-width="1.3" stroke-dasharray="4,2"/>
    <rect x="292" y="259" width="84" height="15" rx="3" fill="#F8FAFC"/>
    <text x="334" y="270" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#92400E">1 : N (customer)</text>

    <!-- branches -> vehicles -->
    <line x1="422" y1="68" x2="470" y2="68" stroke="#101D35" stroke-width="1.3"/>
    <text x="446" y="61" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#101D35">1 : N</text>

    <!-- owner_businesses -> vehicles -->
    <polyline points="422,190 446,190 446,118 470,118" fill="none" stroke="#007A74" stroke-width="1.4"/>
    <text x="446" y="106" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#007A74">1:N</text>

    <!-- vehicles -> vehicle_photos & vehicle_discounts -->
    <line x1="654" y1="62" x2="688" y2="62" stroke="#007A74" stroke-width="1.4"/>
    <text x="671" y="56" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#007A74">1:4</text>

    <line x1="654" y1="128" x2="688" y2="148" stroke="#007A74" stroke-width="1.4"/>
    <text x="671" y="128" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#007A74">1:N</text>

    <!-- vehicles -> bookings -->
    <line x1="562" y1="150" x2="562" y2="218" stroke="#D97706" stroke-width="1.4"/>
    <text x="580" y="186" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#92400E">1 : N</text>

    <!-- bookings -> payments & inspections/reviews -->
    <line x1="654" y1="250" x2="688" y2="250" stroke="#64748B" stroke-width="1.3"/>
    <text x="671" y="244" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#475569">1:N</text>

    <line x1="654" y1="306" x2="688" y2="334" stroke="#64748B" stroke-width="1.3"/>
    <text x="672" y="308" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9" font-weight="700" fill="#475569">1:N</text>

    <text x="420" y="424" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" fill="#475569">PostgreSQL Enforced: Partial Unique Active Plate Index + CHECK (rate &gt; 0, deposit &gt;= 0, seats 2..12, year 1990..2027)</text>
  </svg>
  <figcaption>Figure 7: Logical Entity-Relationship Diagram (ERD) with Cardinalities &amp; Constraints</figcaption>
</figure>

### 6.2 UML Class & Domain Pattern Diagram

<figure class="srs-diagram">
  <svg viewBox="0 0 840 360" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="UML Class and Strategy Pattern Diagram">
    <defs>
      <marker id="cls-imp" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="8" markerHeight="8" orient="auto">
        <path d="M 1 1 L 11 6 L 1 11 z" fill="#FFFFFF" stroke="#007A74" stroke-width="1.5"/>
      </marker>
    </defs>
    <rect x="8" y="8" width="824" height="344" rx="10" fill="#F8FAFC" stroke="#CBD5E1"/>

    <!-- Interface MediaStorage -->
    <rect x="130" y="26" width="230" height="88" fill="#FFFFFF" stroke="#007A74" stroke-width="1.6"/>
    <line x1="130" y1="66" x2="360" y2="66" stroke="#007A74" stroke-width="1.2"/>
    <text x="245" y="41" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" font-style="italic" fill="#007A74">&lt;&lt;interface&gt;&gt;</text>
    <text x="245" y="59" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#101D35">MediaStorage</text>
    <text x="138" y="82" font-family="Consolas, monospace" font-size="9" fill="#334155">+ putVariant(key, buf, w): Promise&lt;StoredObj&gt;</text>
    <text x="138" y="98" font-family="Consolas, monospace" font-size="9" fill="#334155">+ deletePrefix(keyPrefix): Promise&lt;void&gt;</text>

    <!-- CloudinaryMediaStorage -->
    <rect x="26" y="160" width="205" height="90" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <line x1="26" y1="184" x2="231" y2="184" stroke="#101D35"/>
    <line x1="26" y1="210" x2="231" y2="210" stroke="#101D35"/>
    <text x="128" y="177" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">CloudinaryMediaStorage</text>
    <text x="34" y="200" font-family="Consolas, monospace" font-size="8.8" fill="#334155">- folderPrefix: string</text>
    <text x="34" y="226" font-family="Consolas, monospace" font-size="8.8" fill="#334155">+ putVariant() : CDN URL</text>
    <text x="34" y="240" font-family="Consolas, monospace" font-size="8.8" fill="#334155">+ deletePrefix() : API Del</text>

    <!-- LocalDiskStorage -->
    <rect x="255" y="160" width="205" height="90" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <line x1="255" y1="184" x2="460" y2="184" stroke="#101D35"/>
    <line x1="255" y1="210" x2="460" y2="210" stroke="#101D35"/>
    <text x="357" y="177" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">LocalDiskStorage</text>
    <text x="263" y="200" font-family="Consolas, monospace" font-size="8.8" fill="#334155">- uploadDir: string</text>
    <text x="263" y="226" font-family="Consolas, monospace" font-size="8.8" fill="#334155">+ putVariant() : /media/*</text>
    <text x="263" y="240" font-family="Consolas, monospace" font-size="8.8" fill="#334155">+ deletePrefix() : fs.rm</text>

    <!-- Implements arrows -->
    <path d="M 128 160 L 128 138 L 210 138 L 210 116" fill="none" stroke="#007A74" stroke-width="1.3" stroke-dasharray="4,3" marker-end="url(#cls-imp)"/>
    <path d="M 357 160 L 357 138 L 280 138 L 280 116" fill="none" stroke="#007A74" stroke-width="1.3" stroke-dasharray="4,3" marker-end="url(#cls-imp)"/>

    <!-- RentalPricingEngine -->
    <rect x="490" y="28" width="324" height="106" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <line x1="490" y1="54" x2="814" y2="54" stroke="#101D35"/>
    <line x1="490" y1="84" x2="814" y2="84" stroke="#101D35"/>
    <text x="652" y="46" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#101D35">RentalPricingEngine &amp; StateMachine</text>
    <text x="498" y="72" font-family="Consolas, monospace" font-size="8.8" fill="#334155">+ RATE_BOUNDS, DISCOUNT_BOUNDS (Integer Paise)</text>
    <text x="498" y="100" font-family="Consolas, monospace" font-size="8.8" fill="#334155">+ computeRentalPrice(vehicle, rules, days)</text>
    <text x="498" y="114" font-family="Consolas, monospace" font-size="8.8" fill="#334155">+ canTransition(from, to, actorRole, D1)</text>
    <text x="498" y="128" font-family="Consolas, monospace" font-size="8.8" fill="#334155">+ normalizeRegistrationNumber(rawPlate)</text>

    <!-- PrahariVerifyReducer -->
    <rect x="490" y="160" width="324" height="114" fill="#FFFBEB" stroke="#D97706" stroke-width="1.5"/>
    <line x1="490" y1="186" x2="814" y2="186" stroke="#D97706"/>
    <line x1="490" y1="226" x2="814" y2="226" stroke="#D97706"/>
    <text x="652" y="177" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#92400E">PrahariVerifyState (lib/prahari/verify-state.ts)</text>
    <text x="498" y="202" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">+ phase: idle | generating | verifying | done | error</text>
    <text x="498" y="216" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">+ claims: Claim[] (verified | mismatch | unverifiable)</text>
    <text x="498" y="242" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">+ verifyReducer(state, event): VerifyState</text>
    <text x="498" y="256" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">+ verdictOf(claims): verified | partial | flagged</text>

    <!-- AppError Bottom Strip -->
    <rect x="26" y="280" width="434" height="58" fill="#FFFFFF" stroke="#DC2626" stroke-width="1.4"/>
    <line x1="26" y1="303" x2="460" y2="303" stroke="#DC2626"/>
    <text x="243" y="296" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#991B1B">AppError (Operational Error Hierarchy)</text>
    <text x="34" y="319" font-family="Consolas, monospace" font-size="8.8" fill="#334155">+ statusCode, code, details, isOperational (401/403/409/413/415/422)</text>
    <text x="34" y="332" font-family="Consolas, monospace" font-size="8.8" fill="#334155">+ errorHandler(err, req, res) -&gt; uniform JSON + X-Request-Id</text>

    <text x="652" y="314" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" fill="#475569">Strategy &amp; Reducer Patterns keep storage swappable</text>
    <text x="652" y="330" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" fill="#475569">and UI animations strictly deterministic.</text>
  </svg>
  <figcaption>Figure 8: Domain Class &amp; Interface Architecture (MediaStorage Strategy, Pricing, AppError &amp; Prahari)</figcaption>
</figure>

---

## 7. Non-Functional Requirements & Verification Evidence

| Quality Gate | Target Standard | Verified Measurement (`2026-12-18`) |
|---|---|---|
| **Backend Automated Testing** | Unit + Supertest integration vs real PostgreSQL | **`64 / 64` tests passing** across 9 Vitest suites (`drivo_test_db`), incl. EXIF GPS removal & `5,242,880 B` boundary |
| **E2E & WCAG Accessibility** | `@axe-core/playwright` on desktop (`1440px`) & mobile (`390px`) | **`29 / 29` Playwright tests passing** (`0` serious or critical WCAG AA violations) |
| **Mobile Performance** | Mobile Lighthouse on `/cars`, `LCP < 2.5 s`, low `CLS` | **Accessibility `100/100`**, **Performance `87/100`**, `LCP = 2.1 s`, `CLS = 0.009` |
| **Auth Bundle Budget** | 1 engine per route group (`<= 40 KB` gzip GSAP on `(auth)`) | `0` `motion` chunks in `(auth)` (`-23 kB` load); lazy GSAP chunks `23.82 KB` gzip |
| **Observability & DevSecOps** | Logs + Metrics + Traces correlation + Alpine `sharp` + CVE scan | Pino (`traceId` -> Loki), Prometheus (`/metrics`), Tempo traces; `0` critical `npm audit` vulnerabilities; Trivy CI active |
