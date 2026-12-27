export function PageErrorBanner({
  title = 'Data Load Error',
  message,
  hint,
}: {
  title?: string;
  message: string;
  hint?: string;
}) {
  return (
    <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-rose-700 dark:text-rose-200 space-y-1.5">
      <p className="text-sm font-semibold">{title}</p>
      <p className="font-mono text-xs break-all">{message.slice(0, 500)}</p>
      {hint && <p className="text-xs opacity-80">{hint}</p>}
    </div>
  );
}
