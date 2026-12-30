'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { signOut } from 'firebase/auth';
import {
  Activity, ArrowLeft, Blocks, Building2, CreditCard, FileClock, Flag,
  Gauge, Globe, KeyRound, LayoutDashboard, LayoutTemplate, LifeBuoy,
  Lightbulb, LogOut, Megaphone, Menu, Moon, Palette, PanelLeftClose,
  PanelLeftOpen, ReceiptText, Search, Settings, ShieldAlert, ShieldCheck,
  SlidersHorizontal, Sun, Ticket, UserCog, Users, Workflow, X,
} from 'lucide-react';
import { getFirebaseAuth } from '@/lib/firebase/client';
import { ROLE_LABELS } from '@/lib/admin-seed';
import type { AdminPermission, InternalAdminRole } from '@/lib/admin-types';
import { CustomSelect } from '@/components/CustomSelect';
import { useTheme } from '@/components/ThemeProvider';
import { AdminProvider, useAdmin } from './AdminProvider';

interface AdminNavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  perm: AdminPermission;
  badgeKey?: 'autoPaused' | 'openTickets' | 'pendingRequests';
}

const ADMIN_NAV_GROUPS: { group: string; items: AdminNavItem[] }[] = [
  {
    group: 'Overview & Monitoring',
    items: [
      { href: '/admin', label: 'Admin Dashboard', icon: LayoutDashboard, perm: 'overview.view' },
      { href: '/admin/health', label: 'System Health & Queues', icon: Activity, perm: 'health.view' },
      { href: '/admin/logs', label: 'Global Execution Logs', icon: FileClock, perm: 'logs.view' },
    ],
  },
  {
    group: 'Users & Limits',
    items: [
      { href: '/admin/users', label: 'User Management', icon: Users, perm: 'users.view' },
      { href: '/admin/workspaces', label: 'Workspaces / Teams', icon: Building2, perm: 'workspaces.manage' },
      { href: '/admin/workflows', label: 'All Workflows', icon: Workflow, perm: 'overview.view', badgeKey: 'autoPaused' },
      { href: '/admin/quotas', label: 'Quotas & Auto-Pause', icon: Gauge, perm: 'quotas.manage' },
    ],
  },
  {
    group: 'Integrations & Content',
    items: [
      { href: '/admin/modules', label: 'Apps & Module Registry', icon: Blocks, perm: 'modules.manage' },
      { href: '/admin/oauth', label: 'Global OAuth & Secrets', icon: KeyRound, perm: 'oauth.manage' },
      { href: '/admin/templates', label: 'Templates Library (CMS)', icon: LayoutTemplate, perm: 'templates.manage' },
      { href: '/admin/app-requests', label: 'App Requests', icon: Lightbulb, perm: 'requests.manage', badgeKey: 'pendingRequests' },
    ],
  },
  {
    group: 'Billing & Monetization',
    items: [
      { href: '/admin/plans', label: 'Plans & Pricing', icon: CreditCard, perm: 'plans.manage' },
      { href: '/admin/transactions', label: 'Transactions & Invoices', icon: ReceiptText, perm: 'transactions.view' },
      { href: '/admin/coupons', label: 'Coupons & Promo Codes', icon: Ticket, perm: 'coupons.manage' },
    ],
  },
  {
    group: 'Communications & Support',
    items: [
      { href: '/admin/broadcasts', label: 'Notifications & Broadcasts', icon: Megaphone, perm: 'broadcasts.manage' },
      { href: '/admin/tickets', label: 'Support Tickets', icon: LifeBuoy, perm: 'tickets.manage', badgeKey: 'openTickets' },
      { href: '/admin/cms', label: 'CMS & SEO Settings', icon: Globe, perm: 'cms.manage' },
    ],
  },
  {
    group: 'Settings & Security',
    items: [
      { href: '/admin/general', label: 'General & Branding', icon: Palette, perm: 'settings.manage' },
      { href: '/admin/settings', label: 'System, Signup & Email', icon: SlidersHorizontal, perm: 'settings.manage' },
      { href: '/admin/roles', label: 'Internal Admin Roles (RBAC)', icon: UserCog, perm: 'rbac.manage' },
      { href: '/admin/security', label: 'Security & Abuse Control', icon: ShieldAlert, perm: 'security.manage' },
      { href: '/admin/feature-flags', label: 'Feature Flags', icon: Flag, perm: 'flags.manage' },
      { href: '/admin/audit-logs', label: 'Admin Audit Logs', icon: ShieldCheck, perm: 'audit.view' },
    ],
  },
];

