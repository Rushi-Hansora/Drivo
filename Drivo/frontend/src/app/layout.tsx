import type { Metadata } from 'next';
import { Navbar } from '@/components/layout/navbar';
import { AuthProvider } from '@/lib/auth/auth-store';
import './globals.css';

export const metadata: Metadata = {
  title: 'Drivo — Car Rental Management System',
  description: 'Full-stack multi-branch car rental management platform.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <AuthProvider>
          <Navbar />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
