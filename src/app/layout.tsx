import './globals.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ChunkErrorHandler } from '@/components/ChunkErrorHandler';
import { ThemeProvider } from '@/components/ThemeProvider';
import { getSystemSettings } from '@/lib/firebase/bootstrap';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  try {
    const sys = await getSystemSettings();
    const fav = sys.favicon_url?.trim();
    return {
      title: sys.site_name || 'Sparkflow — Codeless Workflow Automation',
      description: sys.site_tagline || 'Make.com & n8n-style codeless automation on Firebase & Cloudflare Workers.',
      ...(fav ? { icons: { icon: fav, shortcut: fav, apple: fav } } : {}),
    };
  } catch {
    return {
      title: 'Sparkflow — Codeless Workflow Automation',
      description: 'Make.com & n8n-style codeless automation on Firebase & Cloudflare Workers.',
    };
  }
}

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
