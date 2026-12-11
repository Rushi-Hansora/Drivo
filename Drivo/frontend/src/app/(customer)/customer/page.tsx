'use client';

import { MailWarning, Shield, User } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ApiClientError, apiFetch } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-store';

function CustomerDashboardContent() {
  const { user } = useAuth();
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Customer Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Welcome back, {user?.fullName} ({user?.email})
          </p>
        </div>
        <Badge variant={user?.emailVerified ? 'success' : 'warning'}>
          {user?.emailVerified ? 'Email Verified' : 'Email Unverified'}
        </Badge>
      </div>

      {!user?.emailVerified && (
        <Alert variant="warning" className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <MailWarning className="h-4 w-4" />
            Verify your email address before future booking modules are enabled.
          </span>
          <Button size="sm" variant="outline" disabled={sending} onClick={() => void handleResend()}>
            {sending ? 'Sending...' : 'Resend verification email'}
          </Button>
        </Alert>
      )}

      {notice && <Alert variant="success">{notice}</Alert>}
      {error && <Alert variant="error">{error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="h-4 w-4" />
              Account Profile
            </CardTitle>
            <CardDescription>Role: {user?.role} • Active session authenticated</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Vehicle discovery, KYC verification, and booking workflows will appear here in upcoming
            weeks.
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Shield className="h-4 w-4" />
              Account Security
            </CardTitle>
            <CardDescription>Manage password and active device sessions.</CardDescription>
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

export default function CustomerDashboardPage() {
  return (
    <RoleGuard allowedRoles={['CUSTOMER']}>
      <CustomerDashboardContent />
    </RoleGuard>
  );
}
