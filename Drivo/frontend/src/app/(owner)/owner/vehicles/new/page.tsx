'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { OwnerBusinessGate } from '@/components/owner/OwnerBusinessGate';
import { Button } from '@/components/ui/button';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { ErrorState } from '@/components/ui/state-blocks';
import { createOwnerVehicleDraftRequest, mapListingApiError } from '@/lib/api/listings';

function NewVehicleDraftCreator() {
  const router = useRouter();
  const startedRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (startedRef.current) {
      return;
    }
    startedRef.current = true;

    createOwnerVehicleDraftRequest({})
      .then((draft) => {
        router.replace(`/owner/vehicles/${draft.id}/edit`);
      })
      .catch((err) => {
        setErrorMsg(mapListingApiError(err));
      });
  }, [router]);

  if (errorMsg) {
    return (
      <div className="mx-auto max-w-xl space-y-4 px-4 py-12 sm:px-6">
        <ErrorState title="Could not start a new listing" message={errorMsg} />
        <Link href="/owner/vehicles" className="inline-block">
          <Button variant="outline" className="min-h-[44px] border-[#CBD5E1] text-[#101D35]">
            Go back to your vehicles
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-[60dvh] items-center justify-center px-4">
      <DrivoLoader size="md" showLabel label="Creating a new listing draft..." />
    </div>
  );
}

export default function NewOwnerVehiclePage() {
  return (
    <RoleGuard allowedRoles={['OWNER']}>
      <main className="min-h-[calc(100dvh-4.25rem)] bg-[#F8FAFC]">
        <OwnerBusinessGate>{() => <NewVehicleDraftCreator />}</OwnerBusinessGate>
      </main>
    </RoleGuard>
  );
}
