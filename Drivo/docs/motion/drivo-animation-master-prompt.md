# DRIVO: Motion System Master Prompt

Every animation Drivo needs, with the tools, timings and rules to build them. Written for Google Antigravity.

**How to use**
1. Unzip the kit into the Drivo repo as `docs/motion/`. It holds this file, `recipes/` (code that already passes a strict TypeScript check) and `drivo-motion-lab.html` (a working reference with 17 demo cards covering 24 catalogue entries: open it in a browser, use the speed control to slow it down, and match its timings).
2. Tell Antigravity: "Read docs/motion/drivo-animation-master-prompt.md and follow it exactly. Start with Phase M0 only and wait for my approval."

Verified on 16 Dec 2026 against the npm registry and the type definitions of the packages named below.

---

## 0. Working rules (read first)

1. **Phase M0 is inspection and a plan. Write no code.** Report, then wait for my reply "approved".
2. Do not change the approved stack and do not upgrade Next.js, React, Tailwind or Prisma. Use the versions in `package.json`. If a package must be added, use the version in Appendix A.
3. Work on a branch `feature/motion-system`. Small commits, Conventional Commit messages.
4. Read a file before changing it. Prefer new files. Never overwrite the existing header, loader or landing page without telling me.
5. **Build only what exists.** If a module (booking, owner dashboard, Prahari) is not built yet, build the shared primitive and stop. Do not invent screens to animate. Each later module adds its own catalogue entries.
6. Every animation must pass the **purpose test** (section 2). If you cannot name its UX job in one sentence, do not add it.
7. No new npm package unless it is in Appendix A **and** the catalogue entry that needs it says so. Ask first for anything else.
8. After each phase run lint, type-check, build and the phase's tests. Report files changed, commands run, results, open problems. Do not claim anything works unless you ran it.
9. Never put secrets in code or in `NEXT_PUBLIC_*` variables. This task touches no auth logic, no tokens and no database schema.

## 1. Context

- **Drivo**: car rental marketplace. Roles `CUSTOMER`, `OWNER`, `ADMIN` (no STAFF). Owners register a business and an admin approves it before cars go public.
- Stack: Next.js App Router, TypeScript, Tailwind, shadcn/ui, Lucide, TanStack Query; Express, Prisma, PostgreSQL. Brand: Midnight Navy `#101D35`, Electric Teal `#00C2B8`, Cloud White `#F8FAFC`, Slate Gray `#64748B`; Manrope.
- Users are mostly on mid-range Android phones and mobile data. **The test device is a mid-range phone, not your laptop.**
- Already designed (do not redo, reuse): the landing page motion in `docs/landing-master-prompt.md` (logo intro, odometer, car roll-in, route line, reveals) and the animated D loader.
- Money, time limits and approvals are what make Drivo different from a brochure site. Motion here has to build trust: it shows what changed, never hides a delay and never pretends.

## 2. Motion principles (the rules every animation follows)

1. **Purpose test.** An animation must do one of six jobs: *orient* (where did I go), *confirm* (it worked), *show status* (it is working, here is the progress), *connect* (this thing became that thing), *direct attention* (this just changed), *express the brand* (landing and success only). Otherwise remove it.
2. **Shortest that works.** Nielsen Norman Group: most UI animation sits at 100-500 ms; simple feedback about 100 ms; a modal 200-300 ms; at 500 ms it starts to feel like a drag. The more often a user sees an animation, the shorter and quieter it must be.
3. **Enter slower than exit.** Leaving is 70% of the enter time. Things arriving decelerate (`--ease-out`), things leaving accelerate (`--ease-in`), things moving between two places use `--ease-io`.
4. **Two registers.** *Productive* (dashboards, forms, tables, auth, checkout): quiet, fast, almost invisible. *Expressive* (landing, booking confirmed, owner approved): allowed to be longer and visible. A screen uses one register. One expressive moment per screen at most.
5. **Origin-aware.** Popovers grow from their trigger; sheets come from the edge they belong to; a card that opens becomes the page (shared element).
6. **Never block, never delay.** Content and inputs are usable immediately. No animation sits in front of a payment, a form submit or the LCP element for more than the stated time.
7. **Never fake it.** Spinners, progress bars and the Prahari verification animation are driven by real state from the network. No artificial delays, except the two flicker guards in G-05.
8. **Compositor only.** Animate `transform`, `opacity`, `clip-path`, `filter` (small blur), `stroke-dashoffset`, `offset-distance`. Layout properties are banned. Two contained exceptions are allowed and marked: `grid-template-rows` collapse and `grid-template-columns` of the sidebar.
9. **No looping motion** except a loading indicator that is on screen because something is genuinely loading. Nothing loops on auth and checkout pages. Anything that starts by itself and runs longer than 5 s needs a pause or a hard stop (WCAG 2.2.2).
10. **Reduced motion is a designed state, not a missing one.** See section 8.

## 3. Motion tokens (build in phase M1)

Two files that must always match: `app/motion.css` (CSS variables) and `lib/motion/tokens.ts`. A unit test parses the CSS and compares. Ready code: `recipes/tokens.css`, `recipes/tokens.ts`.

| Token | Value | Use |
|---|---|---|
| `--dur-instant` | 80 ms | press feedback |
| `--dur-fast` | 140 ms | hover colour, toggle, tooltip, exit of small things |
| `--dur-base` | 220 ms | dropdown, popover, accordion, tab, collapse |
| `--dur-moderate` | 320 ms | dialog, sheet, toast enter, route change |
| `--dur-slow` | 480 ms | large panel, shared-element morph |
| `--dur-expressive` | 800 ms | landing and success moments only |
| `--dur-pop` | 420 ms | only with `--ease-pop` (like, success) |
| `--ease-out` | `cubic-bezier(.16,1,.3,1)` | arriving |
| `--ease-in` | `cubic-bezier(.4,0,1,1)` | leaving |
| `--ease-io` | `cubic-bezier(.65,0,.35,1)` | moving between places, drawing lines |
| `--ease-pop` | damped-spring `linear()` curve, 4.6% overshoot | like and success only. Never on layout. |
| `--move-xs/sm/md/lg` | 4 / 8 / 16 / 32 px | travel distances. `0` in reduced mode |
| `--press-scale` | .98 | `:active` on buttons and tappable cards |
| stagger | 40 ms lists, 80 ms cards, **total capped at 400 ms** | `staggerDelay(i)` in `tokens.ts`. Item 11 starts with item 10. |

Rules: no raw `ms` or `cubic-bezier` values in components, only tokens. Components add class names and `style={{ '--i': index }}`. Keyframes are written once in `app/motion.css`.

## 4. The tool stack: what to use for what

Principle: **platform first, library last.** The browser now does most of what libraries used to do. Every tool has a job; if the catalogue entry says CSS or View Transitions, do not reach for a library.

### 4.1 Decision table

