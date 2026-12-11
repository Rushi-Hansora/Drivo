'use client';

import { MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ApiClientError, apiFetch } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-store';

const inFlightVerifications = new Map<string, Promise<string>>();

function verifyEmailOnce(token: string): Promise<string> {
  const existing = inFlightVerifications.get(token);
  if (existing) {
    return existing;
  }

  const request = apiFetch<{ message: string }>('/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ token }),
    skipAuth: true,
    skipAuthRetry: true,
  }).then(({ data }) => data.message);

  inFlightVerifications.set(token, request);
  return request;
}

export function VerifyEmailClient() {
  const { refreshUser } = useAuth();
  const extractedTokenRef = useRef<string | null>(null);
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    let active = true;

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

    const token = extractedTokenRef.current;
    if (!token) {
      setStatus('error');
      setMessage('Verification link is missing or invalid.');
      return;
    }

    (async () => {
      try {
        const msg = await verifyEmailOnce(token);
        await refreshUser();
        if (active) {
          setStatus('success');
          setMessage(msg);
        }
      } catch (err) {
        if (active) {
          setStatus('error');
          setMessage(
            err instanceof ApiClientError ? err.message : 'Verification link is invalid or expired.',
          );
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [refreshUser]);

  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-md items-center px-6 py-12">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MailCheck className="h-5 w-5" />
            Email Verification
          </CardTitle>
          <CardDescription>Confirming your Drivo account email ownership.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert
            variant={
              status === 'success' ? 'success' : status === 'error' ? 'error' : 'default'
            }
          >
            {message}
          </Alert>
          <Link href="/login">
            <Button className="w-full" variant={status === 'success' ? 'default' : 'outline'}>
              Continue to sign in
            </Button>
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
