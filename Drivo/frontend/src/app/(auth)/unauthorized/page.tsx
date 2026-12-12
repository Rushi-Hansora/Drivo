'use client';

import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { AuthFooter } from '@/components/auth/auth-footer';
import { AuthHeader } from '@/components/auth/auth-header';
import { PrimaryButton } from '@/components/auth/primary-button';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/auth-store';
import { getDefaultDashboardForRole } from '@/lib/auth/redirect';

export default function UnauthorizedPage() {
  const { user } = useAuth();
  const dashboardHref = user ? getDefaultDashboardForRole(user.role) : '/login';

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-7">
      <AuthHeader
        title="Access restricted"
        subtitle="Your account does not have permission to open that area."
      />

      <div className="mt-5 space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-[#DC2626]/30 bg-red-50 p-3.5 text-sm text-[#DC2626]">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <p>
            If you switched accounts or followed a restricted link, return to your authorized Drivo
            workspace below.
          </p>
        </div>

        <Link href={dashboardHref} className="block">
          <PrimaryButton type="button">
            {user ? 'Go to my dashboard' : 'Sign in'}
          </PrimaryButton>
        </Link>

        <Link href="/" className="block">
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] w-full rounded-xl border-[#CBD5E1] font-semibold text-[#101D35]"
          >
            Back to home
          </Button>
        </Link>
      </div>

      <AuthFooter />
    </div>
  );
}
