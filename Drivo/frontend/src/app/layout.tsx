import type { Metadata } from 'next';
import { Manrope } from 'next/font/google';
import Script from 'next/script';
import { Navbar } from '@/components/layout/navbar';
import { QueryProvider } from '@/components/providers/query-provider';
import { GlobalLoadingOverlay } from '@/components/ui/global-loading-overlay';
import { NetworkProgressBar } from '@/components/ui/network-progress-bar';
import { AuthProvider } from '@/lib/auth/auth-store';
import { motionInitScript } from '@/lib/motion/motion-pref';
import './globals.css';

const manrope = Manrope({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-manrope',
  display: 'swap',
});

const INTRO_INIT_SCRIPT = `(function(){try{var d=document.documentElement;var m=d.getAttribute('data-motion');if(m==='reduced'){d.dataset.intro='done';return;}var p=new URLSearchParams(window.location.search);if(p.get('intro')==='always'){return;}var nav=performance.getEntriesByType&&performance.getEntriesByType('navigation')[0];if(nav&&nav.type==='reload'){return;}if(sessionStorage.getItem('drivo:intro')==='1'){d.dataset.intro='done';}}catch(e){}})();`;

const NOSCRIPT_STYLE = `<style>[data-reveal] .drivo-reveal-heading,[data-reveal] .drivo-car-art,[data-reveal] .drivo-car-copy,[data-reveal] .drivo-why-copy,[data-reveal] .drivo-cta-inner{opacity:1!important;transform:none!important}[data-reveal] .drivo-why-rule{transform:scaleX(1)!important}[data-reveal] .drivo-cta-panel{clip-path:none!important}.drivo-hero *{animation:none!important}</style>`;

export const metadata: Metadata = {
  title: 'Drivo: self-drive car rental from verified owners',
  description:
    'Rent self-drive cars from admin-verified local owners on Drivo. Pick your city and dates, check full pricing up front, and book without double-booking conflicts.',
  openGraph: {
    title: 'Drivo: self-drive car rental from verified owners',
    description:
      'Rent self-drive cars from admin-verified local owners. Transparent itemized pricing and concurrency-safe bookings.',
    type: 'website',
  },
  alternates: {
    canonical: '/',
  },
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
    <html lang="en" className={manrope.variable} suppressHydrationWarning>
      <body className="relative min-h-screen antialiased">
        <Script id="drivo-motion-init" strategy="beforeInteractive">
          {motionInitScript}
        </Script>
        <Script id="drivo-intro-init" strategy="beforeInteractive">
          {INTRO_INIT_SCRIPT}
        </Script>
        <noscript dangerouslySetInnerHTML={{ __html: NOSCRIPT_STYLE }} />
        <QueryProvider>
          <AuthProvider>
            <NetworkProgressBar />
            <GlobalLoadingOverlay />
            <Navbar />
            {children}
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
