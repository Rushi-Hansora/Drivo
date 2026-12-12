'use client';

import { LogOut, Shield, UserCheck } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/auth-store';
import { getDefaultDashboardForRole } from '@/lib/auth/redirect';

export function Navbar() {
  const { user, isInitializing, logout } = useAuth();

  return (
    <header className="border-b border-border bg-card/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
          <Image
            src="/drivo-logo.jpg"
            alt="Drivo — Your Journey, Your Ride."
            width={36}
            height={36}
            priority
            className="h-9 w-9 rounded-md border border-border object-cover"
          />
          <div className="flex flex-col leading-none">
            <span className="text-base font-bold text-[#101D35]">Drivo</span>
            <span className="text-[10px] font-medium text-[#00C2B8]">Your Journey, Your Ride.</span>
          </div>
        </Link>

        <nav className="flex items-center gap-2 text-sm">
          {isInitializing ? (
            <span className="text-xs text-muted-foreground">Checking session...</span>
          ) : user ? (
            <>
              <Link href={getDefaultDashboardForRole(user.role)}>
                <Button variant="ghost" size="sm" className="gap-1.5">
                  <UserCheck className="h-4 w-4" />
                  Dashboard
                </Button>
              </Link>
              <Link href="/account/security">
                <Button variant="ghost" size="sm" className="gap-1.5">
                  <Shield className="h-4 w-4" />
                  Security
                </Button>
              </Link>
              <Badge variant="secondary" className="hidden sm:inline-flex">
                {user.role}
              </Badge>
              <Button variant="outline" size="sm" onClick={() => void logout()} className="gap-1.5">
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <Link href="/signup">
                <Button size="sm">Create account</Button>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
