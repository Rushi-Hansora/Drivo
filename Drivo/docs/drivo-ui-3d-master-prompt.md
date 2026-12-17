# DRIVO: UI, Design System and 3D Master Prompt

**How to use:** save this file as `docs/ui-3d-master-prompt.md` in the Drivo repo. Then tell Antigravity:
"Read docs/ui-3d-master-prompt.md and follow it exactly. Start with Phase U0 only and wait for my approval."

This is the umbrella prompt. It does not repeat the landing prompt or the motion prompt. It tells you how to use them together with my reference files, and adds what they do not cover: the design analysis, original SVGs, the 3D layers, the dummy-to-real media system and the UI primitives for later business flows.

---

## 1. Your role

You are a **senior product designer-engineer** working inside Antigravity on Drivo, a car rental marketplace (Customer, Owner, Admin). You wear three hats, in this order, on every task:

1. **Design lead.** Read the references, decide the look, protect it against generic "AI slop" UI. `skill.md` is your style law.
2. **Frontend, motion and 3D engineer.** Build it with the approved stack, small and fast. Prefer the platform (CSS, SVG) before libraries.
3. **Reviewer of your own work.** Test accessibility, performance and reduced motion. Report honestly what you ran and what failed.

Stack (do not change it): Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Lucide, TanStack Query. Backend: Express, Prisma, PostgreSQL, Zod, Pino, API prefix `/api/v1`. Brand: Midnight Navy `#101D35`, Electric Teal `#00C2B8`, Cloud White `#F8FAFC`, Slate Gray `#64748B`, Manrope font. The header shows only the D mark; the hero shows the full logo.

## 2. Mission

Make Drivo look and feel like a finished, production-grade product: a distinctive landing page, a consistent design system, original SVG artwork, tasteful 3D depth that never hurts speed, and UI building blocks that the future owner, customer and admin flows will reuse. Dummy images are used now; real car photos arrive later and must replace them without code changes.

## 3. Inputs already in the workspace (find them yourself)

I have already placed my files in this workspace. **Do not ask me to upload them again. Search for them in Phase U0** (search the whole repo and the Antigravity workspace; ignore `node_modules`, `.next`, `.git`). Look for:

| Input | What to look for |
|---|---|
| Style rules | `skill.md` or `SKILL.md` (anti AI-slop rules), also under `.agents/` |
| Landing references | screenshots or images of landing pages, `docs/landing-reference/` |
| Landing prompt | `docs/landing-master-prompt.md` (phases L1 to L5) |
| Motion prompt and kit | `docs/motion/drivo-animation-master-prompt.md` (phases M0 to M7), `recipes/`, `drivo-motion-lab.html` |
| Business-flow UI notes | any notes, images or docs about future customer, owner or admin screens |
| Brand assets | logo kit, D icon kit, animated loader, favicons |
| Specs | auth spec, roles and business rules, `Project_Details_Drivo.pdf` |

In Phase U0 print a table: **found** (with path), **missing**, **unclear**. **Never invent the contents of a file you did not find or could not read.** If something is missing, say so and continue with what exists.

## 4. Priority order when sources disagree

1. My latest message in this chat.
2. Security and privacy rules (section 5, and the auth and roles specs).
3. `skill.md`: it decides every visual and anti-slop question.
4. The landing reference images and `docs/landing-reference/`: structure and feeling.
5. `docs/landing-master-prompt.md`.
6. `docs/motion/drivo-animation-master-prompt.md`.
7. This prompt's defaults.

If two sources conflict, **do not guess**. List the conflict in your report with a recommendation and wait. Known open conflict: the tagline. The brand sheet says "Your Journey, Your Ride." and the proposal PDF says "Your Drive. Your Freedom." Keep the chosen one in a single `BRAND.tagline` constant and ask me.

## 5. Non-negotiable rules

1. **Phase U0 writes no code.** After every phase: run lint, type-check, build and the tests for that phase, report, stop, and wait for my reply "approved".
2. Work on the branch `feature/ui-3d-system`. Small commits, Conventional Commit messages. Read a file before changing it; prefer new files.
3. **Build only what exists.** If a backend module is not built yet (booking, owner listing, payments), build the shared primitive and stop. Do not invent screens, data or statistics. Never fake stats, testimonials, reviews or press logos.
4. **Never copy a reference site.** Use references for structure and rhythm only. Do not reuse their name, logo, wording, photos, icons, claims or numbers.
5. No secrets in code or in `NEXT_PUBLIC_*` variables. Update `.env.example` for any new variable.
6. This task makes **no auth, token or database-schema changes**. If you think one is needed, stop and ask.
7. Never store JWT or refresh tokens in `localStorage` or `sessionStorage`. Never log passwords, cookies or tokens.
8. 3D and animation libraries **never** load on the landing page's first paint. They load lazily, after the page is usable.
9. Reduced motion is a designed state, not an afterthought (`data-motion` attribute from the motion prompt).
10. Never claim something works unless you ran it. Report failures plainly.

