import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { Navbar } from '@/components/layout/navbar';
import { MotionProvider } from '@/components/motion/motion-primitives';
import { GlobalLoadingOverlay } from '@/components/ui/global-loading-overlay';
import { NetworkProgressBar } from '@/components/ui/network-progress-bar';
import { AuthProvider } from '@/lib/auth/auth-store';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Drivo — Car Rental Management System',
  description: 'Your Journey, Your Ride. Full-stack multi-branch car rental management platform.',
  icons: {
    icon: '/drivo-icon.svg',
    apple: '/drivo-icon.svg',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${plusJakartaSans.variable}`}>
      <body className="min-h-screen antialiased">
        <MotionProvider>
          <AuthProvider>
            <NetworkProgressBar />
            <GlobalLoadingOverlay />
            <Navbar />
            {children}
          </AuthProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
