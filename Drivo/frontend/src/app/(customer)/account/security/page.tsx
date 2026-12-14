'use client';

import { KeyRound, Laptop, LogOut, Trash2 } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiClientError, apiFetch } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-store';
import type { SessionInfo } from '@/lib/auth/types';

function SecurityContent() {
  const { logoutAll } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);
  const [passMessage, setPassMessage] = useState<string | null>(null);
  const [passError, setPassError] = useState<string | null>(null);

  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    setSessionError(null);
    try {
      const { data } = await apiFetch<{ sessions: SessionInfo[] }>('/auth/sessions');
      setSessions(data.sessions);
    } catch (err) {
      setSessionError(
        err instanceof ApiClientError ? err.message : 'Unable to load active sessions.',
      );
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  async function handleChangePassword(event: FormEvent) {
    event.preventDefault();
    setChangingPass(true);
    setPassMessage(null);
    setPassError(null);

    try {
      const { data } = await apiFetch<{ message: string }>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPassMessage(`${data.message} All other sessions were signed out.`);
      setCurrentPassword('');
      setNewPassword('');
      await loadSessions();
    } catch (err) {
      setPassError(err instanceof ApiClientError ? err.message : 'Failed to change password.');
    } finally {
      setChangingPass(false);
    }
  }

  async function handleRevokeSession(sessionId: string) {
    try {
      await apiFetch<void>(`/auth/sessions/${encodeURIComponent(sessionId)}`, {
        method: 'DELETE',
      });
      await loadSessions();
    } catch (err) {
      setSessionError(
        err instanceof ApiClientError ? err.message : 'Unable to revoke session.',
      );
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Account Security</h1>
          <p className="text-sm text-muted-foreground">
            Update your password and manage active sign-in sessions across devices.
          </p>
        </div>
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => void logoutAll()}>
          <LogOut className="h-4 w-4" />
          Sign out all devices
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="h-4 w-4" />
            Change Password
          </CardTitle>
          <CardDescription>
            Changing your password signs out all other active sessions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {passMessage && <Alert variant="success">{passMessage}</Alert>}
          {passError && <Alert variant="error">{passError}</Alert>}
          <form onSubmit={(e) => void handleChangePassword(e)} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="currentPassword">Current password</Label>
              <Input
                id="currentPassword"
                type="password"
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="newPassword">New password (12–128 chars)</Label>
              <Input
                id="newPassword"
                type="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={changingPass}>
                {changingPass ? 'Updating...' : 'Update Password'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Laptop className="h-4 w-4" />
            Active Sessions
          </CardTitle>
          <CardDescription>Sessions expire automatically 7 days after sign-in.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {sessionError && <Alert variant="error">{sessionError}</Alert>}
          {loadingSessions ? (
            <div className="flex justify-center py-4">
              <DrivoLoader size="sm" showLabel label="Loading active sessions..." delayMs={0} />
            </div>
          ) : sessions.length === 0 ? (
            <p className="text-sm text-muted-foreground">No active sessions found.</p>
          ) : (
            <div className="space-y-2">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3 text-sm"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 font-medium">
                      <span>{s.userAgent ?? 'Unknown client'}</span>
                      {s.current && <Badge variant="success">Current</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      IP: {s.ipAddress ?? 'unknown'} • Signed in:{' '}
                      {new Date(s.createdAt).toLocaleString()} • Expires:{' '}
                      {new Date(s.expiresAt).toLocaleDateString()}
                    </p>
                  </div>
                  {!s.current && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      onClick={() => void handleRevokeSession(s.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Revoke
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

export default function SecurityPage() {
  return (
    <RoleGuard allowedRoles={['CUSTOMER', 'OWNER', 'STAFF', 'ADMIN']}>
      <SecurityContent />
    </RoleGuard>
  );
}
