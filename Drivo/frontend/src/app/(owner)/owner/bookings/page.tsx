// Added 2026-12-30 (Ticket KYC-05)
'use client';

import { type FormEvent, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { BookingCustomerKycPanel } from '@/components/owner/BookingCustomerKycPanel';
import { OwnerBusinessGate } from '@/components/owner/OwnerBusinessGate';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function OwnerBookingsContent() {
    const [inputId, setInputId] = useState('');
    const [activeBookingId, setActiveBookingId] = useState<string | null>(null);
    const [validationError, setValidationError] = useState<string | null>(null);

    function handleLookup(event: FormEvent) {
        event.preventDefault();
        const trimmed = inputId.trim();
        if (!UUID_REGEX.test(trimmed)) {
            setValidationError('Enter a valid booking UUID.');
            return;
        }
        setValidationError(null);
        setActiveBookingId(trimmed);
    }

    return (
        <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
            <PageHeader
                backHref="/owner"
                backLabel="Back to owner dashboard"
                title="Booking Handover KYC"
                description="Scoped Tier-2 verification for customers picking up vehicles from your approved fleet."
            />

            <Card>
                <CardHeader>
                    <CardTitle className="text-base text-[#101D35]">Open Booking Check</CardTitle>
                    <CardDescription>
                        Paste a booking UUID belonging to one of your fleet vehicles (full booking list arrives
                        in Phase 09).
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleLookup} className="flex flex-col gap-2.5 sm:flex-row">
                        <Input
                            value={inputId}
                            onChange={(e) => setInputId(e.target.value)}
                            placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                            className="flex-1"
                        />
                        <Button type="submit" variant="brand">
                            Load Handover Check
                        </Button>
                    </form>
                    {validationError && (
                        <p role="alert" className="mt-2 text-xs font-medium text-[#DC2626]">
                            {validationError}
                        </p>
                    )}
                </CardContent>
            </Card>

            {activeBookingId && <BookingCustomerKycPanel key={activeBookingId} bookingId={activeBookingId} />}
        </main>
    );
}

export default function OwnerBookingsPage() {
    return (
        <RoleGuard allowedRoles={['OWNER']}>
            <OwnerBusinessGate>{() => <OwnerBookingsContent />}</OwnerBusinessGate>
        </RoleGuard>
    );
}