'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ClipboardCheck, ShieldCheck, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AuthFooter } from '@/components/auth/auth-footer';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthInput } from '@/components/auth/auth-input';
import { useAuthMode } from '@/components/auth/auth-layout';
import { AuthLoader } from '@/components/auth/auth-loader';
import { AuthToast } from '@/components/auth/auth-toast';
import { PasswordInput } from '@/components/auth/password-input';
import { PrimaryButton } from '@/components/auth/primary-button';
import { Button } from '@/components/ui/button';
import { ApiClientError } from '@/lib/api/client';
import { resendVerificationByEmailMock } from '@/lib/auth/auth-api';
import { useAuth } from '@/lib/auth/auth-store';
import { type LoginFormValues, loginFormSchema } from '@/lib/auth/auth-validation';
import { getDefaultDashboardForRole, sanitizeNextPath } from '@/lib/auth/redirect';
import type { UserRole } from '@/lib/auth/types';

const isDevelopment = process.env.NODE_ENV === 'development';

interface ErrorBannerState {
  message: string;
  code?: string;
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isInitializing, login, devLogin } = useAuth();
  const { mode, buildAuthHref } = useAuthMode();

  const reason = searchParams.get('reason');
  const nextParam = searchParams.get('next');

  const [serverError, setServerError] = useState<ErrorBannerState | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [retryCountdown, setRetryCountdown] = useState<number>(0);
  const [devRoleLoading, setDevRoleLoading] = useState<UserRole | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    mode: 'onTouched',
    shouldFocusError: true,
    defaultValues: {
      email: '',
      password: '',
    },
  });

  useEffect(() => {
    if (!isInitializing && user && reason !== 'reauth') {
      const fallback = getDefaultDashboardForRole(user.role);
      const target = sanitizeNextPath(nextParam, fallback);
      router.replace(target);
    }
  }, [isInitializing, nextParam, reason, router, user]);

  useEffect(() => {
    if (retryCountdown <= 0) {
      return undefined;
    }
    const timer = setInterval(() => {
      setRetryCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [retryCountdown]);

  async function onSubmit(values: LoginFormValues) {
    if (devRoleLoading !== null) {
      return;
    }
    setServerError(null);
    setResendMessage(null);

    try {
      const loggedInUser = await login(values.email, values.password);
      const fallback = getDefaultDashboardForRole(loggedInUser.role);
      const target = sanitizeNextPath(nextParam, fallback);
      router.replace(target);
    } catch (err) {
      if (err instanceof ApiClientError) {
        if (err.status === 429 || err.code === 'RATE_LIMITED') {
          const waitSec = err.retryAfterSeconds ?? 60;
          setRetryCountdown(waitSec);
          setServerError({
            code: 'RATE_LIMITED',
            message: `Too many sign-in attempts. Please wait ${waitSec} seconds before trying again.`,
          });
        } else if (err.code === 'ACCOUNT_SUSPENDED') {
          setServerError({
            code: 'ACCOUNT_SUSPENDED',
            message: 'Your account has been suspended. Contact a Drivo administrator for assistance.',
          });
        } else if (err.code === 'EMAIL_NOT_VERIFIED') {
          setServerError({
            code: 'EMAIL_NOT_VERIFIED',
            message: 'Please verify your email address before signing in.',
          });
        } else if (err.status === 401 || err.code === 'INVALID_CREDENTIALS') {
          setServerError({
            code: 'INVALID_CREDENTIALS',
            message: 'Invalid email or password. Check your details and try again.',
          });
        } else if (err.status >= 500) {
          setServerError({
            code: err.code,
            message: 'Server error while signing in. Please try again in a moment.',
          });
        } else {
          setServerError({
            code: err.code,
            message: err.message,
          });
        }
      } else {
        setServerError({
          code: 'NETWORK_ERROR',
          message: 'Network connection lost. Check your internet and try again.',
        });
      }
    }
  }

  async function handleResendVerification() {
    const email = getValues('email').trim();
    if (!email || resendingEmail) {
      return;
    }
    setResendingEmail(true);
    setResendMessage(null);
    try {
      const result = await resendVerificationByEmailMock(email);
      setResendMessage(result.message);
    } finally {
      setResendingEmail(false);
    }
  }

  async function handleDevLogin(role: UserRole) {
    if (isSubmitting || devRoleLoading !== null) {
      return;
    }
    setDevRoleLoading(role);
    setServerError(null);
    setResendMessage(null);

    try {
      const loggedInUser = await devLogin(role);
      const fallback = getDefaultDashboardForRole(loggedInUser.role);
      const target = sanitizeNextPath(nextParam, fallback);
      router.replace(target);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setServerError({ code: err.code, message: err.message });
      } else {
        setServerError({
          code: 'DEV_LOGIN_ERROR',
          message: `Unable to perform quick sign-in for ${role}.`,
        });
      }
    } finally {
      setDevRoleLoading(null);
    }
  }

  if (isInitializing || (user && reason !== 'reauth')) {
    return (
      <div className="flex min-h-[340px] items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm">
        <AuthLoader size="md" label="Checking your session..." />
      </div>
    );
  }

  const headerTitle = mode === 'owner' ? 'Partner & Desk Sign In' : 'Welcome back';
  const headerSubtitle =
    mode === 'owner'
      ? 'Sign in to manage fleet operations, bookings, or admin controls.'
      : 'Sign in with your Drivo credentials to continue.';

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-7">
      <AuthHeader title={headerTitle} subtitle={headerSubtitle} />

      <div className="mt-5 space-y-3">
        {reason === 'session_ended' && (
          <AuthToast variant="warning">Your session has ended. Please sign in again.</AuthToast>
        )}
        {reason === 'reauth' && (
          <AuthToast variant="warning">
            Please confirm your password before performing sensitive account actions.
          </AuthToast>
        )}
        {reason === 'logged_out' && (
          <AuthToast variant="info">You have been signed out.</AuthToast>
        )}
        {reason === 'password_reset' && (
          <AuthToast variant="success">
            Password updated successfully. Sign in with your new password.
          </AuthToast>
        )}
        {reason === 'verified' && (
          <AuthToast variant="success">
            Email verified successfully. Sign in to access your Drivo account.
          </AuthToast>
        )}

        {serverError && (
          <AuthToast variant="error" onDismiss={() => setServerError(null)}>
            <div className="space-y-2">
              <p>
                {serverError.code === 'RATE_LIMITED' && retryCountdown > 0
                  ? `Too many sign-in attempts. Please wait ${retryCountdown}s before trying again.`
                  : serverError.message}
              </p>
              {serverError.code === 'EMAIL_NOT_VERIFIED' && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleResendVerification()}
                  disabled={resendingEmail}
                  className="h-8 border-[#DC2626]/30 bg-white text-xs text-[#101D35]"
                >
                  {resendingEmail ? 'Sending...' : 'Resend verification email'}
                </Button>
              )}
            </div>
          </AuthToast>
        )}

        {resendMessage && <AuthToast variant="success">{resendMessage}</AuthToast>}
      </div>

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

        <div className="space-y-1.5">
          <PasswordInput
            label="Password"
            autoComplete="current-password"
            disabled={isSubmitting}
            error={errors.password?.message}
            {...register('password')}
          />
          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="rounded text-xs font-semibold text-[#007A74] transition-colors hover:text-[#101D35] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        <PrimaryButton
          type="submit"
          loading={isSubmitting}
          loadingLabel="Signing in..."
          disabled={devRoleLoading !== null || retryCountdown > 0}
        >
          {retryCountdown > 0 ? `Try again in ${retryCountdown}s` : 'Sign in'}
        </PrimaryButton>
      </form>

      {isDevelopment && (
        <div className="mt-5 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-3">
          <p className="mb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            Development Quick Login
          </p>
          <div className="grid grid-cols-3 gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting || devRoleLoading !== null}
              onClick={() => void handleDevLogin('CUSTOMER')}
              className="gap-1 border-[#CBD5E1] text-xs font-semibold text-[#101D35]"
            >
              <User className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
              {devRoleLoading === 'CUSTOMER' ? '...' : 'Customer'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting || devRoleLoading !== null}
              onClick={() => void handleDevLogin('STAFF')}
              className="gap-1 border-[#CBD5E1] text-xs font-semibold text-[#101D35]"
            >
              <ClipboardCheck className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
              {devRoleLoading === 'STAFF' ? '...' : 'Staff'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting || devRoleLoading !== null}
              onClick={() => void handleDevLogin('ADMIN')}
              className="gap-1 border-[#CBD5E1] text-xs font-semibold text-[#101D35]"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
              {devRoleLoading === 'ADMIN' ? '...' : 'Admin'}
            </Button>
          </div>
        </div>
      )}

      <p className="mt-5 text-center text-sm text-[#64748B]">
        New to Drivo?{' '}
        <Link
          href={buildAuthHref('/signup')}
          className="font-semibold text-[#007A74] transition-colors hover:text-[#101D35] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
        >
          Create an account
        </Link>
      </p>

      <AuthFooter />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[340px] items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white p-8 shadow-sm">
          <AuthLoader size="md" label="Loading sign-in..." />
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
