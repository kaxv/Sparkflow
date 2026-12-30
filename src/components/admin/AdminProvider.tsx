'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { maskSensitiveData } from '@/lib/admin-mask';
import {
  ROLE_PERMISSIONS,
  SEED_ADMIN_APP_REQUESTS,
  SEED_ADMIN_AUDIT,
  SEED_ADMIN_BROADCASTS,
  SEED_ADMIN_CMS,
  SEED_ADMIN_CONNECTORS,
  SEED_ADMIN_COUPONS,
  SEED_ADMIN_FLAGS,
  SEED_ADMIN_NOTIF_TEMPLATES,
  SEED_ADMIN_OAUTH,
  SEED_ADMIN_PLANS,
  SEED_ADMIN_QUOTAS,
  SEED_ADMIN_SECURITY,
  SEED_ADMIN_STAFF,
  SEED_ADMIN_TEMPLATES,
  SEED_ADMIN_TICKETS,
  SEED_ADMIN_TRANSACTIONS,
  SEED_ADMIN_WORKSPACES,
} from '@/lib/admin-seed';
import type {
  AdminAppRequest,
  AdminAuditEntry,
  AdminBroadcastBanner,
  AdminCmsConfig,
  AdminConnectorMeta,
  AdminCoupon,
  AdminFeatureFlag,
  AdminHealthResponse,
  AdminNotificationTemplate,
  AdminOAuthProvider,
  AdminPermission,
  AdminPlanTier,
  AdminQuotaRule,
  AdminSecurityConfig,
  AdminStaffMember,
  AdminSupportTicket,
  AdminTemplateCmsItem,
  AdminToast,
  AdminTransaction,
  AdminWorkspaceRecord,
  InternalAdminRole,
} from '@/lib/admin-types';

const ADMIN_STORE_KEY = 'sparkflow_v7_super_admin_state';

export interface AdminLocalState {
  workspaces: AdminWorkspaceRecord[];
  quotas: AdminQuotaRule[];
  connectors: AdminConnectorMeta[];
  oauthProviders: AdminOAuthProvider[];
  templates: AdminTemplateCmsItem[];
  appRequests: AdminAppRequest[];
  plans: AdminPlanTier[];
  transactions: AdminTransaction[];
  coupons: AdminCoupon[];
  broadcasts: AdminBroadcastBanner[];
  notifTemplates: AdminNotificationTemplate[];
  tickets: AdminSupportTicket[];
  cmsConfig: AdminCmsConfig;
  staff: AdminStaffMember[];
  securityConfig: AdminSecurityConfig;
  featureFlags: AdminFeatureFlag[];
  auditEntries: AdminAuditEntry[];
  activeRolePreview: InternalAdminRole;
}

const DEFAULT_ADMIN_STATE: AdminLocalState = {
  workspaces: SEED_ADMIN_WORKSPACES,
  quotas: SEED_ADMIN_QUOTAS,
  connectors: SEED_ADMIN_CONNECTORS,
  oauthProviders: SEED_ADMIN_OAUTH,
  templates: SEED_ADMIN_TEMPLATES,
  appRequests: SEED_ADMIN_APP_REQUESTS,
  plans: SEED_ADMIN_PLANS,
  transactions: SEED_ADMIN_TRANSACTIONS,
  coupons: SEED_ADMIN_COUPONS,
  broadcasts: SEED_ADMIN_BROADCASTS,
  notifTemplates: SEED_ADMIN_NOTIF_TEMPLATES,
  tickets: SEED_ADMIN_TICKETS,
  cmsConfig: SEED_ADMIN_CMS,
  staff: SEED_ADMIN_STAFF,
  securityConfig: SEED_ADMIN_SECURITY,
  featureFlags: SEED_ADMIN_FLAGS,
  auditEntries: SEED_ADMIN_AUDIT,
  activeRolePreview: 'super_admin',
};

interface AdminContextValue extends AdminLocalState {
  adminEmail: string;
  adminName: string;
  siteName: string;
  maintenanceMode: boolean;
  setMaintenanceMode: (v: boolean) => void;
  globalCronPaused: boolean;
  setGlobalCronPaused: (v: boolean) => void;
  health: AdminHealthResponse | null;
  refreshHealth: () => Promise<void>;
  hasPerm: (perm: AdminPermission) => boolean;
  setActiveRolePreview: (role: InternalAdminRole) => void;
  updateAdminState: (updater: (prev: AdminLocalState) => AdminLocalState) => void;
  recordAudit: (actionType: string, targetResource: string, before?: Record<string, unknown> | null, after?: Record<string, unknown> | null) => void;
  pushToast: (kind: AdminToast['kind'], title: string, message?: string) => void;
  impersonationTarget: { uid: string; email: string; name: string } | null;
  startImpersonation: (target: { uid: string; email: string; name: string }) => void;
  stopImpersonation: () => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
}

const AdminCtx = createContext<AdminContextValue | null>(null);

