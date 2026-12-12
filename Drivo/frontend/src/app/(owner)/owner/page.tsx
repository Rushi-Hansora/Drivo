import { Building2, Car, ClipboardList, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function OwnerHomePage() {
  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Badge variant="secondary">Fleet Partner Workspace</Badge>
          </div>
          <h1 className="font-heading text-2xl font-bold text-[#101D35] sm:text-3xl">
            Owner Fleet Portal
          </h1>
          <p className="text-sm text-[#64748B]">
            Manage branch vehicles, partner onboarding status, and upcoming fleet operations.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link href="/owner/pending">
            <Button variant="outline" size="sm">
              Approval Status
            </Button>
          </Link>
          <Link href="/login?as=owner">
            <Button variant="brand" size="sm">
              Partner Sign in
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Car className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
              Fleet Inventory
            </CardTitle>
            <CardDescription>Vehicle listings unlock once Admin approves your branch.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-[#64748B]">
            Prepare pricing, vehicle categories, and pickup availability per branch.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardList className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
              Bookings &amp; Handover
            </CardTitle>
            <CardDescription>Track daily pickups, returns, and inspection checklists.</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-[#64748B]">
            Coordinated branch operations will plug directly into backend booking APIs.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
              Partner Compliance
            </CardTitle>
            <CardDescription>Admin-verified business identity &amp; active session protection.</CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-2 text-sm text-[#15803D]">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Owner module scaffold ready for backend integration.</span>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
