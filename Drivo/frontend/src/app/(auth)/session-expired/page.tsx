import { Clock3 } from 'lucide-react';
import Link from 'next/link';
import { AuthFooter } from '@/components/auth/auth-footer';
import { AuthHeader } from '@/components/auth/auth-header';
import { PrimaryButton } from '@/components/auth/primary-button';
import { Button } from '@/components/ui/button';

export default function SessionExpiredPage() {
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-7">
      <AuthHeader
        title="Session expired"
        subtitle="For your security, your Drivo session ended or was signed out on another device."
      />

      <div className="mt-5 space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-50 p-3.5 text-sm text-amber-800">
          <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            Please sign in again to continue managing your bookings, fleet operations, or security
            settings.
          </p>
        </div>

        <Link href="/login?reason=session_ended" className="block">
          <PrimaryButton type="button">Sign in again</PrimaryButton>
        </Link>

        <Link href="/" className="block">
          <Button
            type="button"
            variant="outline"
            className="min-h-[44px] w-full rounded-xl border-[#CBD5E1] font-semibold text-[#101D35]"
          >
            Return to home
          </Button>
        </Link>
      </div>

      <AuthFooter />
    </div>
  );
}
