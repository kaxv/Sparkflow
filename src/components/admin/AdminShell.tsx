'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowLeft,
  Blocks,
  CreditCard,
  History,
  LayoutDashboard,
  Menu,
  PauseCircle,
  Settings,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { AdminProvider } from './AdminProvider';

const NAV_ITEMS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/health', label: 'System Health', icon: Activity },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/plans', label: 'Plans', icon: CreditCard },
  { href: '/admin/modules', label: 'Modules', icon: Blocks },
  { href: '/admin/settings', label: 'Settings', icon: Settings },
  { href: '/admin/audit', label: 'Audit Trail', icon: History },
];

export function AdminShell({
  children,
  adminEmail = 'admin@sparkflow.local',
  adminName = 'Admin',
  siteName = 'Sparkflow',
  maintenanceMode = false,
  globalCronPaused = false,
}: {
  children: ReactNode;
  adminEmail?: string;
  adminName?: string;
  siteName?: string;
  maintenanceMode?: boolean;
  globalCronPaused?: boolean;
}) {
  const pathname = usePathname() || '/admin';
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const safeSiteName = String(siteName || 'Sparkflow');
  const safeAdminName = String(adminName || adminEmail || 'Admin');
  const safeAdminEmail = String(adminEmail || '');

  return (
    <AdminProvider
      adminEmail={safeAdminEmail}
      adminName={safeAdminName}
      siteName={safeSiteName}
      maintenanceMode={Boolean(maintenanceMode)}
      globalCronPaused={Boolean(globalCronPaused)}
    >
      <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        <aside
          className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-slate-200 bg-white transition-transform dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
            <Link href="/admin" className="flex items-center gap-2 font-extrabold tracking-tight">
              <ShieldCheck className="h-5 w-5 text-amber-500" />
              <span className="text-sm">{safeSiteName} Admin</span>
            </Link>
            <button
              type="button"
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 lg:hidden dark:hover:bg-slate-800"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto p-3">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 p-3 dark:border-slate-800">
            <Link
              href="/dashboard"
              className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to App
            </Link>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                className="rounded-lg border border-slate-200 p-1.5 lg:hidden dark:border-slate-700"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open menu"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div className="flex flex-wrap items-center gap-2">
                {Boolean(globalCronPaused) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                    <PauseCircle className="h-3 w-3" /> Cron Paused
                  </span>
                )}
                {Boolean(maintenanceMode) && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-bold text-rose-600 dark:text-rose-400">
                    <Wrench className="h-3 w-3" /> Maintenance ON
                  </span>
                )}
              </div>
            </div>

            <div className="text-right">
              <p className="text-xs font-bold leading-tight">{safeAdminName}</p>
              {safeAdminEmail && (
                <p className="text-[10px] text-slate-400">{safeAdminEmail}</p>
              )}
            </div>
          </header>

          <main className="flex-1 p-4 md:p-6">{children}</main>
        </div>
      </div>
    </AdminProvider>
  );
}
