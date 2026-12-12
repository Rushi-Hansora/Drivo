'use client';

import { Building2, Clock, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { AuthFooter } from '@/components/auth/auth-footer';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthToast } from '@/components/auth/auth-toast';
import { PrimaryButton } from '@/components/auth/primary-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getOwnerApplicationStatusMock } from '@/lib/auth/auth-api';
import type { OwnerApplicationResponse } from '@/types/auth';

export default function OwnerPendingPage() {
  const [application, setApplication] = useState<OwnerApplicationResponse>(() =>
    getOwnerApplicationStatusMock(),
  );
  const [checkedNote, setCheckedNote] = useState<string | null>(null);

  function handleRefreshStatus() {
    const latest = getOwnerApplicationStatusMock();
    setApplication(latest);
    setCheckedNote('Application is still pending Administrator verification.');
  }

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-xl items-center px-4 py-10 sm:px-6">
      <div className="w-full rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
        <AuthHeader
          title="Application under review"
          subtitle="Thank you for registering your fleet business with Drivo."
        />

        <div className="mt-5 space-y-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-heading text-sm font-bold text-[#101D35]">
                <Building2 className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                <span>{application.businessName}</span>
              </div>
              <Badge variant="warning" className="gap-1">
                <Clock className="h-3 w-3" aria-hidden="true" />
                Pending Admin Approval
              </Badge>
            </div>
            <p className="mt-1.5 text-xs text-[#64748B]">
              Partner contact: <span className="font-medium text-[#101D35]">{application.businessEmail}</span>
            </p>
          </div>

          <AuthToast variant="info">
            Your business stays in <strong>pending</strong> status until reviewed by a Drivo
            administrator. Vehicles you prepare will remain hidden from public listings until
            approved.
          </AuthToast>

          {checkedNote && <AuthToast variant="warning">{checkedNote}</AuthToast>}

          <div className="grid gap-2.5 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleRefreshStatus}
              className="min-h-[48px] rounded-xl border-[#CBD5E1] font-semibold text-[#101D35]"
            >
              <RefreshCw className="mr-1.5 h-4 w-4 text-[#007A74]" aria-hidden="true" />
              Refresh Status
            </Button>
            <Link href="/login?as=owner" className="block">
              <PrimaryButton type="button">Back to Sign in</PrimaryButton>
            </Link>
          </div>
        </div>

        <AuthFooter />
      </div>
    </main>
  );
}
