import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = { title: 'Sparkflow' };
export const dynamic = 'force-dynamic';

// A computed key stops Next.js from freezing the value at build time.
const env = (name: string): string => (process.env[`NEXT_PUBLIC_FIREBASE_${name}`] ?? '').trim();

export default function RootLayout({ children }: { children: ReactNode }) {
  const config = JSON.stringify({
    apiKey: env('API_KEY'), authDomain: env('AUTH_DOMAIN'), projectId: env('PROJECT_ID'), appId: env('APP_ID'),
  }).replace(/</g, '\\u003c');
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <script dangerouslySetInnerHTML={{ __html: `window.__FIREBASE_CONFIG__=${config}` }} />
        {children}
      </body>
    </html>
  );
}
