# Drivo — Complete Visual Database Architecture & ER Diagrams

**Document ID:** `DRIVO-DB-VISUAL-v3.0`  
**Database Engine:** PostgreSQL 16 (`postgres:16-alpine`) · **ORM:** Prisma ORM `^6.16.0`  
**Schema Coverage:** **25 Implemented Models + 25 Applied Enums** (across `4` migrations) + **Planned Phase 05 KYC & Prahari AI Extensions** (`29` logical tables total)  
**Student:** Hansora Rushibhai Rajeshbhai (`IT042`) — Sem 8, B.Tech IT, FoT, DDU  
**Faculty Guide:** Prof. Brijesha D. Kothari (Assistant Professor, Department of IT, FoT, DDU)  


> **Legend:** **Navy / Teal cards** represent tables and columns already implemented and migrated in `Drivo/backend/prisma/schema.prisma`. **Amber cards / dashed badges** indicate planned additive extensions for Two-Tier Customer KYC (`Phase 05`) and Prahari AI / AIOps (`FR-10` & `FR-11`).

---

## 1. Global Ecosystem Database Topology (All 6 Domains & 29 Tables)

This macro diagram organizes the entire Drivo & Prahari PostgreSQL database into six cohesive domains and shows every cross-domain foreign-key relationship at a glance.

<figure class="srs-diagram">
  <svg viewBox="0 0 840 480" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Drivo Complete Database Domain Map">
    <defs>
      <marker id="db-arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#101D35"/>
      </marker>
    </defs>
    <rect x="8" y="8" width="824" height="464" rx="10" fill="#F8FAFC" stroke="#CBD5E1"/>
    <text x="420" y="30" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="700" fill="#101D35">Drivo PostgreSQL 16 Ecosystem Map (25 Implemented + 4 Planned Tables)</text>

    <!-- Domain 1: Identity & Auth Security -->
    <rect x="20" y="48" width="246" height="176" rx="8" fill="#FFFFFF" stroke="#101D35" stroke-width="1.8"/>
    <rect x="20" y="48" width="246" height="26" rx="8" fill="#101D35"/>
    <text x="143" y="65" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#F8FAFC">1. Identity &amp; Dual-JWT Auth (6)</text>
    <text x="32" y="92" font-family="Consolas, monospace" font-size="9.5" font-weight="700" fill="#101D35">users (PK uuid, email UK, role)</text>
    <text x="32" y="112" font-family="Consolas, monospace" font-size="9.2" fill="#334155">sessions (device, authenticated_at)</text>
    <text x="32" y="132" font-family="Consolas, monospace" font-size="9.2" fill="#334155">refresh_tokens (SHA-256, replaced_by)</text>
    <text x="32" y="152" font-family="Consolas, monospace" font-size="9.2" fill="#334155">verification_tokens (24h SHA-256)</text>
    <text x="32" y="172" font-family="Consolas, monospace" font-size="9.2" fill="#334155">security_events (auth &amp; reuse log)</text>
    <text x="32" y="192" font-family="Consolas, monospace" font-size="9.2" fill="#334155">audit_logs (entity mutations JSONB)</text>
    <text x="32" y="212" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="600" fill="#007A74">Status: Implemented (Migration 1 &amp; 2)</text>

    <!-- Domain 2: Fleet Partner Governance -->
    <rect x="297" y="48" width="246" height="176" rx="8" fill="#FFFFFF" stroke="#007A74" stroke-width="1.8"/>
    <rect x="297" y="48" width="246" height="26" rx="8" fill="#007A74"/>
    <text x="420" y="65" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">2. Owner Governance (3)</text>
    <text x="309" y="96" font-family="Consolas, monospace" font-size="9.5" font-weight="700" fill="#101D35">owner_businesses (user_id UK)</text>
    <text x="309" y="114" font-family="Consolas, monospace" font-size="9" fill="#334155">  version (Opt Lock), flagged_fields</text>
    <text x="309" y="138" font-family="Consolas, monospace" font-size="9.2" fill="#334155">owner_review_events (action log)</text>
    <text x="309" y="162" font-family="Consolas, monospace" font-size="9.2" fill="#334155">notifications (Admin bell inbox)</text>
    <text x="309" y="186" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" fill="#64748B">409 conflict guard + Admin review flow</text>
    <text x="309" y="212" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="600" fill="#007A74">Status: Implemented (Migration 3)</text>

    <!-- Domain 4: Fleet, Media & Pricing -->
    <rect x="574" y="48" width="246" height="176" rx="8" fill="#FFFFFF" stroke="#007A74" stroke-width="1.8"/>
    <rect x="574" y="48" width="246" height="26" rx="8" fill="#101D35"/>
    <text x="697" y="65" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#00C2B8">4. Fleet, Media &amp; Offers (7)</text>
    <text x="586" y="92" font-family="Consolas, monospace" font-size="9.2" fill="#101D35">branches (name + city UK)</text>
    <text x="586" y="110" font-family="Consolas, monospace" font-size="9.2" fill="#334155">vehicle_categories (base rates)</text>
    <text x="586" y="128" font-family="Consolas, monospace" font-size="9.5" font-weight="700" fill="#101D35">vehicles (Plate Part-UK, paise)</text>
    <text x="586" y="146" font-family="Consolas, monospace" font-size="9.2" fill="#334155">vehicle_photos (4 WebP slots JSONB)</text>
    <text x="586" y="164" font-family="Consolas, monospace" font-size="9.2" fill="#334155">vehicle_discounts (PERCENT / FLAT)</text>
    <text x="586" y="182" font-family="Consolas, monospace" font-size="9.2" fill="#334155">vehicle_status_events &amp; _images</text>
    <text x="586" y="212" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="600" fill="#007A74">Status: Implemented (Migration 4)</text>

    <!-- Domain 3: Two-Tier Customer KYC Vault -->
    <rect x="20" y="262" width="246" height="176" rx="8" fill="#FFFBEB" stroke="#D97706" stroke-width="1.8"/>
    <rect x="20" y="262" width="246" height="26" rx="8" fill="#D97706"/>
    <text x="143" y="279" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">3. Two-Tier Customer KYC (3)</text>
    <text x="32" y="308" font-family="Consolas, monospace" font-size="9.5" font-weight="700" fill="#101D35">customer_profiles (Baseline + Ph05)</text>
    <text x="32" y="326" font-family="Consolas, monospace" font-size="9" fill="#78350F">  AES-GCM DL, HMAC hash, prahari_report</text>
    <text x="32" y="350" font-family="Consolas, monospace" font-size="9.2" fill="#92400E">kyc_documents [Planned] (4 auth slots)</text>
    <text x="32" y="368" font-family="Consolas, monospace" font-size="9" fill="#78350F">  blur_variance, glare_ratio, dHash</text>
    <text x="32" y="392" font-family="Consolas, monospace" font-size="9.2" fill="#92400E">kyc_review_events [Planned]</text>
    <text x="32" y="426" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="600" fill="#92400E">Tier-1 Admin Verify + Tier-2 Owner Check</text>

    <!-- Domain 5: Bookings, Payments & Ops -->
    <rect x="297" y="262" width="246" height="176" rx="8" fill="#FFFFFF" stroke="#101D35" stroke-width="1.8"/>
    <rect x="297" y="262" width="246" height="26" rx="8" fill="#334155"/>
    <text x="420" y="279" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">5. Bookings, Stripe &amp; Ops (8)</text>
    <text x="309" y="308" font-family="Consolas, monospace" font-size="9.5" font-weight="700" fill="#101D35">bookings (overlap IDX, 15m TTL)</text>
    <text x="309" y="326" font-family="Consolas, monospace" font-size="9.2" fill="#334155">addons &amp; booking_addons (N:M)</text>
    <text x="309" y="344" font-family="Consolas, monospace" font-size="9.2" fill="#334155">promo_codes (usage cap, dates)</text>
    <text x="309" y="362" font-family="Consolas, monospace" font-size="9.2" fill="#334155">payments (provider_payment_id UK)</text>
    <text x="309" y="380" font-family="Consolas, monospace" font-size="9.2" fill="#334155">inspections (PICKUP / RETURN UK)</text>
    <text x="309" y="398" font-family="Consolas, monospace" font-size="9.2" fill="#334155">maintenance_logs &amp; reviews</text>
    <text x="309" y="426" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="600" fill="#475569">Status: Schema Modeled (Phases 08-11)</text>

    <!-- Domain 6: Prahari AI & AIOps -->
    <rect x="574" y="262" width="246" height="176" rx="8" fill="#FFFBEB" stroke="#D97706" stroke-width="1.8" stroke-dasharray="5,3"/>
    <rect x="574" y="262" width="246" height="26" rx="8" fill="#92400E"/>
    <text x="697" y="279" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">6. Prahari AI &amp; AIOps (2 Planned)</text>
    <text x="586" y="310" font-family="Consolas, monospace" font-size="9.5" font-weight="700" fill="#92400E">prahari_audit_logs [FR-10]</text>
    <text x="586" y="328" font-family="Consolas, monospace" font-size="9" fill="#78350F">  claims JsonB, SQL citations, verdict</text>
    <text x="586" y="358" font-family="Consolas, monospace" font-size="9.5" font-weight="700" fill="#92400E">prahari_incidents [FR-11 AIOps]</text>
    <text x="586" y="376" font-family="Consolas, monospace" font-size="9" fill="#78350F">  k6 scenario, root_cause, playbook,</text>
    <text x="586" y="392" font-family="Consolas, monospace" font-size="9" fill="#78350F">  p95_before_ms, p95_after_ms, outcome</text>
    <text x="586" y="426" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="600" fill="#92400E">Status: Planned Extension (FR-10 / 11)</text>

    <!-- Cross-Domain Connector Arrows (Clean horizontal/vertical gutter paths) -->
    <!-- 1 -> 2 -->
    <line x1="266" y1="120" x2="295" y2="120" stroke="#101D35" stroke-width="1.5" marker-end="url(#db-arr)"/>
    <text x="281" y="113" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#101D35">1:1</text>
    <!-- 2 -> 4 -->
    <line x1="543" y1="120" x2="572" y2="120" stroke="#007A74" stroke-width="1.5" marker-end="url(#db-arr)"/>
    <text x="558" y="113" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#007A74">1:N</text>
    <!-- 1 -> 3 -->
    <line x1="143" y1="224" x2="143" y2="260" stroke="#D97706" stroke-width="1.5" marker-end="url(#db-arr)"/>
    <text x="160" y="246" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#92400E">1:1</text>
    <!-- 3 -> 5 (Tier-2 Owner Check link) -->
    <line x1="266" y1="350" x2="295" y2="350" stroke="#D97706" stroke-width="1.5" marker-end="url(#db-arr)"/>
    <text x="281" y="343" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8" font-weight="700" fill="#92400E">KYC</text>
    <!-- 4 -> 5 -->
    <line x1="697" y1="224" x2="697" y2="244" stroke="#101D35" stroke-width="1.5"/>
    <polyline points="697,244 420,244 420,260" fill="none" stroke="#101D35" stroke-width="1.5" marker-end="url(#db-arr)"/>
    <rect x="466" y="236" width="128" height="14" rx="3" fill="#F8FAFC"/>
    <text x="530" y="246" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#101D35">vehicle_id / branch_id (1:N)</text>
    <!-- 5 -> 6 -->
    <line x1="543" y1="350" x2="572" y2="350" stroke="#D97706" stroke-width="1.4" stroke-dasharray="4,3" marker-end="url(#db-arr)"/>

    <text x="420" y="462" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">Solid Borders: Active Prisma Schema (25 Models) | Amber / Dashed Borders: Planned KYC Vault &amp; Prahari AI Tables</text>
  </svg>
  <figcaption>Figure 1: Full Ecosystem Database Map Across 6 Domains (25 Implemented + 4 Planned Tables)</figcaption>
