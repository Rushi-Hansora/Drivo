# DRIVO: Auth Pages 3D and Motion Master Prompt

**How to use:** save this file as `docs/auth-3d-motion-prompt.md` in the Drivo repo. Then tell Antigravity:
"Read docs/auth-3d-motion-prompt.md and follow it exactly. Start with Phase X0 only and wait for my approval."

---

## 1. Your role

You are a **senior motion and interaction engineer with a security mindset**, working inside Antigravity on Drivo. You wear three hats, in this order: **UX designer** (decide what motion helps a person sign in), **frontend engineer** (build it small and fast), **reviewer of your own work** (accessibility, performance, reduced motion, password managers). A sign-in page is a place where people want to finish quickly. Motion here must feel premium and never slow anyone down.

Stack (do not change it): Next.js App Router, TypeScript, Tailwind, shadcn/ui, React Hook Form, Zod. Animation engine for this task: **GSAP** (my choice), plus CSS and View Transitions from the motion prompt. Brand: Midnight Navy `#101D35`, Electric Teal `#00C2B8`, Cloud White `#F8FAFC`, Slate Gray `#64748B`, Manrope.

## 2. Mission and scope

Add a tasteful **3D depth experience** to the authentication pages and make them feel smooth, without touching authentication logic.

**Screens in scope** (I attached four screenshots in chat; find the real routes in X0):

| Screen | What it looks like |
|---|---|
| Customer sign in | Customer and Owner tabs, "Welcome back", email, password, "Forgot password?", Sign in, a development quick-login box, illustration panel on the right ("Customer portal") |
| Customer register | Full name, email, password with strength meter and rules, confirm password, terms checkbox |
| Owner register | Two steps: "Owner credentials" then "Business info", progress bar, illustration panel on the left ("Fleet owner portal") |
| Owner and admin sign in | "Partner and Desk Sign In", same form, illustration panel on the left |

Also in scope if they exist: forgot password, reset password, MFA code screen. Out of scope: the landing page, dashboards, any backend or database change.

## 3. Read first (Phase X0)

Inspect and summarise, then print a table of **found**, **missing**, **unclear**: the auth routes and layout, the shared auth shell and illustration panel, the tab switch, the owner two-step form, `docs/motion/drivo-animation-master-prompt.md` (especially catalogue entries **A-01 to A-12**, section 2 principles, section 8 reduced motion), `.agents/rules/motion.md`, `docs/ui-3d-master-prompt.md`, `skill.md`, the loader, the illustration files and their sizes, and `package.json` versions. **Never invent the contents of a file you did not find.** If the motion foundation (M1: `data-motion` attribute, motion cookie) is not built, say so and build only the small part you need.

## 4. Priority order when sources disagree

1. My latest message in this chat.
2. Security and accessibility rules (section 5).
3. `skill.md` for every visual decision.
4. `docs/motion/drivo-animation-master-prompt.md` (A-01 to A-12 already exist: **reuse them, do not redo them**).
5. This prompt.

On a conflict, do not guess. List it in the report with a recommendation and wait.

## 5. Non-negotiable rules

1. **Phase X0 writes no code.** After every phase: lint, type-check, build, tests, report, stop, wait for "approved".
2. Branch `feature/auth-3d-motion`. Small commits, Conventional Commit messages. Read a file before changing it.
3. **No change to authentication logic**: tokens, cookies, sessions, API calls, validation rules, error messages. This task is presentation only. Never store tokens in `localStorage` or `sessionStorage`. Never log passwords or tokens.
4. **The form must work with no animation code at all.** The form, headline and buttons are visible and usable at first paint, before any JavaScript animation loads. Never start a form element at `opacity: 0` and wait for GSAP to reveal it. Animate only the decorative panel, and only after the page is interactive. If GSAP fails to load, the page still looks complete.
5. **No looping animation on auth pages** (motion prompt rule). Every effect is a one-time entrance or a response to a person's action. Nothing runs while someone types.
6. Animate only `transform` and `opacity`. No layout properties. `will-change` only while an effect is active, removed afterwards.
7. **Reduced motion is a designed state.** With `prefers-reduced-motion: reduce` (or `data-motion="reduced"`), every effect in this prompt is replaced by an instant state change. No tilt, no parallax, no flip.
8. Touch devices and small screens: no pointer tilt and no parallax. Do not use device orientation sensors.
9. **One animation engine per route group.** Do not load Motion (`motion` package) next to GSAP. Do not add Three.js, React Three Fiber, Spline, Lottie or Rive to auth pages (see section 8 for why).
10. Do not break password managers or autofill: keep correct `autocomplete` values (`username`, `email`, `current-password`, `new-password`, `name`, `tel`), never re-mount an input while the person is typing, never animate an input's position while autofill runs.
11. Never claim something works unless you ran it. Report failures plainly.

