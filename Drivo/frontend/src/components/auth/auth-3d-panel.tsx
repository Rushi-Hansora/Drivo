'use client';

import Image from 'next/image';
import { type PointerEvent as ReactPointerEvent, type RefObject, useEffect, useRef } from 'react';
import { type GsapModule, isAuthTiltDisabled, loadAuthGsap } from '@/lib/motion/auth-gsap';
import { isReducedMotionActive } from '@/lib/motion/motion-pref';
import { cn } from '@/lib/utils';
import type { AuthPanelMode } from '@/types/auth';

export interface PanelCopy {
  badge: string;
  heading: string;
  subtext: string;
}

interface Auth3DPanelProps {
  visualMode: AuthPanelMode;
  isSecurityView: boolean;
  activeCopy: PanelCopy;
  panelCardRef: RefObject<HTMLDivElement | null>;
}

interface QuickControls {
  rotX: (v: number) => void;
  rotY: (v: number) => void;
  l1x: (v: number) => void;
  l1y: (v: number) => void;
  l2x: (v: number) => void;
  l2y: (v: number) => void;
  l3x: (v: number) => void;
  l3y: (v: number) => void;
  l4x: (v: number) => void;
  l4y: (v: number) => void;
  sheenX: (v: number) => void;
  sheenY: (v: number) => void;
  sheenOp: (v: number) => void;
}

/**
 * Auth Illustration 3D Stage (GSAP lazy-loaded after first paint):
 * - A-17: One-time 700 ms idle scene settle across layers (12-28 px offsets, scale 1.04)
 * - A-13: Max 4 deg outer wrapper perspective tilt + pointer-following light sheen
 * - A-14: 4-layer opposite-direction translate parallax (6, 12, 20, 32 px) inside overflow:hidden
 */
