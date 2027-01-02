const bar = 'rounded-lg bg-slate-200 motion-safe:animate-pulse dark:bg-slate-800';

export function LoginSkeleton() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6" aria-busy="true" aria-label="Loading">
      <div className="w-full max-w-sm space-y-4">
        <div className={`${bar} h-8 w-40`} />
        {[0, 1, 2, 3].map((i) => <div key={i} className={`${bar} h-11`} />)}
      </div>
    </main>
  );
}

export function ListSkeleton() {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6" aria-busy="true" aria-label="Loading">
      <div className={`${bar} h-8 w-40`} />
      {[0, 1, 2].map((i) => <div key={i} className={`${bar} h-14`} />)}
    </main>
  );
}
