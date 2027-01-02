'use client';
import dynamic from 'next/dynamic';

// ssr: false keeps the Firebase client SDK out of the Worker's server render.
const HomeClient = dynamic(() => import('@/components/HomeClient'), {
  ssr: false,
  loading: () => <p className="p-6">Loading…</p>,
});

export default function Page() {
  return <HomeClient />;
}
