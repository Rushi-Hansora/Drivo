'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { AuthFooter } from '@/components/auth/auth-footer';
import { AuthHeader } from '@/components/auth/auth-header';
import { AuthInput } from '@/components/auth/auth-input';
import { useAuthMode } from '@/components/auth/auth-layout';
import { AuthLoader } from '@/components/auth/auth-loader';
import { AuthToast } from '@/components/auth/auth-toast';
import { FormError } from '@/components/auth/form-error';
import { PasswordInput } from '@/components/auth/password-input';
import { PasswordStrength } from '@/components/auth/password-strength';
import { PrimaryButton } from '@/components/auth/primary-button';
import { Button } from '@/components/ui/button';
import { ApiClientError } from '@/lib/api/client';
import { registerCustomerRequest, registerOwnerRequest } from '@/lib/auth/auth-api';
import { useAuth } from '@/lib/auth/auth-store';
import {
  type CustomerSignupValues,
  type OwnerStep1Values,
  type OwnerStep2Values,
  customerSignupSchema,
  ownerStep1Schema,
  ownerStep2Schema,
} from '@/lib/auth/auth-validation';
import { getDefaultDashboardForRole } from '@/lib/auth/redirect';
import { cn } from '@/lib/utils';

type SubmittedState =
  | { kind: 'customer'; email: string; message: string }
  | { kind: 'owner'; email: string; businessName: string; message: string };

