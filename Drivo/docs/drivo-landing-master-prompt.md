# DRIVO: Landing Page Master Prompt

Hero with logo-arrival intro, slogan, live count-up numbers, and sections that reveal as the user scrolls.

**How to use:** save this file as `docs/landing-master-prompt.md` in the Drivo repo. Then tell Antigravity:
"Read docs/landing-master-prompt.md and follow it exactly. Start with Phase 0 only and wait for my approval."
(You can also paste the whole file into the agent chat.)

---

## 0. Working rules (read first)

1. **Phase 0 is inspection and a plan. Write no code.** Report back and wait for my reply "approved".
2. Do not change the approved stack. Use the versions already in `package.json`. Do not upgrade Next.js, Tailwind or Prisma.
3. The **header already exists**. Do not redesign it. Only make it sticky and add a scrolled state (section 6.1).
4. Never overwrite an existing file without reading it first. Prefer adding new files.
5. No new npm packages unless this prompt allows it. If you think one is needed, stop and ask.
6. No schema migrations in this task. The stats endpoint is read-only.
7. No secrets in code or in `NEXT_PUBLIC_*` variables. Update `.env.example` for any new variable.
8. After each phase, run lint, type-check, build and the tests for that phase, then report: files created or changed, commands run, results, open problems. Do not claim something works unless you ran it.
9. Work on a branch named `feature/landing-page`. Small commits, Conventional Commit messages.

## 1. Context

- **Drivo** is a car rental marketplace. Roles: `CUSTOMER`, `OWNER`, `ADMIN` (no STAFF). An owner registers, submits business documents, and an admin approves the business before any car becomes public (`BusinessStatus`: DRAFT, PENDING_REVIEW, APPROVED, REJECTED, SUSPENDED).
- Frontend: Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui, Lucide icons, TanStack Query. Backend: Express, TypeScript, Prisma, PostgreSQL, Zod, Pino. API prefix `/api/v1`.
- Browser calls use relative URLs (`/api/v1/...`) through Next.js `rewrites()`. Server Components call the backend with the server-only env var `BACKEND_INTERNAL_URL`.
- Brand (see the logo kit README): Midnight Navy `#101D35`, Electric Teal `#00C2B8`, Cloud White `#F8FAFC`, Slate Gray `#64748B`. Font: Manrope. Tagline: **"Your Journey, Your Ride."** Keep the tagline in one constant (`BRAND.tagline`). The proposal PDF says "Your Drive. Your Freedom."; I will decide which one is final, so do not hard-code it in JSX.
- The header shows the **D mark only**. The hero shows the **full lockup** (D mark + "Drivo").

## 2. The reference screenshots (7 images of another rental site)

Use them for **page structure and scroll order only**: header, hero with search, popular cars, numbers band, why-us block, how-it-works steps, content cards, footer.

Do **not** copy: its name, logo, wording, photos, illustrations, icons, colours, "India's #1" style claims, press logos, or any of its numbers. Every number on Drivo comes from Drivo's own database. Do not invent testimonials, press mentions or user counts.

## 3. Deliverable and phases

A landing page at `/` (public, no login) with a visual and motion behaviour defined below. There is a working reference at `docs/landing-reference/drivo-landing-reference.html` (single HTML file, no dependencies). **Open it in a browser and match its look, timings and behaviour.** Where this prompt and the reference differ, ask me.

| Phase | Work | Needs backend data |
|---|---|---|
| 0 | Inspect repo, write plan, wait for approval | no |
| L1 | Tokens, fonts, sticky header state, brand SVG components, reveal and motion utilities | no |
| L2 | Hero: logo intro, slogan, search card, route line | no |
| L3 | Live numbers: `GET /api/v1/public/stats`, odometer component, TanStack Query refresh | yes (read-only) |
| L4 | Sections: popular cars, why Drivo, how it works, owner CTA, footer | cars: only if the vehicle API exists |
| L5 | Accessibility, performance, tests, final report | no |

If the vehicle or booking tables do not exist yet, do not invent them. Return `0` for that metric, hide that stat, and render the cars section as an empty state ("No cars listed yet"), behind the same code path that will use real data later.

## 4. Page map: what appears as the user scrolls

