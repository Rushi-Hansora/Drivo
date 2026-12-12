'use client';

import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { AuthFooter } from '@/components/auth/auth-footer';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthInput } from '@/components/auth/auth-input';
import { AuthToast } from '@/components/auth/auth-toast';
import { PasswordInput } from '@/components/auth/password-input';
import { PasswordStrength } from '@/components/auth/password-strength';
import { PrimaryButton } from '@/components/auth/primary-button';
import { ApiClientError, apiFetch } from '@/lib/api/client';
import { evaluatePassword } from '@/lib/auth/auth-validation';

export default function AcceptInvitePage() {
  const extractedTokenRef = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (extractedTokenRef.current === null && typeof window !== 'undefined') {
      const hash = window.location.hash;
      const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
      extractedTokenRef.current = params.get('token') ?? '';
      if (hash) {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`,
        );
      }
    }

    const extracted = extractedTokenRef.current;
    if (!extracted) {
      setError('Invite link is missing or invalid.');
      return;
    }
    setToken(extracted);
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token) {
      setError('Invite link is missing or invalid.');
      return;
    }

    const evalResult = evaluatePassword(password);
    if (!evalResult.isBackendValid) {
      setError('Password must be 12–128 characters.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload: Record<string, string> = { token, password };
      if (fullName.trim().length > 0) {
        payload.fullName = fullName.trim();
      }
      const { data } = await apiFetch<{ message: string }>('/auth/accept-invite', {
        method: 'POST',
        body: JSON.stringify(payload),
        skipAuth: true,
        skipAuthRetry: true,
        suppressAuthRedirect: true,
      });
      setSuccess(data.message);
      setPassword('');
      setToken(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to accept invite.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-7">
      <AuthHeader
        title="Accept Staff Invite"
        subtitle="Set your password to activate your Drivo Staff account."
      />

      {error && (
        <AuthToast variant="error" className="mt-5" onDismiss={() => setError(null)}>
          {error}
        </AuthToast>
      )}

      {success ? (
        <div className="mt-5 space-y-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#15803D]">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <AuthToast variant="success">{success}</AuthToast>
          <Link href="/login" className="block">
            <PrimaryButton type="button">Sign in to Staff Desk</PrimaryButton>
          </Link>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-4">
          <AuthInput
            label="Full name (optional)"
            type="text"
            autoComplete="name"
            disabled={!token || submitting}
            value={fullName}
            hint="Leave blank to keep the name set on your invite."
            onChange={(e) => setFullName(e.target.value)}
          />

          <PasswordInput
            label="Password"
            autoComplete="new-password"
            disabled={!token || submitting}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <PasswordStrength password={password} />

          <PrimaryButton
            type="submit"
            disabled={!token}
            loading={submitting}
            loadingLabel="Activating account..."
          >
            Activate Staff Account
          </PrimaryButton>
        </form>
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
