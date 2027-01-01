'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { signOut } from 'firebase/auth';
import {
  Activity, AlertCircle, Bell, Blocks, Braces, Check, ChevronDown, ChevronsUpDown,
  Cpu, CreditCard, Database, FileClock, HelpCircle, History, KeyRound,
  Layers, LayoutDashboard, LogOut, Menu, Moon, PanelLeftClose, PanelLeftOpen,
  Plug, Plus, Search, Settings, ShieldCheck, Smartphone, Sparkles, Sun,
  Users, Webhook, X,
} from 'lucide-react';
import { getFirebaseAuth } from '@/lib/firebase/client';
import type { Profile, PublicAppConfig } from '@/lib/types';
import { AuthSessionSync } from './AuthSessionSync';
import { CommandSearchModal } from './CommandSearchModal';
import { CreateScenarioModal } from './CreateScenarioModal';
import { HelpSupportModal } from './HelpSupportModal';
import { useTheme } from './ThemeProvider';
import { ToastHost } from './ToastHost';
import { useWorkspace, WorkspaceProvider } from './WorkspaceProvider';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  badgeKey?: 'incomplete' | 'connections' | 'errors';
  matchPrefix?: string[];
  adminOnly?: boolean;
  optionalDevice?: boolean;
}

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: 'Main',
    items: [
      { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { href: '/scenarios', label: 'Scenarios', icon: Layers, matchPrefix: ['/workflows'] },
      { href: '/templates', label: 'Templates', icon: Sparkles },
      { href: '/apps', label: 'Apps & Integrations', icon: Blocks, matchPrefix: ['/modules'] },
    ],
  },
  {
    label: 'Assets & Infrastructure',
    items: [
      { href: '/connections', label: 'Connections', icon: Plug, badgeKey: 'connections' },
      { href: '/webhooks', label: 'Webhooks', icon: Webhook },
      { href: '/vault', label: 'Keys & Secrets Vault', icon: KeyRound, matchPrefix: ['/credentials'] },
      { href: '/data-stores', label: 'Data Stores', icon: Database },
      { href: '/data-structures', label: 'Data Structures', icon: Braces },
      { href: '/devices', label: 'Devices / Agents', icon: Smartphone, optionalDevice: true },
    ],
  },
  {
    label: 'Monitoring & Logs',
    items: [
      { href: '/history', label: 'Execution History', icon: History, matchPrefix: ['/logs'] },
      { href: '/incomplete-executions', label: 'Incomplete Executions', icon: AlertCircle, badgeKey: 'incomplete' },
      { href: '/audit-logs', label: 'Audit / Activity Logs', icon: FileClock },
    ],
  },
  {
    label: 'Organisation & Developer',
    items: [
      { href: '/team', label: 'Team & Organisation', icon: Users },
      { href: '/billing', label: 'Subscription & Billing', icon: CreditCard },
      { href: '/developers', label: 'API & Developer Tools', icon: Cpu },
      { href: '/alerts', label: 'Alert Channels', icon: Activity },
    ],
  },
];

const ROUTE_TITLES: Record<string, { section: string; title: string }> = {
  '/dashboard': { section: 'Main', title: 'Dashboard' },
  '/scenarios': { section: 'Main', title: 'Scenarios' },
  '/workflows': { section: 'Main', title: 'Scenarios' },
  '/templates': { section: 'Main', title: 'Templates' },
  '/apps': { section: 'Main', title: 'Apps & Integrations' },
  '/modules': { section: 'Main', title: 'Apps & Integrations' },
  '/connections': { section: 'Assets', title: 'Connections' },
  '/webhooks': { section: 'Assets', title: 'Webhooks & Mailhooks' },
  '/vault': { section: 'Assets', title: 'Keys & Secrets Vault' },
  '/credentials': { section: 'Assets', title: 'Keys & Secrets Vault' },
  '/data-stores': { section: 'Assets', title: 'Data Stores' },
  '/data-structures': { section: 'Assets', title: 'Data Structures' },
  '/devices': { section: 'Assets', title: 'Devices / Agents' },
  '/history': { section: 'Monitoring', title: 'Execution History' },
  '/logs': { section: 'Monitoring', title: 'Execution History' },
  '/incomplete-executions': { section: 'Monitoring', title: 'Incomplete Executions' },
  '/audit-logs': { section: 'Monitoring', title: 'Audit / Activity Logs' },
  '/team': { section: 'Organisation', title: 'Team & Organisation' },
  '/billing': { section: 'Organisation', title: 'Subscription & Billing' },
  '/developers': { section: 'Organisation', title: 'API & Developer Tools' },
  '/alerts': { section: 'Organisation', title: 'Alert Channels' },
  '/settings': { section: 'Account', title: 'Profile & Security' },
  '/admin': { section: 'Admin', title: 'Admin Control' },
};