| # | Scroll position | What the user sees | Motion (see section 6) | Data |
|---|---|---|---|---|
| 1 | Top, always | Frozen header | Gets a border and shadow after 8 px of scroll | none |
| 2 | Page load | Hero: logo arrives, slogan, sub-copy, search card, three trust points | One intro timeline, plays once | none |
| 3 | After hero | "Drivo in numbers": four odometer counters | Digits roll up from 0 when the band is 40% visible | live API |
| 4 | Next | Popular cars: filter chips and a swipeable row | Cars roll in from the left, wheels turn | API or empty state |
| 5 | Next | Why Drivo: four ruled rows | Rules draw left to right, then text fades in | none |
| 6 | Next | How it works: five steps | Line fills with scroll, a D marker rides it, steps light up | none |
| 7 | Next | Owner call to action | Navy panel wipes in from the left | none |
| 8 | End | Footer | none | none |

Section 4 (Popular cars) and section 7 (owner CTA) link to routes that may not exist yet (`/cars`, `/register/owner`). Create a minimal placeholder page for any missing route and say so in the report.

## 5. Content (use this copy; keep it in one `content.ts` file)

**Hero**
- Slogan (H1, two lines): `Your Journey,` / `Your Ride.` (from `BRAND.tagline`, split at the comma)
- Sub-copy: "Rent self-drive cars from verified local owners. Pick a city and your dates, see the full price, then book."
- Search card: fields City, Pick-up, Return; button "Search cars". Submit goes to `/cars?city=...&from=...&to=...` (ISO date-times).
- Trust points: "Owners checked by an admin" / "No double bookings" / "Full price before you pay"

**Numbers band** (title: "Drivo, by the numbers"; badge: "Live" + "Updated <time>")

| Label | Note | Source |
|---|---|---|
| Cars on Drivo | Ready to book right now. | vehicles that pass `publicVehicleWhere()` |
| Verified owners | Each one approved by an admin. | `RentalBusiness.status = APPROVED` |
| Cities | Where you can pick up a car. | distinct `RentalBusiness.city` of approved businesses |
| Trips completed | Finished and returned. | `Booking.status = COMPLETED` |

**Why Drivo** (title: "What you can count on")
1. Owners are checked first: "A Drivo admin reviews every owner's business documents before their cars appear in search."
2. Dates that hold: "Every booking is checked on the server, so two people can't get the same car for the same days."
3. The full price up front: "Rent, add-ons, taxes and the refundable deposit are shown before you confirm."
4. Answers that are checked (Prahari): "When the assistant answers a question about a car or a trip, the answer is compared with live booking data first. Anything it can't verify is flagged." **Render only when `NEXT_PUBLIC_FEATURE_PRAHARI=true`**, because the feature must exist before the page claims it.

**How it works** (title: "From search to keys in five steps"): Search (pick your city and dates) / Compare (price, owner and car details) / Book (confirm and pay, the dates are held for you) / Pick up (show your licence, check the car, get the keys) / Drive and return (return on time, get your deposit back).

**Owner CTA**: "Got a car that sits idle? List it on Drivo." Body: "Register as an owner, send your business documents, and publish your cars once an admin approves them." Buttons: "Become an owner" (`/register/owner`), "How approval works". Flow: Register as an owner / Add your business documents (tag: In review) / A Drivo admin reviews them / Your cars go live (tag: Live).

Never write numbers, ratings or customer names that are not in the database. Sample cars shown while the vehicle API is missing must be visibly marked "Sample".

## 6. Design and motion specification

### 6.1 Header (existing)
`position: sticky; top: 0; z-index: 50`. Add `data-scrolled="true"` once `scrollY > 8` (use an IntersectionObserver on a 1 px sentinel, not a scroll listener) and style it with a bottom border and a soft shadow. Nothing else changes.

### 6.2 Motion language: "arrive"
Things travel a short way in the direction of travel (left to right) and slow down to a stop. One easing family only:
- `--ease-out: cubic-bezier(.16, 1, .3, 1)` (arrivals)
- `--ease-io: cubic-bezier(.65, 0, .35, 1)` (drawing lines)
- Only animate `transform`, `opacity`, `clip-path`, `stroke-dashoffset`, `offset-distance`. Never animate width, height, top or left.
- No bounce, no parallax, no hover animation on every card, no looping motion except the small "Live" dot.
- Every section has its **own** reveal (table in section 4). Do not use one generic fade-slide-up for everything.