export function Auth3DPanel({
  visualMode,
  isSecurityView,
  activeCopy,
  panelCardRef,
}: Auth3DPanelProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const layer1Ref = useRef<HTMLDivElement>(null);
  const layer2Ref = useRef<HTMLDivElement>(null);
  const layer3Ref = useRef<HTMLDivElement>(null);
  const layer4Ref = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<QuickControls | null>(null);
  const interactiveEnabledRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let mm: ReturnType<GsapModule['matchMedia']> | null = null;
    let gsapInstance: GsapModule | null = null;

    const resetAtRest = () => {
      const stage = stageRef.current;
      const layers = [layer1Ref.current, layer2Ref.current, layer3Ref.current, layer4Ref.current];
      const sheen = sheenRef.current;

      if (gsapInstance && stage) {
        gsapInstance.to(stage, {
          rotationX: 0,
          rotationY: 0,
          duration: 0.45,
          ease: 'power3.out',
          onComplete: () => {
            stage.style.willChange = 'auto';
          },
        });
        layers.forEach((el) => {
          if (el) {
            gsapInstance?.to(el, {
              x: 0,
              y: 0,
              duration: 0.45,
              ease: 'power3.out',
              onComplete: () => {
                el.style.willChange = 'auto';
              },
            });
          }
        });
        if (sheen) {
          gsapInstance.to(sheen, { opacity: 0, duration: 0.35, ease: 'power2.out' });
        }
      } else {
        if (stage) {
          stage.style.transform = '';
          stage.style.willChange = 'auto';
        }
        layers.forEach((el) => {
          if (el) {
            el.style.transform = '';
            el.style.willChange = 'auto';
          }
        });
        if (sheen) {
          sheen.style.opacity = '0';
        }
      }
    };

    const setupMotion = async () => {
      const g = await loadAuthGsap();
      if (cancelled) {
        return;
      }
      gsapInstance = g;

      const stage = stageRef.current;
      const l1 = layer1Ref.current;
      const l2 = layer2Ref.current;
      const l3 = layer3Ref.current;
      const l4 = layer4Ref.current;
      const sheen = sheenRef.current;
      if (!stage || !l1 || !l2 || !l3 || !l4 || !sheen) {
        return;
      }

      const localMm = g.matchMedia();
      mm = localMm;
      localMm.add(
        {
          desktopInteractive:
            '(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
        },
        (context) => {
          const reduced = isReducedMotionActive();
          if (reduced || !context.conditions?.desktopInteractive) {
            interactiveEnabledRef.current = false;
            controlsRef.current = null;
            g.set([stage, l1, l2, l3, l4], { clearProps: 'transform,willChange' });
            g.set(sheen, { opacity: 0 });
            return undefined;
          }

          interactiveEnabledRef.current = true;

          // A-17: One-time scene settle after idle (form remains fully visible & interactive)
          const settleTargets = [
            { el: l1, y: 12 },
            { el: l2, y: 18 },
            { el: l3, y: 22 },
            { el: l4, y: 28 },
          ];
          settleTargets.forEach(({ el }) => {
            el.style.willChange = 'transform';
          });

          const settleTl = g.timeline({
            delay: 0.04,
            onComplete: () => {
              settleTargets.forEach(({ el }) => {
                el.style.willChange = 'auto';
              });
            },
          });

          settleTargets.forEach(({ el, y }) => {
            settleTl.fromTo(
              el,
              { y, scale: 1.04 },
              { y: 0, scale: 1, duration: 0.7, ease: 'power3.out' },
              0,
            );
          });

          // A-13 & A-14: QuickTo controllers for 4deg tilt + 6/12/20/32px parallax
          controlsRef.current = {
            rotX: g.quickTo(stage, 'rotationX', { duration: 0.4, ease: 'power3' }),
            rotY: g.quickTo(stage, 'rotationY', { duration: 0.4, ease: 'power3' }),
            l1x: g.quickTo(l1, 'x', { duration: 0.4, ease: 'power3' }),
            l1y: g.quickTo(l1, 'y', { duration: 0.4, ease: 'power3' }),
            l2x: g.quickTo(l2, 'x', { duration: 0.4, ease: 'power3' }),
            l2y: g.quickTo(l2, 'y', { duration: 0.4, ease: 'power3' }),
            l3x: g.quickTo(l3, 'x', { duration: 0.4, ease: 'power3' }),
            l3y: g.quickTo(l3, 'y', { duration: 0.4, ease: 'power3' }),
            l4x: g.quickTo(l4, 'x', { duration: 0.4, ease: 'power3' }),
            l4y: g.quickTo(l4, 'y', { duration: 0.4, ease: 'power3' }),
            sheenX: g.quickTo(sheen, 'x', { duration: 0.4, ease: 'power3' }),
            sheenY: g.quickTo(sheen, 'y', { duration: 0.4, ease: 'power3' }),
            sheenOp: g.quickTo(sheen, 'opacity', { duration: 0.25, ease: 'power2.out' }),
          };

          return () => {
            interactiveEnabledRef.current = false;
            controlsRef.current = null;
            settleTl.kill();
          };
        },
      );
    };

    const onPrefChange = () => {
      if (isReducedMotionActive()) {
        interactiveEnabledRef.current = false;
        controlsRef.current = null;
        resetAtRest();
      } else {
        mm?.revert();
        void setupMotion();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        resetAtRest();
      }
    };

    const rafId = window.requestAnimationFrame(() => {
      void setupMotion();
    });
    window.addEventListener('drivo:motion-pref', onPrefChange);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('drivo:motion-pref', onPrefChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      mm?.revert();
    };
  }, []);

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!interactiveEnabledRef.current || !controlsRef.current || isAuthTiltDisabled()) {
      return;
    }
    const stage = stageRef.current;
    if (!stage) {
      return;
    }
    const rect = stage.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return;
    }

    const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
    const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));

    stage.style.willChange = 'transform';
    [layer1Ref.current, layer2Ref.current, layer3Ref.current, layer4Ref.current].forEach((el) => {
      if (el) el.style.willChange = 'transform';
    });

    const c = controlsRef.current;
    // A-13: max 4 deg tilt toward pointer
    c.rotY(nx * 4);
    c.rotX(-ny * 4);
    c.sheenX(nx * (rect.width * 0.35));
    c.sheenY(ny * (rect.height * 0.35));
    c.sheenOp(0.28);

    // A-14: opposite-direction parallax (6, 12, 20, 32 px)
    c.l1x(-nx * 6);
    c.l1y(-ny * 4);
    c.l2x(-nx * 12);
    c.l2y(-ny * 8);
    c.l3x(-nx * 20);
    c.l3y(-ny * 14);
    c.l4x(-nx * 32);
    c.l4y(-ny * 20);
  };

  const handlePointerLeave = () => {
    const c = controlsRef.current;
    if (!c) {
      return;
    }
    c.rotX(0);
    c.rotY(0);
    c.l1x(0);
    c.l1y(0);
    c.l2x(0);
    c.l2y(0);
    c.l3x(0);
    c.l3y(0);
    c.l4x(0);
    c.l4y(0);
    c.sheenOp(0);
    window.setTimeout(() => {
      if (stageRef.current) {
        stageRef.current.style.willChange = 'auto';
      }
      [layer1Ref.current, layer2Ref.current, layer3Ref.current, layer4Ref.current].forEach((el) => {
        if (el) el.style.willChange = 'auto';
      });
    }, 460);
  };

  return (
    <div
      ref={panelCardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="drivo-auth-tilt-perspective h-full w-full"
    >
      <div
        ref={stageRef}
        data-auth-3d-stage="true"
        className="relative h-52 w-full overflow-hidden rounded-[18px] bg-[#101D35] text-[#F8FAFC] sm:h-60 lg:h-full lg:min-h-[540px]"
      >
        {/* Layer 1 (6 px depth): Atmospheric sky / architectural skyline silhouette */}
        <div
          ref={layer1Ref}
          data-auth-layer="1"
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 z-0"
        >
          <svg
            viewBox="0 0 480 600"
            preserveAspectRatio="none"
            className="h-full w-full opacity-40"
          >
            <path
              d="M0 390 Q120 330 240 365 T480 340 L480 600 L0 600 Z"
              fill="#0A1224"
            />
            <circle cx="385" cy="95" r="76" fill="#00C2B8" fillOpacity="0.16" />
          </svg>
        </div>

        {/* Layer 2 (12 px depth): Base artwork preloaded smoothly (oversized 6% for safe travel) */}
        <div
          ref={layer2Ref}
          data-auth-layer="2"
          aria-hidden="true"
          className="pointer-events-none absolute -inset-5 z-10 scale-[1.06]"
        >
          <Image
            src="/auth/customer.jpg"
            alt=""
            fill
            priority
            sizes="(max-width: 1023px) 100vw, 480px"
            className={cn(
              'object-cover object-[center_35%] transition-opacity duration-300 ease-[var(--ease-out)] motion-reduce:transition-none',
              !isSecurityView && visualMode === 'customer' ? 'opacity-100' : 'opacity-0',
            )}
          />
          <Image
            src="/auth/owner.jpg"
            alt=""
            fill
            priority
            sizes="(max-width: 1023px) 100vw, 480px"
            className={cn(
              'object-cover object-[center_20%] transition-opacity duration-300 ease-[var(--ease-out)] motion-reduce:transition-none',
              !isSecurityView && visualMode === 'owner' ? 'opacity-100' : 'opacity-0',
            )}
          />
          {isSecurityView && (
            <Image
              src="/auth/security.jpg"
              alt=""
              fill
              priority
              sizes="(max-width: 1023px) 100vw, 480px"
              className="object-cover object-center opacity-100"
            />
          )}
        </div>

        {/* Layer 3 (20 px depth): Drivo route lines overlay + pointer-following light sheen */}
        <div
          ref={layer3Ref}
          data-auth-layer="3"
          aria-hidden="true"
          className="pointer-events-none absolute -inset-6 z-20"
        >
          <svg
            viewBox="0 0 480 600"
            preserveAspectRatio="none"
            className="h-full w-full opacity-55"
          >
            <path
              d="M-20 490 C120 450, 210 535, 340 470 C410 435, 460 450, 510 420"
              fill="none"
              stroke="#00C2B8"
              strokeWidth="2.5"
              strokeDasharray="6 8"
            />
            <circle cx="340" cy="470" r="5" fill="#00C2B8" />
          </svg>
          <div
            ref={sheenRef}
            className="absolute left-1/2 top-1/2 h-[360px] w-[360px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(248,250,252,0.45)_0%,rgba(0,194,184,0.18)_38%,rgba(248,250,252,0)_72%)] opacity-0 mix-blend-screen"
          />
        </div>

        {/* Navy scrim for accessible foreground contrast */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-[#101D35] via-[#101D35]/48 to-[#101D35]/12"
        />

        {/* Layer 4 (32 px depth, nearest layer): Portal badge & headline */}
        <div
          ref={layer4Ref}
          data-auth-layer="4"
          className="relative z-30 flex h-full flex-col justify-end p-4 sm:p-5 lg:p-7"
        >
          <div className="max-w-sm space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00C2B8]/45 bg-[#101D35]/90 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#00C2B8]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00C2B8]" aria-hidden="true" />
              {activeCopy.badge}
            </span>
            <h2 className="font-heading text-lg font-bold tracking-tight text-[#F8FAFC] sm:text-xl lg:text-2xl">
              {activeCopy.heading}
            </h2>
            <p className="text-xs leading-relaxed text-[#F8FAFC]/85 sm:text-[13px]">
              {activeCopy.subtext}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