</figure>

---

## 2. Domain 1 & 2 Detailed ERD — Users, Dual-JWT Auth & Owner Governance

This diagram expands every table in **Identity, Sessions, Security Audit & Owner Verification** down to column-level data types, unique keys, and PostgreSQL referential delete actions (`CASCADE`, `SET NULL`, `RESTRICT`).

<figure class="srs-diagram">
  <svg viewBox="0 0 840 485" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Identity Auth and Owner Governance Detailed ERD">
    <rect x="8" y="8" width="824" height="469" rx="10" fill="#F8FAFC" stroke="#CBD5E1"/>

    <!-- Left Column: verification_tokens -> users -> security_events -->
    <rect x="20" y="22" width="212" height="104" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <rect x="20" y="22" width="212" height="22" rx="6" fill="#334155"/>
    <text x="126" y="37" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">verification_tokens</text>
    <text x="28" y="58" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="28" y="72" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK user_id : UUID (CASCADE)</text>
    <text x="28" y="86" font-family="Consolas, monospace" font-size="8.8" fill="#334155">purpose : VerificationPurpose</text>
    <text x="28" y="100" font-family="Consolas, monospace" font-size="8.8" fill="#334155">UK token_hash : String (SHA256)</text>
    <text x="28" y="114" font-family="Consolas, monospace" font-size="8.8" fill="#334155">expires_at, used_at?, created_at</text>

    <!-- users (Core Identity Hub) -->
    <rect x="20" y="154" width="212" height="176" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.8"/>
    <rect x="20" y="154" width="212" height="24" rx="6" fill="#101D35"/>
    <text x="126" y="170" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#00C2B8">users</text>
    <text x="28" y="192" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="28" y="206" font-family="Consolas, monospace" font-size="8.8" fill="#334155">full_name : String</text>
    <text x="28" y="220" font-family="Consolas, monospace" font-size="8.8" fill="#334155">UK email : String</text>
    <text x="28" y="234" font-family="Consolas, monospace" font-size="8.8" fill="#334155">password_hash : String? (Argon2id)</text>
    <text x="28" y="248" font-family="Consolas, monospace" font-size="8.8" fill="#334155">phone : String?, is_active : Bool</text>
    <text x="28" y="262" font-family="Consolas, monospace" font-size="8.8" fill="#334155">role : UserRole (CUSTOMER..ADMIN)</text>
    <text x="28" y="276" font-family="Consolas, monospace" font-size="8.8" fill="#334155">status : UserStatus (ACTIVE..)</text>
    <text x="28" y="290" font-family="Consolas, monospace" font-size="8.8" fill="#334155">email_verified_at?, pwd_changed_at?</text>
    <text x="28" y="304" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK branch_id : UUID? (SET NULL)</text>
    <text x="28" y="318" font-family="Consolas, monospace" font-size="8.5" fill="#64748B">IDX(role), IDX(status), IDX(branch_id)</text>

    <!-- security_events -->
    <rect x="20" y="356" width="212" height="106" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <rect x="20" y="356" width="212" height="22" rx="6" fill="#101D35"/>
    <text x="126" y="371" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">security_events</text>
    <text x="28" y="392" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="28" y="406" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK user_id? (SET NULL), session_id?</text>
    <text x="28" y="420" font-family="Consolas, monospace" font-size="8.8" fill="#334155">type : SecurityEventType (25 values)</text>
    <text x="28" y="434" font-family="Consolas, monospace" font-size="8.8" fill="#334155">ip_address(45), user_agent(256)</text>
    <text x="28" y="448" font-family="Consolas, monospace" font-size="8.8" fill="#334155">metadata : Json?, created_at</text>

    <!-- Middle Column: sessions -> refresh_tokens & audit_logs -->
    <rect x="292" y="22" width="234" height="134" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.6"/>
    <rect x="292" y="22" width="234" height="22" rx="6" fill="#334155"/>
    <text x="409" y="37" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">sessions</text>
    <text x="300" y="58" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="300" y="72" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK user_id : UUID (CASCADE)</text>
    <text x="300" y="86" font-family="Consolas, monospace" font-size="8.8" fill="#334155">authenticated_at, expires_at</text>
    <text x="300" y="100" font-family="Consolas, monospace" font-size="8.8" fill="#334155">last_used_at?, revoked_at?</text>
    <text x="300" y="114" font-family="Consolas, monospace" font-size="8.8" fill="#334155">revoke_reason : SessionRevokeReason?</text>
    <text x="300" y="128" font-family="Consolas, monospace" font-size="8.8" fill="#334155">user_agent(256), ip_address(45)</text>
    <text x="300" y="142" font-family="Consolas, monospace" font-size="8.5" fill="#64748B">IDX(user_id), IDX(expires_at)</text>

    <rect x="292" y="188" width="234" height="120" rx="6" fill="#FFFFFF" stroke="#007A74" stroke-width="1.6"/>
    <rect x="292" y="188" width="234" height="22" rx="6" fill="#007A74"/>
    <text x="409" y="203" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">refresh_tokens</text>
    <text x="300" y="224" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="300" y="238" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK session_id : UUID (CASCADE)</text>
    <text x="300" y="252" font-family="Consolas, monospace" font-size="8.8" fill="#334155">UK token_hash : String (SHA-256)</text>
    <text x="300" y="266" font-family="Consolas, monospace" font-size="8.8" fill="#334155">status : ACTIVE | USED | REVOKED</text>
    <text x="300" y="280" font-family="Consolas, monospace" font-size="8.8" fill="#334155">created_at, expires_at, used_at?</text>
    <text x="300" y="294" font-family="Consolas, monospace" font-size="8.8" fill="#007A74">UK FK replaced_by_id (TokenRotation)</text>

    <rect x="292" y="356" width="234" height="106" rx="6" fill="#FFFFFF" stroke="#64748B" stroke-width="1.5"/>
    <rect x="292" y="356" width="234" height="22" rx="6" fill="#64748B"/>
    <text x="409" y="371" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">audit_logs</text>
    <text x="300" y="392" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="300" y="406" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK actor_id : UUID (RESTRICT)</text>
    <text x="300" y="420" font-family="Consolas, monospace" font-size="8.8" fill="#334155">action, entity_type, entity_id</text>
    <text x="300" y="434" font-family="Consolas, monospace" font-size="8.8" fill="#334155">payload : Json?, created_at</text>
    <text x="300" y="448" font-family="Consolas, monospace" font-size="8.5" fill="#64748B">IDX(entity_type, entity_id)</text>

    <!-- Right Column: owner_businesses -> owner_review_events -> notifications -->
    <rect x="586" y="22" width="234" height="162" rx="6" fill="#FFFFFF" stroke="#007A74" stroke-width="1.8"/>
    <rect x="586" y="22" width="234" height="24" rx="6" fill="#007A74"/>
    <text x="703" y="38" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">owner_businesses</text>
    <text x="594" y="60" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="594" y="74" font-family="Consolas, monospace" font-size="8.8" fill="#334155">UK FK user_id : UUID (CASCADE)</text>
    <text x="594" y="88" font-family="Consolas, monospace" font-size="8.8" fill="#334155">business_name, business_address</text>
    <text x="594" y="102" font-family="Consolas, monospace" font-size="8.8" fill="#334155">phone : String</text>
    <text x="594" y="116" font-family="Consolas, monospace" font-size="8.8" fill="#334155">status : OwnerApprovalStatus</text>
    <text x="594" y="130" font-family="Consolas, monospace" font-size="8.8" fill="#334155">review_message?, flagged_fields[]</text>
    <text x="594" y="144" font-family="Consolas, monospace" font-size="8.8" fill="#334155">submitted_at, reviewed_at?, rev_by</text>
    <text x="594" y="158" font-family="Consolas, monospace" font-size="8.8" fill="#007A74">version : Int (Optimistic Lock)</text>
    <text x="594" y="172" font-family="Consolas, monospace" font-size="8.5" fill="#64748B">IDX(status, submitted_at)</text>

    <rect x="586" y="212" width="234" height="114" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <rect x="586" y="212" width="234" height="22" rx="6" fill="#101D35"/>
    <text x="703" y="227" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">owner_review_events</text>
    <text x="594" y="248" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="594" y="262" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK business_id (CASCADE)</text>
    <text x="594" y="276" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK actor_id? (SET NULL)</text>
    <text x="594" y="290" font-family="Consolas, monospace" font-size="8.8" fill="#334155">action : OwnerReviewAction</text>
    <text x="594" y="304" font-family="Consolas, monospace" font-size="8.8" fill="#334155">message?, fields[], created_at</text>
    <text x="594" y="318" font-family="Consolas, monospace" font-size="8.5" fill="#64748B">IDX(business_id, created_at)</text>

    <rect x="586" y="352" width="234" height="110" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <rect x="586" y="352" width="234" height="22" rx="6" fill="#334155"/>
    <text x="703" y="367" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">notifications</text>
    <text x="594" y="388" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="594" y="402" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK recipient_id : UUID (CASCADE)</text>
    <text x="594" y="416" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK business_id? : UUID (CASCADE)</text>
    <text x="594" y="430" font-family="Consolas, monospace" font-size="8.8" fill="#334155">type : NotificationType</text>
    <text x="594" y="444" font-family="Consolas, monospace" font-size="8.8" fill="#334155">title, body, read_at?, created_at</text>

    <!-- Connector Lines + Cardinalities -->
    <!-- users <-> verification_tokens -->
    <line x1="126" y1="154" x2="126" y2="126" stroke="#101D35" stroke-width="1.3"/>
    <text x="142" y="143" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#101D35">1:N</text>
    <!-- users <-> security_events -->
    <line x1="126" y1="330" x2="126" y2="356" stroke="#101D35" stroke-width="1.3"/>
    <text x="142" y="346" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#101D35">1:N</text>
    <!-- users -> sessions -->
    <polyline points="232,175 262,175 262,88 292,88" fill="none" stroke="#101D35" stroke-width="1.3"/>
    <text x="276" y="80" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#101D35">1:N</text>
    <!-- sessions -> refresh_tokens -->
    <line x1="409" y1="156" x2="409" y2="188" stroke="#007A74" stroke-width="1.4"/>
    <text x="394" y="182" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#007A74">1:N</text>
    <!-- refresh_tokens self-rotation -->
    <path d="M 526 244 L 548 244 L 548 286 L 526 286" fill="none" stroke="#007A74" stroke-width="1.2" stroke-dasharray="3,2"/>
    <text x="556" y="268" font-family="Segoe UI, Arial, sans-serif" font-size="8" font-weight="700" fill="#007A74">1:1</text>
    <!-- users -> audit_logs -->
    <polyline points="232,312 262,312 262,408 292,408" fill="none" stroke="#64748B" stroke-width="1.3"/>
    <text x="276" y="422" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#475569">1:N</text>
    <!-- users -> owner_businesses (corridor y=170 -> x=566 -> y=74) -->
    <polyline points="232,196 276,196 276,170 566,170 566,74 586,74" fill="none" stroke="#007A74" stroke-width="1.4"/>
    <rect x="466" y="162" width="70" height="14" rx="3" fill="#F8FAFC"/>
    <text x="501" y="172" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#007A74">1:0..1 (owner)</text>
    <!-- owner_businesses -> owner_review_events -->
    <line x1="703" y1="184" x2="703" y2="212" stroke="#101D35" stroke-width="1.3"/>
    <text x="719" y="201" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#101D35">1:N</text>
    <!-- owner_businesses -> notifications (right corridor) -->
    <polyline points="820,104 828,104 828,392 820,392" fill="none" stroke="#334155" stroke-width="1.2"/>
    <!-- users -> notifications -->
    <polyline points="232,324 556,324 556,412 586,412" fill="none" stroke="#334155" stroke-width="1.2" stroke-dasharray="4,2"/>
    <text x="568" y="406" font-family="Segoe UI, Arial, sans-serif" font-size="8.2" font-weight="700" fill="#334155">1:N</text>
  </svg>
  <figcaption>Figure 2: Detailed ERD — Identity, Dual-JWT Sessions, Security Audit &amp; Fleet Owner Governance</figcaption>