### 6.3 Hero intro timeline (ms after page load, plays once)

| Start | Element | Duration | Easing | What happens |
|---|---|---|---|---|
| 100 | D mark outline | 700 | ease-io | Stroke draws round the D (`pathLength=1`, dash 1) |
| 560 | D mark fill | 340 | ease-out | Fill fades in; stroke fades out from 760 (300 ms) |
| 700 | D mark position | 800 | ease-out | Mark starts centred and slides left as the wordmark appears |
| 700 + 50 x i | Wordmark letters D-r-i-v-o | 700 | ease-out | Each letter rises from below a clip line |
| 1200 | Slogan line 1 | 800 | ease-out | Text slides up from behind a mask |
| 1320 | Slogan line 2 | 800 | ease-out | Same, 120 ms later |
| 1600 | Sub-copy | 600 | ease-out | Fades in (+12 px) |
| 1750 | Search card | 750 | ease-out | Rises 34 px and fades in |
| 2100 + 80 x i | Trust points | 520 | ease-out | Fade in one by one |
| 1400 | Route line | 1500 | ease-io | Teal line draws left to right across the lower hero; a white dot rides the drawing edge |
| 2950 | End pin | 1000 | ease-out | One ripple ring |

Rules:
- Build the lockup as **one inline SVG** (mark + five outlined letters, from the reference file) with the final size fixed, so nothing shifts while it animates. Do not use a text font for the wordmark in the SVG.
- The base styles are the **final state**. Animations use `animation-fill-mode: both` and start from the hidden state. The intro therefore works from server-rendered HTML with no JavaScript.
- **Skip:** a click, tap or key press during the intro jumps to the end state (`animation.finish()` on running animations).
- **Once per session:** after the intro has played, set `sessionStorage['drivo:intro'] = '1'`. If it exists, or the user prefers reduced motion, render the final state immediately. To avoid a flash, set `data-intro="done"` on `<html>` from a tiny inline script in `<head>` and use `[data-intro="done"] .hero *{animation:none!important}`. `?intro=always` forces the intro (for demos).
- Target: slogan visible by about 1.2 s, everything finished by about 3 s. The slogan is the likely LCP element, so do not delay it more than this.

### 6.4 Live numbers: odometer
- Each number is a row of digit columns. Every column holds a strip of `0 1 2 3 4 5 6 7 8 9 0` (11 cells, 1em tall) and shows a window of one digit. Dark tile, white digit, soft top and bottom shading (like a car odometer). Commas follow Indian grouping (`1,00,000`), so use `Intl.NumberFormat('en-IN')` for the grouping pattern.
- Animate one number `v` from 0 to the target in **2200 ms** with `easeOutQuart` (`1 - (1 - t)^4`). Start when the grid is **40% visible**, once. Stagger the four numbers by 140 ms.
- Column position for each frame (this gives the mechanical carry, a tens digit only moves while the units digit rolls 9 to 0):
  - column 0: `pos = v % 10`
  - column k >= 1: `pos = floor(v / 10^k) % 10 + max(0, (v / 10^(k-1)) % 10 - 9)`
  - set `transform: translateY(-pos em)` on the strip
- Columns above the current magnitude are dimmed (`opacity .3`) until the number reaches them.
- Accessibility: the visible columns are `aria-hidden`. A visually hidden `<span>` holds the final number and label. With `prefers-reduced-motion`, or without JavaScript, show the final number at once.
- Show the exact number from the API. Never round up and never add a "+" to a number that is not a round figure.
- If the API fails, render no numbers at all (hide the band), never zeros or made-up values.
- **Live refresh:** the server passes `initialData`; `useQuery` refetches every 60 s while the tab is visible (`refetchInterval: 60_000`, `refetchIntervalInBackground: false`). When a value changes, roll from the old value to the new one over 900 ms.

