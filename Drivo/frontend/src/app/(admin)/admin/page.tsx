'use client';

import { m } from 'motion/react';
import {
  Bell,
  Building2,
  CarFront,
  CheckCircle2,
  Clock,
  PencilLine,
  RefreshCw,
  Shield,
  UserCog,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiClientError, apiFetch } from '@/lib/api/client';
import { fetchAdminOwnerApplicationsRequest } from '@/lib/auth/auth-api';
import { useAuth } from '@/lib/auth/auth-store';
import type { AdminOwnerApplicationsResponse } from '@/types/auth';

function AdminOverviewContent() {
  const { user } = useAuth();

  const [overview, setOverview] = useState<AdminOwnerApplicationsResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  const [targetUserId, setTargetUserId] = useState('');
  const [targetStatus, setTargetStatus] = useState<'ACTIVE' | 'SUSPENDED'>('SUSPENDED');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    setOverviewError(null);
    try {
      const data = await fetchAdminOwnerApplicationsRequest({
        status: 'PENDING',
        page: 1,
        limit: 5,
        skipGlobalLoader: true,
      });
      setOverview(data);
    } catch (err) {
      setOverviewError(
        err instanceof ApiClientError ? err.message : 'Unable to load owner application counts.',
      );
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  async function handleStatusUpdate(event: FormEvent) {
    event.preventDefault();
    setUpdatingStatus(true);
    setStatusMessage(null);
    setStatusError(null);

    try {
      const { data } = await apiFetch<{ user: { id: string; email: string; status: string } }>(
        `/admin/users/${encodeURIComponent(targetUserId.trim())}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ status: targetStatus }),
        },
      );
      setStatusMessage(`Updated ${data.user.email} status to ${data.user.status}.`);
      setTargetUserId('');
    } catch (err) {
      setStatusError(
        err instanceof ApiClientError ? err.message : 'Unable to update user status.',
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  const counts = overview?.counts ?? {
    PENDING: 0,
    CHANGES_REQUESTED: 0,
    APPROVED: 0,
    REJECTED: 0,
    SUSPENDED: 0,
  };

  const countItems = [
    {
      label: 'Pending review',
      count: counts.PENDING,
      href: '/admin/owners?status=PENDING',
      Icon: Clock,
      iconClass: 'text-[#101D35]',
    },
    {
      label: 'Changes requested',
      count: counts.CHANGES_REQUESTED,
      href: '/admin/owners?status=CHANGES_REQUESTED',
      Icon: PencilLine,
      iconClass: 'text-[#B45309]',
    },
    {
      label: 'Approved',
      count: counts.APPROVED,
      href: '/admin/owners?status=APPROVED',
      Icon: CheckCircle2,
      iconClass: 'text-[#007A74]',
    },
    {
      label: 'Rejected',
      count: counts.REJECTED,
      href: '/admin/owners?status=REJECTED',
      Icon: XCircle,
      iconClass: 'text-[#DC2626]',
    },
  ];

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold text-[#101D35]">Admin Overview</h1>
          <p className="text-sm text-[#64748B]">
            Signed in as {user?.fullName} ({user?.email})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/admin/vehicles">
            <Button variant="brand" size="sm" className="gap-1.5 rounded-lg">
              <CarFront className="h-4 w-4" aria-hidden="true" />
              Vehicle moderation
            </Button>
          </Link>
          <Link href="/admin/owners">
            <Button variant="outline" size="sm" className="gap-1.5 rounded-lg border-[#E2E8F0]">
              <Building2 className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
              Owner approvals
            </Button>
          </Link>
          <Link href="/admin/notifications">
            <Button variant="outline" size="sm" className="gap-1.5 rounded-lg border-[#E2E8F0]">
              <Bell className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
              Notifications
            </Button>
          </Link>
          <Link href="/account/security">
            <Button variant="outline" size="sm" className="gap-1.5 rounded-lg border-[#E2E8F0]">
              <Shield className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
              Security
            </Button>
          </Link>
        </div>
      </div>

      {loadingOverview ? (
        <div className="flex justify-center rounded-xl border border-[#E2E8F0] bg-white py-10">
          <DrivoLoader size="md" showLabel label="Loading overview..." delayMs={0} />
        </div>
      ) : overviewError ? (
        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
            <p className="text-sm text-[#DC2626]">{overviewError}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadOverview()}
              className="gap-1.5"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {countItems.map((item, idx) => {
              const Icon = item.Icon;
              return (
                <m.div
                  key={item.label}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: idx * 0.03 }}
                >
                  <Link href={item.href} className="block">
                    <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none transition-colors hover:border-[#007A74]">
                      <CardContent className="flex items-center justify-between p-5">
                        <div className="space-y-1">
                          <p className="text-xs font-medium text-[#64748B]">{item.label}</p>
                          <p className="font-heading text-2xl font-bold text-[#101D35]">
                            {item.count}
                          </p>
                        </div>
                        <Icon className={`h-5 w-5 ${item.iconClass}`} aria-hidden="true" />
                      </CardContent>
                    </Card>
                  </Link>
                </m.div>
              );
            })}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none lg:col-span-2">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="font-heading text-base text-[#101D35]">
                    Oldest pending applications
                  </CardTitle>
                  <CardDescription>
                    Applications waiting longest for administrator review
                  </CardDescription>
                </div>
                <Link
                  href="/admin/owners"
                  className="text-xs font-semibold text-[#007A74] hover:underline"
                >
                  View all
                </Link>
              </CardHeader>
              <CardContent>
                {overview && overview.applications.length === 0 ? (
                  <p className="py-6 text-sm text-[#64748B]">
                    No pending owner applications right now.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E2E8F0]">
                    {overview?.applications.map((app) => (
                      <div
                        key={app.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[#101D35]">{app.businessName}</p>
                          <p className="text-xs text-[#64748B]">
                            {app.owner.fullName} ({app.owner.email}) • Submitted{' '}
                            {new Date(app.submittedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <Link href={`/admin/owners/${app.id}`}>
                          <Button
                            variant="outline"
                            size="sm"
                            className="rounded-lg border-[#E2E8F0] text-[#101D35]"
                          >
                            Review
                          </Button>
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 font-heading text-base text-[#101D35]">
                  <UserCog className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
                  Users
                </CardTitle>
                <CardDescription>
                  Suspend or reactivate another user account (requires recent sign-in within 15 min)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {statusMessage && <Alert variant="success">{statusMessage}</Alert>}
                {statusError && <Alert variant="error">{statusError}</Alert>}
                <form onSubmit={(e) => void handleStatusUpdate(e)} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="targetUserId">User ID (UUID)</Label>
                    <Input
                      id="targetUserId"
                      required
                      value={targetUserId}
                      onChange={(e) => setTargetUserId(e.target.value)}
                      placeholder="User UUID"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="targetStatus">Status</Label>
                    <select
                      id="targetStatus"
                      value={targetStatus}
                      onChange={(e) => setTargetStatus(e.target.value as 'ACTIVE' | 'SUSPENDED')}
                      className="flex h-9 w-full rounded-lg border border-[#E2E8F0] bg-white px-3 py-1 text-sm text-[#101D35] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                    >
                      <option value="SUSPENDED">SUSPENDED</option>
                      <option value="ACTIVE">ACTIVE</option>
                    </select>
                  </div>
                  <Button
                    type="submit"
                    variant="outline"
                    className="w-full rounded-lg border-[#E2E8F0] text-[#101D35]"
                    disabled={updatingStatus}
                  >
                    {updatingStatus ? 'Updating...' : 'Apply status'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </main>
  );
}

export default function AdminDashboardPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <AdminOverviewContent />
    </RoleGuard>
  );
}
