'use client';

import type { ReactNode } from 'react';
import { AuthSlider } from '@/components/auth/auth-slider';

export { useAuthMode } from '@/components/auth/auth-slider';

interface AuthLayoutProps {
  children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
  return <AuthSlider>{children}</AuthSlider>;
}