| Layer | Tool | Use it for | Do not use it for | Cost (gzip, measured) |
|---|---|---|---|---|
| 1. Platform CSS | transitions, `@keyframes`, `@starting-style`, `transition-behavior: allow-discrete`, `linear()` easing | hover, press, dialogs and popovers (enter and exit), accordions, skeletons, check draws | anything that needs a spring or drag | 0 KB |
| 1. Platform CSS | **Scroll-driven animations** (`animation-timeline: scroll()` / `view()`) | motion that *follows* scroll position: read progress, header shrink, the How-it-works line | reveal-once effects (use IntersectionObserver, it plays once and is more predictable). Always inside `@supports`, with `animation-duration: 1ms` for Firefox | 0 KB |
| 2. Platform | **React `<ViewTransition>`** + Next.js `Link transitionTypes` | route changes, card to detail (shared element), list reorder, Suspense reveal | components that must animate while the page stays still and the browser lacks the API: it then changes instantly, which is acceptable | 0 KB |
| 3. Library (optional) | **Motion** (`motion` package; import `motion/react-m` + `LazyMotion`) | exit of conditional UI that ViewTransition cannot reach, springs and gestures, `useScroll` fallback | anything CSS can do. **Never on the landing page** | `m` + `domAnimation` about **37 KB**; full `motion` component about 56 KB; `motion/react-mini` `useAnimate` about **3.4 KB** |
| 4. Components | **tw-animate-css** (Tailwind v4) or `tailwindcss-animate` (v3): use whichever the repo already has | shadcn/Radix `data-[state=open]` enter and exit classes | custom choreography | 0 KB runtime |
| 4. Components | **Sonner** (toasts) | G-06 | inline form errors | about 9.4 KB |
| 4. Components | **Vaul** (drawer) | mobile bottom sheets: filters, booking summary | desktop dialogs | about 23 KB (includes its Radix dialog) |
| 4. Components | **Embla Carousel** | swipe galleries and the cars scroller | auto-playing carousels | about 7.9 KB |
| 4. Components | **cmdk** | admin command palette | public pages | about 18.7 KB |
| 4. Components | **@number-flow/react** | every money amount and KPI that can change on screen | the landing odometer (that one is custom, see landing prompt) | about 6.1 KB |
| 4. Components | **@dnd-kit/core + sortable** | drag-reorder of vehicle photos (keyboard-accessible) | simple lists | about 12.2 KB |
| 4. Components | **canvas-confetti** (dynamic import) | one burst when a booking is confirmed (P2, optional) | anything else | about 4.2 KB |
| 5. Specialist (lazy, optional) | **dotLottie** (`@lottiefiles/dotlottie-react`) | illustrations drawn by a motion designer | icons, checks, loaders (write those in SVG + CSS) | 14 KB wrapper **plus a 1.2 MB WASM player (about 480 KB gzip)** |
| 5. Specialist (lazy, optional) | **Rive** (`@rive-app/react-canvas`) | interactive characters with state machines | everything in this catalogue | about 104 KB JS **plus a 2.4 MB WASM (about 985 KB gzip)** |
| 6. Scroll feel (optional) | **Lenis** | smooth scrolling on the landing page only, if I ask | the app. It changes how scrolling feels for everyone | about 6.1 KB; respects reduced motion by default |
| 6. Scroll timelines (optional) | **GSAP + ScrollTrigger** | long pinned storytelling timelines. Not needed by this catalogue | everything else. Free under GSAP's "no charge" licence, not allowed inside a visual builder that competes with Webflow | not measured |

Sizes were measured with esbuild (minified, gzip level 9) on 15-16 Dec 2026. The Motion docs quote smaller figures; re-measure with the project's bundle analyzer and report both.

### 4.2 Decisions I have made (change only after asking me)

1. **The landing page loads no animation library.** Its motion is CSS and one IntersectionObserver.
2. **Motion is scoped to the `(app)` route group** through `MotionProvider` (`recipes/MotionProvider.tsx`, async features, `strict`). If no catalogue entry in a route group needs it, do not install it at all. Report which entries justify it.
3. **View Transitions first** for route changes, shared elements and list reorders. Check in Phase M0 that the installed React exports `ViewTransition` and that `Link` accepts `transitionTypes`. If not, **do not upgrade**: use the CSS fade fallback in G-01 and tell me.
4. **Numbers:** landing = custom odometer (brand moment). App = NumberFlow (handles `en-IN` and the rupee format, falls back to plain text).
5. **No Lottie and no Rive in the MVP.** The 1 MB WASM players hurt phones on mobile data. Success checks, loaders and empty states are SVG + CSS.
6. **No smooth-scroll library and no scroll hijacking in the app.**
7. **Never use:** AOS, Animate.css, WOW.js, ScrollMagic, jQuery animate, `framer-motion` as an import name (use `motion/react`), Three.js or R3F for the hero, autoplay background video, parallax libraries.

### 4.3 Developer tools (not shipped to users)

- **Chrome DevTools:** Animations panel (slow down to 10%), Performance panel (CPU 4x slowdown, Network Slow 4G), Rendering tab (FPS meter, Layout Shift Regions, Paint flashing, "Emulate CSS prefers-reduced-motion").
- **Lighthouse and PageSpeed Insights**, **React DevTools Profiler**, **WebPageTest** for a real-device run.
- **Playwright** (`emulateMedia({ reducedMotion: 'reduce' })`, `document.getAnimations()`), **@axe-core/playwright**.
- Easing: easings.net, cubic-bezier.com, and a `linear()` easing generator (search for "linear easing generator") for spring curves.
- Assets: SVGOMG for SVG clean-up, LottieFiles and the Rive editor only if I approve a specialist animation, Figma Smart Animate to prototype before building.

## 5. The animation catalogue

How to read it. **Ph** = phase (M1 foundation, M2 feedback and auth, M3 landing, M4 customer, M5 owner and admin, M6 Prahari). **P** = priority: **P0** build, **P1** build if time allows, **P2** optional polish. **Tech**: CSS, VT (React ViewTransition), IO (IntersectionObserver), SD (scroll-driven CSS), Motion, NF (NumberFlow), SVG. Times use the tokens in section 3. "Reduced" is what the user sees with reduced motion (section 8); where the cell is empty the default applies: movement removed, state change instant or a 150 ms fade.

### 5.1 App-wide and feedback (G)

