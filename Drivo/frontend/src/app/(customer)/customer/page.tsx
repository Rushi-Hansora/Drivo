'use client';

import {
  CalendarClock,
  Car,
  CheckCircle2,
  CreditCard,
  MailWarning,
  MapPin,
  Shield,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import {
  DashboardHero,
  DashboardMetricGrid,
  type DashboardMetric,
  SampleDataNotice,
} from '@/components/dashboard/dashboard-shell';
import { FadeSlideIn } from '@/components/motion/motion-primitives';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ApiClientError, apiFetch } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-store';
import { cn } from '@/lib/utils';
import { fetchCustomerKycRequest } from '@/lib/api/kyc';
import type { CustomerKycResponse } from '@/types/kyc';

const FLEET_PREVIEW = [
  {
    id: 'ev-crossover',
    category: 'Electric Crossover',
    model: 'Drivo Volt EV',
    rate: '$68 / day',
    seats: '5 seats • 420 km range',
    branch: 'Downtown Mobility Hub',
  },
  {
    id: 'family-suv',
    category: 'Family SUV',
    model: 'Drivo Coastal AWD',
    rate: '$84 / day',
    seats: '7 seats • Automatic',
    branch: 'Airport Terminal 2',
  },
  {
    id: 'city-sedan',
    category: 'City Compact',
    model: 'Drivo Aero Hybrid',
    rate: '$52 / day',
    seats: '5 seats • Hybrid',
    branch: 'Central Station Desk',
  },
];

