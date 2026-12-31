'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import {
  Activity,
  ArrowLeft,
  Blocks,
  Building2,
  CreditCard,
  Database,
  FileText,
  Flag,
  Gauge,
  Globe,
  History,
  KeyRound,
  LayoutDashboard,
  LayoutTemplate,
  LifeBuoy,
  Megaphone,
  Menu,
  MessageSquarePlus,
  PauseCircle,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Tag,
  Ticket,
  UserCog,
  Users,
  Workflow,
  Wrench,
  X,
} from 'lucide-react';
import { AdminProvider, useAdmin } from './AdminProvider';

interface NavItem {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  keywords?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

export const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    title: 'Overview & Monitoring',
    items: [
      { href: '/admin', label: 'Admin Dashboard', icon: LayoutDashboard, keywords: 'overview home kpi stats' },
      { href: '/admin/health', label: 'System Health & Queues', icon: Activity, keywords: 'latency secrets collections init firestore' },
      { href: '/admin/logs', label: 'Execution Logs', icon: FileText, keywords: 'runs errors masked traces' },
    ],
  },
  {
    title: 'Users & Limits',
    items: [
      { href: '/admin/users', label: 'User Management', icon: Users, keywords: 'accounts ban suspend role plan' },
      { href: '/admin/workspaces', label: 'Workspaces & Teams', icon: Building2, keywords: 'orgs teams members' },
      { href: '/admin/workflows', label: 'All Workflows', icon: Workflow, keywords: 'scenarios automations pause' },
      { href: '/admin/quotas', label: 'Quotas & Auto-Pause', icon: Gauge, keywords: 'limits ops rate throttle' },
    ],
  },
  {
    title: 'Integrations & Content',
    items: [
      { href: '/admin/modules', label: 'Apps & Modules', icon: Blocks, keywords: 'add module json import registry' },
      { href: '/admin/oauth', label: 'OAuth & Credentials', icon: KeyRound, keywords: 'client secret redirect' },
      { href: '/admin/templates', label: 'Templates CMS', icon: LayoutTemplate, keywords: 'blueprint library' },
      { href: '/admin/app-requests', label: 'App Requests', icon: MessageSquarePlus, keywords: 'votes suggestions roadmap' },
    ],
  },
  {
    title: 'Billing & Monetization',
    items: [
      { href: '/admin/plans', label: 'Plans & Pricing', icon: CreditCard, keywords: 'tiers inr usd subscriptions' },
      { href: '/admin/transactions', label: 'Transactions & Invoices', icon: Ticket, keywords: 'payments refunds revenue' },
      { href: '/admin/coupons', label: 'Coupons & Promo Codes', icon: Tag, keywords: 'discounts promo' },
    ],
  },
  {
    title: 'Communications & Support',
    items: [
      { href: '/admin/broadcasts', label: 'Broadcasts & Templates', icon: Megaphone, keywords: 'banners alerts notices' },
      { href: '/admin/tickets', label: 'Support Tickets', icon: LifeBuoy, keywords: 'helpdesk replies' },
      { href: '/admin/cms', label: 'CMS & SEO Settings', icon: Globe, keywords: 'landing hero meta og sitemap' },
    ],
  },
  {
    title: 'Settings & Security',
    items: [
      { href: '/admin/settings', label: 'General Settings & Branding', icon: Settings, keywords: 'favicon logo razorpay email maintenance cron' },
      { href: '/admin/staff', label: 'Staff & RBAC', icon: UserCog, keywords: 'admins roles permissions' },
      { href: '/admin/security', label: 'Security & Rate Limits', icon: ShieldAlert, keywords: 'ssrf ip blocklist throttle' },
      { href: '/admin/flags', label: 'Feature Flags', icon: Flag, keywords: 'rollout beta toggle' },
      { href: '/admin/audit', label: 'Audit Trail', icon: History, keywords: 'compliance logs changes' },
    ],
  },
];

