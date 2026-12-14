'use client';

import { motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  PencilLine,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useCallback, useEffect, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { Input } from '@/components/ui/input';
import { ApiClientError } from '@/lib/api/client';
import { fetchAdminOwnerApplicationsRequest } from '@/lib/auth/auth-api';
import { cn } from '@/lib/utils';
import type { AdminOwnerApplicationsResponse, OwnerApprovalStatus } from '@/types/auth';

const TABS: ReadonlyArray<{ id: OwnerApprovalStatus; label: string }> = [
  { id: 'PENDING', label: 'Pending' },
  { id: 'CHANGES_REQUESTED', label: 'Changes requested' },
  { id: 'APPROVED', label: 'Approved' },
  { id: 'REJECTED', label: 'Rejected' },
];

function StatusChip({ status }: { status: OwnerApprovalStatus }) {
  switch (status) {
    case 'APPROVED':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#00C2B8]/40 bg-[#E6FAF9] px-2 py-0.5 text-xs font-semibold text-[#007A74]">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          Approved
        </span>
      );
    case 'CHANGES_REQUESTED':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#B45309]/30 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-[#B45309]">
          <PencilLine className="h-3.5 w-3.5" aria-hidden="true" />
          Changes requested
        </span>
      );
    case 'REJECTED':
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#DC2626]/30 bg-red-50 px-2 py-0.5 text-xs font-semibold text-[#DC2626]">
          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
          Rejected
        </span>
      );
    case 'PENDING':
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-0.5 text-xs font-semibold text-[#101D35]">
          <Clock className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
          Pending
        </span>
      );
  }
}

function AdminOwnersListContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawStatus = searchParams.get('status') as OwnerApprovalStatus | null;
  const activeTab: OwnerApprovalStatus =
    rawStatus && TABS.some((t) => t.id === rawStatus) ? rawStatus : 'PENDING';

  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<AdminOwnerApplicationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminOwnerApplicationsRequest({
        status: activeTab,
        search: appliedSearch,
        page,
        limit: 10,
        skipGlobalLoader: true,
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to load owner applications.',
      );
    } finally {
      setLoading(false);
    }
  }, [activeTab, appliedSearch, page]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  function selectTab(nextTab: OwnerApprovalStatus) {
    setPage(1);
    router.replace(`/admin/owners?status=${nextTab}`, { scroll: false });
  }

  function handleSearchSubmit(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  }

  const counts = data?.counts ?? {
    PENDING: 0,
    CHANGES_REQUESTED: 0,
    APPROVED: 0,
    REJECTED: 0,
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div className="space-y-1">
          <h1 className="font-heading text-2xl font-bold text-[#101D35]">Owner applications</h1>
          <p className="text-sm text-[#64748B]">
            Verify owner details, request corrections, or approve rental businesses.
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex w-full gap-2 sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search business or owner..."
              className="rounded-lg border-[#E2E8F0] pl-9"
              aria-label="Search owner applications"
            />
          </div>
          <Button
            type="submit"
            variant="outline"
            className="rounded-lg border-[#E2E8F0] text-[#101D35]"
          >
            Search
          </Button>
        </form>
      </div>

      {/* Tabs with animated underline */}
      <div
        role="tablist"
        aria-label="Application status filters"
        className="flex flex-wrap gap-1 border-b border-[#E2E8F0]"
      >
        {TABS.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => selectTab(tab.id)}
              className={cn(
                'relative px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]',
                selected ? 'font-semibold text-[#101D35]' : 'text-[#64748B] hover:text-[#101D35]',
              )}
            >
              <span>{tab.label}</span>
              <span className="ml-1.5 text-xs text-[#64748B]">({counts[tab.id]})</span>
              {selected && (
                <motion.span
                  layoutId="admin-owners-tab-underline"
                  transition={{ duration: 0.2 }}
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-[#00C2B8]"
                />
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex justify-center rounded-xl border border-[#E2E8F0] bg-white py-12">
          <DrivoLoader size="md" showLabel label="Loading applications..." delayMs={0} />
        </div>
      ) : error ? (
        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
            <p className="text-sm text-[#DC2626]">{error}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadList()}
              className="gap-1.5"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : !data || data.applications.length === 0 ? (
        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardContent className="p-8 text-left text-sm text-[#64748B]">
            No applications found under <strong>{TABS.find((t) => t.id === activeTab)?.label}</strong>
            .
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Desktop Compact Table */}
          <div className="hidden overflow-hidden rounded-xl border border-[#E2E8F0] bg-white md:block">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-4 py-3">Business</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {data.applications.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-semibold text-[#101D35]">{item.businessName}</td>
                    <td className="px-4 py-3 text-[#64748B]">
                      <span className="font-medium text-[#101D35]">{item.owner.fullName}</span>
                      <span className="block text-xs">{item.owner.email}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">
                      {new Date(item.submittedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <StatusChip status={item.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`/admin/owners/${item.id}`}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-lg border-[#E2E8F0] text-[#101D35]"
                        >
                          Open
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {data.applications.map((item, idx) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.18, delay: idx * 0.03 }}
              >
                <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-heading text-sm font-bold text-[#101D35]">
                          {item.businessName}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {item.owner.fullName} • {item.owner.email}
                        </p>
                      </div>
                      <StatusChip status={item.status} />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-xs text-[#64748B]">
                        Submitted {new Date(item.submittedAt).toLocaleDateString()}
                      </span>
                      <Link href={`/admin/owners/${item.id}`}>
                        <Button
                          variant="outline"
                          size="sm"
                          className="rounded-lg border-[#E2E8F0] text-[#101D35]"
                        >
                          Open
                        </Button>
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>

          {/* Pagination */}
          {data.pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-[#64748B]">
              <span>
                Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total}{' '}
                total)
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={data.pagination.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border-[#E2E8F0]"
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={data.pagination.page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border-[#E2E8F0]"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}

export default function AdminOwnersPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <Suspense
        fallback={
          <div className="flex min-h-[60vh] items-center justify-center">
            <DrivoLoader size="md" showLabel label="Loading applications..." />
          </div>
        }
      >
        <AdminOwnersListContent />
      </Suspense>
    </RoleGuard>
  );
}