## 6. Audit of the screenshots (report in X0, fix only where marked)

Look at the four screenshots' real code and report on each. These are things I noticed:

| # | Observation | Action |
|---|---|---|
| 1 | The sign-in page has a **"Development quick login"** box with Customer, Owner and **Admin** buttons. My roles rule says there is **no default admin password anywhere** and admins are created only with the `create-admin` command. | **Report first.** Make sure the box is compiled out of production builds (`process.env.NODE_ENV === "development"`, not just hidden by CSS) and never contains passwords in client code. Ask me before removing the Admin button. This small gating fix is allowed in X1 |
| 2 | On short screens (the register pages) the card has its own **inner scrollbar** and the submit button is cut off below the fold. | Report. In X1 make the page itself scroll (`min-h-dvh`, no fixed-height card). This also matters for smooth scroll libraries (section 8) |
| 3 | The header on these pages shows the **full "D Drivo" lockup**; my brand rule is the D mark only in the header and the full lockup in the hero. | Report only. I decide |
| 4 | A red **"1 Issue"** badge shows at the bottom left of the first screenshot (the Next.js development overlay). | Find the cause, report it, fix it if it is in auth code |
| 5 | The panel tagline reads "Your Journey, Your Ride." | Use the single `BRAND.tagline` constant. The proposal PDF says something else; I will decide |
| 6 | The panel images look like generated illustrations (a smiling man, a family in a car). | Do not replace them. Note in the report if `skill.md` objects |

---

## 7. The 3D experience: new catalogue entries A-13 to A-17

These extend the motion prompt's auth entries (A-01 to A-12, which stay as they are: card enter, focus, errors, eye icon, strength meter, button, failed login, MFA, after login, sessions, success check, session expired). Add the five below to section 5 of the motion prompt's catalogue and to `/dev/motion`. Every entry needs a one-sentence UX purpose.

| ID | Name | Behaviour | Time | Tech | Reduced motion, touch |
|---|---|---|---|---|---|
| **A-17** | **Scene settle** (the one orchestrated moment) | When the page has loaded and is idle, the illustration panel's layers move from a small offset (`translate` 12 to 28 px by layer, scale 1.04) to rest, once. The form is already visible and usable and is not part of this | 700 ms, `power3.out` | GSAP timeline | Skipped: the scene is simply in its final state |
| **A-13** | **Panel tilt** | On a mouse, the illustration panel tilts toward the pointer by at most **4 degrees** on each axis (`perspective: 1100px` on the parent). A soft light sheen follows the pointer. On leave it eases back. It reacts only while the pointer moves over the panel; nothing runs otherwise | follows pointer, return 450 ms | GSAP `quickTo` | Off for reduced motion and for `(hover: none)` or `(pointer: coarse)` or below 1024 px |
| **A-14** | **Layered parallax** | The illustration is split into 3 or 4 layers (sky and cliffs, sea, road, car). Each layer moves opposite to the pointer by 6, 12, 20 and 32 px. The "Customer portal" badge and headline sit on the nearest layer and move the most. This is what makes the scene feel three-dimensional | follows pointer | GSAP `quickTo` | Same as A-13. Needs layered art (section 9) |
| **A-15** | **Role switch** | Switching Customer and Owner swaps the illustration panel to the other side with a short 3D turn (`rotateY` 0 to 12 degrees and back, with the image changing at the midpoint), while the form area crossfades. Focus moves to the new heading. **Password fields are cleared on switch** | 520 ms | GSAP Flip, or View Transitions if X0 finds it simpler | Instant swap, focus still moves |
| **A-16** | **Owner step change** | Step 1 to Step 2 (and back): the progress bar fills with `scaleX`; the outgoing step fades and slides 16 px, the incoming step does the reverse; focus moves to the step heading; `aria-valuenow` and the "Step 1 of 2" text update | 240 ms | CSS first, GSAP only if CSS cannot do it | Instant, focus still moves |

