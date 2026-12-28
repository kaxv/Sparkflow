import './globals.css';
import type { ReactNode } from 'react';
import { ChunkErrorHandler } from '@/components/ChunkErrorHandler';
import { ThemeProvider } from '@/components/ThemeProvider';

export const metadata = {
  title: 'Sparkflow — Codeless Workflow Automation',
  description: 'Make.com & n8n-style codeless automation powered by Firebase & Cloudflare Workers.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <ChunkErrorHandler />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