function AppShellInner({
  profile,
  branding,
  children,
}: {
  profile: Profile;
  branding?: Partial<PublicAppConfig>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { dark, toggle } = useTheme();
  const {
    workspaces, activeWorkspace, switchWorkspace, createWorkspace,
    notifications, markAllNotificationsRead, markNotificationRead,
    incomplete, connections, orgSettings,
    openCreateScenarioModal, setCommandOpen, setHelpOpen, userRole,
  } = useWorkspace();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [wsOpen, setWsOpen] = useState(false);
  const [newWsModal, setNewWsModal] = useState(false);
  const [newWsName, setNewWsName] = useState('');
  const [newWsType, setNewWsType] = useState<'Personal' | 'Team'>('Team');
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <>
        <AuthSessionSync />
        {children}
      </>
    );
  }

  const isCanvasRoute =
    (pathname.startsWith('/scenarios/') && pathname.endsWith('/edit')) ||
    (pathname.startsWith('/workflows/') && pathname !== '/workflows');

  const isSidebarCompact = isCanvasRoute ? true : collapsed;
  const siteName = branding?.site_name || 'Sparkflow';
  const unreadCount = notifications.filter((n) => !n.read).length;
  const pendingIncompleteCount = incomplete.filter((i) => i.status === 'Pending').length;
  const expiringConnCount = connections.filter((c) => c.status === 'Expired' || c.status === 'Expiring Soon' || c.status === 'Error').length;
  const quotaPct = Math.min(100, Math.round((activeWorkspace.operationsUsed / Math.max(1, activeWorkspace.operationsLimit)) * 100));

  const crumb =
    ROUTE_TITLES[pathname] ||
    Object.entries(ROUTE_TITLES).find(([k]) => pathname.startsWith(`${k}/`))?.[1] ||
    { section: 'Workspace', title: siteName };

  async function handleLogout() {
    try { await signOut(getFirebaseAuth()); } catch { /* ignore */ }
    await fetch('/api/auth/session', { method: 'DELETE' });
    router.push('/login');
    router.refresh();
  }

  function badgeValue(key?: NavItem['badgeKey']): number {
    if (key === 'incomplete') return pendingIncompleteCount;
    if (key === 'connections') return expiringConnCount;
    return 0;
  }

  const sidebarContent = (isMobile: boolean) => {
    const compact = isMobile ? false : isSidebarCompact;
    return (
      <div className="flex h-full flex-col bg-white dark:bg-slate-900">
        {/* Brand + Workspace Switcher */}
        <div className="border-b border-slate-200 p-3 dark:border-slate-800">
          <div className={`flex items-center ${compact ? 'justify-center' : 'justify-between gap-2'}`}>
            <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5">
              {branding?.logo_url ? (
                <img src={branding.logo_url} alt={siteName} className="h-8 w-8 shrink-0 rounded-xl object-cover" />
              ) : (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-sm font-black text-white shadow-sm">
                  {siteName[0]?.toUpperCase() || 'S'}
                </span>
              )}
              {!compact && <span className="truncate text-sm font-extrabold tracking-tight">{siteName}</span>}
            </Link>
            {isMobile && (
              <button type="button" onClick={() => setMobileOpen(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="h-4 w-4" />
              </button>
            )}
            {!isMobile && !isCanvasRoute && (
              <button
                type="button"
                onClick={() => setCollapsed((v) => !v)}
                className="hidden rounded-lg p-1 text-slate-400 hover:bg-slate-100 lg:inline-flex dark:hover:bg-slate-800"
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
              </button>
            )}
          </div>

          {!compact && (
            <div className="relative mt-3">
              <button
                type="button"
                onClick={() => setWsOpen((v) => !v)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-left transition hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">{activeWorkspace.name}</p>
                  <p className="text-[10px] text-slate-400">{activeWorkspace.type} · {activeWorkspace.plan}</p>
                </div>
                <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </button>

              {wsOpen && (
                <div className="absolute left-0 right-0 z-50 mt-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                  {workspaces.map((ws) => (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => { switchWorkspace(ws.id); setWsOpen(false); }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs ${ws.id === activeWorkspace.id ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-300' : 'hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{ws.name}</p>
                        <p className="text-[10px] text-slate-400">{ws.type} · {ws.plan}</p>
                      </div>
                      {ws.id === activeWorkspace.id && <Check className="h-3.5 w-3.5" />}
                    </button>
                  ))}
                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <Link href="/team" onClick={() => setWsOpen(false)} className="block rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
                    Manage organisation
                  </Link>
                  <button
                    type="button"
                    onClick={() => { setWsOpen(false); setNewWsModal(true); }}
                    className="flex w-full items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/30"
                  >
                    <Plus className="h-3 w-3" /> Create workspace
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 space-y-4 overflow-y-auto px-2.5 py-3">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter((item) => !item.optionalDevice || orgSettings.devicesModuleEnabled);
            return (
              <div key={group.label} className="space-y-0.5">
                {!compact && (
                  <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {group.label}
                  </p>
                )}
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active =
                    pathname === item.href ||
                    pathname.startsWith(`${item.href}/`) ||
                    (item.matchPrefix ?? []).some((p) => pathname === p || pathname.startsWith(`${p}/`));
                  const badge = badgeValue(item.badgeKey);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={compact ? item.label : undefined}
                      className={`relative flex items-center rounded-xl transition ${
                        compact ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-2.5 py-2'
                      } ${
                        active
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!compact && <span className="truncate text-xs font-medium">{item.label}</span>}
                      {badge > 0 && (
                        <span
                          className={`${compact ? 'absolute right-1 top-1 h-4 min-w-[16px] px-1 text-[9px]' : 'ml-auto px-1.5 py-0.5 text-[10px]'} inline-flex items-center justify-center rounded-full font-bold ${
                            active
                              ? 'bg-white text-indigo-700'
                              : item.badgeKey === 'incomplete'
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            );
          })}

          {profile.role === 'admin' && (
            <div className="space-y-0.5 border-t border-slate-100 pt-3 dark:border-slate-800">
              {!compact && <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-amber-500">Admin</p>}
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className={`flex items-center rounded-xl transition ${compact ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-2.5 py-2'} ${pathname.startsWith('/admin') ? 'bg-amber-500 text-white' : 'text-amber-600 hover:bg-amber-500/10 dark:text-amber-400'}`}
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                {!compact && <span className="text-xs font-medium">Admin Control</span>}
              </Link>
            </div>
          )}
        </nav>

        {/* Sticky Sidebar Footer */}
        <div className="border-t border-slate-200 p-2.5 space-y-2 dark:border-slate-800">
          {!compact && (
            <Link
              href="/billing"
              className="block rounded-xl border border-slate-200 bg-slate-50 p-2.5 transition hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-950"
            >
              <div className="flex items-center justify-between text-[10px] font-semibold">
                <span className="text-slate-500 dark:text-slate-400">Operations Quota</span>
                <span className={quotaPct >= 80 ? 'text-amber-500' : 'text-indigo-500'}>{quotaPct}%</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full ${quotaPct >= 80 ? 'bg-amber-500' : 'bg-indigo-600'}`}
                  style={{ width: `${quotaPct}%` }}
                />
              </div>
              <p className="mt-1 text-[10px] text-slate-400">
                {activeWorkspace.operationsUsed.toLocaleString()} / {activeWorkspace.operationsLimit.toLocaleString()}
              </p>
            </Link>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((v) => !v)}
              className={`flex w-full items-center rounded-xl p-1.5 transition hover:bg-slate-100 dark:hover:bg-slate-800 ${compact ? 'justify-center' : 'gap-2.5'}`}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-xs font-bold text-white">
                {(profile.full_name || profile.email || 'U')[0].toUpperCase()}
              </span>
              {!compact && (
                <>
                  <div className="min-w-0 flex-1 text-left">
                    <p className="truncate text-xs font-bold">{profile.full_name || 'Account'}</p>
                    <p className="truncate text-[10px] capitalize text-slate-400">{userRole} · {profile.email}</p>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </>
              )}
            </button>

            {profileMenuOpen && (
              <div className="absolute bottom-full left-0 z-50 mb-1.5 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                <Link href="/settings" onClick={() => setProfileMenuOpen(false)} className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs hover:bg-slate-100 dark:hover:bg-slate-800">
                  <Settings className="h-3.5 w-3.5" /> Profile &amp; Security
                </Link>
                <button type="button" onClick={() => { setProfileMenuOpen(false); setHelpOpen(true); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800">
                  <HelpCircle className="h-3.5 w-3.5" /> Help &amp; Support
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button type="button" onClick={() => void handleLogout()} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30">
                  <LogOut className="h-3.5 w-3.5" /> Sign Out
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <AuthSessionSync />

      {/* Desktop Collapsible Sidebar (auto-minimised to 72px rail in Full-Screen Canvas Mode) */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-r border-slate-200 transition-all duration-200 lg:block dark:border-slate-800 ${
          isSidebarCompact ? 'w-[72px]' : 'w-[260px]'
        }`}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile Slide-Out Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[90] flex lg:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-[1px]" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-[268px] border-r border-slate-200 dark:border-slate-800">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Header Bar (64px) */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:px-6 dark:border-slate-800 dark:bg-slate-950/90">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 lg:hidden dark:border-slate-800 dark:text-slate-300"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {activeWorkspace.name} / {crumb.section}
              </p>
              <h1 className="truncate text-sm font-extrabold sm:text-base">{isCanvasRoute ? 'Visual Scenario Builder' : crumb.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Global Command Search Trigger */}
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-400 transition hover:border-indigo-400 md:flex dark:border-slate-800 dark:bg-slate-900"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search scenarios, apps...</span>
              <kbd className="ml-3 rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold dark:border-slate-700">Ctrl K</kbd>
            </button>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-500 md:hidden dark:border-slate-800 dark:text-slate-300"
              aria-label="Search"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggle}
              className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"
              title="Toggle theme"
            >
              {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 z-50 mt-2 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 dark:border-slate-800">
                    <span className="text-xs font-bold">Notifications</span>
                    <button type="button" onClick={markAllNotificationsRead} className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.map((n) => (
                      <Link
                        key={n.id}
                        href={n.href}
                        onClick={() => { markNotificationRead(n.id); setNotifOpen(false); }}
                        className={`block px-4 py-3 text-xs transition hover:bg-slate-50 dark:hover:bg-slate-800/60 ${!n.read ? 'bg-indigo-50/40 dark:bg-indigo-950/20' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-800 dark:text-slate-100">{n.title}</span>
                          <span className="text-[10px] text-slate-400">{n.timestamp}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{n.message}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Help Menu */}
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="hidden rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 sm:inline-flex dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"
              title="Help & Support"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            {/* Primary CTA: + Create scenario */}
            <button
              type="button"
              onClick={() => openCreateScenarioModal()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Create scenario</span>
              <span className="sm:hidden">New</span>
            </button>
          </div>
        </header>

        {/* Main Fluid Content Area */}
        <main className={`min-w-0 flex-1 ${isCanvasRoute ? 'p-2 sm:p-3' : 'p-4 lg:p-6'}`}>
          {children}
        </main>
      </div>

      {/* Create Workspace Mini Modal */}
      {newWsModal && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Create Workspace</h3>
            <input
              autoFocus
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              placeholder="e.g., Marketing Automation Team"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="grid grid-cols-2 gap-2">
              {(['Personal', 'Team'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setNewWsType(t)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold ${newWsType === t ? 'border-indigo-500 bg-indigo-500/10 text-indigo-600 dark:text-indigo-300' : 'border-slate-200 dark:border-slate-700'}`}
                >
                  {t} Workspace
                </button>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setNewWsModal(false)} className="rounded-xl border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button
                type="button"
                onClick={() => {
                  if (!newWsName.trim()) return;
                  createWorkspace(newWsName.trim(), newWsType);
                  setNewWsName('');
                  setNewWsModal(false);
                }}
                className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      <CreateScenarioModal />
      <CommandSearchModal />
      <HelpSupportModal />
      <ToastHost />
    </div>
  );
}

export function AppShell({
  profile,
  branding,
  children,
}: {
  profile: Profile;
  branding?: Partial<PublicAppConfig>;
  children: ReactNode;
}) {
  return (
    <WorkspaceProvider
      isAdmin={profile.role === 'admin'}
            initialWorkspaceRole={
        (profile.workspace_role || (profile.role === 'admin' ? 'owner' : 'owner')) as
          | 'owner'
          | 'admin'
          | 'editor'
          | 'viewer'
      }
      userEmail={profile.email}
      userName={profile.full_name || profile.email}
    >
      <AppShellInner profile={profile} branding={branding}>
        {children}
      </AppShellInner>
    </WorkspaceProvider>
  );
}
