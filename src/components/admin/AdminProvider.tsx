'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { maskSensitiveData } from '@/lib/admin-mask';
import {
  ROLE_PERMISSIONS,
  SEED_ADMIN_CMS,
  SEED_ADMIN_SECURITY,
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

const ADMIN_STORE_KEY = 'sparkflow_admin_state_v8';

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

export interface AdminContextValue extends AdminLocalState {
  adminEmail: string;
  adminName: string;
  siteName: string;
  setSiteName: Dispatch<SetStateAction<string>>;
  maintenanceMode: boolean;
  setMaintenanceMode: Dispatch<SetStateAction<boolean>>;
  globalCronPaused: boolean;
  setGlobalCronPaused: Dispatch<SetStateAction<boolean>>;
  health: AdminHealthResponse | null;
  refreshHealth: () => Promise<void>;
  hasPerm: (perm: AdminPermission) => boolean;
  setActiveRolePreview: (role: InternalAdminRole) => void;
  updateAdminState: (updater: (prev: AdminLocalState) => AdminLocalState) => void;
  recordAudit: (
    actionType: string,
    targetResource: string,
    before?: unknown,
    after?: unknown
  ) => void;
  pushToast: (kind: AdminToast['kind'], title: string, message?: string) => void;
  impersonationTarget: { uid: string; email: string; name: string } | null;
  startImpersonation: (target: { uid: string; email: string; name: string }) => void;
  stopImpersonation: () => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
}

interface ToastItem {
  id: string;
  kind: AdminToast['kind'];
  title: string;
  message?: string;
}

const DEFAULT_ADMIN_STATE: AdminLocalState = {
  workspaces: [],
  quotas: [],
  connectors: [],
  oauthProviders: [],
  templates: [],
  appRequests: [],
  plans: [],
  transactions: [],
  coupons: [],
  broadcasts: [],
  notifTemplates: [],
  tickets: [],
  cmsConfig: SEED_ADMIN_CMS,
  staff: [],
  securityConfig: SEED_ADMIN_SECURITY,
  featureFlags: [],
  auditEntries: [],
  activeRolePreview: 'super_admin',
};

const DEFAULT_ADMIN_CONTEXT: AdminContextValue = {
  ...DEFAULT_ADMIN_STATE,
  adminEmail: 'admin@sparkflow.local',
  adminName: 'Admin',
  siteName: 'Sparkflow',
  setSiteName: () => {},
  maintenanceMode: false,
  setMaintenanceMode: () => {},
  globalCronPaused: false,
  setGlobalCronPaused: () => {},
  health: null,
  refreshHealth: async () => {},
  hasPerm: () => false,
  setActiveRolePreview: () => {},
  updateAdminState: () => {},
  recordAudit: () => {},
  pushToast: () => {},
  impersonationTarget: null,
  startImpersonation: () => {},
  stopImpersonation: () => {},
  commandOpen: false,
  setCommandOpen: () => {},
};

const AdminCtx = createContext<AdminContextValue>(DEFAULT_ADMIN_CONTEXT);

export function useAdmin(): AdminContextValue {
  return useContext(AdminCtx) ?? DEFAULT_ADMIN_CONTEXT;
}

function safeMaskObject(val: unknown): Record<string, unknown> | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'object' && !Array.isArray(val)) {
    return maskSensitiveData(val as Record<string, unknown>) as Record<string, unknown>;
  }
  return { value: String(val) };
}

