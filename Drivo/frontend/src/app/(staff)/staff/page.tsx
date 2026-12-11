'use client';

import { ClipboardCheck, Shield } from 'lucide-react';
import Link from 'next/link';
import { RoleGuard } from '@/components/auth/role-guard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/lib/auth/auth-store';

function StaffDashboardContent() {
  const { user } = useAuth();

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Staff Operations Desk</h1>
          <p className="text-sm text-muted-foreground">
            Signed in as {user?.fullName} ({user?.email})
          </p>
        </div>
        <Badge variant="secondary">{user?.role}</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="h-4 w-4" />
              Daily Pickups &amp; Inspections
            </CardTitle>
            <CardDescription>Branch handover queues and KYC checks</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Pickup/return inspection workflows and KYC review queues will be mounted here in Month
            2.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4" />
              Account Security
            </CardTitle>
            <CardDescription>Manage your staff password and active sessions.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/account/security">
              <Button variant="outline" size="sm">
                Open Security Settings
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

export default function StaffDashboardPage() {
  return (
    <RoleGuard allowedRoles={['STAFF']}>
      <StaffDashboardContent />
    </RoleGuard>
  );
}
