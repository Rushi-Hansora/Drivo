'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  type ReactNode,
  type RefObject,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Auth3DPanel, type PanelCopy } from '@/components/auth/auth-3d-panel';
import { RoleToggle } from '@/components/auth/role-toggle';
import { BRAND } from '@/lib/brand';
import { runAuthRoleTurn } from '@/lib/motion/auth-gsap';
import { cn } from '@/lib/utils';
import type { AuthPanelMode } from '@/types/auth';

interface AuthModeContextValue {
  mode: AuthPanelMode;
  setMode: (nextMode: AuthPanelMode) => void;
  buildAuthHref: (targetPath: string) => string;
  isSecurityView: boolean;
  roleSwitchSeq: number;
  headingRef: RefObject<HTMLHeadingElement | null>;
  cancelRoleTurn: () => void;
}

const AuthModeContext = createContext<AuthModeContextValue | null>(null);

const TOGGLE_ROUTES = new Set(['/login', '/signup', '/register']);

const PANEL_COPY: Record<AuthPanelMode | 'security', PanelCopy> = {
  customer: {
    badge: 'Customer Portal',
    heading: BRAND.tagline,
    subtext: 'Find and rent the right car for every trip.',
  },
  owner: {
    badge: 'Fleet Owner Portal',
    heading: 'Grow your rental business.',
    subtext: 'Manage your vehicles and bookings in one place.',
  },
  security: {
    badge: 'Account Security',
    heading: 'Protected at every mile.',
    subtext: 'Verify your identity and keep your Drivo account secure.',
  },
};

export function useAuthMode(): AuthModeContextValue {
  const ctx = useContext(AuthModeContext);
  if (!ctx) {
    return {
      mode: 'customer',
      setMode: () => {},
      buildAuthHref: (targetPath) => targetPath,
      isSecurityView: false,
      roleSwitchSeq: 0,
      headingRef: { current: null },
      cancelRoleTurn: () => {},
    };
  }
  return ctx;
}

interface AuthSliderProps {
  children: ReactNode;
}

