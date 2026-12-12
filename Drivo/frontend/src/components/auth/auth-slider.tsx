'use client';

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
      <div className="min-h-[calc(100dvh-3.5rem)] w-full overflow-x-hidden bg-[#F8FAFC]">
        <div className="mx-auto flex min-h-[calc(100dvh-3.5rem)] w-full max-w-[1440px] flex-col-reverse overflow-x-hidden lg:flex-row">
          {/* Form Column (50% on desktop; below banner on <1024px) */}
          <section
            aria-label="Authentication form"
            className={cn(
              'flex w-full flex-1 items-center justify-center px-4 py-6 sm:px-8 lg:w-1/2 lg:flex-none lg:px-12 lg:py-10',
              'lg:transition-transform lg:duration-[600ms] lg:ease-in-out motion-reduce:lg:transition-none',
              slideOwner ? 'lg:translate-x-full' : 'lg:translate-x-0',
            )}
          >
            <div className="w-full max-w-[440px] space-y-5 [&>main]:min-h-0 [&>main]:max-w-none [&>main]:px-0 [&>main]:py-0">
              {!isSecurityView && (
                <RoleToggle value={mode} onChange={setMode} />
              )}
              {children}
            </div>
          </section>

          {/* Image Artwork Column (50% sticky on desktop; top banner on <1024px) */}
          <aside
            aria-label={activeCopy.badge}
            className={cn(
              'relative w-full overflow-hidden bg-[#101D35] text-[#F8FAFC]',
              'h-52 sm:h-64 lg:sticky lg:top-0 lg:h-[calc(100dvh-3.5rem)] lg:min-h-[560px] lg:w-1/2 lg:flex-none',
              'lg:transition-transform lg:duration-[600ms] lg:ease-in-out motion-reduce:lg:transition-none',
              slideOwner ? 'lg:-translate-x-full' : 'lg:translate-x-0',
            )}
          >
            {/* Preloaded Customer Artwork */}
            <Image
              src="/auth/customer.jpg"
              alt="Happy family riding in a Drivo teal SUV along a scenic coastal highway"
              fill
              priority
              sizes="(max-width: 1023px) 100vw, 50vw"
              className={cn(
                'object-cover object-[center_35%] transition-opacity duration-[600ms] ease-in-out motion-reduce:transition-none',
                !isSecurityView && mode === 'customer' ? 'opacity-100' : 'opacity-0',
              )}
            />

            {/* Preloaded Owner Artwork */}
            <Image
              src="/auth/owner.jpg"
              alt="Drivo rental fleet partner standing beside rental vehicles at a modern office"
              fill
              priority
              sizes="(max-width: 1023px) 100vw, 50vw"
              className={cn(
                'object-cover object-[center_20%] transition-opacity duration-[600ms] ease-in-out motion-reduce:transition-none',
                !isSecurityView && mode === 'owner' ? 'opacity-100' : 'opacity-0',
              )}
            />

            {/* Security Flows Artwork (forgot / reset / verify / accept-invite) */}
            {isSecurityView && (
              <Image
                src="/auth/security.jpg"
                alt="Drivo teal electric sedan with keyless shield protection outside a rental hub"
                fill
                priority
                sizes="(max-width: 1023px) 100vw, 50vw"
                className="object-cover object-center opacity-100"
              />
            )}

            {/* Bottom navy scrim keeps faces clear while guaranteeing crisp text contrast */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#101D35] via-[#101D35]/55 to-[#101D35]/10"
            />

            <div className="relative z-10 flex h-full flex-col justify-end p-5 sm:p-7 lg:p-10">
              <div className="max-w-md space-y-2 transition-opacity duration-300 ease-out motion-reduce:transition-none">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00C2B8]/40 bg-[#101D35]/80 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#00C2B8] backdrop-blur-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#00C2B8]" aria-hidden="true" />
                  {activeCopy.badge}
                </span>
                <h2 className="font-heading text-xl font-bold tracking-tight text-[#F8FAFC] sm:text-2xl lg:text-3xl">
                  {activeCopy.heading}
                </h2>
                <p className="text-xs leading-relaxed text-[#F8FAFC]/85 sm:text-sm lg:text-base">
                  {activeCopy.subtext}
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </AuthModeContext.Provider>
  );
}