export function AdminProvider({
  adminEmail,
  adminName,
  siteName = 'Sparkflow',
  initialMaintenanceMode = false,
  initialCronPaused = false,
  children,
}: {
  adminEmail: string;
  adminName: string;
  siteName?: string;
  initialMaintenanceMode?: boolean;
  initialCronPaused?: boolean;
  children: ReactNode;
}) {
  const [state, setState] = useState<AdminLocalState>(DEFAULT_ADMIN_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [health, setHealth] = useState<AdminHealthResponse | null>(null);
  const [maintenanceMode, setMaintenanceMode] = useState(initialMaintenanceMode);
  const [globalCronPaused, setGlobalCronPaused] = useState(initialCronPaused);
  const [toasts, setToasts] = useState<AdminToast[]>([]);
  const [impersonationTarget, setImpersonationTarget] = useState<{ uid: string; email: string; name: string } | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(ADMIN_STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AdminLocalState>;
        setState((prev) => ({
          ...prev,
          ...parsed,
          cmsConfig: { ...prev.cmsConfig, ...(parsed.cmsConfig ?? {}) },
          securityConfig: { ...prev.securityConfig, ...(parsed.securityConfig ?? {}) },
        }));
      }
    } catch {
      /* ignore corrupt localStorage */
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(ADMIN_STORE_KEY, JSON.stringify(state));
    } catch {
      /* ignore quota error */
    }
  }, [state, hydrated]);

  const refreshHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/health');
      if (res.ok) {
        const data = (await res.json()) as AdminHealthResponse;
        setHealth(data);
      }
    } catch {
      /* ignore transient fetch failure */
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
    fetch('/api/admin/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { maintenance_mode?: boolean; global_cron_paused?: boolean } | null) => {
        if (!d) return;
        if (typeof d.maintenance_mode === 'boolean') setMaintenanceMode(d.maintenance_mode);
        if (typeof d.global_cron_paused === 'boolean') setGlobalCronPaused(d.global_cron_paused);
      })
      .catch(() => {});
  }, [refreshHealth]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pushToast = useCallback((kind: AdminToast['kind'], title: string, message?: string) => {
    const id = `at_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-4), { id, kind, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const updateAdminState = useCallback((updater: (prev: AdminLocalState) => AdminLocalState) => {
    setState((prev) => updater(prev));
  }, []);

  const hasPerm = useCallback(
    (perm: AdminPermission) => (ROLE_PERMISSIONS[state.activeRolePreview] ?? []).includes(perm),
    [state.activeRolePreview]
  );

  const setActiveRolePreview = useCallback(
    (role: InternalAdminRole) => {
      setState((prev) => ({ ...prev, activeRolePreview: role }));
      pushToast('info', 'RBAC View Switched', `Previewing permissions as ${role.replace('_', ' ')}.`);
    },
    [pushToast]
  );

  const recordAudit = useCallback(
    (
      actionType: string,
      targetResource: string,
      before?: Record<string, unknown> | null,
      after?: Record<string, unknown> | null
    ) => {
      const safeBefore = before ? maskSensitiveData(before) : null;
      const safeAfter = after ? maskSensitiveData(after) : null;
      const entry: AdminAuditEntry = {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: `${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`,
        adminUser: adminEmail,
        adminRole: state.activeRolePreview,
        actionType,
        targetResource,
        before: safeBefore,
        after: safeAfter,
        ipAddress: 'admin-session',
      };
      setState((prev) => ({ ...prev, auditEntries: [entry, ...prev.auditEntries].slice(0, 200) }));
      void fetch('/api/admin/audit-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action_type: actionType,
          target_resource: targetResource,
          admin_role: state.activeRolePreview,
          before: safeBefore,
          after: safeAfter,
        }),
      }).catch(() => {});
    },
    [adminEmail, state.activeRolePreview]
  );

  const startImpersonation = useCallback(
    (target: { uid: string; email: string; name: string }) => {
      setImpersonationTarget(target);
      recordAudit('user.impersonation_started', `user:${target.email}`, null, { uid: target.uid, mode: 'read_only_debug' });
      pushToast('warning', `Viewing as ${target.email}`, 'All actions during this session are logged in Admin Audit Logs.');
    },
    [recordAudit, pushToast]
  );

  const stopImpersonation = useCallback(() => {
    if (!impersonationTarget) return;
    recordAudit('user.impersonation_ended', `user:${impersonationTarget.email}`, { uid: impersonationTarget.uid }, { ended: true });
    setImpersonationTarget(null);
    pushToast('info', 'Exited Impersonation Mode');
  }, [impersonationTarget, recordAudit, pushToast]);

  return (
    <AdminCtx.Provider
      value={{
        ...state,
        adminEmail,
        adminName,
        siteName,
        maintenanceMode,
        setMaintenanceMode,
        globalCronPaused,
        setGlobalCronPaused,
        health,
        refreshHealth,
        hasPerm,
        setActiveRolePreview,
        updateAdminState,
        recordAudit,
        pushToast,
        impersonationTarget,
        startImpersonation,
        stopImpersonation,
        commandOpen,
        setCommandOpen,
      }}
    >
      {children}

      {/* Admin Toast Stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[160] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
          {toasts.map((t) => {
            const Icon = t.kind === 'success' ? CheckCircle2 : t.kind === 'error' ? XCircle : t.kind === 'warning' ? AlertTriangle : Info;
            const cls =
              t.kind === 'success' ? 'border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : t.kind === 'error' ? 'border-rose-500/40 text-rose-700 dark:text-rose-300'
                  : t.kind === 'warning' ? 'border-amber-500/40 text-amber-700 dark:text-amber-300'
                    : 'border-indigo-500/40 text-indigo-700 dark:text-indigo-300';
            return (
              <div key={t.id} className={`flex items-start gap-2.5 rounded-2xl border bg-white p-3.5 shadow-xl dark:bg-slate-900 ${cls}`}>
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold">{t.title}</p>
                  {t.message && <p className="mt-0.5 text-[11px] opacity-80">{t.message}</p>}
                </div>
                <button type="button" onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))} className="opacity-60 hover:opacity-100">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </AdminCtx.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminCtx);
  if (!ctx) throw new Error('useAdmin must be used inside AdminProvider');
  return ctx;
}