function AdminShellInner({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/admin';
  const router = useRouter();
  const {
    siteName,
    adminName,
    adminEmail,
    maintenanceMode,
    globalCronPaused,
    impersonationTarget,
    stopImpersonation,
    commandOpen,
    setCommandOpen,
    pushToast,
  } = useAdmin();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [syncingDb, setSyncingDb] = useState(false);

  const flatItems = useMemo(
    () => ADMIN_NAV_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.title }))),
    []
  );

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return flatItems;
    return flatItems.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        it.group.toLowerCase().includes(q) ||
        String(it.keywords || '').toLowerCase().includes(q)
    );
  }, [flatItems, searchQuery]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen(!commandOpen);
      } else if (e.key === 'Escape' && commandOpen) {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commandOpen, setCommandOpen]);

  async function initAllCollections() {
    setSyncingDb(true);
    try {
      const res = await fetch('/api/admin/init-collections', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as { created?: string[]; ok?: boolean; error?: string };
      if (!res.ok) {
        pushToast('error', 'Collection Sync Failed', data.error || 'Could not initialize Firestore collections');
        return;
      }
      const createdCount = Array.isArray(data.created) ? data.created.length : 0;
      pushToast(
        'success',
        'Firestore Collections Synced',
        createdCount > 0 ? `${createdCount} missing collection(s) created.` : 'All admin collections already exist.'
      );
    } catch {
      pushToast('error', 'Network Error', 'Failed to reach /api/admin/init-collections');
    } finally {
      setSyncingDb(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/60 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          <Link href="/admin" className="flex items-center gap-2 font-extrabold tracking-tight">
            <ShieldCheck className="h-5 w-5 text-amber-500" />
            <span className="truncate text-sm">{siteName}</span>
            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-600 dark:text-amber-400">
              Admin
            </span>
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

        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-3">
          {ADMIN_NAV_GROUPS.map((group) => (
            <div key={group.title} className="space-y-1">
              <p className="px-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
              {group.items.map(({ href, label, icon: Icon }) => {
                const isActive =
                  href === '/admin'
                    ? pathname === '/admin'
                    : pathname === href ||
                      pathname.startsWith(`${href}/`) ||
                      (href === '/admin/settings' && pathname.startsWith('/admin/general')) ||
                      (href === '/admin/staff' && pathname.startsWith('/admin/rbac'));
                return (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="shrink-0 space-y-2 border-t border-slate-200 p-3 dark:border-slate-800">
          <button
            type="button"
            disabled={syncingDb}
            onClick={() => void initAllCollections()}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-60 dark:text-emerald-300"
          >
            <Database className={`h-3.5 w-3.5 ${syncingDb ? 'animate-pulse' : ''}`} />
            {syncingDb ? 'Syncing Firestore...' : 'Init All Collections'}
          </button>
          <Link
            href="/dashboard"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-indigo-500 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to User App
          </Link>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {impersonationTarget && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950">
            <span>
              Impersonating: {impersonationTarget.name || impersonationTarget.email} ({impersonationTarget.email})
            </span>
            <button
              type="button"
              onClick={stopImpersonation}
              className="rounded-lg bg-slate-950 px-2.5 py-1 text-[11px] font-semibold text-white"
            >
              Exit Impersonation
            </button>
          </div>
        )}

        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              className="rounded-lg border border-slate-200 p-1.5 lg:hidden dark:border-slate-700"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-400 hover:border-indigo-400 sm:inline-flex dark:border-slate-700 dark:bg-slate-950"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Jump to admin section...</span>
              <kbd className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                Ctrl+K
              </kbd>
            </button>
            <div className="flex flex-wrap items-center gap-1.5">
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
            <p className="text-xs font-bold leading-tight">{adminName}</p>
            {adminEmail && <p className="text-[10px] text-slate-400">{adminEmail}</p>}
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>

      {commandOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-start justify-center bg-slate-950/60 p-4 pt-20 backdrop-blur-sm"
          onClick={() => setCommandOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any admin section (Modules, General, Quotas, Logs...)"
                className="flex-1 bg-transparent text-xs outline-none"
              />
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto p-2">
              {filteredItems.map(({ href, label, group, icon: Icon }) => (
                <button
                  key={href}
                  type="button"
                  onClick={() => {
                    setCommandOpen(false);
                    setSearchQuery('');
                    router.push(href);
                  }}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <span className="flex items-center gap-2 font-semibold">
                    <Icon className="h-3.5 w-3.5 text-indigo-500" />
                    {label}
                  </span>
                  <span className="text-[10px] text-slate-400">{group}</span>
                </button>
              ))}
              {filteredItems.length === 0 && (
                <p className="py-6 text-center text-xs text-slate-400">No matching section.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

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
  return (
    <AdminProvider
      adminEmail={String(adminEmail || 'admin@sparkflow.local')}
      adminName={String(adminName || adminEmail || 'Admin')}
      siteName={String(siteName || 'Sparkflow')}
      maintenanceMode={Boolean(maintenanceMode)}
      globalCronPaused={Boolean(globalCronPaused)}
    >
      <AdminShellInner>{children}</AdminShellInner>
    </AdminProvider>
  );
}