| ID | Animation (its UX job) | What moves, from to | Time / easing | Tech | Ph, P |
|---|---|---|---|---|---|
| G-01 | **Route change** (orient) | Old page fades out, new page fades in with 8 px rise. Header stays still. Fallback without VT: opacity only | out 120 ms `ease-in`, in 200 ms `ease-out` after 120 ms | VT | M1, P0 |
| G-02 | **Step forward and back** in booking and owner onboarding (orient direction) | New step slides 40 px in from the right (forward) or left (back) while fading; old one the opposite | 320 ms `ease-io` | VT + `transitionTypes` | M4, P0 |
| G-03 | **Top progress bar** during navigation (status) | 3 px teal bar `scaleX` 0 to 0.85 slowly, then to 1 and fade on arrival. Appears only if navigation takes more than 200 ms | grow 2 s `ease-out`, finish 160 ms | CSS + `useLinkStatus` | M1, P1 |
| G-04 | **Skeleton shimmer** (status) | Light band translates across grey blocks. Blocks have the exact final size (no layout shift). Stops after 6 passes (9.6 s) and stays static | 1.6 s `ease-io`, 6 iterations | CSS (`recipes.css`) | M1, P0 |
| G-05 | **Spinner guards** (status without flicker) | Spinner appears only after 300 ms of waiting; once shown it stays at least 500 ms. Page-level loading uses the branded D loader, buttons use a 20 px ring | n/a | JS (`ActionButton`) | M1, P0 |
| G-06 | **Skeleton to content** (connect) | Skeleton fades out, content fades in on top. No movement | 200 ms | CSS | M1, P0 |
| G-07 | **Toast** (confirm, status) | Enters from the bottom (mobile, bottom-centre) or top-right (desktop) with 16 px rise and fade; stacks; swipe to dismiss; pauses on hover and focus. Auto-close 5 s; errors 8 s with a close button. Success toasts after an action carry **Undo** when reversible | in 320 ms `ease-out`, out 200 ms `ease-in` | Sonner | M2, P0 |
| G-08 | **Button press** (confirm tap) | `scale(.98)` while pressed; background colour 140 ms on hover. Focus ring appears instantly, never animated | 80 ms | CSS | M1, P0 |
| G-09 | **Button async states** (status, confirm) | idle, then loading (width locked, label changes, ring after 300 ms), then success (tick draws 280 ms, held 1.2 s) or error (red, message below, **no shake**) | per `ActionButton` | CSS + JS (`recipes/ActionButton.tsx`) | M1, P0 |
| G-10 | **Tooltip** (direct attention) | Fades in with 4 px rise after a 120 ms hover delay. Moving to the next tooltip shows it at once. Closes in 100 ms. Also opens on focus | 140 ms `ease-out` | Radix | M1, P0 |
| G-11 | **Dialog** (focus the task) | Overlay fades to 55% navy; panel scales .98 to 1 and rises 16 px. Closing is faster | in 320 ms `ease-out`, out 140 ms `ease-in` | CSS `@starting-style` or Radix + tw-animate | M1, P0 |
| G-12 | **Popover, dropdown, select** (origin-aware) | Scale .96 to 1 and fade, from the trigger (`transform-origin` from Radix `--radix-*-transform-origin`) | in 160 ms `ease-out`, out 100 ms | Radix + tw-animate | M1, P0 |
| G-13 | **Bottom sheet (mobile) and side sheet (desktop)** | Sheet slides up from the bottom or in from the right; drag handle; swipe down closes with velocity; backdrop fades | 320 ms `ease-out` | Vaul (mobile), Radix Sheet | M4, P0 |
| G-14 | **Accordion and inline reveal** (connect) | Height 0 to auto through `grid-template-rows` (**exception to rule 8, contained**); chevron rotates 180 deg; content fades | 220 ms `ease-io` | CSS (`Collapsible`) | M1, P0 |
| G-15 | **Tabs** (orient) | Underline slides to the active tab with `transform` only; panel crossfades, no slide | indicator 220 ms `ease-out`, panel 140 ms | CSS (`use-tab-indicator.ts`) | M1, P0 |
| G-16 | **Switch, checkbox, radio** (confirm) | Thumb translates; tick draws by `stroke-dashoffset`; colour 100 ms | 140 ms `ease-out` | CSS | M1, P0 |
| G-17 | **Command palette** (high frequency, so tiny) | Panel scale .98 to 1 and fade. Results list changes instantly, no animation | 160 ms | cmdk + CSS | M5, P1 |
| G-18 | **Offline and back-online banner** (status) | Banner slides down 100%, stays while offline; on reconnect it changes to "Back online" and leaves after 2 s | 220 ms | CSS | M2, P1 |
| G-19 | **Optimistic update** (confirm instantly) | New item appears at once at 60% opacity ("pending"); becomes 100% on server confirm (140 ms). On failure it is removed with the Collapsible and an error toast. Never shake | 140 ms | CSS + TanStack Query | M4, P1 |
| G-20 | **Back to top** | Appears after 600 px scroll: fade and 8 px rise | 200 ms | IO + CSS | M2, P2 |
| G-21 | **Empty and error states** (direct next action) | Illustration (static SVG) fades in; the one action button follows 100 ms later | 300 ms | CSS | M2, P1 |
| G-22 | **Branded D loader** (status, brand) | Existing animated loader. Reduced motion: static D with a slow opacity pulse | existing | CSS | M1, P0 |
| G-23 | **Collapse on remove** (connect) | A removed row (approve, cancel, revoke session, delete) fades and collapses to 0 height, then leaves the DOM on `transitionend` | 220 ms | CSS (`Collapsible`) | M1, P0 |
| G-24 | **Read progress** (landing long pages, docs) | 3 px bar scales with scroll | scrubbed | SD with `@supports` | M3, P2 |

### 5.2 Landing page (L): the full spec is in `docs/landing-master-prompt.md` section 6. This table adds the missing pieces.

| ID | Animation | What moves | Time / easing | Tech | Ph, P |
|---|---|---|---|---|---|
| L-01 | Header scrolled state | Border and soft shadow appear after 8 px (sentinel observer) | 140 ms | IO + CSS | M3, P0 |
| L-02 | Logo arrival | D mark outline draws, fills, slides left while "Drivo" letters rise | timeline in landing prompt 6.3 | SVG + CSS | M3, P0 |
| L-03 | Slogan, sub-copy, search card, trust points | Mask-rise, fade, rise 34 px, one by one | landing prompt 6.3 | CSS | M3, P0 |
| L-04 | Route line and dot | Teal line draws across the hero; white dot rides it; one ripple at the end pin | 1.5 s `ease-io` | SVG + CSS `offset-path` | M3, P0 |
| L-05 | Odometer numbers | Digit columns roll from 0; 2200 ms, easeOutQuart, 140 ms stagger, starts at 40% visible, once | landing prompt 6.4 | custom, JS | M3, P0 |
| L-06 | "Live" dot | Pulses **3 times, then stops** (the reference page loops; change it, WCAG 2.2.2) | 1.5 s x 3 | CSS | M3, P0 |
| L-07 | Number update on refresh | If the 60 s refresh brings a new value, that odometer rolls old to new in 900 ms | 900 ms | JS | M3, P1 |
| L-08 | Cars roll in | Car art `translateX` -170% to -50% while wheels turn -780 deg to 0, same duration and easing; text fades 500 ms later | 1100 ms `ease-out`, 110 ms stagger | CSS + IO | M3, P0 |
| L-09 | Filter chips change the cars | Cards that stay keep their place; leaving cards fade 140 ms; entering cards fade 220 ms; no reorder animation on the landing page | 220 ms | CSS (class swap) | M3, P1 |
| L-10 | Scroller arrows | Arrow disables with 140 ms colour change; scroll uses native `scroll-behavior: smooth` (instant under reduced motion) | native | CSS | M3, P1 |
| L-11 | Why Drivo rows | Top rule scales 0 to 1 (900 ms `ease-io`, 150 ms stagger), text fades 380 ms later | landing prompt 6.5 | CSS + IO | M3, P0 |
| L-12 | How it works | Line fill and D marker follow scroll; step circles turn navy as the fill passes them. Prefer SD with `@supports`; keep the rAF writer as the fallback | scrubbed | SD or rAF | M3, P0 |
| L-13 | Owner panel wipe | `clip-path: inset(0 100% 0 0 round 32px)` to full over 1100 ms `ease-io`, content fades after. **Watch the container, not the clipped element** (see Appendix C) | 1100 ms | CSS + IO | M3, P0 |
| L-14 | Mobile menu | Panel drops from the header (translateY -8 px to 0, fade); links fade 40 ms apart; closing 140 ms | 260 ms | CSS | M3, P0 |
| L-15 | Intro replay rules | Plays once per session, skipped on any key or tap, skipped on reduced motion | landing prompt 6.3 | JS | M3, P0 |

### 5.3 Authentication (A). Productive register. **No looping motion on these pages.**