### 6.5 Section reveals (one `IntersectionObserver`, `rootMargin: "0px 0px -12% 0px"`, `threshold: 0.12`, once)
Add `.is-in` to the section container; CSS does the rest.
- **Headings:** text slides up from behind a mask, 850 ms.
- **Popular cars:** each car art slides in from the left (`translateX` from about -170% to -50% of its own width) while its wheels rotate about -780 deg to 0 with the **same duration and easing** (1100 ms, ease-out, 110 ms stagger), so the wheel turn matches the distance. Text fades in 500 ms later.
- **Why Drivo:** each row's top rule scales from 0 to 1 (`transform-origin: left`, 900 ms ease-io, 150 ms stagger); the text fades in 380 ms after its rule. The left heading is `position: sticky` while the list scrolls.
- **How it works:** a script writes `--p` (0 to 1) on the steps container from its scroll position (`requestAnimationFrame`, only while visible). The line fill and the small D marker above the line follow `--p`. Step circles turn navy when the fill passes them (`.is-lit`). On mobile the line is vertical.
- **Owner CTA:** `clip-path: inset(0 100% 0 0 round 32px)` to `inset(0 0 0 0 round 32px)` over 1100 ms ease-io, then the content fades in.
- **Reduced motion:** every reveal is shown immediately with no movement.
- **No JavaScript:** a `<noscript>` style makes everything visible.

## 7. Live stats API (backend, phase L3)

`GET /api/v1/public/stats`: public, read-only, aggregate counts only (no personal data, no ids).

Response (validate it with a Zod schema, and reuse the same type in the frontend):

```json
{ "data": { "vehicles": 128, "owners": 46, "cities": 9, "completedTrips": 1284, "generatedAt": "2026-12-14T07:30:00.000Z" } }
```

- Files: `backend/src/modules/public/` with `public.routes.ts`, `public.controller.ts`, `public.service.ts`, `public.schemas.ts`. Keep database access in the service.
- Queries (Prisma): `vehicles` = count using the existing `publicVehicleWhere()` (roles spec section 5.3). `owners` = approved businesses. `cities` = distinct `city` of approved businesses (trim and compare case-insensitively). `completedTrips` = bookings with status `COMPLETED`. If a model does not exist yet, return `0` for that field and leave a `// TODO` with the model name.
- Cache the computed result in memory for **30 s** (single instance is fine; note in the docs that multiple instances need a shared cache). Send `Cache-Control: public, max-age=30, s-maxage=60, stale-while-revalidate=120`.
- Rate limit with `express-rate-limit`, in the same style as the auth limiters: **120 requests / minute / IP**, `429 RATE_LIMITED` with `Retry-After`. Respect the existing `trust proxy` setting.
- Errors use the existing centralized error handler. Never include stack traces or SQL in the response.
- Tests (Supertest): returns the schema; counts change after a business is approved or suspended; suspended or unapproved businesses and non-ACTIVE vehicles are excluded; the response has no emails, names or ids; the 121st request in a minute returns 429.

Frontend (phase L3):
- `lib/api/public.ts`: `getPublicStats()` for Server Components (`fetch(`${process.env.BACKEND_INTERNAL_URL}/api/v1/public/stats`, { next: { revalidate: 60 } })`) and a client version using the relative URL.
- `app/page.tsx` stays a Server Component: it fetches the stats, passes `initialData` to `<LiveStats>` (client), and renders the band only when the fetch succeeded.

## 8. Code structure

Use this layout unless the repo clearly uses another convention (inspect first, then tell me):

```
frontend/
  app/page.tsx                       Server Component, composes the sections
  app/globals.css                    tokens + keyframes + reveal styles (no CSS-in-JS)
  components/brand/DrivoMark.tsx     the D path; props: className, title
  components/brand/DrivoLockup.tsx   animated lockup (mark + 5 letter paths, one SVG)
  components/landing/Hero.tsx        Server Component: markup + route SVG
  components/landing/SearchCard.tsx  client: form, defaults, submit
  components/landing/IntroControl.tsx client: skip on input, sessionStorage flag
  components/landing/LiveStats.tsx   client: TanStack Query + 4 <Odometer>
  components/landing/Odometer.tsx    client: rolling digits, reduced-motion safe
  components/landing/PopularCars.tsx server data + client filter and scroller
  components/landing/WhyDrivo.tsx
  components/landing/HowItWorks.tsx  client: writes --p from scroll
  components/landing/OwnerCta.tsx
  components/motion/RevealRoot.tsx   client: the one IntersectionObserver
  lib/brand.ts                       BRAND.tagline, colours
  lib/content.ts                     all copy from section 5
  lib/api/public.ts
```

