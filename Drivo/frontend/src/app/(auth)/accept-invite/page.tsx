'use client';

import { ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiClientError, apiFetch } from '@/lib/api/client';

export default function AcceptInvitePage() {
  const extractedTokenRef = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (extractedTokenRef.current === null && typeof window !== 'undefined') {
      const hash = window.location.hash;
      const params = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
      extractedTokenRef.current = params.get('token') ?? '';
      if (hash) {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`,
        );
      }
    }

    const extracted = extractedTokenRef.current;
    if (!extracted) {
      setError('Invite link is missing or invalid.');
      return;
    }
    setToken(extracted);
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token) {
      setError('Invite link is missing or invalid.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload: Record<string, string> = { token, password };
      if (fullName.trim().length > 0) {
        payload.fullName = fullName.trim();
      }
      const { data } = await apiFetch<{ message: string }>('/auth/accept-invite', {
        method: 'POST',
        body: JSON.stringify(payload),
        skipAuth: true,
        skipAuthRetry: true,
      });
      setSuccess(data.message);
      setPassword('');
      setToken(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to accept invite.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-md items-center px-6 py-12">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" />
            Accept Staff Invite
          </CardTitle>
          <CardDescription>Set your password to activate your Drivo Staff account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && <Alert variant="error">{error}</Alert>}
          {success ? (
            <div className="space-y-4">
              <Alert variant="success">{success}</Alert>
              <Link href="/login">
                <Button className="w-full">Sign in to Staff Desk</Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full name (optional override)</Label>
                <Input
                  id="fullName"
                  minLength={2}
                  maxLength={100}
                  disabled={!token}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Leave blank to keep invited name"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password (12–128 characters)</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  maxLength={128}
                  disabled={!token}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 12 characters"
                />
              </div>

              <Button type="submit" className="w-full" disabled={submitting || !token}>
                {submitting ? 'Activating...' : 'Activate Staff Account'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
