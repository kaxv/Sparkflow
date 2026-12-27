'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard,
  Workflow,
  PlusCircle,
  ScrollText,
  KeyRound,
  Blocks,
  Settings,
  ShieldCheck,
  Users,
  SlidersHorizontal,
  Activity,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Zap,
} from 'lucide-react';
import { AuthSessionSync } from './AuthSessionSync';
import { useTheme } from './ThemeProvider';
import type { Profile } from '@/lib/types';

const USER_MENUS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/workflows', label: 'My Automations', icon: Workflow },
  { href: '/workflows/new', label: 'Create Automation', icon: PlusCircle },
  { href: '/logs', label: 'Execution Logs', icon: ScrollText },
  { href: '/credentials', label: 'Credentials Vault', icon: KeyRound },
  { href: '/modules', label: 'Module Catalog', icon: Blocks },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const ADMIN_MENUS = [
  { href: '/admin', label: 'Admin Overview', icon: ShieldCheck },
  { href: '/admin/modules', label: 'Module Manager', icon: Blocks },
  { href: '/admin/users', label: 'Users & Limits', icon: Users },
  { href: '/admin/logs', label: 'Global Logs', icon: Activity },
  { href: '/admin/settings', label: 'System Settings', icon: SlidersHorizontal },
];

export function AppShell({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { dark, toggle } = useTheme();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    try {
      const [{ signOut }, { getFirebaseAuth }] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase/client'),
      ]);
      await signOut(getFirebaseAuth()).catch(() => {});
    } catch {
      // continue clearing cookie even if client SDK fails to load
    }
    await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
    router.push('/login');
    router.refresh();
  }

  const navLinkClass = (href: string) => {
    const active =
      pathname === href ||
      (href !== '/admin' && href !== '/dashboard' && pathname.startsWith(`${href}/`));
    return `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
      active
        ? 'bg-indigo-600 text-white shadow-sm'
        : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
    }`;
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <AuthSessionSync />
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <Link href="/dashboard" className="flex items-center gap-2 font-bold text-base">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Zap className="h-4 w-4" />
            </span>
            <span className="truncate">Sparkflow</span>
          </Link>
          <button className="lg:hidden" onClick={() => setOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto p-4">
          <div className="space-y-1">
            <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Workspace
            </p>
            {USER_MENUS.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                className={navLinkClass(href)}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
          </div>

          {profile.role === 'admin' && (
            <div className="space-y-1 border-t border-slate-200 pt-4 dark:border-slate-800">
              <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-amber-500">
                Admin Control
              </p>
              {ADMIN_MENUS.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setOpen(false)}
                  className={navLinkClass(href)}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))}
            </div>
          )}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-3 rounded-lg bg-slate-100 p-3 dark:bg-slate-800/70">
            <p className="truncate text-sm font-medium">{profile.full_name || profile.email}</p>
            <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate">{profile.email}</span>
              <span
                className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                  profile.role === 'admin'
                    ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                    : 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400'
                }`}
              >
                {profile.role}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggle}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {dark ? 'Light' : 'Dark'}
            </button>
            <button
              onClick={handleLogout}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
          <button
            onClick={() => setOpen(true)}
            className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-bold text-sm">Sparkflow</span>
          <button
            onClick={toggle}
            className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>
        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