- Server Components by default. Add `"use client"` only to the files marked client above.
- Write the keyframes in `globals.css` once. Components only add class names and `style={{ '--i': index }}`.
- Colours and easings are CSS variables on `:root`; map them into Tailwind's theme. Do not scatter hex values in components.
- Fonts: `next/font/google` Manrope (variable, `display: 'swap'`), with `font-variant-numeric: tabular-nums` for the odometer. The Rupee sign needs the Latin Extended subset (`subsets: ['latin', 'latin-ext']`).
- Images: `next/image` for any real photo, with width and height set, `loading="lazy"` below the fold. The hero has no photo.
- No animation library is needed. If you believe one is, stop and ask. (`motion` is the approved choice if so; import from `motion/react`.)

## 9. Visual rules

- Hero is Midnight Navy; the sections after it are Cloud White and white; the owner panel is navy; the footer is the darker navy `#0A1224`.
- **Teal text rules:** `#00C2B8` on white is only 2.2:1, so it is **never** used for text on light backgrounds. On navy it is 7.5:1 and is fine. Text in teal on light backgrounds uses `#007A74` (5:1). Primary buttons are teal with navy text (7.5:1).
- Secondary text is Slate Gray `#64748B` (4.6:1 on Cloud White): use it only at 15 px and above, on Cloud White or white.
- One typeface (Manrope). Slogan 800 weight, tracking -0.038em, line-height 0.98, `clamp(2.55rem, 7.2vw, 5.6rem)`. Section titles 800, `clamp(1.9rem, 3.8vw, 3rem)`. Body 450 at 17 px / 1.6. Keep line length under 70 characters.
- Do **not** colour a single word of a headline. Do not use all-caps labels above headings. Numbered markers appear only where the content is a real sequence (How it works).
- Not every block is a card. "Why Drivo" is a ruled list. Car cards have no heavy shadow.
- Buttons: 46 px high, pill shape. Focus ring: 3 px, `#007A74` on light, `#00C2B8` on dark, 3 px offset.
- Responsive: design at 1440, 1024, 768 and 390 px. The search card is one row on desktop, 2 columns on tablet, 1 column on phone. How-it-works becomes vertical below 760 px.

## 10. Accessibility, performance, SEO

- One `<h1>` (the slogan). Landmarks: `header`, `main`, `footer`. Every section has a heading. A "Skip to content" link is first in the tab order.
- The animated lockup is `role="img"` with `aria-label="Drivo"`. Decorative SVGs (route, backgrounds) are `aria-hidden`.
- All form fields have visible labels. The filter chips use `aria-pressed`. The scroller has `aria-label` and working arrow buttons; arrows are disabled at the ends.
- Everything works with the keyboard. Nothing is only reachable by hover.
- `prefers-reduced-motion: reduce` removes all movement (section 6) and keeps the content.
- Targets (measure with Lighthouse, mobile): Performance 90 or more, Accessibility 100, Best Practices 95 or more, SEO 100; CLS under 0.05; LCP under 2.5 s on a throttled run. If the intro prevents a target, tell me which element and why instead of weakening the intro silently.
- `metadata` in `app/layout.tsx` or `app/page.tsx`: title "Drivo: self-drive car rental from verified owners", a 150-160 character description, Open Graph tags, canonical URL.
- Total new client JavaScript for the landing page: under 15 KB gzipped (no animation library, so this is realistic).

## 11. Tests and acceptance checks (phase L5)