| ID | Animation | What moves | Time / easing | Tech | Ph, P |
|---|---|---|---|---|---|
| A-01 | Auth card enter | Card fades in with 8 px rise once. No stagger on fields | 220 ms | CSS | M2, P1 |
| A-02 | Field focus | Border colour and 3 px focus ring; the label never moves | 140 ms | CSS | M2, P0 |
| A-03 | Inline error | Message fades in under the field in space that is already reserved (no layout shift); field border turns red; the first invalid field gets focus. Validate on blur and on submit, not on every key | 160 ms | CSS | M2, P0 |
| A-04 | Show and hide password | Eye icon crossfades; the field never re-renders | 120 ms | CSS | M2, P1 |
| A-05 | Password strength meter | Four segments fill with `scaleX`, one by one as the score rises; text label changes ("Weak", "Strong") in an `aria-live="polite"` region | 200 ms per segment | CSS | M2, P1 |
| A-06 | Submit button | `ActionButton` (G-09) | | | M2, P0 |
| A-07 | Login failed | Generic banner "Email or password is wrong" fades in with 8 px drop; focus goes to the email field. Rate-limit lock shows "Try again in 0:42", the number just changes each second (no animation) | 200 ms | CSS | M2, P0 |
| A-08 | MFA code boxes (planned for owners and admins) | Typed digit pops `scale(.96)` to 1; focus jumps to the next box; on success all boxes tint teal; on failure they tint red and the message appears (no shake) | 100 ms, 200 ms | CSS | M2, P2 |
| A-09 | After login | Route change G-01; the D loader shows only if the next page takes more than 300 ms | | VT | M2, P0 |
| A-10 | Sign out a session (session list) | Row collapses (G-23) and a toast "Session signed out" appears | 220 ms | CSS | M2, P1 |
| A-11 | Email sent, password reset done | Check circle draws (300 ms) then tick (200 ms), message fades in | 500 ms | SVG + CSS | M2, P1 |
| A-12 | Session expired | Dialog G-11 over the current page, then redirect after the user confirms. No countdown animation | | CSS | M2, P0 |
| A-13 | Panel tilt (direct attention) | Outer wrapper tilts up to 4 deg toward pointer (`perspective: 1100px`) with soft light sheen; eases back on leave. Off on reduced motion, touch, or `< 1024 px` | follows pointer, return 450 ms | GSAP `quickTo` | X2, P1 |
| A-14 | Layered parallax (orient, depth) | Four illustration layers (`sky/horizon`, `photo`, `route/sheen`, `badge/headline`) move opposite to pointer (`6, 12, 20, 32 px`) inside `overflow: hidden`. Off on reduced motion/touch/`< 1024 px` | follows pointer | GSAP `quickTo` | X2, P1 |
| A-15 | Role switch (orient) | Customer/Owner toggle swaps split panel side with a 3D `rotateY` turn (`0 -> 12deg -> 0`, image swap at midpoint), clears password fields, moves focus to heading, and announces politely | 520 ms | GSAP + CSS | X2, P0 |
| A-16 | Owner step change (orient, show status) | Step 1 <-> Step 2 cross-slides 16 px with `scaleX` progress fill, updates `aria-valuenow` & "Step X of 2", and moves focus to step heading | 240 ms | CSS | X2, P0 |
| A-17 | Scene settle (express brand) | One-time idle settle on panel layers (`12-28 px` offset, scale `1.04 -> 1`) after interactive load while form inputs stay immediately visible (`opacity: 1`). Skipped in reduced motion | 700 ms, `power3.out` | GSAP timeline | X2, P1 |

### 5.4 Customer (C). Productive, except C-16 which is expressive.

| ID | Animation (UX job) | What moves | Time / easing | Tech | Ph, P |
|---|---|---|---|---|---|
| C-01 | **Search results update** (status) | List gets `aria-busy`; old cards fade to 50% while loading; skeleton cards (G-04) only when there are none yet; new cards crossfade in. Result count is plain text in an `aria-live="polite"` region | 160 ms | CSS | M4, P0 |
| C-02 | **Filter chip toggle** (confirm) | Fill colour changes; `aria-pressed` updates | 140 ms | CSS | M4, P0 |
| C-03 | **Applied-filter chips add and remove** (connect) | New chip fades and grows from the filter it came from; removed chip collapses (G-23 horizontal variant: opacity + `scale(.9)`) | 160 ms | CSS or Motion `AnimatePresence` | M4, P1 |
| C-04 | **Sort change** (connect) | Cards that stay glide to their new slot, up to 24 cards. More than 24: plain crossfade | 260 ms `ease-io` | VT (list items named by vehicle id) | M4, P1 |
| C-05 | **Vehicle card** (affordance) | Hover or focus: border colour and a faint shadow only. **No image zoom, no lift.** Photo fades from a blurred placeholder to sharp | 140 ms; image 300 ms | CSS + `next/image` | M4, P0 |
| C-06 | **Favourite heart** (confirm) | Press: `scale(.85)` in 80 ms; release: spring to 1.15 then 1 with fill colour; `aria-pressed` | 420 ms `--ease-pop` | CSS | M4, P1 |
| C-07 | **Card to detail page** (connect) | The card photo morphs into the detail hero (shared element); the rest crossfades. No support: plain G-01 | 480 ms `ease-io` | VT `name={"car-"+id}` | M4, P1 |
| C-08 | **Photo gallery** (orient) | Swipe or arrow keys; thumbnail ring slides; lightbox opens from the thumbnail (shared element) and closes back to it; Esc closes | swipe native, lightbox 320 ms | Embla + VT | M4, P1 |
| C-09 | **Date range picker** (direct attention) | First click marks the start; hovering shows a range band that grows by `scaleX` from the start; second click fixes it. Month change slides 24 px in the direction of travel | band 200 ms, month 220 ms | CSS | M4, P0 |
| C-10 | **Availability result** (confirm) | "Available" or "Not available for these dates" crossfades in the same box (no jump); alternative dates appear below | 160 ms | CSS | M4, P0 |
| C-11 | **Live price breakdown** (direct attention to what changed) | Each amount rolls with NumberFlow (400 ms); added or removed lines open and collapse (G-23); the **total** gets a teal 12% background that fades out over 600 ms **only when the user caused the change**, never on first load | 400 ms | NF + CSS | M4, P0 |
| C-12 | **Add-on toggle** | Switch (G-16) and the new price line opens (G-14) | 220 ms | CSS | M4, P0 |
| C-13 | **Promo code** (confirm, explain) | Apply button runs G-09; success: green chip slides in from the left (200 ms) and a "Promo SAVE10: -Rs 300" line opens; failure: inline message in reserved space (A-03 style) | 200 ms | CSS | M4, P0 |
| C-14 | **Booking stepper** (orient) | Progress line fills by `scaleX`; the current step circle fills navy; steps change with G-02 | 320 ms `ease-io` | CSS + VT | M4, P0 |
| C-15 | **15-minute hold countdown** (status, urgency) | Ring `stroke-dashoffset` follows the server clock; colour changes at 5 min (amber) and 1 min (red) **with an icon and text, not colour alone**; one 600 ms attention pulse at 1 min; at 0 the ring empties, the summary collapses to "Hold expired" with one button "Check availability again". Screen readers are told only at 5 min, 1 min and 0 | ring 1 s linear | SVG + CSS (`recipes/HoldCountdown.tsx`) | M4, P0 |
| C-16 | **Booking confirmed** (confirm, brand) | Check circle draws 300 ms, tick 200 ms; booking card rises 16 px and fades 220 ms; optional confetti burst of about 900 ms, teal, navy and white only, from the check, once. No confetti under reduced motion, and none if `navigator.connection.saveData` is true | 500 ms plus 220 ms | SVG + CSS (+ canvas-confetti, dynamic import, P2) | M4, P0 (confetti P2) |
| C-17 | **Payment processing** (status, trust) | Pay button: G-09 driven by the real states `processing`, `requires_action`, `succeeded`, `failed`. While processing, the page dims 6% and ignores clicks with the text "Do not close this page". A 3-D Secure frame opens as a dialog (G-11). Never show success before the webhook or the verified API response | per state | CSS + JS | M4, P0 |
| C-18 | **My bookings timeline** (status) | Status line step turns teal when reached; the current step gets one 600 ms pulse when it scrolls into view. When a status changes while the page is open, the badge colour crossfades (200 ms) and a toast appears | 200 ms | CSS + IO | M4, P1 |
| C-19 | **Cancel booking** (confirm, consequence) | Confirm dialog states the refund; on confirm the card collapses (G-23) and a toast shows the refund line | 220 ms | CSS | M4, P0 |
| C-20 | **Rating stars** (confirm) | Hover fills stars instantly with a 100 ms colour change; selecting pops the chosen star `scale(1.1)` to 1; shown rating bars grow `scaleX` from 0 over 600 ms once when visible | 180 ms; 600 ms | CSS + IO | M4, P2 |
| C-21 | **Mobile sticky booking bar** | Slides up after the price block scrolls out of view; hides while a form field is focused (keyboard open) | 240 ms | IO + CSS | M4, P1 |
| C-22 | **Document upload (licence)** | Same as O-02 | | | M4, P0 |

