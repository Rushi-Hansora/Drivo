'use client';

import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { useAuth } from '@/lib/auth/auth-store';
import type { UserRole } from '@/lib/auth/types';

interface RoleGuardProps {
  allowedRoles: UserRole[];
  children: ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { user, isInitializing } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const unauthorized = !isInitializing && user !== null && !allowedRoles.includes(user.role);

  useEffect(() => {
    if (!isInitializing && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname || '/')}`);
    } else if (unauthorized) {
      router.replace('/unauthorized');
    }
  }, [isInitializing, pathname, router, unauthorized, user]);

  if (isInitializing || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <DrivoLoader size="md" showLabel label="Restoring session..." />
      </div>
    );
  }

  if (unauthorized) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <DrivoLoader size="md" showLabel label="Redirecting..." delayMs={0} />
      </div>
    );
  }

  return <>{children}</>;
}