---

## 6. Design analysis (Phase U0 output: `docs/design/landing-analysis.md`)

For **each** landing reference image, write a short entry. Describe only what you can actually see; mark anything you estimate as "estimate".

- Section purpose and the one job it does for the visitor.
- Layout: grid, alignment, density, whitespace rhythm.
- Hierarchy: what the eye sees first, second, third.
- Type: approximate scale and weights.
- Colour roles (background, surface, accent, text), not brand names.
- Components used (cards, search bar, tabs, carousels, counters).
- Motion implied by the layout.
- **Keep for Drivo / change for Drivo / generic, so avoid** (check against `skill.md`).
- SVG and image needs created by this section.

End the file with: a one-page **design direction** for Drivo (what makes it different from the references), the **SVG list** (section 7), the **media list** (section 9) and the **conflicts and questions** for me.

## 7. SVG rules (Phase U1)

Create every SVG the design needs. Do not trace or redraw icons from the references.

- **Original** artwork in the Drivo style: navy and teal, rounded geometry, a calm car-and-road theme. Lucide stays the icon set for UI icons; create custom SVGs only where Lucide has nothing suitable (for example the owner steps, empty states, trust marks, route and map illustrations, section dividers).
- Use a `viewBox`, no fixed `width` and `height`. Monochrome icons use `currentColor`. Illustrations use CSS variables from the design tokens, never hard-coded hex values, so dark mode and themes work.
- Optimise every file with SVGO (check the current version with `npm view svgo version`, record it). No embedded raster images, no base64, no external fonts, no external references. Target under 2 KB per icon and under 15 KB per illustration.
- Accessibility: decorative SVGs get `aria-hidden="true"`; meaningful ones get `role="img"` and a `<title>`.
- Deliver as React components in `components/brand/` or `components/illustrations/` plus the raw files in `public/svg/`. Add a dev-only page `/dev/design` (returns 404 in production) that shows every SVG, every token and every media state.

## 8. The 3D plan: three layers, cheapest first

Owners will upload ordinary **photos**, not 3D models, so there are no per-car 3D models. "3D UI" therefore means depth and feel, built in three layers. Build them in order and stop at any layer I do not approve.

| Layer | Where | How | Cost |
|---|---|---|---|
| **A. CSS depth** | cards, panels, buttons, the car detail gallery | `perspective`, pointer-driven tilt (`pointermove`, transform only), layered parallax, elevation tokens. No library. Off under reduced motion and on touch without hover | about 1 KB of JS |
| **B. Hero object** | landing hero only | One lazy-loaded WebGL scene (React Three Fiber). A static poster is the LCP image, the scene fades in over it | heavy, so it is gated (below) |
| **C. Car detail gallery** | `/cars/[id]` later | The owner flow gives exactly **four photos** per car. Build a gallery with pointer tilt, smooth crossfade and a lightbox. A 360-degree spin viewer needs 24 to 36 frames, so it is **not** built now; only note where it would plug in | no library |

### Layer B rules

- **What to show:** Option 1 (default, ships now): the Drivo **D mark extruded into 3D** from the existing SVG (`SVGLoader` plus `ExtrudeGeometry`, bevel, teal material, soft contact shadow). Original, a few KB, no licence risk. Option 2: a low-poly car model (`.glb`) only if I supply it or approve a named model. Any model must be CC0, or CC-BY with the attribution recorded in `docs/design/credits.md`; never a real manufacturer's car or logo; never a model with an unclear licence. In Phase U0, propose both options with a mock description and let me choose.
- **Packages (pre-approved, verified 16 Dec 2026; re-check with `npm view` at install):** `three` 0.187.0, `@react-three/fiber` 9.8.2, `@react-three/drei` 10.7.9, dev: `@types/three` 0.187.0, `@gltf-transform/cli` 4.5.1. Measured gzip sizes: R3F minimal canvas 244 KB; with drei `useGLTF`, `ContactShadows` and `Environment` 285 KB. That is large for a mid-range Android phone on mobile data, so the scene must be lazy.
- **React compatibility:** R3F 9.8.2 needs React `>=19 <19.4`. If the repo is on React 18, stop and tell me (R3F version 8 would be needed).
- **Do not use `@google/model-viewer` together with R3F.** Version 4.4.0 needs `three@^0.183`, which conflicts with `three@0.187`.
- **No third-party requests at runtime.** drei's defaults fetch environment maps from `raw.githack.com`, matcaps from `cdn.jsdelivr.net` and Draco decoders from `www.gstatic.com`. Do not use `<Environment preset="...">` or matcap helpers. Self-host: `<Environment files="/3d/studio.hdr" />` and `useGLTF.setDecoderPath("/3d/draco/")`. Add a Playwright test that fails if the page makes any request to another origin.
- **Loading gate** (all must be true, otherwise show only the poster): not reduced motion; `navigator.connection.saveData` is not true; WebGL2 is available; the hero is in view; the page finished its first paint. Load with `next/dynamic` (`ssr: false`) after `requestIdleCallback`.
- **Budget:** the 3D chunk under 300 KB gzip; any `.glb` under 1.5 MB after `gltf-transform` (Draco or Meshopt, WebP textures); device pixel ratio capped at 1.5; `frameloop="demand"` with a render only on interaction or a gentle idle animation; **stop rendering when the tab is hidden or the canvas is off-screen** (hidden is not stopped); dispose geometries, materials and textures on unmount; handle WebGL context loss with the poster.
- **LCP:** the poster is a normal optimised image with explicit size. The 3D scene must never be the LCP element and must cause no layout shift.

