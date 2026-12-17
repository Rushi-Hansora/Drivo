import { SmoothScrollProvider } from '@/components/motion/SmoothScrollProvider';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <SmoothScrollProvider>{children}</SmoothScrollProvider>;
}