const FLAT_ROUTES = ADMIN_NAV_GROUPS.flatMap((g) => g.items.map((item) => ({ ...item, group: g.group })));

function AdminCommandSearch() {
  const router = useRouter();
  const { commandOpen, setCommandOpen, workspaces, transactions, tickets, appRequests } = useAdmin();
  const [q, setQ] = useState('');

  useEffect(() => {
    if (commandOpen) setQ('');
  }, [commandOpen]);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    const list = [
      ...FLAT_ROUTES.map((r) => ({ group: 'Admin Screens', title: r.label, sub: r.group, href: r.href })),
      ...workspaces.map((w) => ({ group: 'Workspaces', title: w.name, sub: `${w.ownerEmail} · ${w.plan}`, href: '/admin/workspaces' })),
      ...transactions.map((t) => ({ group: 'Invoices', title: `${t.id} — ${t.userName}`, sub: `${t.planOrAddon} · ${t.status}`, href: '/admin/transactions' })),
      ...tickets.map((t) => ({ group: 'Tickets', title: `${t.id} — ${t.subject}`, sub: `${t.userEmail} · ${t.status}`, href: '/admin/tickets' })),
      ...appRequests.map((r) => ({ group: 'App Requests', title: r.appName, sub: `${r.votes} votes · ${r.status}`, href: '/admin/app-requests' })),
    ];
    if (!s) return list.slice(0, 14);
    return list.filter((x) => x.title.toLowerCase().includes(s) || x.sub.toLowerCase().includes(s) || x.group.toLowerCase().includes(s)).slice(0, 20);
  }, [q, workspaces, transactions, tickets, appRequests]);

  if (!commandOpen) return null;

  return (
    <div className="fixed inset-0 z-[150] flex items-start justify-center bg-black/65 px-4 pt-[10vh] backdrop-blur-[2px]" onMouseDown={(e) => { if (e.target === e.currentTarget) setCommandOpen(false); }}>
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-amber-500/40 bg-white shadow-2xl dark:bg-slate-900">
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-amber-500" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search admin screens, users, workspaces, invoice IDs..." className="flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400" />
          <kbd className="hidden rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-400 sm:inline dark:border-slate-700">ESC</kbd>
          <button type="button" onClick={() => setCommandOpen(false)} className="text-slate-400"><X className="h-4 w-4" /></button>
        </div>
        <div className="max-h-[55vh] overflow-y-auto p-2">
          {results.map((r, i) => (
            <button
              key={`${r.group}-${r.title}-${i}`}
              type="button"
              onClick={() => { setCommandOpen(false); router.push(r.href); }}
              className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left hover:bg-amber-500/10"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{r.title}</p>
                <p className="truncate text-[10px] text-slate-400">{r.sub}</p>
              </div>
              <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">{r.group}</span>
            </button>
          ))}
          {results.length === 0 && <p className="py-8 text-center text-xs text-slate-400">No matches found in Admin.</p>}
        </div>
      </div>
    </div>
  );
}

