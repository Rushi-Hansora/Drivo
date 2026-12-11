'use client';

import { ClipboardCheck, LockKeyhole, ShieldCheck, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiClientError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/auth-store';
import { getDefaultDashboardForRole, sanitizeNextPath } from '@/lib/auth/redirect';
import type { UserRole } from '@/lib/auth/types';

const isDevelopment = process.env.NODE_ENV === 'development';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, devLogin } = useAuth();

  const reason = searchParams.get('reason');
  const nextParam = searchParams.get('next');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [devRoleLoading, setDevRoleLoading] = useState<UserRole | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const user = await login(email, password);
      const fallback = getDefaultDashboardForRole(user.role);
      const target = sanitizeNextPath(nextParam, fallback);
      router.replace(target);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Unable to sign in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDevLogin(role: UserRole) {
    setDevRoleLoading(role);
    setError(null);

    try {
      const user = await devLogin(role);
      const fallback = getDefaultDashboardForRole(user.role);
      const target = sanitizeNextPath(nextParam, fallback);
      router.replace(target);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError(`Unable to perform dev login for ${role}.`);
      }
    } finally {
      setDevRoleLoading(null);
    }
  }

  return (
    <main className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-md items-center px-6 py-12">
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <LockKeyhole className="h-5 w-5" />
            Sign in to Drivo
          </CardTitle>
          <CardDescription>Access your Customer, Staff, or Admin account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {reason === 'session_ended' && (
            <Alert variant="warning">Your session has ended. Please sign in again.</Alert>
          )}
          {reason === 'reauth' && (
            <Alert variant="warning">
              Please sign in again to confirm your identity before performing sensitive actions.
            </Alert>
          )}
          {reason === 'logged_out' && (
            <Alert variant="default">You were signed out from another tab.</Alert>
          )}
          {error && <Alert variant="error">{error}</Alert>}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-muted-foreground underline hover:text-foreground"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
              />
            </div>

            <Button type="submit" className="w-full" disabled={submitting || devRoleLoading !== null}>
              {submitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          {isDevelopment && (
            <div className="space-y-2.5 border-t border-border pt-4">
              <p className="text-center text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Development Quick Login
              </p>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={submitting || devRoleLoading !== null}
                  onClick={() => void handleDevLogin('CUSTOMER')}
                >
                  <User className="h-3.5 w-3.5" />
                  {devRoleLoading === 'CUSTOMER' ? '...' : 'Customer'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={submitting || devRoleLoading !== null}
                  onClick={() => void handleDevLogin('STAFF')}
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  {devRoleLoading === 'STAFF' ? '...' : 'Staff'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={submitting || devRoleLoading !== null}
                  onClick={() => void handleDevLogin('ADMIN')}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {devRoleLoading === 'ADMIN' ? '...' : 'Admin'}
                </Button>
              </div>
            </div>
          )}

          <p className="text-center text-sm text-muted-foreground">
            New customer?{' '}
            <Link href="/register" className="font-medium text-foreground underline">
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-muted-foreground">
          Loading sign-in...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