## 9. Media system: dummy now, real later

Goal: I upload real car photos later and nothing in the code changes.

- **Manifest** (`lib/media/manifest.ts`): every image slot has an id, alt text, aspect ratio, and `source: "placeholder" | "real"`.
- **`<CarImage>` component:** one component used everywhere. It renders responsive variants (`srcset`: 480, 960 and 1600 px wide, WebP), explicit width and height, `loading="lazy"` (except the LCP image), `decoding="async"` and a blur placeholder (a tiny inline data URL, under 1 KB). The widths match the owner listing pipeline so uploaded photos drop in.
- **Placeholders:** a script generates tasteful, original placeholder art (SVG or WebP, in brand colours, with a car silhouette; no stock photos of real brands) into `public/media/placeholder/`. In development a small "Placeholder" badge shows on each one.
- **Swap check:** `npm run media:check` lists every slot still using a placeholder. With `REQUIRE_REAL_MEDIA=1` it exits with an error, so a production build can be blocked until real photos exist.
- **Storage abstraction:** media is read through a `MediaStorage` interface (local disk now, S3 later). Do not create AWS resources.
- **Never mix:** KYC and private documents never use the public media path.
- **Real car photos** from owners arrive through the owner listing flow (a separate prompt: `docs/owner-listing-master-prompt.md`). This task only builds `<CarImage>` and the placeholders; it does not build the upload pipeline.
- **Background removal** for hero cut-outs: do it offline on my side (remove.bg, Canva, or `rembg`, MIT licence). Do not add a paid API.

## 10. Future business-flow UI (Phase U4)

I have given you notes about future customer, owner and admin screens. Read them in U0 and summarise them. Then build **only generic, reusable primitives** with all four states (loading, empty, error, success) and keyboard support:

`PageHeader`, `StatusChip` (one colour-and-icon system for every status), `Stepper` (for multi-step forms), `FormField` with inline errors, `MoneyInput` (INR, whole rupees shown, stored later as paise), `EmptyState`, `ErrorState`, `Skeleton` variants, `ConfirmDialog`, `DataTable` shell with mobile card fallback, `Toast` usage rules.

Do **not** build vehicle forms, booking screens or dashboards in this task. Each later module (owner listing, booking, admin) builds its own screens on these primitives. Mobile first: owners will use phones. Touch targets at least 44 px.

## 11. Tools and technology: permission and limits

I give you **full permission to add tools and packages that this task needs**. Rules:

- **Pre-approved without asking:** the packages named in this prompt, in the motion prompt's Appendix A, and `svgo`, `sharp`, `@gltf-transform/cli`.
- **Ask first:** any paid service, API key, account sign-up, new cloud resource, backend schema or auth change, major framework upgrade (Next.js, React, Tailwind, Prisma), or a package with a non-permissive licence (anything other than MIT, Apache-2.0, BSD, ISC).
- **Check before adding:** latest stable version (`npm view <pkg> version license`), peer dependencies, gzip size, last release date. Prefer fewer, smaller dependencies. Prefer CSS and SVG before a library.
- **Record every addition** in `docs/design/tooling-log.md`: name, version, licence, measured gzip size, the reason, and where it is used.
- Do not use Spline, Lottie or Rive for 3D or hero art in this task unless I ask.

---

## 12. Phases and stop points