### 5.5 Owner (O). Productive.

| ID | Animation | What moves | Time / easing | Tech | Ph, P |
|---|---|---|---|---|---|
| O-01 | **Business onboarding steps** (orient) | G-02 and C-14 stepper; "Saving..." changes to "Saved" with a 140 ms crossfade, driven by the real request | 320 ms | VT + CSS | M5, P0 |
| O-02 | **Document upload** (status) | Drop zone: dragging over tints the background and scales 1.01 (140 ms). File chip enters (200 ms). Progress bar `scaleX` follows the **real** upload progress with a 120 ms linear smoothing. Done: tick draws. Failed: red chip with Retry. Removed: chip collapses | 200 ms | CSS + XHR progress | M5, P0 |
| O-03 | **Business status badge** (status, expressive when approved) | DRAFT grey, PENDING_REVIEW amber with a static clock icon (**no spinner: it is waiting for a person, not a computer**), APPROVED teal with tick draw plus toast "Your business is approved", REJECTED red with the reason opening below (G-14), SUSPENDED dark red with explanation. Colour and icon crossfade between states | 200 ms; tick 280 ms | CSS | M5, P0 |
| O-04 | **Vehicle photo grid reorder** (direct manipulation) | Dragging lifts the photo (shadow, scale 1.03); others slide into place; drop settles with a short spring; the "Cover" badge moves to the first photo; keyboard: Space to lift, arrows to move | 220 ms | dnd-kit + CSS | M5, P1 |
| O-05 | **Price preview** | While the owner types a daily rate: "Customer sees Rs 4,497 for 3 days" rolls with NumberFlow | 400 ms | NF | M5, P1 |
| O-06 | **New booking request arrives** (direct attention) | New table row is highlighted teal 12% and fades over 1.2 s; the "New" counter badge ticks up with NumberFlow. **Rows do not slide in**, nothing moves under the user's eyes | 1.2 s | CSS + NF | M5, P1 |
| O-07 | **Pickup and return inspection** | Checklist item ticks (G-16); photo thumbnail scales .9 to 1 as it is added; fee total rolls (NF); completing the return shows C-16 style tick without confetti | 140-220 ms | CSS + NF | M5, P1 |
| O-08 | **Earnings chart** (orient) | On first view the line draws left to right by `stroke-dashoffset` (800 ms `ease-io`) or bars grow from the baseline by `scaleY` (500 ms, 30 ms stagger capped at 400 ms), once per session. Range change morphs 400 ms. Tooltip follows the pointer with no lag. Reduced: final chart at once | 500-800 ms | SVG or chart library with animation flag | M5, P1 |
| O-09 | **KPI cards** | Numbers via NumberFlow when they change; trend arrow rotates 180 deg (140 ms) when direction flips. Not animated on first paint | 400 ms | NF + CSS | M5, P1 |
| O-10 | **Availability calendar** | Booked and maintenance blocks fade in row by row (30 ms stagger, capped) on first load only | 200 ms | CSS | M5, P2 |
| O-11 | **Sidebar collapse** | Desktop: width change through `grid-template-columns` (**exception to rule 8, contained**), labels fade. Mobile: Vaul or Sheet from the left | 220 ms `ease-io` | CSS | M5, P1 |

### 5.6 Admin (D). Productive. Admin screens are used all day, so motion is the quietest of all.

| ID | Animation | What moves | Time / easing | Tech | Ph, P |
|---|---|---|---|---|---|
| D-01 | **Approve or reject a business** (confirm, reversible) | Row collapses (G-23) at once (optimistic); toast "Approved. Undo" for 8 s. The API call is sent when the toast closes **or** a server-side undo endpoint is used (ask me which). Reject needs a written reason in a dialog first | 220 ms | CSS + Sonner | M5, P0 |
| D-02 | **Document viewer** | Thumbnail opens a viewer dialog from its position (shared element); zoom and pan follow the pointer with no transition | 320 ms | VT + CSS | M5, P1 |
| D-03 | **Dashboard KPIs** | NumberFlow only when a value changes; no count-up on page load | 400 ms | NF | M5, P1 |
| D-04 | **Data table** | Sort change: rows glide (VT, up to 50 rows). Row hover colour 100 ms. Selecting rows: bulk-action bar rises from the bottom (220 ms) | 220 ms | VT + CSS | M5, P1 |
| D-05 | **Audit log live events** | New events never push the list; a pill "3 new events" appears at the top; clicking it inserts them with a 1.2 s highlight | 200 ms | CSS | M5, P2 |
| D-06 | **Suspend business** (destructive) | Hold-to-confirm button: a progress fill runs 800 ms while pressed and cancels on release; keyboard: Enter opens a normal confirm dialog | 800 ms linear | CSS + JS | M5, P2 |

### 5.7 Prahari AI (P). Trust is the product, so these animations are tied to real state.

State machine: `idle, generating, generated, verifying, done | error` (`recipes/prahari-verify.ts`). **The UI reads this state and nothing else.** If verification did not run, no verification animation runs and no badge is shown.

| ID | Animation | What moves | Time / easing | Tech | Ph, P |
|---|---|---|---|---|---|
| P-01 | **Assistant panel** | Side sheet (desktop) or bottom sheet (mobile), G-13; focus goes to the input | 320 ms | CSS / Vaul | M6, P0 |
| P-02 | **Messages** | User message rises 8 px and fades (160 ms). The assistant answer **streams in as text arrives with no per-character animation**; the stream area is `aria-live="off"`; when done, a hidden status says "Answer ready" | 160 ms | CSS | M6, P0 |
| P-03 | **Waiting for the first words** | Three dots pulse for at most 8 s, then the line "Still working..." replaces them | 1.2 s loop, max 8 s | CSS | M6, P0 |
| P-04 | **Checking against live data** (status) | While state is `verifying` a thin teal line sweeps under the answer and the label "Checking against live data" shows. Minimum visible time 400 ms (flicker guard), maximum is the real request time. **When the state leaves `verifying`, stop the animation (`animation: none`) or remove the element. Hiding it is not enough: a hidden element keeps looping** | sweep 1.2 s `ease-io` loop | CSS | M6, P0 |
| P-05 | **Claim by claim result** (connect) | As each result arrives: verified claim gets a 2 px teal underline that draws left to right (240 ms) and a small tick; a mismatch gets an amber dotted underline, an icon and a tooltip "Live data says Rs 1,599"; unverifiable gets a grey dashed underline and "Could not check". **Colour is never the only signal.** Results appear in the order they really arrive; if they all arrive together, stagger 60 ms (cap 400 ms) | 240 ms | CSS | M6, P0 |
| P-06 | **Verdict badge** | "Verified", "Partly verified", "Needs correction" or "Could not verify": one stamp `scale(1.06)` to 1 with fade, once; announced through `role="status"` | 220 ms `ease-out` | CSS | M6, P0 |
| P-07 | **Evidence drawer** | "Why we trust this" opens (G-14) and shows the booking or vehicle record that was compared | 220 ms | CSS | M6, P1 |
| P-08 | **Verification unavailable** | Banner "Prahari could not check this right now" fades in; the answer stays visible but carries no badge | 200 ms | CSS | M6, P0 |