function SignupContent() {
  const router = useRouter();
  const { user, isInitializing } = useAuth();
  const { mode, buildAuthHref, roleSwitchSeq, headingRef, cancelRoleTurn } = useAuthMode();

  const [submitted, setSubmitted] = useState<SubmittedState | null>(null);
  const [ownerStep, setOwnerStep] = useState<1 | 2>(1);
  const [stepDirection, setStepDirection] = useState<'forward' | 'back' | null>(null);
  const [customerError, setCustomerError] = useState<string | null>(null);
  const [ownerError, setOwnerError] = useState<string | null>(null);
  const [customerRetryCountdown, setCustomerRetryCountdown] = useState<number>(0);

  const ownerStep1HeadingRef = useRef<HTMLHeadingElement | null>(null);
  const ownerStep2HeadingRef = useRef<HTMLHeadingElement | null>(null);

  const customerForm = useForm<CustomerSignupValues>({
    resolver: zodResolver(customerSignupSchema),
    mode: 'onTouched',
    shouldFocusError: true,
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptedTerms: false,
    },
  });

  const ownerStep1Form = useForm<OwnerStep1Values>({
    resolver: zodResolver(ownerStep1Schema),
    mode: 'onTouched',
    shouldFocusError: true,
    defaultValues: {
      fullName: '',
      businessEmail: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  const ownerStep2Form = useForm<OwnerStep2Values>({
    resolver: zodResolver(ownerStep2Schema),
    mode: 'onTouched',
    shouldFocusError: true,
    defaultValues: {
      businessName: '',
      businessAddress: '',
      acceptedTerms: false,
    },
  });

  const watchedCustomerPassword = customerForm.watch('password');
  const watchedCustomerEmail = customerForm.watch('email');
  const watchedOwnerPassword = ownerStep1Form.watch('password');
  const watchedOwnerEmail = ownerStep1Form.watch('businessEmail');

  useEffect(() => {
    if (!isInitializing && user) {
      router.replace(getDefaultDashboardForRole(user.role));
    }
  }, [isInitializing, router, user]);

  useEffect(() => {
    if (roleSwitchSeq > 0) {
      customerForm.resetField('password', { defaultValue: '' });
      customerForm.resetField('confirmPassword', { defaultValue: '' });
      ownerStep1Form.resetField('password', { defaultValue: '' });
      ownerStep1Form.resetField('confirmPassword', { defaultValue: '' });
      setCustomerError(null);
      setOwnerError(null);
    }
  }, [customerForm, ownerStep1Form, roleSwitchSeq]);

  useEffect(() => {
    if (customerRetryCountdown <= 0) {
      return undefined;
    }
    const timer = setInterval(() => {
      setCustomerRetryCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [customerRetryCountdown]);

  async function onCustomerSubmit(values: CustomerSignupValues) {
    setCustomerError(null);

    try {
      const result = await registerCustomerRequest({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
      });
      setSubmitted({
        kind: 'customer',
        email: values.email.trim(),
        message: result.message,
      });
    } catch (err) {
      cancelRoleTurn();
      if (err instanceof ApiClientError) {
        if (err.status === 429 || err.code === 'RATE_LIMITED') {
          const waitSec = err.retryAfterSeconds ?? 60;
          setCustomerRetryCountdown(waitSec);
          setCustomerError(
            `Too many registration attempts. Please try again in ${waitSec} seconds.`,
          );
        } else if (err.status >= 500) {
          setCustomerError('Server error during registration. Please try again shortly.');
        } else {
          setCustomerError(err.message);
        }
      } else {
        setCustomerError('Unable to reach the server. Check your internet and try again.');
      }
    }
  }

  function onOwnerStep1Valid() {
    setOwnerError(null);
    setStepDirection('forward');
    setOwnerStep(2);
    window.requestAnimationFrame(() => {
      ownerStep2HeadingRef.current?.focus({ preventScroll: true });
    });
  }

  function goBackToOwnerStep1() {
    setOwnerError(null);
    setStepDirection('back');
    setOwnerStep(1);
    window.requestAnimationFrame(() => {
      ownerStep1HeadingRef.current?.focus({ preventScroll: true });
    });
  }

  async function onOwnerStep2Submit(step2Values: OwnerStep2Values) {
    const step1Valid = await ownerStep1Form.trigger();
    if (!step1Valid) {
      goBackToOwnerStep1();
      return;
    }
    setOwnerError(null);
    const step1Values = ownerStep1Form.getValues();

    try {
      await registerOwnerRequest({
        fullName: step1Values.fullName.trim(),
        businessEmail: step1Values.businessEmail.trim(),
        phone: step1Values.phone.trim(),
        password: step1Values.password,
        businessName: step2Values.businessName.trim(),
        businessAddress: step2Values.businessAddress.trim(),
      });
      const encodedEmail = encodeURIComponent(step1Values.businessEmail.trim());
      router.replace(`/owner/pending?email=${encodedEmail}`);
    } catch (err) {
      cancelRoleTurn();
      if (err instanceof ApiClientError) {
        setOwnerError(err.message);
      } else {
        setOwnerError('Unable to submit your partner application right now. Please try again.');
      }
    }
  }

  if (isInitializing || user) {
    return (
      <div className="flex min-h-[260px] items-center justify-center py-6">
        <AuthLoader size="md" label="Checking your session..." />
      </div>
    );
  }

  if (submitted) {
    const isOwnerSuccess = submitted.kind === 'owner';
    return (
      <div className="drivo-auth-toast-enter w-full">
        <div className="flex flex-col items-start gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6FAF9] text-[#007A74]">
            <MailCheck className="h-6 w-6" aria-hidden="true" />
          </div>

          <div className="space-y-1.5">
            <h1 className="font-heading text-2xl font-bold text-[#101D35]">
              Check your email
            </h1>
            <p className="text-sm text-[#64748B]">
              We sent verification instructions to{' '}
              <span className="font-semibold text-[#101D35]">{submitted.email}</span>.
            </p>
          </div>

          <AuthToast variant="success">{submitted.message}</AuthToast>

          {isOwnerSuccess && (
            <AuthToast variant="info" title="Pending Admin Approval">
              <div className="space-y-1 text-xs text-[#101D35]/90">
                <p>
                  <span className="font-semibold">{submitted.businessName}</span> stays in{' '}
                  <strong>pending</strong> status until reviewed by a Drivo administrator. Your
                  vehicles will remain hidden from public listings until approval.
                </p>
              </div>
            </AuthToast>
          )}

          <div className="grid w-full gap-2.5 pt-1 sm:grid-cols-2">
            <Link href={buildAuthHref('/login')} className="w-full">
              <PrimaryButton type="button">Continue to Sign in</PrimaryButton>
            </Link>
            {isOwnerSuccess ? (
              <Link href="/owner/pending" className="w-full">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[48px] w-full rounded-xl border-[#CBD5E1] font-semibold text-[#101D35]"
                >
                  <Clock className="mr-1.5 h-4 w-4 text-[#007A74]" aria-hidden="true" />
                  View Pending Status
                </Button>
              </Link>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={() => setSubmitted(null)}
                className="min-h-[48px] w-full rounded-xl border-[#CBD5E1] font-semibold text-[#101D35]"
              >
                Use another email
              </Button>
            )}
          </div>
        </div>

        <AuthFooter />
      </div>
    );
  }

  return (
    <div className="w-full">
      <AuthHeader
        headingRef={headingRef}
        title={mode === 'owner' ? 'Register your fleet business' : 'Create your Drivo account'}
        subtitle={
          mode === 'owner'
            ? 'Two quick steps to onboard your rental company for approval.'
            : 'Join Drivo to unlock verified bookings and instant rentals.'
        }
      />

      {/* Keep both forms mounted so toggling Customer <-> Owner preserves all typed values */}
      <div className={cn(mode === 'customer' ? 'mt-5 block' : 'hidden')}>
        <form onSubmit={customerForm.handleSubmit(onCustomerSubmit)} noValidate className="space-y-4">
          <AuthInput
            label="Full name"
            type="text"
            autoComplete="name"
            disabled={customerForm.formState.isSubmitting}
            error={customerForm.formState.errors.fullName?.message}
            {...customerForm.register('fullName')}
          />

          <AuthInput
            label="Email address"
            type="email"
            autoComplete="email"
            inputMode="email"
            disabled={customerForm.formState.isSubmitting}
            error={customerForm.formState.errors.email?.message}
            {...customerForm.register('email')}
          />

          <PasswordInput
            label="Password"
            autoComplete="new-password"
            disabled={customerForm.formState.isSubmitting}
            error={customerForm.formState.errors.password?.message}
            {...customerForm.register('password')}
          />

          <PasswordStrength password={watchedCustomerPassword} email={watchedCustomerEmail} />

          <PasswordInput
            label="Confirm password"
            autoComplete="new-password"
            disabled={customerForm.formState.isSubmitting}
            error={customerForm.formState.errors.confirmPassword?.message}
            {...customerForm.register('confirmPassword')}
          />

          <div>
            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#64748B]">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#00C2B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                aria-invalid={customerForm.formState.errors.acceptedTerms ? 'true' : undefined}
                aria-describedby={
                  customerForm.formState.errors.acceptedTerms ? 'customer-terms-error' : undefined
                }
                {...customerForm.register('acceptedTerms')}
              />
              <span>
                I agree to the{' '}
                <Link href="/terms" className="font-semibold text-[#007A74] hover:underline">
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link href="/privacy" className="font-semibold text-[#007A74] hover:underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            <FormError
              id="customer-terms-error"
              message={customerForm.formState.errors.acceptedTerms?.message}
            />
          </div>

          {customerError && (
            <AuthToast variant="error" onDismiss={() => setCustomerError(null)}>
              {customerRetryCountdown > 0
                ? `Too many registration attempts. Please try again in ${customerRetryCountdown}s.`
                : customerError}
            </AuthToast>
          )}

          <PrimaryButton
            type="submit"
            loading={customerForm.formState.isSubmitting}
            loadingLabel="Creating account..."
          >
            Create Customer Account
          </PrimaryButton>
        </form>
      </div>

      {/* Owner 2-step form */}
      <div className={cn(mode === 'owner' ? 'mt-5 block' : 'hidden')}>
        {/* 2-step progress indicator */}
        <div className="mb-4 space-y-2" aria-label="Owner registration progress">
          <div className="flex items-center justify-between text-xs font-semibold text-[#101D35]">
            <span className="flex items-center gap-1.5">
              <span
                className={cn(
                  'inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px]',
                  ownerStep === 1
                    ? 'bg-[#00C2B8] text-[#101D35]'
                    : 'bg-[#15803D] text-white',
                )}
              >
                {ownerStep > 1 ? <CheckCircle2 className="h-3.5 w-3.5" /> : '1'}
              </span>
              Owner Credentials
            </span>
            <span className="text-[#64748B]">Step {ownerStep} of 2</span>
            <span
              className={cn(
                'flex items-center gap-1.5',
                ownerStep === 2 ? 'text-[#101D35]' : 'text-[#64748B]',
              )}
            >
              <span
                className={cn(
                  'inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px]',
                  ownerStep === 2
                    ? 'bg-[#00C2B8] text-[#101D35]'
                    : 'bg-[#E2E8F0] text-[#64748B]',
                )}
              >
                2
              </span>
              Business Info
            </span>
          </div>
          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]"
            role="progressbar"
            aria-label="Owner registration progress"
            aria-valuemin={1}
            aria-valuemax={2}
            aria-valuenow={ownerStep}
          >
            <div
              style={{ transform: `scaleX(${ownerStep === 1 ? 0.5 : 1})` }}
              className="h-full w-full origin-left rounded-full bg-[#00C2B8] transition-transform duration-[240ms] ease-[var(--ease-out)] motion-reduce:transition-none"
            />
          </div>
          <span className="sr-only" aria-live="polite">
            {ownerStep === 1
              ? 'Step 1 of 2: Owner credentials'
              : 'Step 2 of 2: Business information'}
          </span>
        </div>

        {ownerError && (
          <AuthToast variant="error" className="mb-4" onDismiss={() => setOwnerError(null)}>
            {ownerError}
          </AuthToast>
        )}

        <form
          onSubmit={ownerStep1Form.handleSubmit(onOwnerStep1Valid)}
          noValidate
          className={cn(
            ownerStep === 1
              ? stepDirection === 'back'
                ? 'drivo-auth-step-back space-y-4'
                : 'space-y-4'
              : 'hidden',
          )}
        >
          <h2
            ref={ownerStep1HeadingRef}
            tabIndex={-1}
            className="text-sm font-bold text-[#101D35] outline-none"
          >
            Step 1 — Owner credentials
          </h2>
          <AuthInput
            label="Owner full name"
            type="text"
            autoComplete="name"
            error={ownerStep1Form.formState.errors.fullName?.message}
            {...ownerStep1Form.register('fullName')}
          />

          <AuthInput
            label="Business email"
            type="email"
            autoComplete="email"
            inputMode="email"
            hint="Used as your partner login and approval notifications email."
            error={ownerStep1Form.formState.errors.businessEmail?.message}
            {...ownerStep1Form.register('businessEmail')}
          />

          <AuthInput
            label="Business phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            error={ownerStep1Form.formState.errors.phone?.message}
            {...ownerStep1Form.register('phone')}
          />

          <PasswordInput
            label="Password"
            autoComplete="new-password"
            error={ownerStep1Form.formState.errors.password?.message}
            {...ownerStep1Form.register('password')}
          />

          <PasswordStrength password={watchedOwnerPassword} email={watchedOwnerEmail} />

          <PasswordInput
            label="Confirm password"
            autoComplete="new-password"
            error={ownerStep1Form.formState.errors.confirmPassword?.message}
            {...ownerStep1Form.register('confirmPassword')}
          />

          <PrimaryButton type="submit">
            <span>Continue to Business Details</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </PrimaryButton>
        </form>

        <form
          onSubmit={ownerStep2Form.handleSubmit(onOwnerStep2Submit)}
          noValidate
          className={cn(
            ownerStep === 2
              ? stepDirection === 'forward'
                ? 'drivo-auth-step-forward space-y-4'
                : 'space-y-4'
              : 'hidden',
          )}
        >
          <h2
            ref={ownerStep2HeadingRef}
            tabIndex={-1}
            className="text-sm font-bold text-[#101D35] outline-none"
          >
            Step 2 — Business information
          </h2>
          <AuthInput
            label="Business / Rental Company Name"
            type="text"
            autoComplete="organization"
            disabled={ownerStep2Form.formState.isSubmitting}
            error={ownerStep2Form.formState.errors.businessName?.message}
            {...ownerStep2Form.register('businessName')}
          />

          <AuthInput
            label="Primary Branch / Business Address"
            type="text"
            autoComplete="street-address"
            disabled={ownerStep2Form.formState.isSubmitting}
            error={ownerStep2Form.formState.errors.businessAddress?.message}
            {...ownerStep2Form.register('businessAddress')}
          />

          <AuthToast variant="info">
            New partner accounts stay <strong>pending</strong> until an Admin reviews your business
            details. Fleet listings stay private until approved.
          </AuthToast>

          <div>
            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#64748B]">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-[#CBD5E1] accent-[#00C2B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                aria-invalid={ownerStep2Form.formState.errors.acceptedTerms ? 'true' : undefined}
                aria-describedby={
                  ownerStep2Form.formState.errors.acceptedTerms ? 'owner-terms-error' : undefined
                }
                {...ownerStep2Form.register('acceptedTerms')}
              />
              <span>
                I accept the{' '}
                <Link href="/terms" className="font-semibold text-[#007A74] hover:underline">
                  Terms of Service
                </Link>{' '}
                and{' '}
                <Link href="/privacy" className="font-semibold text-[#007A74] hover:underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            <FormError
              id="owner-terms-error"
              message={ownerStep2Form.formState.errors.acceptedTerms?.message}
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <Button
              type="button"
              variant="outline"
              disabled={ownerStep2Form.formState.isSubmitting}
              onClick={goBackToOwnerStep1}
              className="min-h-[48px] rounded-xl border-[#CBD5E1] font-semibold text-[#101D35]"
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Back
            </Button>
            <div className="sm:col-span-2">
              <PrimaryButton
                type="submit"
                loading={ownerStep2Form.formState.isSubmitting}
                loadingLabel="Submitting..."
              >
                Submit Partner Application
              </PrimaryButton>
            </div>
          </div>
        </form>
      </div>

      <p className="mt-5 text-center text-sm text-[#64748B]">
        Already have an account?{' '}
        <Link
          href={buildAuthHref('/login')}
          className="font-semibold text-[#007A74] transition-colors hover:text-[#101D35] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
        >
          Sign in
        </Link>
      </p>

      <AuthFooter />
    </div>
  );
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[260px] items-center justify-center py-6">
          <AuthLoader size="md" label="Loading registration..." />
        </div>
      }
    >
      <SignupContent />
    </Suspense>
  );
}
