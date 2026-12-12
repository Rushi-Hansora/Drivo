'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AuthFooter } from '@/components/auth/auth-footer';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthLoader } from '@/components/auth/auth-loader';
import { AuthToast } from '@/components/auth/auth-toast';
import { PasswordInput } from '@/components/auth/password-input';
import { PasswordStrength } from '@/components/auth/password-strength';
import { PrimaryButton } from '@/components/auth/primary-button';
import { Button } from '@/components/ui/button';
import { ApiClientError } from '@/lib/api/client';
import { resetPasswordRequest } from '@/lib/auth/auth-api';
import {
  type ResetPasswordFormValues,
  resetPasswordFormSchema,
} from '@/lib/auth/auth-validation';

export default function ResetPasswordPage() {
  const router = useRouter();
  const extractedTokenRef = useRef<string | null>(null);

  const [token, setToken] = useState<string | null>(null);
  const [linkState, setLinkState] = useState<'checking' | 'ready' | 'invalid' | 'success'>('checking');
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    mode: 'onTouched',
    shouldFocusError: true,
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  const watchedPassword = watch('newPassword');

  useEffect(() => {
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

    const extracted = extractedTokenRef.current;
    if (!extracted) {
      setLinkState('invalid');
      setServerError('This password reset link is missing or malformed. Please request a new link.');
      return;
    }

    setToken(extracted);
    setLinkState('ready');
  }, []);

  async function onSubmit(values: ResetPasswordFormValues) {
    if (!token) {
      return;
    }
    setServerError(null);

    try {
      const result = await resetPasswordRequest(token, values.newPassword);
      setSuccessMessage(result.message);
      setLinkState('success');
      setToken(null);
      reset();
      setTimeout(() => {
        router.replace('/login?reason=password_reset');
      }, 1400);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.code === 'INVALID_OR_EXPIRED_LINK' || err.status === 400) {
          if (err.message.toLowerCase().includes('invalid') || err.message.toLowerCase().includes('expired')) {
            setLinkState('invalid');
          }
          setServerError(err.message);
        } else if (err.status >= 500) {
          setServerError('Server error while resetting password. Please try again shortly.');
        } else {
          setServerError(err.message);
        }
      } else {
        setServerError('Unable to reach the server right now. Check your internet and try again.');
      }
    }
  }

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-7">
      <AuthHeader
        title="Set a new password"
        subtitle="Create a strong password to protect your Drivo account."
      />

      {linkState === 'checking' && (
        <div className="mt-6 flex justify-center py-6">
          <AuthLoader size="md" label="Checking reset link..." />
        </div>
      )}

      {linkState === 'invalid' && (
        <div className="mt-5 space-y-4">
          <AuthToast variant="error">
            {serverError ?? 'This reset link is invalid, expired, or has already been used.'}
          </AuthToast>
          <Link href="/forgot-password" className="block">
            <PrimaryButton type="button">Request new link</PrimaryButton>
          </Link>
        </div>
      )}

      {linkState === 'success' && (
        <div className="mt-5 space-y-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#15803D]">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <AuthToast variant="success">
            {successMessage ?? 'Password reset successfully. Redirecting you to sign in...'}
          </AuthToast>
          <Link href="/login?reason=password_reset" className="block">
            <PrimaryButton type="button">Continue to login</PrimaryButton>
          </Link>
        </div>
      )}

      {linkState === 'ready' && (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
          {serverError && (
            <AuthToast variant="error" onDismiss={() => setServerError(null)}>
              {serverError}
            </AuthToast>
          )}

          <PasswordInput
            label="New password"
            autoComplete="new-password"
            disabled={isSubmitting}
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />

          <PasswordStrength password={watchedPassword} />

          <PasswordInput
            label="Confirm new password"
            autoComplete="new-password"
            disabled={isSubmitting}
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <PrimaryButton type="submit" loading={isSubmitting} loadingLabel="Updating password...">
            Reset password
          </PrimaryButton>

          <Link href="/forgot-password" className="block">
            <Button
              type="button"
              variant="ghost"
              className="w-full text-xs font-semibold text-[#007A74]"
            >
              Link not working? Request new link
            </Button>
          </Link>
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
