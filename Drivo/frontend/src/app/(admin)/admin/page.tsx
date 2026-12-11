'use client';

import { ShieldCheck, UserCog, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiClientError, apiFetch } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-store';

function AdminDashboardContent() {
  const { user } = useAuth();

  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [branchId, setBranchId] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteMessage, setInviteMessage] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);

  const [targetUserId, setTargetUserId] = useState('');
  const [targetStatus, setTargetStatus] = useState<'ACTIVE' | 'SUSPENDED'>('SUSPENDED');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  async function handleInvite(event: FormEvent) {
    event.preventDefault();
    setInviting(true);
    setInviteMessage(null);
    setInviteError(null);

    try {
      const payload: Record<string, string> = {
        fullName: inviteName,
        email: inviteEmail,
      };
      if (branchId.trim()) {
        payload.branchId = branchId.trim();
      }
      const { data } = await apiFetch<{ user: { id: string; email: string; status: string } }>(
        '/admin/staff/invite',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      setInviteMessage(`Invited ${data.user.email} (ID: ${data.user.id}, status: ${data.user.status}).`);
      setInviteName('');
      setInviteEmail('');
      setBranchId('');
    } catch (err) {
      setInviteError(err instanceof ApiClientError ? err.message : 'Unable to send staff invite.');
    } finally {
      setInviting(false);
    }
  }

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
    } catch (err) {
      setStatusError(
        err instanceof ApiClientError ? err.message : 'Unable to update user status.',
      );
    } finally {
      setUpdatingStatus(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Console</h1>
          <p className="text-sm text-muted-foreground">
            Signed in as {user?.fullName} ({user?.email})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="default" className="gap-1">
            <ShieldCheck className="h-3.5 w-3.5" />
            {user?.role}
          </Badge>
          <Link href="/account/security">
            <Button variant="outline" size="sm">
              Account Security
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4" />
              Invite Staff Member
            </CardTitle>
            <CardDescription>
              Requires recent authentication (15 min). Sends a 48-hour invite link.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {inviteMessage && <Alert variant="success">{inviteMessage}</Alert>}
            {inviteError && <Alert variant="error">{inviteError}</Alert>}
            <form onSubmit={(e) => void handleInvite(e)} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="inviteName">Full name</Label>
                <Input
                  id="inviteName"
                  required
                  minLength={2}
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Jordan Staff"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inviteEmail">Email</Label>
                <Input
                  id="inviteEmail"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="staff@drivo.local"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="branchId">Branch ID (optional UUID)</Label>
                <Input
                  id="branchId"
                  value={branchId}
                  onChange={(e) => setBranchId(e.target.value)}
                  placeholder="Optional branch UUID"
                />
              </div>
              <Button type="submit" className="w-full" disabled={inviting}>
                {inviting ? 'Sending invite...' : 'Send Staff Invite'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserCog className="h-4 w-4" />
              Update Account Status
            </CardTitle>
            <CardDescription>
              Suspend or reactivate another user&apos;s account (revokes all sessions on suspend).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {statusMessage && <Alert variant="success">{statusMessage}</Alert>}
            {statusError && <Alert variant="error">{statusError}</Alert>}
            <form onSubmit={(e) => void handleStatusUpdate(e)} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="targetUserId">Target User ID (UUID)</Label>
                <Input
                  id="targetUserId"
                  required
                  value={targetUserId}
                  onChange={(e) => setTargetUserId(e.target.value)}
                  placeholder="User UUID"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="targetStatus">New Status</Label>
                <select
                  id="targetStatus"
                  value={targetStatus}
                  onChange={(e) => setTargetStatus(e.target.value as 'ACTIVE' | 'SUSPENDED')}
                  className="flex h-9 w-full rounded-md border border-border bg-background px-3 py-1 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="SUSPENDED">SUSPENDED</option>
                  <option value="ACTIVE">ACTIVE</option>
                </select>
              </div>
              <Button type="submit" variant="outline" className="w-full" disabled={updatingStatus}>
                {updatingStatus ? 'Updating...' : 'Apply Account Status'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

export default function AdminDashboardPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <AdminDashboardContent />
    </RoleGuard>
  );
}
