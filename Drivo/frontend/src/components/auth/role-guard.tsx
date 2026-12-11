'use client';

import { Loader2, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/lib/auth/auth-store';
import { getDefaultDashboardForRole } from '@/lib/auth/redirect';
import type { UserRole } from '@/lib/auth/types';

interface RoleGuardProps {
  allowedRoles: UserRole[];
  children: ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { user, isInitializing } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isInitializing && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname || '/')}`);
    }
  }, [isInitializing, pathname, router, user]);

  if (isInitializing || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Restoring session...
        </div>
      </div>
    );
  }

  if (!allowedRoles.includes(user.role)) {
    const dashboardHref = getDefaultDashboardForRole(user.role);
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-md items-center px-6">
        <Card className="w-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-red-700">
              <ShieldAlert className="h-5 w-5" />
              Access Denied
            </CardTitle>
            <CardDescription>
              Your current role ({user.role}) does not have permission to view this page.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href={dashboardHref}>
              <Button className="w-full">Go to your dashboard</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