Playwright (Chromium, 1440 and 390 px wide):
1. Header is at `top = 0` after scrolling to the footer, and gets `data-scrolled="true"`.
2. Intro: at 0.3 s the slogan is not yet visible; at 3.5 s the slogan, search card and trust points are visible. Pressing a key during the intro finishes it at once.
3. With `reducedMotion: 'reduce'`, the final state is shown immediately and the odometer shows the final numbers.
4. Odometer: scroll to the band; the displayed value at 500 ms is greater than 0 and less than the target; at 3 s it equals the target; the `aria-label` text equals the target.
5. Stats API mocked to fail: the numbers band is not rendered and the page has no console errors.
6. Reveals: a section below the fold is hidden before scrolling and visible after.
7. No horizontal scroll at 390 px (`document.documentElement.scrollWidth <= innerWidth`).
8. `@axe-core/playwright` reports no serious or critical violations.
9. Search form: submitting with city "Ahmedabad" navigates to `/cars?city=Ahmedabad&from=...&to=...`.

Backend: the Supertest cases in section 7.

## 12. Final report (end of L5)

List: files created and changed; the new endpoint and its env variables; commands you ran and their results (lint, type-check, build, tests, Lighthouse scores); anything that differs from the reference page and why; anything you could not verify. Do not say "production ready". Then stop and wait for my review.

---

## Appendix A: websites and tools for this kind of page

You do not need many. Items marked **needed** are required by this prompt; the rest are optional helpers.

| Need | Site / package | Cost | Notes |
|---|---|---|---|
| **needed** Fonts | Google Fonts, via `next/font/google` (Manrope) | free | Self-hosted at build time by Next.js. Add `latin-ext` for the Rupee sign. |
| **needed** Icons | Lucide (`lucide-react`), already in the stack | free | Use 1.75 stroke, 20-22 px. |
| **needed** Animation | None. CSS keyframes + `IntersectionObserver` | free | About 2 KB of script. Matches the reference page. |
| **needed** Performance and accessibility checks | Chrome DevTools Lighthouse, PageSpeed Insights, `@axe-core/playwright`, WebAIM Contrast Checker (webaim.org/resources/contrastchecker) | free | Run on a production build, not `next dev`. |
| Animation library, if you ever need one | **Motion** (`npm i motion`, import from `"motion/react"`; in the App Router use `"use client"` or import from `"motion/react-client"`) | free | Checked on motion.dev. Good for layout and spring animations; not needed here. |
| Scroll-timeline library | **GSAP + ScrollTrigger** (gsap.com) | free | Webflow made all of GSAP free, including the plugins that used to be paid, under the "Standard No Charge" licence. Not allowed inside a visual builder that competes with Webflow. Heavier than this page needs. |
| Copy-in animated components | **Magic UI** (magicui.design): Number Ticker, Blur Fade, Marquee | free | I could not open its licence page when preparing this, so read its licence and install steps before using it. It builds on Motion. The odometer here is more specific than a generic ticker. |
| Photos for the hero or cars (later) | **Unsplash** (unsplash.com), **Pexels** (pexels.com) | free | Unsplash: free for commercial use, no credit required (appreciated), but you may not compile its photos into a competing photo service. Read Pexels' licence page yourself. For real listings, owners upload their own photos. |
| Compress images | Squoosh (squoosh.app), TinyPNG | free | Or let `next/image` serve AVIF/WebP. |
| Clean up SVG | SVGOMG (jakearchibald.github.io/svgomg) | free | For any extra SVG art. |
| Easing curves | easings.net, cubic-bezier.com | free | The page uses only two curves. |
| Demo data for the live numbers | `@faker-js/faker` in `scripts/seed-demo.ts` | free | Seed realistic demo rows and say "demo data" in the README. Do not fake counts in the UI code. |
| Layout inspiration | Awwwards, Land-book, Dribbble, other rental sites | free | Structure only. Never copy wording, photos or claims. |

## Appendix B: if something goes wrong

- Counters jump instead of rolling: the strips are re-created on every render. Create the DOM once and only update the `transform`.
- Odometer digits shift sideways: the font is missing `tnum`, or the column width is not in `em`.
- The intro flashes final content first on a repeat visit: the `data-intro="done"` script is running too late. It must be inline in `<head>`.
- Wordmark letters appear outside the mask: the `clipPath` rectangle is too small. It must cover the cap height plus 4 units below the baseline.
- `offset-path` dot not following the line: both must use the identical `d` string and the same viewBox.
- Hydration warning: do not read `sessionStorage` or `Date` during render; use an effect or the inline head script.