### 5.8 Charts, numbers and brand (N, B)

| ID | Animation | Rule |
|---|---|---|
| N-01 | Odometer (landing) vs NumberFlow (app) | Different registers on purpose. Never both on one screen |
| N-02 | Currency | Always `locales="en-IN"`, `INR`, no decimals unless paise matter; digits are tabular so nothing shifts sideways |
| N-03 | Charts | Animate once on first view per session; respect the animation flag of the chart library; disable with reduced motion |
| B-01 | Logo intro | Once per session, landing only (L-02) |
| B-02 | D loader | The only branded loop; used when the wait exceeds 300 ms (G-05) |
| B-03 | 404 page (P2) | A small car drives across a road line once (1.6 s), then rests; text and "Go home" button fade in after. Reduced: static |
| B-04 | Favicon | **Never animated** |

## 6. Where each recipe goes

The code is in `docs/motion/recipes/` and passes `tsc --strict`. **Copy and adapt it, do not rewrite it from memory.** If you change a recipe, type-check it again.

| Recipe file | Copy to | What it does |
|---|---|---|
| `tokens.css` | `app/motion.css` (import in `globals.css`) | duration, easing, distance tokens, reduced-motion overrides |
| `tokens.ts` | `lib/motion/tokens.ts` | same values for JS, `staggerDelay()` |
| `motion-pref.ts` | `lib/motion/motion-pref.ts` | System / Reduced / Full setting in a cookie, `data-motion` on `<html>`, inline head script |
| `MotionProvider.tsx` + `features.ts` | `components/motion/` | LazyMotion with async features and `MotionConfig`. Only if Motion is approved |
| `ActionButton.tsx` | `components/ui/` | G-09 and G-05 |
| `Collapsible.tsx` | `components/ui/` | G-14, G-23 |
| `use-tab-indicator.ts` | `lib/motion/` | G-15 |
| `Price.tsx` | `components/ui/` | C-11, O-05, O-09 (NumberFlow) |
| `HoldCountdown.tsx` | `components/booking/` | C-15 |
| `view-transition-layout.tsx` | excerpt for `app/(app)/layout.tsx` | G-01, G-02 |
| `prahari-verify.ts` | `lib/prahari/verify-state.ts` | P-series state machine |
| `recipes.css` | split into `app/motion.css` sections | button, check, hold ring, collapse, tabs, skeleton, dialog, scroll-driven, view-transition classes |
| `playwright-helpers.ts` | `e2e/helpers/motion.ts` | `settleAnimations`, `loopingAnimations`, `layoutShiftDuring`, `setPlaybackRate` |

Mount `<script dangerouslySetInnerHTML={{ __html: motionInitScript }} />` in `<head>` of the root layout so `data-motion` exists before first paint. Read the cookie on the server with `cookies()` and pass `pref` to `MotionProvider`.

## 7. Performance rules and budget

1. **Compositor only** (principle 8). Review every new `transition` and `@keyframes` for properties; list any exception in the PR.
2. `will-change` only while an animation runs, never in the base style of lists or cards.
3. Concurrent animation limit: 6 elements moving at once on the landing page, 12 in a list; stagger total capped at 400 ms.
4. One `IntersectionObserver` for all reveals. No scroll listeners that write to the DOM; use `requestAnimationFrame` only while the element is visible, or use scroll-driven CSS.
5. Off-screen loops pause: `animation-play-state: paused` when not visible.
6. Below-the-fold lists use `content-visibility: auto` with `contain-intrinsic-size`.
7. Dynamic import (`next/dynamic`, `import()`) for confetti, cmdk, Vaul, dnd-kit. None of them ships on the landing page.
8. JS budget for animation: **landing 0 KB library** (custom code under 15 KB gzip in total); **app shell at most 60 KB gzip** including Motion if it is used. Report the real figures from the bundle analyzer.
9. **Targets, measured on a production build** with Chrome DevTools at CPU 4x slowdown and Slow 4G: 60 fps during animations (no frame over 24 ms at the 95th percentile), no long task over 50 ms during an animation, CLS under 0.05 (animations add 0), INP under 200 ms, LCP under 2.5 s with the landing intro running. Run again on a real mid-range Android phone before M7 sign-off.
10. If `navigator.connection.saveData` is true: skip confetti and any optional decorative animation.

## 8. Accessibility and reduced motion

**8.1 Policy: "reduced" means calmer, not broken.** Content, state changes and feedback must all still work.

| Kind of motion | Under reduced motion |
|---|---|
| Travel (slide, rise, parallax, scroll-linked, route slide) | Removed. Final state shown at once, or a fade of 150 ms at most |
| Scale, zoom, rotation, overshoot spring | Removed |
| View Transitions | Instant (1 ms) |
| Number rolls (NumberFlow, odometer) | Final number at once |
| Draw animations (checks, lines, route) | Final drawing shown at once |
| Loops (skeleton, shimmer, dots, D loader) | Skeleton static; loader static D with a slow opacity pulse (opacity only); dots become the text "Loading" |
| Confetti, ripple, route dot | Removed |
| **Kept** | Colour changes, progress bars (jump to value, no easing), countdown digits, focus rings, hover colour (colour only) |

**8.2 User setting.** Settings, Accessibility: "Animations: Follow my device (default) / Reduce / Full". Stored in the cookie `drivo_motion` (a UI preference, not a secret), applied as `data-motion` on `<html>` and as `reducedMotion` on `MotionConfig` (`system` = `"user"`, `reduced` = `"always"`, `full` = `"never"`). The OS setting is the default.

**8.3 WCAG 2.2 checks**
- **2.2.2 Pause, Stop, Hide (A):** anything that starts by itself and runs over 5 s next to other content needs a way to stop. The Live dot pulses 3 times and stops. Skeletons stop after 9.6 s. No auto-playing carousels. No marquee.
- **2.3.1 Three Flashes (A):** nothing flashes. Highlights fade, they do not blink.
- **2.3.3 Animation from Interactions (AAA):** honoured through 8.1 and 8.2.
- **2.4.7 and 2.4.11 Focus visible and not obscured:** the sticky header must not cover the focused element. Set `scroll-padding-top` to the header height. Focus rings are never animated away.
- **4.1.3 Status Messages (AA):** toasts, form errors, "Answer ready", verdict badge and countdown thresholds use `role="status"` or `aria-live="polite"`; urgent errors `role="alert"`. **Never announce every second of a timer and never stream tokens into a live region.**
- Content stays in the DOM and readable before and after a reveal. Without JavaScript everything is visible (`<noscript>`).
- Every swipe, drag or hold gesture has a button or keyboard equivalent.
- Focus moves only on user action. Exiting elements cannot hold focus (use `inert` on a leaving panel).
- Animated numbers expose the final value to screen readers (visible digits `aria-hidden`).
- **No ambient or looping motion on auth and checkout pages.** Test: `loopingAnimations(page)` returns an empty list there.

