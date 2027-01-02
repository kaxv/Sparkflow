export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-slate-200 motion-reduce:animate-none dark:bg-slate-800 ${className}`} />;
}

export function PageSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading" className="mx-auto max-w-sm space-y-4 p-6 pt-24">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-11" />
      <Skeleton className="h-11" />
      <Skeleton className="h-11" />
    </main>
  );
}