</figure>

---

## 3. Domain 3 Detailed ERD — Two-Tier Customer KYC Vault & Free Prahari (`Phase 05`)

Shows the exact **baseline `customer_profiles`** table together with the additive **Phase 05 Full Rental KYC + Free Prahari Pre-Screen (`kyc_documents`, `kyc_review_events`, and Tier-2 `bookings` handover columns)**.

<figure class="srs-diagram">
  <svg viewBox="0 0 840 455" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two-Tier Customer KYC and Free Prahari ERD">
    <rect x="8" y="8" width="824" height="439" rx="10" fill="#F8FAFC" stroke="#CBD5E1"/>

    <!-- Left Top: users -->
    <rect x="20" y="26" width="186" height="122" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.6"/>
    <rect x="20" y="26" width="186" height="22" rx="6" fill="#101D35"/>
    <text x="113" y="41" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">users (Applicant / Actor)</text>
    <text x="28" y="62" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="28" y="76" font-family="Consolas, monospace" font-size="8.8" fill="#334155">full_name, email (UK)</text>
    <text x="28" y="90" font-family="Consolas, monospace" font-size="8.8" fill="#334155">phone : String? (required KYC)</text>
    <text x="28" y="104" font-family="Consolas, monospace" font-size="8.8" fill="#334155">role : CUSTOMER|OWNER|ADMIN</text>
    <text x="28" y="118" font-family="Consolas, monospace" font-size="8.8" fill="#334155">customerProfile (1:0..1)</text>
    <text x="28" y="132" font-family="Consolas, monospace" font-size="8.8" fill="#334155">verifiedProfiles (Admin 1:N)</text>

    <!-- Left Bottom: bookings Tier-2 Check Hook -->
    <rect x="20" y="220" width="186" height="176" rx="6" fill="#FFFBEB" stroke="#D97706" stroke-width="1.6"/>
    <rect x="20" y="220" width="186" height="24" rx="6" fill="#D97706"/>
    <text x="113" y="236" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">bookings (Tier-2 Owner Check)</text>
    <text x="28" y="258" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id, UK booking_code</text>
    <text x="28" y="272" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK customer_id -&gt; users.id</text>
    <text x="28" y="286" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK vehicle_id -&gt; owner_business</text>
    <text x="28" y="300" font-family="Consolas, monospace" font-size="8.8" fill="#334155">status : BookingStatus</text>
    <line x1="20" y1="312" x2="206" y2="312" stroke="#D97706" stroke-dasharray="3,2"/>
    <text x="28" y="326" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#92400E">+ Tier-2 Planned Columns:</text>
    <text x="28" y="340" font-family="Consolas, monospace" font-size="8.6" fill="#78350F">owner_kyc_status (PENDING_CHECK)</text>
    <text x="28" y="354" font-family="Consolas, monospace" font-size="8.6" fill="#78350F">FK owner_kyc_verified_by_id</text>
    <text x="28" y="368" font-family="Consolas, monospace" font-size="8.6" fill="#78350F">owner_kyc_verified_at</text>
    <text x="28" y="382" font-family="Consolas, monospace" font-size="8.6" fill="#78350F">owner_kyc_notes : String?</text>

    <!-- Center: customer_profiles (Baseline + Planned Extensions) -->
    <rect x="252" y="26" width="320" height="394" rx="6" fill="#FFFFFF" stroke="#007A74" stroke-width="1.8"/>
    <rect x="252" y="26" width="320" height="24" rx="6" fill="#007A74"/>
    <text x="412" y="42" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#FFFFFF">customer_profiles (Baseline + Phase 05)</text>
    <text x="262" y="64" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#007A74">CORE BASELINE COLUMNS (ALREADY MIGRATED):</text>
    <text x="262" y="79" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID | UK FK user_id : UUID (CASCADE)</text>
    <text x="262" y="93" font-family="Consolas, monospace" font-size="8.8" fill="#334155">license_number?, license_expiry : DateTime?</text>
    <text x="262" y="107" font-family="Consolas, monospace" font-size="8.8" fill="#334155">license_front_url?, license_back_url?</text>
    <text x="262" y="121" font-family="Consolas, monospace" font-size="8.8" fill="#334155">kyc_status : KycStatus (NOT_SUBMITTED..APPROVED)</text>
    <text x="262" y="135" font-family="Consolas, monospace" font-size="8.8" fill="#334155">rejection_reason?, verified_by FK?, verified_at?</text>

    <line x1="252" y1="148" x2="572" y2="148" stroke="#D97706" stroke-dasharray="4,2"/>
    <rect x="254" y="150" width="316" height="268" rx="4" fill="#FFFBEB"/>
    <text x="262" y="166" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#92400E">+ PHASE 05 SECURITY, PII &amp; PRAHARI ADDITIONS [PLANNED]:</text>
    <text x="262" y="182" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">full_name_on_license : String, date_of_birth (&gt;=18)</text>
    <text x="262" y="196" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">address_line, city, state, postal_code</text>
    <text x="262" y="210" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">license_number_enc : String (AES-256-GCM encrypted)</text>
    <text x="262" y="224" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">license_number_masked : String (GJ05-XXXX-1234)</text>
    <text x="262" y="238" font-family="Consolas, monospace" font-size="8.8" fill="#92400E">UK license_hash : String? (Keyed HMAC-SHA256)</text>
    <text x="262" y="252" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">license_issuing_state, license_vehicle_class (LMV)</text>
    <text x="262" y="266" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">license_issue_date : DateTime?</text>
    <text x="262" y="280" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">secondary_id_type (AADHAAR_MASKED|PAN|PASSPORT)</text>
    <text x="262" y="294" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">secondary_id_last4 : VarChar(4) (Never 12-digit!)</text>
    <text x="262" y="308" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">emergency_contact_name, _phone, _relation</text>
    <text x="262" y="322" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">consent_accepted_at, submitted_at, review_message</text>
    <text x="262" y="336" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">flagged_fields : String[]</text>
    <text x="262" y="350" font-family="Consolas, monospace" font-size="8.8" fill="#92400E">prahari_report : JsonB? (OCR + Forensics Verdicts)</text>
    <text x="262" y="364" font-family="Consolas, monospace" font-size="8.8" fill="#007A74">version : Int (Optimistic Lock -&gt; 409 conflict)</text>
    <text x="262" y="378" font-family="Consolas, monospace" font-size="8.5" fill="#64748B">IDX(kyc_status, submitted_at)</text>

    <!-- Right Top: kyc_documents -->
    <rect x="614" y="26" width="206" height="190" rx="6" fill="#FFFBEB" stroke="#D97706" stroke-width="1.6"/>
    <rect x="614" y="26" width="206" height="24" rx="6" fill="#92400E"/>
    <text x="717" y="42" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">kyc_documents [Planned]</text>
    <text x="622" y="64" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="622" y="78" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">FK profile_id : UUID (CASCADE)</text>
    <text x="622" y="92" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">slot : LICENSE_FRONT|BACK|ID|SELFIE</text>
    <text x="622" y="106" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">storage_key (Cloudinary auth)</text>
    <text x="622" y="120" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">sha256 : String (anti-duplicate)</text>
    <text x="622" y="134" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">d_hash : String (64-bit percept)</text>
    <text x="622" y="148" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">width : Int, height : Int</text>
    <text x="622" y="162" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">blur_variance : Float (Laplacian)</text>
    <text x="622" y="176" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">glare_ratio : Float</text>
    <text x="622" y="190" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">blur_data_url : String, created_at</text>
    <text x="622" y="204" font-family="Consolas, monospace" font-size="8.5" fill="#92400E">UNIQUE(profile_id, slot)</text>

    <!-- Right Bottom: kyc_review_events -->
    <rect x="614" y="246" width="206" height="148" rx="6" fill="#FFFBEB" stroke="#D97706" stroke-width="1.6"/>
    <rect x="614" y="246" width="206" height="24" rx="6" fill="#92400E"/>
    <text x="717" y="262" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">kyc_review_events [Planned]</text>
    <text x="622" y="284" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="622" y="298" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">FK profile_id : UUID (CASCADE)</text>
    <text x="622" y="312" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">FK booking_id? (Tier-2 ref)</text>
    <text x="622" y="326" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">FK actor_id? : UUID (SET NULL)</text>
    <text x="622" y="340" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">action : KycReviewAction</text>
    <text x="622" y="354" font-family="Consolas, monospace" font-size="8.8" fill="#78350F">message?, fields[], created_at</text>
    <text x="622" y="368" font-family="Consolas, monospace" font-size="8.5" fill="#92400E">IDX(profile_id, created_at)</text>

    <!-- Relationships -->
    <line x1="206" y1="86" x2="252" y2="86" stroke="#007A74" stroke-width="1.5"/>
    <text x="229" y="79" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#007A74">1:0..1</text>

    <line x1="113" y1="148" x2="113" y2="220" stroke="#101D35" stroke-width="1.4"/>
    <text x="128" y="186" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#101D35">1:N</text>

    <line x1="572" y1="114" x2="614" y2="114" stroke="#D97706" stroke-width="1.5"/>
    <text x="593" y="106" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#92400E">1:4</text>

    <line x1="572" y1="312" x2="614" y2="312" stroke="#D97706" stroke-width="1.5"/>
    <text x="593" y="304" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#92400E">1:N</text>

    <line x1="206" y1="340" x2="252" y2="340" stroke="#D97706" stroke-width="1.3" stroke-dasharray="4,2"/>
    <text x="229" y="332" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.2" font-weight="700" fill="#92400E">Tier-2</text>

    <text x="420" y="438" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">Cloudinary docs stored with type='authenticated' (120s signed TTL); raw EXIF/GPS coordinates stripped prior to upload.</text>
  </svg>
  <figcaption>Figure 3: Detailed ERD — Two-Tier Customer KYC Vault &amp; Free Prahari Pre-Screen Extensions</figcaption>