export function AuthSlider({ children }: AuthSliderProps) {
  const pathname = usePathname() || '/login';
  const router = useRouter();
  const searchParams = useSearchParams();

  const isSecurityView = !TOGGLE_ROUTES.has(pathname);
  const rawAs = searchParams.get('as');
  const mode: AuthPanelMode = rawAs === 'owner' ? 'owner' : 'customer';

  const [visualMode, setVisualMode] = useState<AuthPanelMode>(mode);
  const [roleSwitchSeq, setRoleSwitchSeq] = useState(0);

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const panelCardRef = useRef<HTMLDivElement | null>(null);
  const cancelTurnRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!cancelTurnRef.current) {
      setVisualMode(mode);
    }
  }, [mode]);

  useEffect(() => {
    return () => {
      cancelTurnRef.current?.();
      cancelTurnRef.current = null;
    };
  }, []);

  const cancelRoleTurn = useCallback(() => {
    if (cancelTurnRef.current) {
      cancelTurnRef.current();
      cancelTurnRef.current = null;
    }
    setVisualMode(mode);
  }, [mode]);

  const setMode = useCallback(
    (nextMode: AuthPanelMode) => {
      if (nextMode === mode) {
        return;
      }

      cancelTurnRef.current?.();
      cancelTurnRef.current = null;

      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.set('as', nextMode);
      const query = nextParams.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });

      setRoleSwitchSeq((seq) => seq + 1);

      void runAuthRoleTurn({
        target: panelCardRef.current,
        onMidpoint: () => setVisualMode(nextMode),
        onComplete: () => {
          cancelTurnRef.current = null;
          window.requestAnimationFrame(() => {
            headingRef.current?.focus({ preventScroll: true });
          });
        },
      }).then((cancelFn) => {
        cancelTurnRef.current = cancelFn;
      });
    },
    [mode, pathname, router, searchParams],
  );

  const buildAuthHref = useCallback(
    (targetPath: string) => {
      const nextParams = new URLSearchParams();
      nextParams.set('as', mode);
      const nextParam = searchParams.get('next');
      if (nextParam) {
        nextParams.set('next', nextParam);
      }
      return `${targetPath}?${nextParams.toString()}`;
    },
    [mode, searchParams],
  );

  const contextValue = useMemo<AuthModeContextValue>(
    () => ({
      mode,
      setMode,
      buildAuthHref,
      isSecurityView,
      roleSwitchSeq,
      headingRef,
      cancelRoleTurn,
    }),
    [buildAuthHref, cancelRoleTurn, isSecurityView, mode, roleSwitchSeq, setMode],
  );

  const slideOwner = !isSecurityView && mode === 'owner';
  const activeCopyKey: AuthPanelMode | 'security' = isSecurityView ? 'security' : visualMode;
  const activeCopy = PANEL_COPY[activeCopyKey];
  const toggleFlowLabel = pathname.startsWith('/signup') ? 'registration' : 'sign in';

  return (
    <AuthModeContext.Provider value={contextValue}>
      <div className="relative flex min-h-[calc(100dvh-4.25rem)] w-full items-center justify-center bg-[#F8FAFC] px-3 py-5 sm:px-6 sm:py-8">
        {/* Flat slate/navy ambient backdrop accents inside clipped non-scrolling wrapper */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div
            className={cn(
              'absolute -left-24 -top-28 h-[380px] w-[380px] rounded-full bg-[#00C2B8]/12 transition-transform duration-[520ms] ease-[var(--ease-out)] motion-reduce:transition-none',
              slideOwner ? 'translate-x-6 translate-y-4 scale-105' : '-translate-x-4 -translate-y-2',
            )}
          />
          <div
            className={cn(
              'absolute -bottom-28 -right-24 h-[420px] w-[420px] rounded-full bg-[#101D35]/8 transition-transform duration-[520ms] ease-[var(--ease-out)] motion-reduce:transition-none',
              slideOwner ? '-translate-x-6 -translate-y-4' : 'translate-x-4 translate-y-2',
            )}
          />
        </div>

        {/* Centered split card: grows with content so outer page scrolls on short screens */}
        <div className="relative z-10 w-full max-w-[940px] overflow-hidden rounded-[26px] border border-[#101D35]/10 bg-white shadow-[0_24px_64px_-16px_rgba(16,29,53,0.18)]">
          <div className="flex flex-col-reverse lg:flex-row">
            {/* Form Column — immediately visible & interactive at opacity: 1 */}
            <section
              aria-label="Authentication form"
              className={cn(
                'w-full bg-white px-5 py-6 sm:px-8 sm:py-7 lg:w-1/2 lg:flex-none lg:px-9 lg:py-8',
                'lg:transition-transform lg:duration-[520ms] lg:ease-[var(--ease-out)] motion-reduce:lg:transition-none',
                slideOwner ? 'lg:translate-x-full' : 'lg:translate-x-0',
              )}
            >
              <div className="mx-auto flex h-full w-full max-w-[390px] flex-col justify-center space-y-4">
                {!isSecurityView && (
                  <RoleToggle value={mode} onChange={setMode} flowLabel={toggleFlowLabel} />
                )}
                <div
                  key={`${pathname}-${mode}`}
                  className={slideOwner ? 'drivo-auth-step-forward' : 'drivo-auth-step-back'}
                >
                  {children}
                </div>
              </div>
            </section>

            {/* 3D Decorative Illustration Column */}
            <aside
              aria-label={activeCopy.badge}
              className={cn(
                'w-full bg-white p-2.5 sm:p-3 lg:w-1/2 lg:flex-none',
                'lg:transition-transform lg:duration-[520ms] lg:ease-[var(--ease-out)] motion-reduce:lg:transition-none',
                slideOwner ? 'lg:-translate-x-full' : 'lg:translate-x-0',
              )}
            >
              <Auth3DPanel
                visualMode={visualMode}
                isSecurityView={isSecurityView}
                activeCopy={activeCopy}
                panelCardRef={panelCardRef}
              />
            </aside>
          </div>
        </div>
      </div>
    </AuthModeContext.Provider>
  );
}
