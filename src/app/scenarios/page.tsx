'use client';
import dynamic from 'next/dynamic';
import { ListSkeleton } from '@/components/Skeleton';

const ScenariosClient = dynamic(() => import('@/components/ScenariosClient'), { ssr: false, loading: () => <ListSkeleton /> });

export default function Page() {
  return <ScenariosClient />;
}
