# Drivo Motion & Auth 3D Tooling Log

| Package | Version | License | Measured / Target Size (gzip) | Usage & Rationale |
|---|---|---|---|---|
| `gsap` | `3.15.1` | Standard "no charge" GSAP license (`https://gsap.com/standard-license`) | ~27.7 KB core (lazy chunk on `(auth)` + `/dev/motion`) | Drives `quickTo` 4° pointer tilt (`A-13`), 4-layer depth parallax (`A-14`), one-time idle scene settle (`A-17`), and 520 ms `rotateY` role turn (`A-15`) via `gsap.matchMedia()`. Chosen over adding `vanilla-tilt` or Three.js/R3F to keep auth JS <= 40 KB gzip and zero WebGL overhead. |
| `@gsap/react` | `2.1.2` | GSAP standard license (`https://gsap.com/standard-license`) | ~0.4 KB | Provides strict React 19 lifecycle cleanup (`gsap.context()`) and `ScrollTrigger` hooks across `(public)` landing routes and `/dev/motion`. |

## Disallowed / Excluded on Auth Routes
- **Three.js / React Three Fiber / Spline / Lottie / Rive:** Not installed on `(auth)`; zero WebGL or WASM runtime overhead while users type credentials.
- **`motion` (`LazyMotion`):** Removed from `src/app/(auth)/layout.tsx` and all `src/components/auth/*` files so `(auth)` loads only token-driven CSS + lazy-loaded GSAP core (`1 engine per route group`).
- **`lenis`:** Strictly scoped to `(public)/` showcase routes and never mounted on `(auth)` or portals.
- **`gsap/Flip`:** Omitted in favor of GSAP `rotationY` midpoint turn + CSS `translate-x` split slide (`A-15`), keeping the compiled async GSAP chunk below the 40 KB gzip budget.
