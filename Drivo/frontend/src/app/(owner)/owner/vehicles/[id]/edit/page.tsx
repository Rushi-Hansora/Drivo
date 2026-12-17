'use client';

import { useParams } from 'next/navigation';
import { Suspense } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { OwnerBusinessGate } from '@/components/owner/OwnerBusinessGate';
import { VehicleListingWizard } from '@/components/owner/VehicleListingWizard';
import { ListingSkeleton } from '@/components/ui/state-blocks';

function EditVehicleWizardWrapper() {
  const { id } = useParams<{ id: string }>();
  return <VehicleListingWizard vehicleId={id} />;
}

export default function EditOwnerVehiclePage() {
  return (
    <RoleGuard allowedRoles={['OWNER']}>
      <main className="min-h-[calc(100dvh-4.25rem)] bg-[#F8FAFC]">
        <OwnerBusinessGate>
          {() => (
            <Suspense
              fallback={
                <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
                  <ListingSkeleton cards={3} />
                </div>
              }
            >
              <EditVehicleWizardWrapper />
            </Suspense>
          )}
        </OwnerBusinessGate>
      </main>
    </RoleGuard>
  );
}
