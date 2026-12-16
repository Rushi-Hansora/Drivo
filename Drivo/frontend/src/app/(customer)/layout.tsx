import type { ReactNode } from 'react';
import { AppMotionProvider } from '@/components/motion/MotionProvider';

export default function CustomerGroupLayout({ children }: { children: ReactNode }) {
  return <AppMotionProvider>{children}</AppMotionProvider>;
}