function AdminShellInner({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { dark, toggle } = useTheme();
  const {
    adminEmail, adminName, siteName, health, maintenanceMode, globalCronPaused,
    tickets, appRequests, hasPerm, activeRolePreview, setActiveRolePreview,
    impersonationTarget, stopImpersonation, setCommandOpen,
  } = useAdmin();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const openTicketsCount = tickets.filter((t) => t.status !== 'Resolved').length;
  const pendingReqCount = appRequests.filter((r) => r.status === 'Under Review' || r.status === 'Planned').length;
  const autoPausedCount = health?.metrics.autoPausedWorkflows ?? 0;

  const currentItem =
    FLAT_ROUTES.find((r) => r.href === pathname) ||
    FLAT_ROUTES.filter((r) => r.href !== '/admin').find((r) => pathname.startsWith(`${r.href}/`)) ||
    { label: 'Super Admin Control', group: 'Admin', perm: 'overview.view' as AdminPermission };

  const badgeFor = (key?: AdminNavItem['badgeKey']) => {
    if (key === 'autoPaused') return autoPausedCount;
    if (key === 'openTickets') return openTicketsCount;
    if (key === 'pendingRequests') return pendingReqCount;
    return 0;
  };

  async function handleLogout() {
    try { await signOut(getFirebaseAuth()); } catch { /* ignore */ }
    await fetch('/api/auth/session', { method: 'DELETE' });
    router.push('/login');
    router.refresh();
  }

  const sidebar = (isMobile: boolean) => {
    const compact = isMobile ? false : collapsed;
    return (
      <div className="flex h-full flex-col bg-slate-950 text-slate-100">
        {/* Distinct Super Admin Brand Header */}
        <div className="border-b border-slate-800 p-3">
          <div className={`flex items-center ${compact ? 'justify-center' : 'justify-between gap-2'}`}>
            <Link href="/admin" className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-sm font-black text-slate-950 shadow">
                <ShieldCheck className="h-4 w-4" />
              </span>
              {!compact && (
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold tracking-tight">{siteName}</p>
                  <span className="inline-block rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-widest text-amber-400">
                    SUPER ADMIN
                  </span>
                </div>
              )}
            </Link>
            {isMobile ? (
              <button type="button" onClick={() => setMobileOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-800"><X className="h-4 w-4" /></button>
            ) : (
              <button type="button" onClick={() => setCollapsed((v) => !v)} className="hidden rounded-lg p-1 text-slate-400 hover:bg-slate-800 lg:inline-flex" title={compact ? 'Expand sidebar' : 'Collapse sidebar'}>
                {compact ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            )}
          </div>

          {!compact && (
            <Link href="/dashboard" className="mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-amber-500/60 hover:text-amber-300">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to User Workspace
            </Link>
          )}
        </div>

        {/* 6 Menu Groups */}
        <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3">
          {ADMIN_NAV_GROUPS.map((g) => (
            <div key={g.group} className="space-y-0.5">
              {!compact && (
                <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {g.group}
                </p>
              )}
              {g.items.map((item) => {
                const Icon = item.icon;
                const active = item.href === '/admin' ? pathname === '/admin' : pathname === item.href || pathname.startsWith(`${item.href}/`);
                const allowed = hasPerm(item.perm);
                const badge = badgeFor(item.badgeKey);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    title={compact ? item.label : !allowed ? 'Restricted for previewed role' : undefined}
                    className={`relative flex items-center rounded-xl transition ${compact ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-2.5 py-2'} ${
                      active
                        ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                        : allowed
                          ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          : 'text-slate-600 hover:bg-slate-900'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!compact && <span className="truncate text-xs">{item.label}</span>}
                    {badge > 0 && (
                      <span className={`${compact ? 'absolute right-1 top-1 h-4 min-w-[16px] px-1 text-[9px]' : 'ml-auto px-1.5 py-0.5 text-[10px]'} inline-flex items-center justify-center rounded-full font-bold ${
                        active ? 'bg-slate-950 text-amber-400' : item.badgeKey === 'autoPaused' ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-300'
                      }`}>
                        {badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Admin Footer */}
        <div className="border-t border-slate-800 p-2.5 space-y-2">
          {!compact && (
            <div className="rounded-xl border border-slate-800 bg-slate-900 p-2.5">
              <p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-slate-500">RBAC Role Preview</p>
              <CustomSelect
                compact
                placement="up"
                value={activeRolePreview}
                onChange={(v) => setActiveRolePreview(v as InternalAdminRole)}
                options={[
                  { value: 'super_admin', label: 'Super Admin' },
                  { value: 'support', label: 'Support Agent' },
                  { value: 'billing', label: 'Billing Manager' },
                  { value: 'content', label: 'Content Manager' },
                ]}
              />
            </div>
          )}
          <div className={`flex items-center rounded-xl bg-slate-900 p-2 ${compact ? 'justify-center' : 'justify-between gap-2'}`}>
            {!compact && (
              <div className="min-w-0">
                <p className="truncate text-xs font-bold">{adminName}</p>
                <p className="truncate text-[10px] text-amber-400">{ROLE_LABELS[activeRolePreview]}</p>
              </div>
            )}
            <button type="button" onClick={() => void handleLogout()} title="Sign Out" className="rounded-lg p-1.5 text-rose-400 hover:bg-rose-500/15">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <aside className={`sticky top-0 hidden h-screen shrink-0 border-r border-slate-800 transition-all duration-200 lg:block ${collapsed ? 'w-[72px]' : 'w-[260px]'}`}>
        {sidebar(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-[120] flex lg:hidden">
          <div className="fixed inset-0 bg-black/70" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-[268px] border-r border-slate-800">{sidebar(true)}</aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Impersonation Debug Banner */}
        {impersonationTarget && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-rose-600 px-4 py-2 text-xs font-semibold text-white">
            <span>Audited Impersonation Active: Viewing platform diagnostics as <b>{impersonationTarget.name}</b> ({impersonationTarget.email}).</span>
            <button type="button" onClick={stopImpersonation} className="rounded-lg bg-white px-3 py-1 text-[11px] font-bold text-rose-600">Exit Impersonation</button>
          </div>
        )}

        {/* Maintenance / Cron Paused Banner */}
        {(maintenanceMode || globalCronPaused) && (
          <div className="flex flex-wrap items-center gap-3 border-b border-amber-500/40 bg-amber-500/15 px-4 py-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
            {maintenanceMode && <span>Maintenance Mode is ON (users see downtime notice).</span>}
            {globalCronPaused && <span>Global Cron Triggers are PAUSED.</span>}
          </div>
        )}

        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:px-6 dark:border-slate-800 dark:bg-slate-950/90">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" onClick={() => setMobileOpen(true)} className="rounded-xl border border-slate-200 p-2 lg:hidden dark:border-slate-800" aria-label="Open admin navigation">
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">ADMIN</span>
                <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400">{currentItem.group}</p>
              </div>
              <h1 className="truncate text-sm font-extrabold sm:text-base">{currentItem.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setCommandOpen(true)} className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-400 hover:border-amber-500 md:flex dark:border-slate-800 dark:bg-slate-900">
              <Search className="h-3.5 w-3.5" />
              <span>Search admin...</span>
              <kbd className="ml-2 rounded border border-slate-200 px-1.5 py-0.5 text-[10px] dark:border-slate-700">Ctrl K</kbd>
            </button>
            <button type="button" onClick={() => setCommandOpen(true)} className="rounded-xl border border-slate-200 p-2 md:hidden dark:border-slate-800" aria-label="Admin search">
              <Search className="h-4 w-4" />
            </button>

            <Link
              href="/admin/health"
              className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold sm:inline-flex ${
                health?.ok === false
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${health?.ok === false ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'}`} />
              {health?.ok === false ? 'Degraded' : 'Operational'}
            </Link>

            <button type="button" onClick={toggle} className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900" title="Toggle theme">
              {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link href="/admin/settings" className="hidden rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 sm:inline-flex dark:border-slate-800 dark:text-slate-300" title="System settings">
              <Settings className="h-4 w-4" />
            </Link>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 lg:p-6">
          {!hasPerm(currentItem.perm) ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-amber-500/40 bg-amber-500/10 p-6 text-center space-y-2">
              <ShieldAlert className="mx-auto h-8 w-8 text-amber-500" />
              <h2 className="text-sm font-bold text-amber-700 dark:text-amber-300">Permission Restricted</h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                The previewed internal role <b>{ROLE_LABELS[activeRolePreview]}</b> does not have access to <b>{currentItem.label}</b>.
              </p>
              <button type="button" onClick={() => setActiveRolePreview('super_admin')} className="mt-2 rounded-xl bg-amber-500 px-4 py-1.5 text-xs font-bold text-slate-950">
                Switch back to Super Admin
              </button>
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      <AdminCommandSearch />
    </div>
  );
}

export function AdminShell({
  adminEmail,
  adminName,
  siteName,
  maintenanceMode,
  globalCronPaused,
  children,
}: {
  adminEmail: string;
  adminName: string;
  siteName?: string;
  maintenanceMode?: boolean;
  globalCronPaused?: boolean;
  children: ReactNode;
}) {
  return (
    <AdminProvider
      adminEmail={adminEmail}
      adminName={adminName}
      siteName={siteName}
      initialMaintenanceMode={maintenanceMode}
      initialCronPaused={globalCronPaused}
    >
      <AdminShellInner>{children}</AdminShellInner>
    </AdminProvider>
  );
}
