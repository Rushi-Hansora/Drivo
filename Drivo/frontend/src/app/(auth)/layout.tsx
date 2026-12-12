import { type ReactNode, Suspense } from 'react';
import { AuthLayout } from '@/components/auth/auth-layout';
import { AuthLoader } from '@/components/auth/auth-loader';

export default function AuthGroupLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AuthLoader fullScreen label="Loading authentication..." />}>
      <AuthLayout>{children}</AuthLayout>
    </Suspense>
  );
}
