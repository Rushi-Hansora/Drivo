'use client';

import { AnimatePresence, motion } from 'framer-motion';
import Image from 'next/image';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
} from 'react';
import { RoleToggle } from '@/components/auth/role-toggle';
import { DRIVO_EASE } from '@/components/motion/motion-primitives';
import { cn } from '@/lib/utils';
import type { AuthPanelMode } from '@/types/auth';

interface AuthModeContextValue {
  mode: AuthPanelMode;
  setMode: (nextMode: AuthPanelMode) => void;
  buildAuthHref: (targetPath: string) => string;
  isSecurityView: boolean;
}

const AuthModeContext = createContext<AuthModeContextValue | null>(null);

const TOGGLE_ROUTES = new Set(['/login', '/signup', '/register']);

const PANEL_COPY: Record<
  AuthPanelMode | 'security',
  { heading: string; subtext: string; badge: string }
> = {
  customer: {
    badge: 'Customer Portal',
    heading: 'Your Journey, Your Ride.',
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

  const setMode = useCallback(
    (nextMode: AuthPanelMode) => {
      if (nextMode === mode) {
        return;
      }
      const nextParams = new URLSearchParams(searchParams.toString());
      nextParams.set('as', nextMode);
      const query = nextParams.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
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
    }),
    [buildAuthHref, isSecurityView, mode, setMode],
  );

  const slideOwner = !isSecurityView && mode === 'owner';
  const activeCopyKey: AuthPanelMode | 'security' = isSecurityView ? 'security' : mode;
  const activeCopy = PANEL_COPY[activeCopyKey];

  return (
    <AuthModeContext.Provider value={contextValue}>
      <div className="relative flex min-h-[calc(100dvh-3.5rem)] w-full items-center justify-center overflow-hidden bg-[#F8FAFC] px-3 py-4 sm:px-6 sm:py-6 lg:h-[calc(100dvh-3.5rem)] lg:py-5">
        {/* Live animated color shade backdrop built from Drivo's 4 brand colors */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <motion.div
            animate={{
              x: slideOwner ? [40, -60, 20] : [-40, 55, -20],
              y: [-20, 35, -10],
              scale: [1, 1.12, 0.96],
              opacity: slideOwner ? 0.34 : 0.42,
            }}
            transition={{
              duration: 16,
              repeat: Infinity,
              repeatType: 'mirror',
              ease: 'easeInOut',
            }}
            className="absolute -left-24 -top-28 h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(0,194,184,0.42)_0%,rgba(0,194,184,0)_72%)] blur-2xl"
          />

          <motion.div
            animate={{
              x: slideOwner ? [-50, 45, -15] : [45, -55, 25],
              y: [25, -35, 15],
              scale: [1.05, 0.95, 1.1],
              opacity: slideOwner ? 0.42 : 0.28,
            }}
            transition={{
              duration: 20,
              repeat: Infinity,
              repeatType: 'mirror',
              ease: 'easeInOut',
            }}
            className="absolute -bottom-28 -right-24 h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle,rgba(16,29,53,0.34)_0%,rgba(16,29,53,0)_72%)] blur-2xl"
          />

          <motion.div
            animate={{
              x: [-30, 30, -30],
              y: [15, -20, 15],
              opacity: [0.22, 0.34, 0.22],
            }}
            transition={{
              duration: 14,
              repeat: Infinity,
              repeatType: 'mirror',
              ease: 'easeInOut',
            }}
            className="absolute left-1/3 top-1/4 h-[340px] w-[340px] rounded-full bg-[radial-gradient(circle,rgba(100,116,139,0.24)_0%,rgba(0,194,184,0.14)_45%,rgba(248,250,252,0)_75%)] blur-2xl"
          />

          <motion.div
            animate={{
              backgroundColor: slideOwner
                ? 'rgba(16, 29, 53, 0.05)'
                : 'rgba(0, 194, 184, 0.04)',
            }}
            transition={{ duration: 0.65, ease: DRIVO_EASE }}
            className="absolute inset-0"
          />
        </div>

        {/* Centered compact split card box with rounded corners */}
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.36, ease: DRIVO_EASE }}
          className="relative z-10 w-full max-w-[940px] overflow-hidden rounded-[26px] border border-[#101D35]/10 bg-white/95 shadow-[0_24px_64px_-16px_rgba(16,29,53,0.20)] backdrop-blur-md lg:h-[min(640px,calc(100dvh-5.5rem))]"
        >
          <div className="flex flex-col-reverse overflow-hidden lg:h-full lg:flex-row">
            {/* Form Column (scrolls internally when content exceeds box height) */}
            <section
              aria-label="Authentication form"
              className={cn(
                'drivo-scroll w-full bg-white px-5 py-5 sm:px-7 sm:py-6 lg:h-full lg:w-1/2 lg:flex-none lg:overflow-y-auto lg:px-8 lg:py-7',
                'lg:transition-transform lg:duration-[600ms] lg:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:lg:transition-none',
                slideOwner ? 'lg:translate-x-full' : 'lg:translate-x-0',
              )}
            >
              <div className="mx-auto flex min-h-full w-full max-w-[390px] flex-col justify-center space-y-4">
                {!isSecurityView && <RoleToggle value={mode} onChange={setMode} />}
                <motion.div
                  key={pathname}
                  initial={{ opacity: 0, y: 12, x: slideOwner ? 14 : -14 }}
                  animate={{ opacity: 1, y: 0, x: 0 }}
                  transition={{ duration: 0.28, ease: DRIVO_EASE }}
                >
                  {children}
                </motion.div>
              </div>
            </section>

            {/* Artwork Column (inset rounded frame inside the split box) */}
            <aside
              aria-label={activeCopy.badge}
              className={cn(
                'w-full bg-white p-2.5 sm:p-3 lg:h-full lg:w-1/2 lg:flex-none',
                'lg:transition-transform lg:duration-[600ms] lg:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:lg:transition-none',
                slideOwner ? 'lg:-translate-x-full' : 'lg:translate-x-0',
              )}
            >
              <div className="relative h-44 w-full overflow-hidden rounded-[18px] bg-[#101D35] text-[#F8FAFC] sm:h-52 lg:h-full">
                {/* Preloaded Customer Artwork */}
                <Image
                  src="/auth/customer.jpg"
                  alt="Happy family riding in a Drivo teal SUV along a scenic coastal highway"
                  fill
                  priority
                  sizes="(max-width: 1023px) 100vw, 460px"
                  className={cn(
                    'object-cover object-[center_35%] transition-all duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    !isSecurityView && mode === 'customer'
                      ? 'scale-100 opacity-100'
                      : 'scale-105 opacity-0',
                  )}
                />

                {/* Preloaded Owner Artwork */}
                <Image
                  src="/auth/owner.jpg"
                  alt="Drivo rental fleet partner standing beside rental vehicles at a modern office"
                  fill
                  priority
                  sizes="(max-width: 1023px) 100vw, 460px"
                  className={cn(
                    'object-cover object-[center_20%] transition-all duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                    !isSecurityView && mode === 'owner'
                      ? 'scale-100 opacity-100'
                      : 'scale-105 opacity-0',
                  )}
                />

                {/* Security Flows Artwork (forgot / reset / verify / accept-invite) */}
                {isSecurityView && (
                  <Image
                    src="/auth/security.jpg"
                    alt="Drivo teal electric sedan with keyless shield protection outside a rental hub"
                    fill
                    priority
                    sizes="(max-width: 1023px) 100vw, 460px"
                    className="object-cover object-center opacity-100"
                  />
                )}

                {/* Bottom navy scrim keeps faces clear while guaranteeing crisp text contrast */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101D35] via-[#101D35]/45 to-[#101D35]/10"
                />

                <div className="relative z-10 flex h-full flex-col justify-end p-4 sm:p-5 lg:p-6">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeCopyKey}
                      initial={{ opacity: 0, x: slideOwner ? -16 : 16, y: 6 }}
                      animate={{ opacity: 1, x: 0, y: 0 }}
                      exit={{ opacity: 0, x: slideOwner ? 14 : -14, y: -4 }}
                      transition={{ duration: 0.32, ease: DRIVO_EASE }}
                      className="max-w-sm space-y-1.5"
                    >
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00C2B8]/40 bg-[#101D35]/85 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#00C2B8] backdrop-blur-sm">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#00C2B8]" aria-hidden="true" />
                        {activeCopy.badge}
                      </span>
                      <h2 className="font-heading text-lg font-bold tracking-tight text-[#F8FAFC] sm:text-xl lg:text-2xl">
                        {activeCopy.heading}
                      </h2>
                      <p className="text-xs leading-relaxed text-[#F8FAFC]/85 sm:text-[13px]">
                        {activeCopy.subtext}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </aside>
          </div>
        </motion.div>
      </div>
    </AuthModeContext.Provider>
  );
}