</figure>

---

## 4. Domain 4 Detailed ERD — Branches, Vehicles, Media & Paise Discounts

Captures Drivo's complete implemented fleet supply schema (`Migration 1 & 4`), including SQL `CHECK` domain bounds and the partial unique index on active Indian registration numbers.

<figure class="srs-diagram">
  <svg viewBox="0 0 840 480" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Fleet Branches Vehicles Photos and Discounts Detailed ERD">
    <rect x="8" y="8" width="824" height="464" rx="10" fill="#F8FAFC" stroke="#CBD5E1"/>

    <!-- Left Column: owner_businesses, branches, vehicle_categories -->
    <rect x="20" y="24" width="212" height="72" rx="6" fill="#FFFFFF" stroke="#007A74" stroke-width="1.6"/>
    <rect x="20" y="24" width="212" height="22" rx="6" fill="#007A74"/>
    <text x="126" y="39" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">owner_businesses</text>
    <text x="28" y="60" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID | UK user_id</text>
    <text x="28" y="74" font-family="Consolas, monospace" font-size="8.8" fill="#334155">business_name, status, version</text>
    <text x="28" y="88" font-family="Consolas, monospace" font-size="8.5" fill="#007A74">Guards branches &amp; vehicles</text>

    <rect x="20" y="124" width="212" height="162" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.6"/>
    <rect x="20" y="124" width="212" height="22" rx="6" fill="#101D35"/>
    <text x="126" y="139" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">branches</text>
    <text x="28" y="160" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="28" y="174" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK business_id? (RESTRICT)</text>
    <text x="28" y="188" font-family="Consolas, monospace" font-size="8.8" fill="#334155">name, city (UNIQUE name+city)</text>
    <text x="28" y="202" font-family="Consolas, monospace" font-size="8.8" fill="#334155">address, area?, state, postal_code</text>
    <text x="28" y="216" font-family="Consolas, monospace" font-size="8.8" fill="#334155">phone, email : String</text>
    <text x="28" y="230" font-family="Consolas, monospace" font-size="8.8" fill="#334155">opening_time ("08:00")</text>
    <text x="28" y="244" font-family="Consolas, monospace" font-size="8.8" fill="#334155">closing_time ("20:00")</text>
    <text x="28" y="258" font-family="Consolas, monospace" font-size="8.8" fill="#334155">is_active : Bool (IDX city,active)</text>

    <rect x="20" y="316" width="212" height="114" rx="6" fill="#FFFFFF" stroke="#64748B" stroke-width="1.5"/>
    <rect x="20" y="316" width="212" height="22" rx="6" fill="#64748B"/>
    <text x="126" y="331" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">vehicle_categories</text>
    <text x="28" y="352" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="28" y="366" font-family="Consolas, monospace" font-size="8.8" fill="#334155">UK name : String</text>
    <text x="28" y="380" font-family="Consolas, monospace" font-size="8.8" fill="#334155">description : String?</text>
    <text x="28" y="394" font-family="Consolas, monospace" font-size="8.8" fill="#334155">base_daily_rate : Decimal(10,2)</text>
    <text x="28" y="408" font-family="Consolas, monospace" font-size="8.8" fill="#334155">deposit_amount : Decimal(10,2)</text>

    <!-- Center: vehicles (Full Specification) -->
    <rect x="278" y="24" width="286" height="408" rx="6" fill="#FFFFFF" stroke="#007A74" stroke-width="1.8"/>
    <rect x="278" y="24" width="286" height="24" rx="6" fill="#101D35"/>
    <text x="421" y="40" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#00C2B8">vehicles</text>
    <text x="288" y="62" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="288" y="76" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK business_id?, branch_id?, category_id?</text>
    <text x="288" y="90" font-family="Consolas, monospace" font-size="8.8" fill="#334155">make?, model?, variant?, color?</text>
    <text x="288" y="104" font-family="Consolas, monospace" font-size="8.8" fill="#334155">year? (CHECK 1990..2027)</text>
    <text x="288" y="118" font-family="Consolas, monospace" font-size="8.8" fill="#007A74">registration_number? (Partial UK active)</text>
    <text x="288" y="132" font-family="Consolas, monospace" font-size="8.8" fill="#334155">UK license_plate?, UK vin?</text>
    <text x="288" y="146" font-family="Consolas, monospace" font-size="8.8" fill="#334155">body_category?, transmission?, fuel_type?</text>
    <text x="288" y="160" font-family="Consolas, monospace" font-size="8.8" fill="#334155">seats? (CHECK 2..12), luggage_bags?</text>
    <text x="288" y="174" font-family="Consolas, monospace" font-size="8.8" fill="#334155">efficiency_value/unit, battery_kwh?</text>
    <text x="288" y="188" font-family="Consolas, monospace" font-size="8.8" fill="#334155">mileage, odometer_km?, ins/puc_valid_until</text>
    <text x="288" y="202" font-family="Consolas, monospace" font-size="8.8" fill="#007A74">daily_rate_paise? (CHECK &gt; 0)</text>
    <text x="288" y="216" font-family="Consolas, monospace" font-size="8.8" fill="#007A74">security_deposit_paise (CHECK &gt;= 0)</text>
    <text x="288" y="230" font-family="Consolas, monospace" font-size="8.8" fill="#334155">daily_rate_override?, km_limit, extra_km_paise</text>
    <text x="288" y="244" font-family="Consolas, monospace" font-size="8.8" fill="#334155">min_rental_days (1), max_rental_days?</text>
    <text x="288" y="258" font-family="Consolas, monospace" font-size="8.8" fill="#334155">description?, features : Json ("[]")</text>
    <text x="288" y="272" font-family="Consolas, monospace" font-size="8.8" fill="#334155">status : VehicleStatus (AVAILABLE..RETIRED)</text>
    <text x="288" y="286" font-family="Consolas, monospace" font-size="8.8" fill="#334155">listing_status : ListingStatus (DRAFT..ARCH)</text>
    <text x="288" y="300" font-family="Consolas, monospace" font-size="8.8" fill="#334155">rejection_reason?, published_at?</text>
    <text x="288" y="314" font-family="Consolas, monospace" font-size="8.8" fill="#007A74">version : Int (Optimistic Lock)</text>
    <text x="288" y="328" font-family="Consolas, monospace" font-size="8.8" fill="#334155">created_at, updated_at</text>
    <line x1="278" y1="342" x2="564" y2="342" stroke="#E2E8F0"/>
    <text x="288" y="358" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#101D35">PostgreSQL Engine Constraints:</text>
    <text x="288" y="374" font-family="Consolas, monospace" font-size="8.2" fill="#475569">- vehicles_active_registration_unique (NOT ARCHIVED)</text>
    <text x="288" y="388" font-family="Consolas, monospace" font-size="8.2" fill="#475569">- 5 Composite Indexes (branch, cat, fuel, paise, biz)</text>
    <text x="288" y="402" font-family="Consolas, monospace" font-size="8.2" fill="#475569">- 4 CHECK Constraints (rate, deposit, seats, year)</text>

    <!-- Right Column: vehicle_photos, vehicle_discounts, vehicle_status_events, vehicle_images -->
    <rect x="606" y="24" width="214" height="122" rx="6" fill="#FFFFFF" stroke="#007A74" stroke-width="1.6"/>
    <rect x="606" y="24" width="214" height="22" rx="6" fill="#007A74"/>
    <text x="713" y="39" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">vehicle_photos</text>
    <text x="614" y="60" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id | FK vehicle_id (CASCADE)</text>
    <text x="614" y="74" font-family="Consolas, monospace" font-size="8.8" fill="#334155">slot : FRONT|REAR|SIDE|INTERIOR</text>
    <text x="614" y="88" font-family="Consolas, monospace" font-size="8.8" fill="#334155">storage_key : String (Cloudinary)</text>
    <text x="614" y="102" font-family="Consolas, monospace" font-size="8.8" fill="#334155">variants : JsonB (480/960/1600 WebP)</text>
    <text x="614" y="116" font-family="Consolas, monospace" font-size="8.8" fill="#334155">blur_data_url (&lt;1KB), original_bytes</text>
    <text x="614" y="130" font-family="Consolas, monospace" font-size="8.5" fill="#007A74">UNIQUE(vehicle_id, slot)</text>

    <rect x="606" y="160" width="214" height="114" rx="6" fill="#FFFFFF" stroke="#007A74" stroke-width="1.6"/>
    <rect x="606" y="160" width="214" height="22" rx="6" fill="#007A74"/>
    <text x="713" y="175" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">vehicle_discounts</text>
    <text x="614" y="196" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id | FK vehicle_id (CASCADE)</text>
    <text x="614" y="210" font-family="Consolas, monospace" font-size="8.8" fill="#334155">label : String, type : PERCENT|FLAT</text>
    <text x="614" y="224" font-family="Consolas, monospace" font-size="8.8" fill="#334155">value : Int (% or paise/day)</text>
    <text x="614" y="238" font-family="Consolas, monospace" font-size="8.8" fill="#334155">min_rental_days (1), is_active</text>
    <text x="614" y="252" font-family="Consolas, monospace" font-size="8.8" fill="#334155">starts_at?, ends_at?, created_at</text>
    <text x="614" y="266" font-family="Consolas, monospace" font-size="8.5" fill="#64748B">IDX(vehicle_id, is_active)</text>

    <rect x="606" y="288" width="214" height="90" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <rect x="606" y="288" width="214" height="22" rx="6" fill="#101D35"/>
    <text x="713" y="303" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">vehicle_status_events</text>
    <text x="614" y="324" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id | FK vehicle_id, FK actor_id</text>
    <text x="614" y="338" font-family="Consolas, monospace" font-size="8.8" fill="#334155">from_status?, to_status, actor_role</text>
    <text x="614" y="352" font-family="Consolas, monospace" font-size="8.8" fill="#334155">reason : String?, created_at</text>
    <text x="614" y="366" font-family="Consolas, monospace" font-size="8.5" fill="#64748B">IDX(vehicle_id, created_at)</text>

    <rect x="606" y="390" width="214" height="62" rx="6" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.4"/>
    <rect x="606" y="390" width="214" height="20" rx="6" fill="#64748B"/>
    <text x="713" y="404" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#FFFFFF">vehicle_images (Legacy Compat)</text>
    <text x="614" y="424" font-family="Consolas, monospace" font-size="8.6" fill="#334155">PK id | FK vehicle_id (CASCADE)</text>
    <text x="614" y="438" font-family="Consolas, monospace" font-size="8.6" fill="#334155">image_url, is_primary, sort_order</text>

    <!-- Connector Lines -->
    <line x1="126" y1="96" x2="126" y2="124" stroke="#007A74" stroke-width="1.4"/>
    <text x="142" y="114" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#007A74">1:N</text>

    <line x1="232" y1="62" x2="278" y2="62" stroke="#007A74" stroke-width="1.5"/>
    <text x="255" y="55" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#007A74">1:N</text>

    <line x1="232" y1="196" x2="278" y2="196" stroke="#101D35" stroke-width="1.4"/>
    <text x="255" y="189" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#101D35">1:N</text>

    <line x1="232" y1="366" x2="278" y2="366" stroke="#64748B" stroke-width="1.3"/>
    <text x="255" y="359" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#475569">1:N</text>

    <line x1="564" y1="84" x2="606" y2="84" stroke="#007A74" stroke-width="1.5"/>
    <text x="585" y="77" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#007A74">1:4</text>

    <line x1="564" y1="214" x2="606" y2="214" stroke="#007A74" stroke-width="1.5"/>
    <text x="585" y="207" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#007A74">1:N</text>

    <line x1="564" y1="332" x2="606" y2="332" stroke="#101D35" stroke-width="1.4"/>
    <text x="585" y="325" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#101D35">1:N</text>

    <polyline points="564,414 584,414 584,422 606,422" fill="none" stroke="#64748B" stroke-width="1.2"/>
    <text x="585" y="408" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#64748B">1:N</text>

    <text x="420" y="462" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">All vehicle images run through Sharp EXIF/GPS stripping before persistence; core plate/year/fuel fields lock once LIVE.</text>
  </svg>
  <figcaption>Figure 4: Detailed ERD — Multi-Partner Branches, Categories, Vehicles, Media &amp; Discounts</figcaption>
