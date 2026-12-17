'use client';

import { useQuery } from '@tanstack/react-query';
import { Ban, Clock, FileEdit, XCircle } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ErrorState, ListingSkeleton } from '@/components/ui/state-blocks';
import { fetchOwnerBusinessRequest } from '@/lib/auth/auth-api';
import { mapListingApiError } from '@/lib/api/listings';
import type { OwnerBusinessDto } from '@/types/auth';

interface OwnerBusinessGateProps {
  children: (business: OwnerBusinessDto) => ReactNode;
}

export function OwnerBusinessGate({ children }: OwnerBusinessGateProps) {
  const query = useQuery({
    queryKey: ['owner', 'business'],
    queryFn: () => fetchOwnerBusinessRequest({ skipGlobalLoader: true }),
  });

  if (query.isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <ListingSkeleton cards={3} />
      </div>
    );
  }

  if (query.isError) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <ErrorState
          title="Could not verify your business account"
          message={mapListingApiError(query.error)}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  const business = query.data;
  if (!business) {
    return null;
  }

  if (business.status !== 'APPROVED') {
    const statusCopy: Record<
      string,
      { title: string; body: string; Icon: typeof Clock; tone: string }
    > = {
      PENDING: {
        title: 'Your business is waiting for approval',
        body: 'You can add and publish cars once an administrator approves your business application.',
        Icon: Clock,
        tone: 'text-[#007A74] bg-[#E6FAF9]',
      },
      CHANGES_REQUESTED: {
        title: 'Updates needed before listing cars',
        body: business.reviewMessage
          ? `Administrator note: ${business.reviewMessage}`
          : 'An administrator asked for updates to your business profile before you can list vehicles.',
        Icon: FileEdit,
        tone: 'text-[#B45309] bg-amber-50',
      },
      REJECTED: {
        title: 'Business application was not approved',
        body: business.reviewMessage
          ? `Reason: ${business.reviewMessage}`
          : 'Your business application was declined. Check your owner status page or contact support.',
        Icon: XCircle,
        tone: 'text-[#DC2626] bg-red-50',
      },
      SUSPENDED: {
        title: 'Car listing is paused for this business',
        body: 'Your business is currently suspended, so all public listings are hidden and adding new vehicles is disabled.',
        Icon: Ban,
        tone: 'text-[#DC2626] bg-red-50',
      },
    };

    const info = statusCopy[business.status] ?? statusCopy.PENDING!;
    const { Icon } = info;

    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardContent className="space-y-4 p-6">
            <div className={`inline-flex rounded-full p-3 ${info.tone}`}>
              <Icon className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-heading text-xl font-bold text-[#101D35]">{info.title}</h1>
              <p className="text-sm text-[#64748B]">{info.body}</p>
            </div>
            <Link href="/owner" className="inline-block">
              <Button variant="brand" className="min-h-[44px] font-bold text-[#101D35]">
                Open business status
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children(business)}</>;
}