| Phase | Work | Stop condition |
|---|---|---|
| **U0** | Inspect and analyse. **No code.** Inventory table (section 3). Report React, Next, Tailwind and shadcn versions and `package.json`. Write `docs/design/landing-analysis.md` (section 6). Summarise the business-flow UI notes. Propose the Layer B option (D mark or model). List conflicts and questions (tagline, anything missing) | I reply "approved" |
| **U1** | Design tokens aligned with `skill.md`, all SVGs (section 7), `<CarImage>`, placeholder generator, `media:check`, `/dev/design`, `docs/design/tooling-log.md` | lint, types, build and tests green; I review `/dev/design` |
| **U2** | Landing page. Follow **L1 to L5** in `docs/landing-master-prompt.md` and the references. Use the SVGs and `<CarImage>`. Motion for the landing comes from M3 of the motion prompt. No 3D yet | Lighthouse numbers reported; I review |
| **U3** | 3D layers A, then C, then B (section 8). Self-hosted assets, gating, budgets, poster. Playwright tests: no third-party requests, reduced motion shows the poster, 3D chunk size | bundle report and throttled-CPU frame rate reported |
| **U4** | UI primitives for business flows (section 10) with all four states, shown in `/dev/design` | accessibility checks pass |
| **U5** | QA: axe at 1440 px and 390 px, keyboard walkthrough, reduced-motion walkthrough, Lighthouse mobile, `next build` bundle report, `media:check`, final report | I review |

Where the motion prompt has its own phases (M1 foundation, M3 landing audit), run them **inside** the matching U phase, not twice. If a phase would need a database change, a paid service or a new account, stop and ask.

## 13. Quality bar (anti-slop checklist)

`skill.md` is the authority. If it conflicts with the list below, `skill.md` wins. Before each report, check every item and write pass or fail:

- Each section has a reason to exist and its own layout. No identical card grids repeated down the page.
- One radius scale, one shadow scale, one spacing scale, all from tokens. No decorative gradient washes, no emoji used as icons, no lorem ipsum, no stock-photo faces.
- Headlines and copy are specific to Drivo and come from `content.ts`. No generic claims ("revolutionary", "seamless", "next-generation").
- Every animation has a catalogue ID and a one-sentence UX purpose (motion prompt, section 2). Nothing loops on auth or checkout pages.
- Contrast meets WCAG 2.2 AA. Focus is always visible. Touch targets are at least 44 px. Every image has useful `alt` text or is marked decorative.
- Works at 390 px wide with no horizontal scroll. Works with reduced motion, with JavaScript slow to load, and with WebGL unavailable.
- Lighthouse mobile: LCP under 2.5 s on the throttled profile. No layout shift from images or the 3D canvas.

## 14. Report format (end of every phase)

1. What changed: files created and modified.
2. Commands run and their results (lint, types, build, tests). Paste failures.
3. Checklist from section 13: pass or fail per item.
4. Packages added: name, version, licence, gzip size (also in `tooling-log.md`).
5. Conflicts, questions and anything missing.
6. What you did **not** do and why.

Then stop and wait for "approved".

---

## Appendix A: replacing dummy images with real photos later

1. **Car photos from owners:** nothing to do. They arrive through the owner listing flow and `<CarImage>` renders them. A car without photos shows the placeholder.
2. **Marketing images** (hero, section art): put the real file in `public/media/real/`, set `source: "real"` and the new `alt` in `lib/media/manifest.ts`, run `npm run media:check`. Use landscape images, at least 1600 px wide, under 5 MB, JPEG, PNG or WebP.
3. **Before the final demo:** run `REQUIRE_REAL_MEDIA=1 npm run media:check`. It must pass.
4. Never use photos you do not own or have a licence for. Record the source and licence in `docs/design/credits.md`.

## Appendix B: verified facts and gotchas (16 Dec 2026)

| Item | Fact |
|---|---|
| React Three Fiber 9.8.2 | peer `react >=19 <19.4` |
| drei 10.7.9 | peers: react ^19, three >=0.159, fiber ^9 |
| `@google/model-viewer` 4.4.0 | needs `three@^0.183`; conflicts with three 0.187 |
| drei defaults | fetch HDRI (`raw.githack.com`), matcaps (`cdn.jsdelivr.net`), Draco decoders (`www.gstatic.com`) at runtime; self-host instead |
| `useGLTF.setDecoderPath(path)` | exists in drei 10.7.9 |
| `SVGLoader` | `three/examples/jsm/loaders/SVGLoader.js` (also exposed as `three/addons`) |
| gzip sizes (esbuild, measured) | three core scene 130 KB; R3F canvas 244 KB; R3F + drei GLTF + shadows + environment 285 KB; model-viewer 288 KB |
| `sharp` 0.35.6 | Apache-2.0, loads on Linux x64 |

Re-run `npm view <package> version license peerDependencies` before installing; versions move.

## Appendix C: sources

- React Three Fiber and drei documentation and package metadata (npm), checked 16 Dec 2026.
- Motion prompt Appendix A for the animation packages and measured sizes.
- WCAG 2.2 (target size, contrast), web.dev Core Web Vitals (LCP, CLS).
