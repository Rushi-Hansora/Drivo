'use client';

import { ArrowLeft, CheckCircle2, MailWarning, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { AuthFooter } from '@/components/auth/auth-footer';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthInput } from '@/components/auth/auth-input';
import { AuthLoader } from '@/components/auth/auth-loader';
import { AuthToast } from '@/components/auth/auth-toast';
import { PrimaryButton } from '@/components/auth/primary-button';
import { Button } from '@/components/ui/button';
import { ApiClientError } from '@/lib/api/client';
import {
  resendVerificationAuthenticatedRequest,
  resendVerificationByEmailMock,
  verifyEmailRequest,
} from '@/lib/auth/auth-api';
import { useAuth } from '@/lib/auth/auth-store';
import { getDefaultDashboardForRole } from '@/lib/auth/redirect';

const RESEND_COOLDOWN_SECONDS = 60;
const inFlightVerifications = new Map<string, Promise<string>>();

function verifyEmailOnce(token: string): Promise<string> {
  const existing = inFlightVerifications.get(token);
  if (existing) {
    return existing;
  }

  const request = verifyEmailRequest(token).then((data) => data.message);
  inFlightVerifications.set(token, request);
  return request;
}

export function VerifyEmailClient() {
  const { user, refreshUser } = useAuth();
  const extractedTokenRef = useRef<string | null>(null);

  const [status, setStatus] = useState<'verifying' | 'success' | 'expired' | 'invalid'>('verifying');
  const [message, setMessage] = useState('Verifying your email address...');
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [resendEmail, setResendEmail] = useState('');
  const [resendStatus, setResendStatus] = useState<{ variant: 'success' | 'error'; text: string } | null>(
    null,
  );

  useEffect(() => {
    let active = true;

    if (extractedTokenRef.current === null && typeof window !== 'undefined') {
      const hash = window.location.hash;
      const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
      const queryParams = new URLSearchParams(window.location.search);
      extractedTokenRef.current = hashParams.get('token') ?? queryParams.get('token') ?? '';

      if (hash || queryParams.has('token')) {
        queryParams.delete('token');
        const nextQuery = queryParams.toString();
        window.history.replaceState(
          null,
          '',
          nextQuery ? `${window.location.pathname}?${nextQuery}` : window.location.pathname,
        );
      }
    }

    const token = extractedTokenRef.current;
    if (!token) {
      setStatus('invalid');
      setMessage('Verification link is missing or invalid.');
      return () => {
        active = false;
      };
    }

    (async () => {
      try {
        const msg = await verifyEmailOnce(token);
        await refreshUser();
        if (active) {
          setStatus('success');
          setMessage(msg);
        }
      } catch (err) {
        if (active) {
          if (err instanceof ApiClientError) {
            const lower = err.message.toLowerCase();
            setStatus(lower.includes('expired') ? 'expired' : 'invalid');
            setMessage(err.message);
          } else {
            setStatus('invalid');
            setMessage('Verification link is invalid or expired.');
          }
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [refreshUser]);

  useEffect(() => {
    if (cooldown <= 0) {
      return undefined;
    }
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  async function handleAuthenticatedResend() {
    if (resending || cooldown > 0) {
      return;
    }
    setResending(true);
    setResendStatus(null);
    try {
      const result = await resendVerificationAuthenticatedRequest();
      setResendStatus({ variant: 'success', text: result.message });
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setResendStatus({
        variant: 'error',
        text: err instanceof ApiClientError ? err.message : 'Unable to resend verification email.',
      });
    } finally {
      setResending(false);
    }
  }

  async function handlePublicEmailResend(event: FormEvent) {
    event.preventDefault();
    const trimmed = resendEmail.trim();
    if (!trimmed || resending || cooldown > 0) {
      return;
    }
    setResending(true);
    setResendStatus(null);
    try {
      const result = await resendVerificationByEmailMock(trimmed);
      setResendStatus({ variant: 'success', text: result.message });
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch {
      setResendStatus({
        variant: 'error',
        text: 'Unable to queue verification email right now.',
      });
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-7">
      <AuthHeader
        title="Email verification"
        subtitle="Confirming email ownership for your Drivo account."
      />

      {status === 'verifying' && (
        <div className="mt-6 flex justify-center py-8">
          <AuthLoader size="md" label={message} delayMs={0} />
        </div>
      )}

      {status === 'success' && (
        <div className="mt-5 space-y-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#15803D]">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <AuthToast variant="success">{message}</AuthToast>
          <Link href={user ? getDefaultDashboardForRole(user.role) : '/login?reason=verified'} className="block">
            <PrimaryButton type="button">
              {user ? 'Go to Dashboard' : 'Continue to sign in'}
            </PrimaryButton>
          </Link>
        </div>
      )}

      {(status === 'expired' || status === 'invalid') && (
        <div className="mt-5 space-y-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-[#DC2626]">
            <MailWarning className="h-5 w-5" aria-hidden="true" />
          </div>

          <AuthToast variant="error">{message}</AuthToast>

          {resendStatus && (
            <AuthToast variant={resendStatus.variant}>{resendStatus.text}</AuthToast>
          )}

          {user ? (
            <PrimaryButton
              type="button"
              loading={resending}
              loadingLabel="Sending email..."
              disabled={cooldown > 0}
              onClick={() => void handleAuthenticatedResend()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>
                {cooldown > 0 ? `Resend available in ${cooldown}s` : 'Resend verification email'}
              </span>
            </PrimaryButton>
          ) : (
            <form onSubmit={(e) => void handlePublicEmailResend(e)} className="space-y-3">
              <AuthInput
                label="Account email to resend"
                type="email"
                autoComplete="email"
                inputMode="email"
                required
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                disabled={resending || cooldown > 0}
              />
              <Button
                type="submit"
                variant="outline"
                disabled={!resendEmail.trim() || resending || cooldown > 0}
                className="min-h-[48px] w-full rounded-xl border-[#CBD5E1] font-semibold text-[#101D35]"
              >
                <RefreshCw className="mr-1.5 h-4 w-4 text-[#007A74]" aria-hidden="true" />
                {cooldown > 0
                  ? `Resend available in ${cooldown}s`
                  : resending
                    ? 'Sending...'
                    : 'Resend verification email'}
              </Button>
            </form>
          )}
        </div>
      )}

      <div className="mt-5 flex justify-center">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 rounded text-sm font-semibold text-[#007A74] transition-colors hover:text-[#101D35] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to login
        </Link>
      </div>

      <AuthFooter />
    </div>
  );
}
