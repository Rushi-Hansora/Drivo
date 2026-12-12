'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AuthFooter } from '@/components/auth/auth-footer';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthInput } from '@/components/auth/auth-input';
import { AuthToast } from '@/components/auth/auth-toast';
import { PrimaryButton } from '@/components/auth/primary-button';
import { ApiClientError } from '@/lib/api/client';
import { forgotPasswordRequest } from '@/lib/auth/auth-api';
import { type ForgotPasswordFormValues, forgotPasswordFormSchema } from '@/lib/auth/auth-validation';

const UNIFORM_FORGOT_MESSAGE = 'If an account exists for this email, we have sent a reset link.';

export default function ForgotPasswordPage() {
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [retryCountdown, setRetryCountdown] = useState<number>(0);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordFormSchema),
    mode: 'onTouched',
    shouldFocusError: true,
    defaultValues: {
      email: '',
    },
  });

  useEffect(() => {
    if (retryCountdown <= 0) {
      return undefined;
    }
    const timer = setInterval(() => {
      setRetryCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [retryCountdown]);

  async function onSubmit(values: ForgotPasswordFormValues) {
    if (retryCountdown > 0) {
      return;
    }
    setServerError(null);
    const trimmedEmail = values.email.trim();

    try {
      await forgotPasswordRequest(trimmedEmail);
      setSubmittedEmail(trimmedEmail);
    } catch (err) {
      if (err instanceof ApiClientError && (err.status === 429 || err.code === 'RATE_LIMITED')) {
        const waitSec = err.retryAfterSeconds ?? 60;
        setRetryCountdown(waitSec);
        setServerError(`Too many reset requests. Please try again in ${waitSec} seconds.`);
      } else if (err instanceof ApiClientError && err.status < 500) {
        // Keep response uniform so account existence is never leaked.
        setSubmittedEmail(trimmedEmail);
      } else {
        setServerError('Unable to reach the server right now. Check your internet and try again.');
      }
    }
  }

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-7">
      <AuthHeader
        title="Forgot password?"
        subtitle="Enter your account email and we will send you a password reset link."
      />

      {serverError && (
        <AuthToast variant="error" className="mt-5" onDismiss={() => setServerError(null)}>
          {retryCountdown > 0
            ? `Too many reset requests. Please try again in ${retryCountdown}s.`
            : serverError}
        </AuthToast>
      )}

      {submittedEmail ? (
        <div className="mt-5 space-y-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E6FAF9] text-[#007A74]">
            <MailCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <AuthToast variant="success">{UNIFORM_FORGOT_MESSAGE}</AuthToast>
          <p className="text-xs leading-relaxed text-[#64748B]">
            Reset links expire after 30 minutes. Check your inbox and spam folder for{' '}
            <span className="font-semibold text-[#101D35]">{submittedEmail}</span>.
          </p>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Link href="/login" className="w-full">
              <PrimaryButton type="button">Back to login</PrimaryButton>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-4">
          <AuthInput
            label="Email address"
            type="email"
            autoComplete="email"
            inputMode="email"
            disabled={isSubmitting}
            error={errors.email?.message}
            {...register('email')}
          />

          <PrimaryButton
            type="submit"
            loading={isSubmitting}
            loadingLabel="Sending reset link..."
            disabled={retryCountdown > 0}
          >
            {retryCountdown > 0 ? `Try again in ${retryCountdown}s` : 'Send reset link'}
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