</figure>

---

## 5. Domain 5 & 6 Detailed ERD — Bookings, Stripe Payments, Ops & Prahari AIOps

Captures Drivo's complete transactional booking ledger, idempotent Stripe payments, handover inspections, maintenance availability windows, verified reviews, and planned Prahari AI / AIOps tables.

<figure class="srs-diagram">
  <svg viewBox="0 0 840 495" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Bookings Stripe Payments Inspections Maintenance and Prahari AIOps ERD">
    <rect x="8" y="8" width="824" height="479" rx="10" fill="#F8FAFC" stroke="#CBD5E1"/>

    <!-- Left Column: promo_codes, addons, booking_addons -->
    <rect x="20" y="24" width="204" height="148" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <rect x="20" y="24" width="204" height="22" rx="6" fill="#334155"/>
    <text x="122" y="39" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">promo_codes</text>
    <text x="28" y="60" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="28" y="74" font-family="Consolas, monospace" font-size="8.8" fill="#334155">UK code : String</text>
    <text x="28" y="88" font-family="Consolas, monospace" font-size="8.8" fill="#334155">discount_type : PERCENT | FIXED</text>
    <text x="28" y="102" font-family="Consolas, monospace" font-size="8.8" fill="#334155">discount_value : Decimal(10,2)</text>
    <text x="28" y="116" font-family="Consolas, monospace" font-size="8.8" fill="#334155">min_booking_amount : Decimal</text>
    <text x="28" y="130" font-family="Consolas, monospace" font-size="8.8" fill="#334155">valid_from, valid_until</text>
    <text x="28" y="144" font-family="Consolas, monospace" font-size="8.8" fill="#334155">max_uses?, current_uses (0)</text>
    <text x="28" y="158" font-family="Consolas, monospace" font-size="8.8" fill="#334155">is_active : Bool</text>

    <rect x="20" y="198" width="204" height="96" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <rect x="20" y="198" width="204" height="22" rx="6" fill="#101D35"/>
    <text x="122" y="213" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">addons</text>
    <text x="28" y="234" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="28" y="248" font-family="Consolas, monospace" font-size="8.8" fill="#334155">UK name : String, description?</text>
    <text x="28" y="262" font-family="Consolas, monospace" font-size="8.8" fill="#334155">daily_price : Decimal(10,2)</text>
    <text x="28" y="276" font-family="Consolas, monospace" font-size="8.8" fill="#334155">is_active : Bool</text>

    <rect x="20" y="324" width="204" height="108" rx="6" fill="#FFFFFF" stroke="#007A74" stroke-width="1.5"/>
    <rect x="20" y="324" width="204" height="22" rx="6" fill="#007A74"/>
    <text x="122" y="339" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">booking_addons (Junction)</text>
    <text x="28" y="360" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="28" y="374" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK booking_id (CASCADE)</text>
    <text x="28" y="388" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK addon_id (RESTRICT)</text>
    <text x="28" y="402" font-family="Consolas, monospace" font-size="8.8" fill="#334155">quantity, unit_price, total_price</text>
    <text x="28" y="416" font-family="Consolas, monospace" font-size="8.5" fill="#007A74">UNIQUE(booking_id, addon_id)</text>

    <!-- Center Top: bookings (Full Lockable Core) -->
    <rect x="266" y="24" width="286" height="222" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.8"/>
    <rect x="266" y="24" width="286" height="24" rx="6" fill="#101D35"/>
    <text x="409" y="40" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="11" font-weight="700" fill="#00C2B8">bookings</text>
    <text x="274" y="62" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID | UK booking_code : String</text>
    <text x="274" y="76" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK customer_id, vehicle_id (RESTRICT)</text>
    <text x="274" y="90" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK pickup_branch_id, return_branch_id</text>
    <text x="274" y="104" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK promo_code_id? (SET NULL)</text>
    <text x="274" y="118" font-family="Consolas, monospace" font-size="8.8" fill="#007A74">pickup_at, return_at, actual_returned_at?</text>
    <text x="274" y="132" font-family="Consolas, monospace" font-size="8.8" fill="#007A74">expires_at? (15m hold TTL), status</text>
    <text x="274" y="146" font-family="Consolas, monospace" font-size="8.8" fill="#334155">base_amt, addons_amt, discount_amt</text>
    <text x="274" y="160" font-family="Consolas, monospace" font-size="8.8" fill="#334155">tax_amt, total_amt, deposit_amt</text>
    <text x="274" y="174" font-family="Consolas, monospace" font-size="8.8" fill="#334155">cancellation_reason?, created/updated</text>
    <text x="274" y="190" font-family="Consolas, monospace" font-size="8.6" fill="#92400E">+ Tier-2 KYC Hook: owner_kyc_status</text>
    <text x="274" y="206" font-family="Consolas, monospace" font-size="8.4" fill="#64748B">IDX(vehicle_id, status, pickup_at, return_at)</text>
    <text x="274" y="220" font-family="Consolas, monospace" font-size="8.4" fill="#64748B">IDX(customer_id, status), IDX(branch, pickup)</text>

    <!-- Center Middle: maintenance_logs -->
    <rect x="266" y="268" width="286" height="96" rx="6" fill="#FFFFFF" stroke="#64748B" stroke-width="1.5"/>
    <rect x="266" y="268" width="286" height="22" rx="6" fill="#64748B"/>
    <text x="409" y="283" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">maintenance_logs (Availability Blocker)</text>
    <text x="274" y="304" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id | FK vehicle_id (CASCADE), logged_by</text>
    <text x="274" y="318" font-family="Consolas, monospace" font-size="8.8" fill="#334155">title, description?, cost : Decimal(10,2)?</text>
    <text x="274" y="332" font-family="Consolas, monospace" font-size="8.8" fill="#334155">scheduled_start, scheduled_end, completed_at</text>
    <text x="274" y="346" font-family="Consolas, monospace" font-size="8.8" fill="#334155">status : SCHEDULED | IN_PROGRESS | COMPLETED</text>

    <!-- Center Bottom: Prahari AI & AIOps Planned Tables -->
    <rect x="266" y="380" width="286" height="86" rx="6" fill="#FFFBEB" stroke="#D97706" stroke-width="1.5" stroke-dasharray="5,3"/>
    <rect x="266" y="380" width="286" height="22" rx="6" fill="#92400E"/>
    <text x="409" y="395" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10" font-weight="700" fill="#FFFFFF">prahari_audit_logs &amp; prahari_incidents [Planned]</text>
    <text x="274" y="416" font-family="Consolas, monospace" font-size="8.6" fill="#78350F">prahari_audit_logs: session_id, claims[], verdict</text>
    <text x="274" y="430" font-family="Consolas, monospace" font-size="8.6" fill="#78350F">prahari_incidents: scenario, anomaly, root_cause,</text>
    <text x="274" y="444" font-family="Consolas, monospace" font-size="8.6" fill="#92400E">  action_taken, outcome, p95_before/after_ms</text>

    <!-- Right Column: payments, inspections, reviews -->
    <rect x="596" y="24" width="224" height="148" rx="6" fill="#FFFFFF" stroke="#007A74" stroke-width="1.6"/>
    <rect x="596" y="24" width="224" height="22" rx="6" fill="#007A74"/>
    <text x="708" y="39" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">payments (Stripe Ledger)</text>
    <text x="604" y="60" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="604" y="74" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK booking_id, customer_id (RESTRICT)</text>
    <text x="604" y="88" font-family="Consolas, monospace" font-size="8.8" fill="#334155">amount : Decimal(10,2), currency</text>
    <text x="604" y="102" font-family="Consolas, monospace" font-size="8.8" fill="#334155">payment_type : RENTAL|DEPOSIT|EXTRA|REF</text>
    <text x="604" y="116" font-family="Consolas, monospace" font-size="8.8" fill="#334155">provider : STRIPE</text>
    <text x="604" y="130" font-family="Consolas, monospace" font-size="8.8" fill="#007A74">UK provider_payment_id (Webhook idem)</text>
    <text x="604" y="144" font-family="Consolas, monospace" font-size="8.8" fill="#334155">status : PENDING|SUCCEEDED|FAILED|REF</text>
    <text x="604" y="158" font-family="Consolas, monospace" font-size="8.8" fill="#334155">paid_at?, metadata : Json?</text>

    <rect x="596" y="192" width="224" height="148" rx="6" fill="#FFFFFF" stroke="#101D35" stroke-width="1.5"/>
    <rect x="596" y="192" width="224" height="22" rx="6" fill="#101D35"/>
    <text x="708" y="207" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">inspections (Handover / Return)</text>
    <text x="604" y="228" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="604" y="242" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK booking_id (CASCADE)</text>
    <text x="604" y="256" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK vehicle_id, FK staff_id (RESTRICT)</text>
    <text x="604" y="270" font-family="Consolas, monospace" font-size="8.8" fill="#334155">type : PICKUP | RETURN</text>
    <text x="604" y="284" font-family="Consolas, monospace" font-size="8.8" fill="#334155">odometer_reading, fuel_level</text>
    <text x="604" y="298" font-family="Consolas, monospace" font-size="8.8" fill="#334155">exterior_notes?, damage_reported</text>
    <text x="604" y="312" font-family="Consolas, monospace" font-size="8.8" fill="#334155">damage_fee : Decimal, photo_urls</text>
    <text x="604" y="326" font-family="Consolas, monospace" font-size="8.5" fill="#007A74">UNIQUE(booking_id, type)</text>

    <rect x="596" y="360" width="224" height="106" rx="6" fill="#FFFFFF" stroke="#64748B" stroke-width="1.5"/>
    <rect x="596" y="360" width="224" height="22" rx="6" fill="#334155"/>
    <text x="708" y="375" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="10.5" font-weight="700" fill="#FFFFFF">reviews (Verified Post-Rental)</text>
    <text x="604" y="396" font-family="Consolas, monospace" font-size="8.8" fill="#101D35">PK id : UUID</text>
    <text x="604" y="410" font-family="Consolas, monospace" font-size="8.8" fill="#334155">UK FK booking_id (CASCADE)</text>
    <text x="604" y="424" font-family="Consolas, monospace" font-size="8.8" fill="#334155">FK customer_id, FK vehicle_id</text>
    <text x="604" y="438" font-family="Consolas, monospace" font-size="8.8" fill="#334155">rating : Int (1-5), comment?</text>
    <text x="604" y="452" font-family="Consolas, monospace" font-size="8.5" fill="#64748B">IDX(vehicle_id)</text>

    <!-- Relationships -->
    <!-- promo_codes -> bookings -->
    <line x1="224" y1="98" x2="266" y2="98" stroke="#101D35" stroke-width="1.3"/>
    <text x="245" y="91" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#101D35">0..1:N</text>

    <!-- addons -> booking_addons -->
    <line x1="122" y1="294" x2="122" y2="324" stroke="#007A74" stroke-width="1.4"/>
    <text x="138" y="313" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#007A74">1:N</text>

    <!-- bookings -> booking_addons -->
    <polyline points="266,184 244,184 244,376 224,376" fill="none" stroke="#007A74" stroke-width="1.4"/>
    <text x="244" y="294" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#007A74">1:N</text>

    <!-- bookings -> payments -->
    <line x1="552" y1="96" x2="596" y2="96" stroke="#007A74" stroke-width="1.5"/>
    <text x="574" y="89" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#007A74">1:N</text>

    <!-- bookings -> inspections -->
    <polyline points="552,166 574,166 574,254 596,254" fill="none" stroke="#101D35" stroke-width="1.4"/>
    <text x="574" y="218" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.8" font-weight="700" fill="#101D35">1:2</text>

    <!-- bookings -> reviews -->
    <polyline points="552,216 566,216 566,410 596,410" fill="none" stroke="#64748B" stroke-width="1.3"/>
    <text x="578" y="403" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="8.5" font-weight="700" fill="#475569">1:0..1</text>

    <text x="420" y="482" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="9.5" fill="#475569">Transactional double-booking defense uses SELECT ... FOR UPDATE on vehicles + overlap index before inserting PENDING_PAYMENT hold.</text>
  </svg>
  <figcaption>Figure 5: Detailed ERD — Concurrency-Locked Bookings, Stripe Payments, Inspections, Maintenance &amp; Prahari AIOps</figcaption>
