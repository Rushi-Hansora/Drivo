'use client';

import { Bell, Building2, LogOut, Shield, ShieldCheck, UserCheck } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { DrivoMark } from '@/components/brand/DrivoMark';
import { Button } from '@/components/ui/button';
import { fetchAdminNotificationsRequest } from '@/lib/auth/auth-api';
import { useAuth } from '@/lib/auth/auth-store';
import { getDefaultDashboardForRole } from '@/lib/auth/redirect';
import { BRAND } from '@/lib/brand';
import { LANDING_CONTENT } from '@/lib/content';
import { cn } from '@/lib/utils';

export function Navbar() {
  const pathname = usePathname();
  const { user, isInitializing, logout } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const isLanding = pathname === '/';
  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    const updateScrolled = () => {
      setScrolled(window.scrollY > 4);
    };

    updateScrolled();
    window.addEventListener('scroll', updateScrolled, { passive: true });

    const sentinel = sentinelRef.current;
    let observer: IntersectionObserver | null = null;
    if (sentinel && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            setScrolled(window.scrollY > 4 || (!entry.isIntersecting && entry.boundingClientRect.top < 0));
          }
        },
        { threshold: 0 },
      );
      observer.observe(sentinel);
    }

    return () => {
      window.removeEventListener('scroll', updateScrolled);
      observer?.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!isAdmin) {
      setUnreadCount(0);
      return undefined;
    }

    let active = true;

    const loadUnread = async () => {
      try {
        const res = await fetchAdminNotificationsRequest({ skipGlobalLoader: true });
        if (active) {
          setUnreadCount(res.unreadCount);
        }
      } catch {
        // Silent background refresh
      }
    };

    void loadUnread();
    const timer = setInterval(() => {
      void loadUnread();
    }, 30_000);

    const handleFocus = () => {
      void loadUnread();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('focus', handleFocus);
    };
  }, [isAdmin, pathname]);

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-full focus:bg-[#00C2B8] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[#101D35] focus:outline-none focus:ring-2 focus:ring-[#007A74]"
      >
        {LANDING_CONTENT.skipToContent}
      </a>
      <div
        ref={sentinelRef}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 h-2 w-px"
      />
      <header
        data-scrolled={scrolled ? 'true' : undefined}
        className="drivo-header sticky top-0 z-50 bg-[#F8FAFC]/88 backdrop-blur-md"
      >
        <div className="mx-auto flex h-[68px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link
            href="/"
            aria-label="Drivo home"
            className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            {isLanding ? (
              <>
                <DrivoMark className="h-8 w-8" title="Drivo" />
                <span className="text-[20px] font-extrabold tracking-tight text-[#101D35]">
                  {BRAND.name}
                </span>
              </>
            ) : (
              <Image
                src="/drivo-logo-horizontal.svg"
                alt="Drivo"
                width={125}
                height={32}
                priority
                className="h-7 w-auto sm:h-8"
              />
            )}
          </Link>

          {!user && isLanding && (
            <div className="hidden items-center gap-7 md:flex">
              {LANDING_CONTENT.nav.links.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="text-[15px] font-semibold text-[#101D35]/80 transition-colors hover:text-[#101D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  {item.label}
                </a>
              ))}
            </div>
          )}

          <nav className="flex items-center gap-1.5 text-sm sm:gap-2.5" aria-label="Primary navigation">
            {isInitializing ? (
              <span className="text-xs font-medium text-[#64748B]">Checking session...</span>
            ) : user ? (
              <>
                <Link href={getDefaultDashboardForRole(user.role)}>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      'gap-1.5 text-[#101D35]',
                      pathname === getDefaultDashboardForRole(user.role) &&
                        'bg-white font-semibold',
                    )}
                  >
                    <UserCheck className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                    <span className="sr-only sm:not-sr-only sm:inline">
                      {isAdmin ? 'Overview' : 'Dashboard'}
                    </span>
                  </Button>
                </Link>

                {isAdmin && (
                  <>
                    <Link href="/admin/owners">
                      <Button
                        variant="ghost"
                        size="sm"
                        className={cn(
                          'gap-1.5 text-[#101D35]',
                          pathname?.startsWith('/admin/owners') && 'bg-white font-semibold',
                        )}
                      >
                        <Building2 className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                        <span className="sr-only sm:not-sr-only sm:inline">Owners</span>
                      </Button>
                    </Link>

                    <Link href="/admin/kyc">
                      <Button
                        variant="ghost"
                        size="sm"
                        className={cn(
                          'gap-1.5 text-[#101D35]',
                          pathname?.startsWith('/admin/kyc') && 'bg-white font-semibold',
                        )}
                      >
                        <ShieldCheck className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                        <span className="sr-only sm:not-sr-only sm:inline">KYC</span>
                      </Button>
                    </Link>

                    <Link
                      href="/admin/notifications"
                      aria-label={`Notifications (${unreadCount} unread)`}
                    >
                      <Button
                        variant="ghost"
                        size="sm"
                        className={cn(
                          'relative gap-1.5 text-[#101D35]',
                          pathname === '/admin/notifications' && 'bg-white font-semibold',
                        )}
                      >
                        <Bell className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                        <span className="sr-only md:not-sr-only md:inline">Notifications</span>
                        {unreadCount > 0 && (
                          <span className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-[#00C2B8] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#101D35]">
                            {unreadCount > 99 ? '99+' : unreadCount}
                          </span>
                        )}
                      </Button>
                    </Link>
                  </>
                )}

                <Link href="/account/security">
                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      'gap-1.5 text-[#101D35]',
                      pathname === '/account/security' && 'bg-white font-semibold',
                    )}
                  >
                    <Shield className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                    <span className="sr-only sm:not-sr-only sm:inline">Security</span>
                  </Button>
                </Link>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void logout()}
                  className="gap-1.5 border-[#E2E8F0] bg-white text-[#101D35]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only sm:inline">Sign out</span>
                </Button>
              </>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm" className="text-[14px] font-semibold text-[#101D35]">
                    Sign in
                  </Button>
                </Link>
                <Link href="/signup">
                  <Button
                    variant="brand"
                    size="sm"
                    className="rounded-full px-4 text-[14px] font-bold"
                  >
                    Create account
                  </Button>
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>
    </>
  );
}