## 9. Testing, and the Motion Lab

**9.1 Motion Lab** (build in M1, grow with every phase). Route `/dev/motion`, rendered only when the server environment variable `MOTION_LAB=1` is set (otherwise `notFound()`). Every catalogue entry that exists gets a card with: a **Replay** button, the ID and spec text, a speed control (1x, 0.5x, 0.25x through `document.getAnimations().forEach(a => a.playbackRate = r)`), and the reduced-motion switch. It doubles as living documentation and as the page the visual tests open. The kit's `drivo-motion-lab.html` is the reference for how 24 entries must look and time, in 17 demo cards (G-02, G-04, G-06, G-07, G-09, G-11, G-12, G-14, G-15, G-16, G-23, C-06, C-11, C-15, C-16, O-03, D-01, A-03, P-02 to P-06, P-08). It passed 60 browser checks and an axe scan with 0 violations in full motion, reduced motion and at 390 px. Where this prompt and the lab differ, ask me. Its network events are simulated; its price roll is a count tween standing in for NumberFlow.

**9.2 Automated tests (Playwright, Chromium, 1440 and 390 px wide)**
1. Tokens parity: parse `app/motion.css` and compare with `tokens.ts` (unit test).
2. Reduced motion (`page.emulateMedia({ reducedMotion: 'reduce' })`): every Lab card shows its final state at once; `document.getAnimations()` holds no running transform animation.
3. Looping check: `loopingAnimations(page)` is `[]` on login, register, booking and payment pages after 6 s, **and on the Prahari panel after verification ends** (a hidden loop still counts).
4. Layout shift: `layoutShiftDuring()` is 0 for dialog, toast, accordion, price update, skeleton to content.
5. Button states: `ActionButton` shows no ring before 300 ms, shows it by 400 ms, stays at least 500 ms, ends in success.
6. Countdown: with a mocked server time, the status text changes only at 5:00, 1:00 and 0:00; ring offset matches the remaining time.
7. Price: after adding an add-on the total's accessible text equals the new amount at once (the visual roll may still run).
8. Prahari: with a mocked API that never returns verification, no badge appears; with a mismatch, the amber underline and its text exist.
9. `@axe-core/playwright`: no serious or critical issues with and without reduced motion.
10. Frame time: with CDP `Emulation.setCPUThrottlingRate` set to 4, sample `requestAnimationFrame` deltas during the landing intro and the dialog; 95th percentile under 24 ms.
11. Storyboard screenshots: pause with `setPlaybackRate(page, 0)` after setting each animation's `currentTime`, capture frames, attach to the report.

**9.3 Manual:** one real mid-range Android phone (Chrome) and one iPhone (Safari: View Transitions and scroll-driven CSS differ). Record a screen capture of the landing intro, the hold countdown and the booking confirmation.

## 10. Phases

| Phase | Work | Stop condition |
|---|---|---|
| **M0** | Inspect and plan. Report: React, Next, Tailwind and shadcn versions; does React export `ViewTransition`; does `Link` take `transitionTypes`; which animate plugin is installed; existing routes and modules; existing loader, header and landing state; current bundle sizes from `next build`; whether a `(app)` route group exists. Propose the file list. Ask: which catalogue entries justify Motion; how D-01 Undo works (delayed call or server undo); tagline choice for the landing page | wait for "approved" |
| **M1** | Foundation: tokens (CSS, TS, parity test), `data-motion` script and cookie, Settings control, G-01, G-03 to G-06, G-08 to G-12, G-14 to G-16, G-22, G-23 using existing shadcn components restyled through tokens, `ActionButton`, `Collapsible`, Motion Lab, `.agents/rules/motion.md` (Appendix D) | tests green, Lab reviewed by me |
| **M2** | Feedback and auth: Sonner theme (G-07), A-01 to A-12, G-18, G-21 | auth pages pass test 3 (no loops) |
| **M3** | Landing: audit against `docs/landing-master-prompt.md` and this catalogue (L-01 to L-15); fix gaps, no library | Lighthouse numbers reported |
| **M4** | Customer module, only if it exists: C-series, G-02, G-13, G-19 | booking flow tests green |
| **M5** | Owner and admin, only if they exist: O-series, D-series, G-17 | tables and charts at 60 fps in the throttled run |
| **M6** | Prahari UI, only if it exists: P-series | test 8 green |
| **M7** | Audit: all tests, bundle report, throttled and real-device runs, reduced-motion walkthrough, final report | I review |

After every phase: lint, type-check, build, tests, report, **stop**.

## 11. Definition of done for every animation

- [ ] It passes the purpose test and has a catalogue ID (add a new ID if it is new).
- [ ] Times and easings come from tokens. No magic numbers.
- [ ] Only compositor properties (or a listed exception).
- [ ] Works with the keyboard and does not delay a click, a key press or the first paint.
- [ ] Reduced motion tested; content and state are still clear.
- [ ] No layout shift (`layoutShiftDuring` is 0).
- [ ] Driven by real state if it shows progress or verification.
- [ ] Appears in the Motion Lab and in a test.
- [ ] Measured under 4x CPU throttle: no dropped frames you can see.
- [ ] No library added without approval.

## 12. Final report (end of each phase and of M7)

Files created and changed; packages added (name, version, why, measured gzip size); catalogue IDs built, partly built, not built; commands run and results (lint, type-check, build, tests, Lighthouse, frame-time numbers); everything that differs from this prompt and why; what you could not verify. Do not write "production ready". Stop and wait.

---

## Appendix A: packages, versions and install commands

Verified on 16 Dec 2026. All are MIT unless noted. **Install only what the current phase needs and what I approved in M0.**

| Package | Version | Gzip (measured) | Needed by | Notes |
|---|---|---|---|---|
| `motion` | 15.0.3 | `m`+`domAnimation` 37 KB; `motion` 56 KB; `react-mini` 3.4 KB | exits and springs that VT cannot do | import from `motion/react`, `motion/react-m`, `motion/react-mini`. Peer deps: React 18 or 19 |
| `@number-flow/react` | 0.6.2 | 6.1 KB | C-11, O-05, O-07, O-09, D-03 | props used: `value`, `locales`, `format`, `transformTiming`, `opacityTiming`, `respectMotionPreference` |
| `sonner` | 2.0.8 | 9.4 KB | G-07 | shadcn's `sonner` component wraps it. shadcn added a Base UI Toast in July 2026; keep Sonner unless I say otherwise |
| `vaul` | 1.1.2 | 23.1 KB | G-13, P-01 (mobile) | lazy-load |
| `embla-carousel-react` | 8.6.0 | 7.9 KB | C-08, L-10 | |
| `cmdk` | 1.1.1 | 18.7 KB | G-17 | admin only, lazy-load |
| `@dnd-kit/core` + `@dnd-kit/sortable` | 6.3.1 + 10.0.0 | 12.2 KB | O-04 | lazy-load |
| `canvas-confetti` + `@types/canvas-confetti` | 1.9.4 (ISC) + 1.9.0 | 4.2 KB | C-16 (P2) | `import()` on success only |
| `tw-animate-css` | 1.5.0 | 0 KB runtime | G-11, G-12 | only if Tailwind v4 and not present. Tailwind v3 uses `tailwindcss-animate` |
| `@playwright/test`, `@axe-core/playwright` | latest compatible | dev only | section 9 | |
| `lenis` | 1.3.30 | 6.1 KB | **not installed** | only if I ask for smooth scroll on the landing page |
| `gsap`, `@gsap/react` | 3.15.1, 2.1.2 (GSAP "no charge" licence) | not measured | **not installed** | not needed |
| `@lottiefiles/dotlottie-react` | 0.22.4 | 14 KB + 1.2 MB WASM (about 480 KB gzip) | **not installed** | not in MVP |
| `@rive-app/react-canvas` | 4.44.0 | 104 KB + 2.4 MB WASM (about 985 KB gzip) | **not installed** | not in MVP |

