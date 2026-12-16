'use client';

import { Toaster as Sonner } from 'sonner';

export function Toaster() {
  return (
    <Sonner
      position="top-right"
      closeButton
      duration={5000}
      toastOptions={{
        style: {
          background: '#FFFFFF',
          color: '#101D35',
          border: '1px solid #E2E8F0',
          borderRadius: '14px',
        },
      }}
    />
  );
}
