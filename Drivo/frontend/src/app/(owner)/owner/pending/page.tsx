'use client';

import { Mail, RefreshCw } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthToast } from '@/components/auth/auth-toast';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { ApiClientError } from '@/lib/api/client';
import { resendVerificationAuthenticatedRequest } from '@/lib/auth/auth-api';
import { useAuth } from '@/lib/auth/auth-store';

function OwnerPendingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isInitializing } = useAuth();
  const emailParam = searchParams.get('email');

  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [feedback, setFeedback] = useState<{ variant: 'success' | 'info' | 'error'; text: string } | null>(
    null,
  );

  useEffect(() => {
    if (!isInitializing && user?.role === 'OWNER') {
      router.replace('/owner');
    }
  }, [isInitializing, router, user]);

  useEffect(() => {
    if (cooldown <= 0) {
      return undefined;
    }
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleResend() {
    if (resending || cooldown > 0) {
      return;
    }

    if (!user) {
      setFeedback({
        variant: 'info',
        text: 'Sign in with your business email first to send a fresh verification link, or check your inbox.',
      });
      return;
    }

    setResending(true);
    setFeedback(null);
    try {
      const result = await resendVerificationAuthenticatedRequest();
      setFeedback({ variant: 'success', text: result.message });
      setCooldown(60);
    } catch (err) {
      setFeedback({
        variant: 'error',
        text: err instanceof ApiClientError ? err.message : 'Unable to resend verification email.',
      });
    } finally {
      setResending(false);
    }
  }

  return (
    <main className="min-h-[calc(100dvh-3.5rem)] bg-[#F8FAFC] px-4 py-8">
      <Dialog open preventClose labelledBy="owner-pending-title">
        <div className="space-y-5 text-left">
          <div className="flex justify-center rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-4">
            <Image
              src="/illustrations/review-pending.svg"
              alt="Verify your email before admin review"
              width={220}
              height={150}
              priority
              className="h-32 w-auto"
            />
          </div>

          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-[#101D35]">
              <Mail className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
              <span>Email verification required</span>
            </div>
            <h1 id="owner-pending-title" className="font-heading text-xl font-bold text-[#101D35]">
              Verify your email
            </h1>
            <p className="text-sm leading-relaxed text-[#64748B]">
              {emailParam ? (
                <>
                  We sent a verification link to{' '}
                  <span className="font-semibold text-[#101D35]">{emailParam}</span>. Open that
                  link to confirm your email so administrators can review your business.
                </>
              ) : (
                'Verify your business email address first. Once verified, administrators are notified to review your application.'
              )}
            </p>
          </div>

          {feedback && <AuthToast variant={feedback.variant}>{feedback.text}</AuthToast>}

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              disabled={resending || cooldown > 0}
              onClick={() => void handleResend()}
              className="w-full gap-1.5 rounded-lg border-[#E2E8F0] text-[#101D35] sm:flex-1"
            >
              <RefreshCw className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
              {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? 'Sending...' : 'Resend'}
            </Button>
            <Link href="/login?as=owner" className="w-full sm:flex-1">
              <Button
                type="button"
                variant="brand"
                className="w-full rounded-lg font-bold text-[#101D35]"
              >
                Back to login
              </Button>
            </Link>
          </div>
        </div>
      </Dialog>
    </main>
  );
}

export default function OwnerPendingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center bg-[#F8FAFC]">
          <DrivoLoader size="md" showLabel label="Loading status..." />
        </div>
      }
    >
      <OwnerPendingContent />
    </Suspense>
  );
}