```powershell
# run from the frontend folder, one group per phase, after approval
npm i @number-flow/react@0.6.2 sonner@2.0.8
npm i vaul@1.1.2 embla-carousel-react@8.6.0                     # M4
npm i cmdk@1.1.1 @dnd-kit/core@6.3.1 @dnd-kit/sortable@10.0.0   # M5
npm i motion@15.0.3                                             # only if approved in M0
npm i canvas-confetti@1.9.4; npm i -D @types/canvas-confetti    # only if C-16 confetti is approved
npm i -D @playwright/test @axe-core/playwright
```

**Browser notes (check against the browsers you must support):** `@starting-style` and `transition-behavior: allow-discrete` are Baseline since Aug 2024; the `overlay` property and exit animations of top-layer elements are not Baseline yet, which is why dialogs should have a fallback of "closes instantly". Scroll-driven animations ship in Chrome and Safari and, per InfoQ's report, in Firefox 159 (Oct 2026): still wrap them in `@supports` and keep a fallback. `<ViewTransition>` needs a React and Next.js version that ship it (Next.js documents it in its View Transitions guide); browsers without the View Transitions API change instantly.

## Appendix B: words you will meet

- **Easing:** how speed changes during an animation. *Ease-out* starts fast and slows down (good for arriving things).
- **Stagger:** starting several animations one after another with a small gap.
- **Compositor / GPU properties:** `transform` and `opacity` can be animated without recalculating the page layout, so they stay smooth on phones.
- **Layout shift (CLS):** content jumping because something changed size. Animations must not cause it.
- **FLIP:** a trick to animate position changes: measure first and last position, then animate the difference with `transform`. View Transitions do this for you.
- **View Transition:** the browser takes a picture of the old page and the new page and animates between them. Shared elements keep a `view-transition-name`.
- **Shared element:** one thing (a car photo) that appears to travel from one screen to the next.
- **Spring:** an easing that overshoots a little and settles, like a physical object. Use rarely.
- **Scroll-driven animation:** progress of the animation is linked to scroll position instead of time.
- **Reduced motion:** the device setting `prefers-reduced-motion: reduce` for people who get dizzy or distracted by movement.
- **Optimistic update:** show the result before the server confirms, undo it if the server says no.
- **Productive vs expressive motion:** quiet and fast for work screens; longer and visible for brand moments.

## Appendix C: if something goes wrong

- **A section never reveals:** the `IntersectionObserver` target has its own `clip-path` or `opacity: 0` with zero visible area. Observe its container and style the child through `.is-in .child`.
- **Counters or prices flicker on every render:** the DOM is rebuilt. Create it once and change only `transform` or the NumberFlow `value`.
- **Hydration warning:** you read `Date.now()`, `sessionStorage` or `matchMedia` during render. Use an effect, or the inline head script. (`HoldCountdown` shows `--:--` until mounted for this reason.)
- **Dialog closes instantly while the enter animation works:** the exit needs `display` and `overlay` in the `transition` list with `allow-discrete`, and the browser must support it. Fallback is acceptable.
- **Scroll-driven animation does nothing in Firefox:** add `animation-duration: 1ms`. Wrap in `@supports (animation-timeline: scroll())`.
- **Transform animation breaks `position: sticky` or `fixed` children:** a transformed ancestor becomes their containing block. Animate a wrapper that does not contain them.
- **Shadows or focus rings are cut off:** an ancestor with `overflow: hidden` (for example the Collapsible). Put padding inside the clipped box.
- **View Transition flickers or the header jumps:** give the header its own `view-transition-name` and `default="none"`; do not name two elements the same on one page.
- **Back button does not animate:** expected. Browser history navigation skips the transition.
- **Animation runs on every route visit:** guard "first view" effects with `sessionStorage` through an effect, never during render.
- **Jank only on phones:** you are animating a layout property, a large blur, or too many layers. Check the Rendering tab (Paint flashing) and cut.
- **A loading indicator is invisible but the phone still runs hot:** the loop was hidden with `opacity: 0`, not stopped. Start the animation only under a state selector such as `[data-on="true"]`, and check `document.getAnimations()`.
- **A component vanishes when it plays its animation:** it got a class name that another component already styles (the lab's heart reused `pop`, the popover's class, and became invisible). Prefix animation classes with the component name.
- **Reduced motion shows a blank state:** the base style was the hidden state. The base style must be the final state (landing prompt 6.3).

## Appendix D: `.agents/rules/motion.md` (create in M1, exactly this)

```md
# Drivo motion rules (apply to every task that touches UI)

- Every animation has a UX job: orient, confirm, show status, connect, direct attention, or brand (landing and success only). Otherwise do not add it.
- Use tokens from app/motion.css and lib/motion/tokens.ts. No raw ms values or cubic-bezier in components.
- Animate only transform, opacity, clip-path, small filter blur, stroke-dashoffset, offset-distance. Exceptions: grid-template-rows collapse, sidebar grid-template-columns.
- Enter slower than exit (exit = 70%). Productive screens: 80-320 ms. Expressive moments only on landing and success.
- Progress, countdown and verification animations are driven by real state. Never fake a delay. The only timing guards are the spinner rules in G-05.
- No looping motion on auth and checkout pages. Anything that auto-runs longer than 5 s must stop.
- Respect reduced motion: base style = final state; check [data-motion="reduced"] and prefers-reduced-motion.
- Do not add an animation library without approval. The landing page loads none. Motion is allowed only in the (app) route group.
- Never use: AOS, Animate.css, ScrollMagic, Lottie, Rive, smooth-scroll libraries, background video.
- Give every new animation a catalogue ID (section 5 of docs/motion/drivo-animation-master-prompt.md), add it to /dev/motion, and cover it with a test.
- Announce status changes with role="status" or aria-live="polite". Never announce every second, never stream tokens into a live region.
```

## Appendix E: sources used

- Nielsen Norman Group, "Executing UX Animations: Duration and Motion Characteristics": https://www.nngroup.com/articles/animation-duration/
- web.dev, "Now in Baseline: animating entry effects": https://web.dev/blog/baseline-entry-animations
- Next.js docs, View Transitions guide: https://nextjs.org/docs/app/guides/view-transitions
- Motion docs, reduce bundle size: https://motion.dev/docs/react-reduce-bundle-size
- Lenis README (reduced motion default, limits): https://github.com/darkroomengineering/lenis
- Rive, "Rive as a Lottie alternative": https://rive.app/blog/rive-as-a-lottie-alternative
- GSAP licence: https://gsap.com/standard-license
- InfoQ, Firefox 159 scroll-driven animations (Dec 2026): https://www.infoq.com/news/2026/12/firefox-159-scroll-animations/
- WCAG 2.2: 2.2.2, 2.3.1, 2.3.3, 2.4.11, 4.1.3 (w3.org/TR/WCAG22)
- Package sizes: measured by me with esbuild on 15-16 Dec 2026 (Appendix A).
