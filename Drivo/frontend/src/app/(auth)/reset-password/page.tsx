'use client';

import { KeyRound } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiClientError, apiFetch } from '@/lib/api/client';

export default function ResetPasswordPage() {
  const extractedTokenRef = useRef<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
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
      setError('Password reset token is missing or invalid.');
      return;
    }
    setToken(extracted);
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token) {
      setError('Password reset token is missing or invalid.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const { data } = await apiFetch<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
        skipAuth: true,
        skipAuthRetry: true,
      });
      setSuccess(data.message);
      setNewPassword('');
      setToken(null);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to reset password right now.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-md items-center px-6 py-12">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5" />
            Reset Password
          </CardTitle>
          <CardDescription>Choose a new password (12–128 characters).</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && <Alert variant="error">{error}</Alert>}
          {success ? (
            <div className="space-y-4">
              <Alert variant="success">{success}</Alert>
              <Link href="/login">
                <Button className="w-full">Sign in with new password</Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="newPassword">New password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  maxLength={128}
                  disabled={!token}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 12 characters"
                />
              </div>
              <Button type="submit" className="w-full" disabled={submitting || !token}>
                {submitting ? 'Resetting...' : 'Reset password'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}
