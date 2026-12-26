import { requireUser } from '@/lib/auth';

export default async function SettingsPage() {
  const { profile } = await requireUser();
  return (
    <div className="max-w-xl space-y-4">
      <h1 className="text-2xl font-bold">Account Settings</h1>
      <div className="rounded-xl border bg-white p-5 space-y-2 text-sm dark:border-slate-800 dark:bg-slate-900">
        <p><span className="text-slate-500">Name:</span> {profile.full_name || '—'}</p>
        <p><span className="text-slate-500">Email:</span> {profile.email}</p>
        <p><span className="text-slate-500">Role:</span> <span className="uppercase font-semibold">{profile.role}</span></p>
        <p><span className="text-slate-500">Workflow Limit:</span> {profile.max_workflows ?? 'Unlimited'}</p>
      </div>
    </div>
  );
}
