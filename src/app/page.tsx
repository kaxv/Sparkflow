'use client';
import dynamic from 'next/dynamic';
import { PageSkeleton } from '@/components/ui/Skeleton';

// ssr: false keeps the Firebase client SDK out of the Worker's server render.
const HomeClient = dynamic(() => import('@/components/HomeClient'), { ssr: false, loading: () => <PageSkeleton /> });

export default function Page() {
  return <HomeClient />;
}