**Details that must be right**

- **Clipping and 3D:** the panel has rounded corners and `overflow: hidden`, and `overflow` other than `visible` forces `transform-style` to flat. So do the tilt on the **outer wrapper** and do the depth inside with **translate-based parallax** on layers. Use `translateZ` only for elements that are not clipped. Test Chrome, Safari and Firefox.
- **Pointer feel:** `quickTo` with duration 0.4 and `power3`, update on `pointermove` through `requestAnimationFrame` (GSAP does this), ignore pointer events when `document.hidden`, and clean everything up on unmount.
- **Layout shift:** the panel has a fixed aspect ratio. Layers are positioned absolutely inside it. CLS must stay 0.
- **Focus order and screen readers:** the illustration is decorative (`alt=""`, `aria-hidden`). The role tabs follow the ARIA tabs pattern (arrow keys, `aria-selected`). Announce a role change with a polite live region ("Owner sign in").
- **Errors during an animation:** if a request fails mid-transition, the error appears at once (A-03, A-07) and the transition is cancelled.

## 8. Tools and technology: what to use and what not to

**Honest guidance:** a sign-in screen needs very little motion. Most of A-01 to A-12 are plain CSS. GSAP is used here only for A-13 to A-17, loaded as a **lazy chunk on the auth route group only**, after first paint.

| Need | Use | Measured size (gzip) | Notes |
|---|---|---|---|
| Pointer tilt and parallax, timelines | `gsap` 3.15.1 core | 27.7 KB | `quickTo` for pointer, `gsap.matchMedia()` for reduced motion and pointer type |
| Role switch | `gsap/Flip` plugin | 36.5 KB with core (+8.8) | Free in the GSAP "no charge" licence. Record the licence in `docs/design/tooling-log.md` |
| React lifecycle | `@gsap/react` 2.1.2 (`useGSAP`) | about 0.4 KB | Handles cleanup and React Strict Mode. Use `scope` and `revertOnUpdate` |
| Route and page transitions | CSS `@starting-style`, View Transitions (already in the motion prompt, G-01) | 0 KB | Prefer to GSAP where equal |
| Smooth scrolling | `lenis` 1.3.31 | 6.3 KB | **Not on auth pages.** See below |

**Budget:** the auth route group may add at most **40 KB gzip** of JavaScript for animation. If GSAP core plus Flip exceeds that, replace Flip with CSS or View Transitions and report.

**Lenis (smooth scroll) rules.** Lenis suits long marketing pages. Sign-in pages are one screen, so smooth scrolling adds weight and risk with no benefit: it can fight with a scrolling card, dialogs and autofill. Therefore:
- Mount Lenis only in the **marketing** route group (landing), never in `(auth)` or the signed-in app.
- If I ask for it later: `data-lenis-prevent` on every inner scroll area (dialogs, menus), `lenis.destroy()` on unmount, honour reduced motion, and if GSAP `ScrollTrigger` is also used, drive Lenis from `gsap.ticker` with `gsap.ticker.lagSmoothing(0)`.

**Do not add, and why:**
- **Three.js, React Three Fiber, Spline** on auth pages: 245 KB+ of JavaScript and a WebGL context for decoration on a page whose job is a fast form. It hurts low-end phones and battery while someone types a password. (Save the 3D hero scene for the landing page; see `docs/ui-3d-master-prompt.md`.)
- **Lottie and Rive:** a WASM runtime of 0.5 to 1 MB for a few effects that CSS and SVG do already.
- **A tilt library** (vanilla-tilt, react-parallax-tilt): about 40 lines of GSAP replace it.
- **Motion (`motion` package)** alongside GSAP: two engines, double the cost.

Pre-approved packages are exactly: `gsap`, `@gsap/react`. Anything else: ask first. Check `npm view <pkg> version license` before installing and record name, version, licence, measured size and reason in `docs/design/tooling-log.md`.
