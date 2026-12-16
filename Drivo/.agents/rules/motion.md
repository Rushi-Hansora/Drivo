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