function CustomerDashboardContent() {
  const { user } = useAuth();
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('ev-crossover');
  // Added 2026-12-30 (Ticket KYC-05)
  const [kycSummary, setKycSummary] = useState<CustomerKycResponse | null>(null);

  useEffect(() => {
    let active = true;
    void fetchCustomerKycRequest({ skipGlobalLoader: true })
      .then((res) => {
        if (active) setKycSummary(res);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  async function handleResend() {
    setSending(true);
    setNotice(null);
    setError(null);
    try {
      const { data } = await apiFetch<{ message: string }>('/auth/resend-verification', {
        method: 'POST',
      });
      setNotice(data.message);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to send verification email.');
    } finally {
      setSending(false);
    }
  }

  const metrics: DashboardMetric[] = [
    {
      label: 'Active Rentals',
      value: '1',
      helper: 'Drivo Volt EV • Return Fri 5 PM',
      Icon: Car,
      accent: 'teal',
    },
    {
      label: 'Upcoming Bookings',
      value: '2',
      helper: 'Next pickup: Airport Terminal 2',
      Icon: CalendarClock,
      accent: 'navy',
    },
    {
      label: 'Driver Verification',
      value:
        kycSummary?.kycStatus === 'APPROVED'
          ? kycSummary.isExpired
            ? 'Expired'
            : 'Verified'
          : kycSummary?.kycStatus === 'PENDING'
            ? 'In Review'
            : kycSummary?.kycStatus === 'CHANGES_REQUESTED'
              ? 'Action Needed'
              : 'Not Verified',
      helper:
        kycSummary?.kycStatus === 'APPROVED' && kycSummary.profile?.licenseExpiry
          ? `Valid until ${kycSummary.profile.licenseExpiry.slice(0, 10)}`
          : kycSummary?.kycStatus === 'CHANGES_REQUESTED'
            ? `${kycSummary.profile?.flaggedFields.length ?? 0} flagged fields to update`
            : 'Complete KYC for instant rentals',
      Icon: ShieldCheck,
      accent:
        kycSummary?.kycStatus === 'APPROVED' && !kycSummary.isExpired
          ? 'green'
          : kycSummary?.kycStatus === 'PENDING'
            ? 'teal'
            : 'amber',
    },
    {
      label: 'Loyalty Credits',
      value: '$45.00',
      helper: 'Applicable toward next rental',
      Icon: CreditCard,
      accent: 'teal',
    },
  ];

  const featuredVehicle =
    FLEET_PREVIEW.find((item) => item.id === selectedCategory) ?? FLEET_PREVIEW[0];

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <DashboardHero
        roleLabel="Customer Dashboard"
        title={`Welcome back, ${user?.fullName ?? 'Driver'}`}
        subtitle={`Signed in as ${user?.email ?? ''}. Track your active rentals, driver verification, and upcoming trips.`}
        badges={
          <Badge variant={user?.emailVerified ? 'success' : 'warning'}>
            {user?.emailVerified ? 'Email Verified' : 'Email Unverified'}
          </Badge>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href="/customer/kyc">
              <Button variant="brand" size="sm" className="gap-1.5">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                {kycSummary?.kycStatus === 'APPROVED' ? 'View KYC' : 'Complete KYC'}
              </Button>
            </Link>
            <Link href="/account/security">
              <Button variant="outline" size="sm" className="gap-1.5 border-[#CBD5E1] bg-white">
                <Shield className="h-4 w-4" aria-hidden="true" />
                Account Security
              </Button>
            </Link>
          </div>
        }

      />

      {!user?.emailVerified && (
        <Alert variant="warning" className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <MailWarning className="h-4 w-4 shrink-0" aria-hidden="true" />
            Verify your email address before future booking modules are enabled.
          </span>
          <Button size="sm" variant="outline" disabled={sending} onClick={() => void handleResend()}>
            {sending ? 'Sending...' : 'Resend verification email'}
          </Button>
        </Alert>
      )}

      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <DashboardMetricGrid metrics={metrics} />

      <FadeSlideIn delay={0.12}>
        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base text-[#101D35]">
                  <Sparkles className="h-4 w-4 text-[#00C2B8]" aria-hidden="true" />
                  Quick Fleet Preview
                </CardTitle>
                <CardDescription>
                  Explore sample Drivo categories ready at nearby branches.
                </CardDescription>
              </div>
              <SampleDataNotice moduleLabel="Fleet & Booking" />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-2.5 sm:grid-cols-3">
                {FLEET_PREVIEW.map((item) => {
                  const active = item.id === selectedCategory;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedCategory(item.id)}
                      className={cn(
                        'rounded-xl border p-3.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]',
                        active
                          ? 'border-[#00C2B8] bg-[#E6FAF9]/75 shadow-xs'
                          : 'border-[#E2E8F0] bg-white hover:border-[#64748B]/50',
                      )}
                    >
                      <p className="text-xs font-semibold text-[#007A74]">{item.category}</p>
                      <p className="mt-1 font-heading text-sm font-bold text-[#101D35]">
                        {item.model}
                      </p>
                      <p className="mt-1 text-xs font-semibold text-[#101D35]">{item.rate}</p>
                    </button>
                  );
                })}
              </div>

              {featuredVehicle && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-heading text-base font-bold text-[#101D35]">
                        {featuredVehicle.model}
                      </span>
                      <Badge variant="secondary">{featuredVehicle.rate}</Badge>
                    </div>
                    <p className="text-xs text-[#64748B]">{featuredVehicle.seats}</p>
                    <p className="flex items-center gap-1.5 text-xs font-medium text-[#101D35]">
                      <MapPin className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
                      {featuredVehicle.branch}
                    </p>
                  </div>
                  <Badge variant="success" className="gap-1">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Available in Sample Preview
                  </Badge>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base text-[#101D35]">
                <User className="h-4 w-4 text-[#00C2B8]" aria-hidden="true" />
                Account &amp; Security
              </CardTitle>
              <CardDescription>
                Role: {user?.role} • Active authenticated session
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-[#64748B]">
              <p>
                Keep your password up to date and inspect signed-in devices across your active
                sessions.
              </p>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                <p className="font-semibold text-[#101D35]">Active Trip Highlight (Sample)</p>
                <p className="mt-1">Booking #DRV-2041 • Downtown Mobility Hub</p>
                <p className="mt-0.5 text-[#007A74]">Digital inspection checklist verified</p>
              </div>
              <Link href="/account/security" className="block pt-1">
                <Button variant="outline" size="sm" className="w-full">
                  Manage Password &amp; Sessions
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </FadeSlideIn>
    </main>
  );
}

export default function CustomerDashboardPage() {
  return (
    <RoleGuard allowedRoles={['CUSTOMER']}>
      <CustomerDashboardContent />
    </RoleGuard>
  );
}
