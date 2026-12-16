import { notFound } from 'next/navigation';
import { AppMotionProvider } from '@/components/motion/MotionProvider';
import { MotionLabClient } from './MotionLabClient';

export const dynamic = 'force-dynamic';

export default function MotionLabPage() {
  if (process.env.MOTION_LAB !== '1') {
    notFound();
  }

  return (
    <AppMotionProvider>
      <MotionLabClient />
    </AppMotionProvider>
  );
}
