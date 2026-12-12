'use client';

import { AlertCircle, Building2 } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AuthFooter } from '@/components/auth/auth-footer';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthLoader } from '@/components/auth/auth-loader';
import { AuthToast } from '@/components/auth/auth-toast';
import { PrimaryButton } from '@/components/auth/primary-button';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getOwnerApplicationStatusMock } from '@/lib/auth/auth-api';

function OwnerRejectedContent() {
  const searchParams = useSearchParams();
  const application = getOwnerApplicationStatusMock();
  const reason =
    searchParams.get('reason') ??
    application.rejectionReason ??
    'Business registration details or branch verification documents could not be confirmed.';

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-xl items-center px-4 py-10 sm:px-6">
      <div className="w-full rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
        <AuthHeader
          title="Application not approved"
          subtitle="Your fleet partner application requires attention before listing vehicles on Drivo."
        />

        <div className="mt-5 space-y-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-heading text-sm font-bold text-[#101D35]">
                <Building2 className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                <span>{application.businessName}</span>
              </div>
              <Badge
                variant="outline"
                className="gap-1 border-[#DC2626]/30 bg-red-50 text-[#DC2626]"
              >
                <AlertCircle className="h-3 w-3" aria-hidden="true" />
                Not Approved
              </Badge>
            </div>
            <p className="mt-1.5 text-xs text-[#64748B]">
              Contact email: <span className="font-medium text-[#101D35]">{application.businessEmail}</span>
            </p>
          </div>

          <AuthToast variant="error" title="Reviewer feedback">
            {reason}
          </AuthToast>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <Link href="/signup?as=owner" className="block">
              <PrimaryButton type="button">Update &amp; Reapply</PrimaryButton>
            </Link>
            <Link href="/login?as=owner" className="block">
              <Button
                type="button"
                variant="outline"
                className="min-h-[48px] w-full rounded-xl border-[#CBD5E1] font-semibold text-[#101D35]"
              >
                Back to Sign in
              </Button>
            </Link>
          </div>
        </div>

        <AuthFooter />
      </div>
    </main>
  );
}

export default function OwnerRejectedPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <AuthLoader size="md" label="Loading application status..." />
        </div>
      }
    >
      <OwnerRejectedContent />
    </Suspense>
  );
}