</figure>

---

## 6. Key Referential Integrity & Engine Constraints Reference

| Rule / Mechanism | Exact PostgreSQL Implementation | Business Invariant Protected |
|---|---|---|
| **Partial Unique Active Plate** | `CREATE UNIQUE INDEX "vehicles_active_registration_unique" ON "vehicles" ("registration_number") WHERE "listing_status" <> 'ARCHIVED' AND "registration_number" IS NOT NULL` | Allows re-listing an old car once previous listing is `ARCHIVED`, while blocking duplicate active listings for the same license plate. |
| **Monetary & Physical `CHECK` Bounds** | `vehicles_daily_rate_paise_check (> 0)`, `vehicles_security_deposit_paise_check (>= 0)`, `vehicles_seats_check (2..12)`, `vehicles_year_check (1990..2027)` | Prevents negative pricing/deposits or invalid vehicle metadata even on direct DB writes or migrations. |
| **Optimistic Concurrency (`version`)** | `owner_businesses.version` & `vehicles.version` (plus planned `customer_profiles.version`) | Atomic `WHERE id = $1 AND version = $expected` returns `409 VERSION_CONFLICT` on simultaneous Admin moderation. |
| **Refresh Token Family Replay** | `refresh_tokens.replaced_by_id` self-relation (`TokenRotation`) + `token_hash` unique SHA-256 index | Replay of a `USED` token immediately revokes all tokens under the same `session_id` and records `REFRESH_REUSE_DETECTED`. |
| **Webhook Idempotency Ledger** | `payments.provider_payment_id` `UNIQUE` constraint | Guarantees repeated Stripe webhook retries transition `PENDING_PAYMENT` -> `CONFIRMED` at most once. |
| **Booking Overlap & Hold TTL Index** | `@@index([vehicleId, status, pickupAt, returnAt])` + `SELECT ... FOR UPDATE` on `vehicles` | Prevents simultaneous reservation races across overlapping date intervals (`PENDING_PAYMENT` holds auto-expire after `expires_at`). |
| **Sensitive KYC PII Guard (`Phase 05`)** | AES-256-GCM `license_number_enc` + keyed HMAC `license_hash` unique index + `secondary_id_last4` (`VarChar(4)`) | Blocks multi-account DL reuse and protects Aadhaar/DL numbers from plaintext leakage in database dumps and logs. |