export function AdminProvider({
  adminEmail = 'admin@sparkflow.local',
  adminName = 'Admin',
  siteName = 'Sparkflow',
  maintenanceMode,
  globalCronPaused,
  initialMaintenanceMode = false,
  initialCronPaused = false,
  children,
}: {
  adminEmail?: string;
  adminName?: string;
  siteName?: string;
  maintenanceMode?: boolean;
  globalCronPaused?: boolean;
  initialMaintenanceMode?: boolean;
  initialCronPaused?: boolean;
  children: ReactNode;
}) {
  const [state, setState] = useState<AdminLocalState>(DEFAULT_ADMIN_STATE);
  const [liveSiteName, setLiveSiteName] = useState<string>(String(siteName || 'Sparkflow'));
  const [liveMaintenanceMode, setLiveMaintenanceMode] = useState<boolean>(
    Boolean(maintenanceMode ?? initialMaintenanceMode)
  );
  const [liveGlobalCronPaused, setLiveGlobalCronPaused] = useState<boolean>(
    Boolean(globalCronPaused ?? initialCronPaused)
  );
  const [health, setHealth] = useState<AdminHealthResponse | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [impersonationTarget, setImpersonationTarget] = useState<{
    uid: string;
    email: string;
    name: string;
  } | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    setLiveSiteName(String(siteName || 'Sparkflow'));
  }, [siteName]);

  useEffect(() => {
    if (typeof maintenanceMode === 'boolean') {
      setLiveMaintenanceMode(maintenanceMode);
    } else {
      setLiveMaintenanceMode(Boolean(initialMaintenanceMode));
    }
  }, [maintenanceMode, initialMaintenanceMode]);

  useEffect(() => {
    if (typeof globalCronPaused === 'boolean') {
      setLiveGlobalCronPaused(globalCronPaused);
    } else {
      setLiveGlobalCronPaused(Boolean(initialCronPaused));
    }
  }, [globalCronPaused, initialCronPaused]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(ADMIN_STORE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<AdminLocalState>;
      if (parsed && typeof parsed === 'object') {
        setState((prev) => ({
          ...prev,
          ...parsed,
          workspaces: Array.isArray(parsed.workspaces) ? parsed.workspaces : prev.workspaces,
          quotas: Array.isArray(parsed.quotas) ? parsed.quotas : prev.quotas,
          connectors: Array.isArray(parsed.connectors) ? parsed.connectors : prev.connectors,
          oauthProviders: Array.isArray(parsed.oauthProviders) ? parsed.oauthProviders : prev.oauthProviders,
          templates: Array.isArray(parsed.templates) ? parsed.templates : prev.templates,
          appRequests: Array.isArray(parsed.appRequests) ? parsed.appRequests : prev.appRequests,
          plans: Array.isArray(parsed.plans) ? parsed.plans : prev.plans,
          transactions: Array.isArray(parsed.transactions) ? parsed.transactions : prev.transactions,
          coupons: Array.isArray(parsed.coupons) ? parsed.coupons : prev.coupons,
          broadcasts: Array.isArray(parsed.broadcasts) ? parsed.broadcasts : prev.broadcasts,
          notifTemplates: Array.isArray(parsed.notifTemplates) ? parsed.notifTemplates : prev.notifTemplates,
          tickets: Array.isArray(parsed.tickets) ? parsed.tickets : prev.tickets,
          staff: Array.isArray(parsed.staff) ? parsed.staff : prev.staff,
          featureFlags: Array.isArray(parsed.featureFlags) ? parsed.featureFlags : prev.featureFlags,
          auditEntries: Array.isArray(parsed.auditEntries) ? parsed.auditEntries : prev.auditEntries,
          activeRolePreview: parsed.activeRolePreview || prev.activeRolePreview,
        }));
      }
    } catch {
      // ignore corrupted local cache
    }
  }, []);

  const updateAdminState = useCallback((updater: (prev: AdminLocalState) => AdminLocalState) => {
    setState((prev) => {
      const next = updater(prev);
      try {
        window.localStorage.setItem(ADMIN_STORE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/health', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as AdminHealthResponse;
      if (data && typeof data === 'object') setHealth(data);
    } catch {
      // keep previous health state
    }
  }, []);

  const hasPerm = useCallback(
    (perm: AdminPermission): boolean => {
      const role = state.activeRolePreview || 'super_admin';
      if (role === 'super_admin') return true;
      const perms = ROLE_PERMISSIONS?.[role] as unknown;
      if (Array.isArray(perms)) return perms.includes(perm);
      if (perms instanceof Set) return perms.has(perm);
      return false;
    },
    [state.activeRolePreview]
  );

  const setActiveRolePreview = useCallback(
    (role: InternalAdminRole) => {
      updateAdminState((prev) => ({ ...prev, activeRolePreview: role }));
    },
    [updateAdminState]
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (kind: AdminToast['kind'], title: string, message?: string) => {
      const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [
        ...prev.slice(-4),
        { id, kind, title: String(title || ''), message: message ? String(message) : undefined },
      ]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3800);
    },
    []
  );

  const recordAudit = useCallback(
    (actionType: string, targetResource: string, before: unknown = null, after: unknown = null) => {
      const safeAction = String(actionType || 'admin.action');
      const safeTarget = String(targetResource || '');
      const maskedBefore = safeMaskObject(before);
      const maskedAfter = safeMaskObject(after);

      void (async () => {
        try {
          const res = await fetch('/api/admin/audit-logs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action_type: safeAction,
              target_resource: safeTarget,
              admin_role: state.activeRolePreview || 'super_admin',
              before: maskedBefore,
              after: maskedAfter,
            }),
          });
          if (res.status === 404) {
            await fetch('/api/admin/audit', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: safeAction,
                target: safeTarget,
                before: maskedBefore,
                after: maskedAfter,
              }),
            });
          }
        } catch {
          // ignore logging network errors
        }
      })();
    },
    [state.activeRolePreview]
  );

  const startImpersonation = useCallback(
    (target: { uid: string; email: string; name: string }) => {
      setImpersonationTarget(target);
      recordAudit('impersonation.started', `profiles/${target.uid}`, null, target);
      pushToast('info', 'Impersonation Active', target.email);
    },
    [recordAudit, pushToast]
  );

  const stopImpersonation = useCallback(() => {
    setImpersonationTarget((prev) => {
      if (prev) {
        recordAudit('impersonation.stopped', `profiles/${prev.uid}`, prev, null);
      }
      return null;
    });
    pushToast('info', 'Impersonation Ended');
  }, [recordAudit, pushToast]);

  const value = useMemo<AdminContextValue>(
    () => ({
      ...state,
      adminEmail: String(adminEmail || 'admin@sparkflow.local'),
      adminName: String(adminName || adminEmail || 'Admin'),
      siteName: liveSiteName,
      setSiteName: setLiveSiteName,
      maintenanceMode: liveMaintenanceMode,
      setMaintenanceMode: setLiveMaintenanceMode,
      globalCronPaused: liveGlobalCronPaused,
      setGlobalCronPaused: setLiveGlobalCronPaused,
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
    }),
    [
      state,
      adminEmail,
      adminName,
      liveSiteName,
      liveMaintenanceMode,
      liveGlobalCronPaused,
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
    ]
  );

  return (
    <AdminCtx.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[100] flex max-w-sm flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs shadow-lg backdrop-blur ${
                t.kind === 'success'
                  ? 'border-emerald-500/30 bg-emerald-950/90 text-emerald-100'
                  : t.kind === 'error'
                    ? 'border-rose-500/30 bg-rose-950/90 text-rose-100'
                    : t.kind === 'warning'
                      ? 'border-amber-500/30 bg-amber-950/90 text-amber-100'
                      : 'border-slate-600 bg-slate-900/95 text-slate-100'
              }`}
            >
              {t.kind === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : t.kind === 'error' ? (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              ) : t.kind === 'warning' ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
              )}
              <div className="flex-1">
                <p className="font-semibold">{t.title}</p>
                {t.message && <p className="mt-0.5 text-[11px] opacity-85">{t.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="text-slate-400 hover:text-white"
                aria-label="Dismiss"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </AdminCtx.Provider>
  );
}
