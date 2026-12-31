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
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type AdminToastKind = 'success' | 'error' | 'info';

export interface AdminToast {
  id: string;
  kind: AdminToastKind;
  message: string;
}

export interface AdminContextValue {
  adminEmail: string;
  adminName: string;
  siteName: string;
  setSiteName: Dispatch<SetStateAction<string>>;
  maintenanceMode: boolean;
  setMaintenanceMode: Dispatch<SetStateAction<boolean>>;
  globalCronPaused: boolean;
  setGlobalCronPaused: Dispatch<SetStateAction<boolean>>;
  pushToast: (kind: AdminToastKind, message: string) => void;
  recordAudit: (
    action: string,
    target?: string,
    before?: unknown,
    after?: unknown
  ) => void;
}

const DEFAULT_ADMIN_CONTEXT: AdminContextValue = {
  adminEmail: 'admin@sparkflow.local',
  adminName: 'Admin',
  siteName: 'Sparkflow',
  setSiteName: () => {},
  maintenanceMode: false,
  setMaintenanceMode: () => {},
  globalCronPaused: false,
  setGlobalCronPaused: () => {},
  pushToast: () => {},
  recordAudit: () => {},
};

const AdminContext = createContext<AdminContextValue>(DEFAULT_ADMIN_CONTEXT);

export function useAdmin(): AdminContextValue {
  return useContext(AdminContext) ?? DEFAULT_ADMIN_CONTEXT;
}

export function AdminProvider({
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
  const [liveSiteName, setLiveSiteName] = useState<string>(String(siteName || 'Sparkflow'));
  const [liveMaintenanceMode, setLiveMaintenanceMode] = useState<boolean>(Boolean(maintenanceMode));
  const [liveGlobalCronPaused, setLiveGlobalCronPaused] = useState<boolean>(Boolean(globalCronPaused));
  const [toasts, setToasts] = useState<AdminToast[]>([]);

  useEffect(() => {
    setLiveSiteName(String(siteName || 'Sparkflow'));
  }, [siteName]);

  useEffect(() => {
    setLiveMaintenanceMode(Boolean(maintenanceMode));
  }, [maintenanceMode]);

  useEffect(() => {
    setLiveGlobalCronPaused(Boolean(globalCronPaused));
  }, [globalCronPaused]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((kind: AdminToastKind, message: string) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-4), { id, kind, message: String(message || '') }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  const recordAudit = useCallback(
    (action: string, target = '', before: unknown = null, after: unknown = null) => {
      void fetch('/api/admin/audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: String(action || 'admin.action'),
          target: String(target || ''),
          before: before ?? null,
          after: after ?? null,
        }),
      }).catch(() => {});
    },
    []
  );

  const value = useMemo<AdminContextValue>(
    () => ({
      adminEmail: String(adminEmail || 'admin@sparkflow.local'),
      adminName: String(adminName || adminEmail || 'Admin'),
      siteName: liveSiteName,
      setSiteName: setLiveSiteName,
      maintenanceMode: liveMaintenanceMode,
      setMaintenanceMode: setLiveMaintenanceMode,
      globalCronPaused: liveGlobalCronPaused,
      setGlobalCronPaused: setLiveGlobalCronPaused,
      pushToast,
      recordAudit,
    }),
    [
      adminEmail,
      adminName,
      liveSiteName,
      liveMaintenanceMode,
      liveGlobalCronPaused,
      pushToast,
      recordAudit,
    ]
  );

  return (
    <AdminContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-[100] flex max-w-sm flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold shadow-lg backdrop-blur ${
                t.kind === 'success'
                  ? 'border-emerald-500/30 bg-emerald-950/90 text-emerald-100'
                  : t.kind === 'error'
                    ? 'border-rose-500/30 bg-rose-950/90 text-rose-100'
                    : 'border-slate-600 bg-slate-900/95 text-slate-100'
              }`}
            >
              {t.kind === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              ) : t.kind === 'error' ? (
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              ) : (
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
              )}
              <span className="flex-1">{t.message}</span>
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
    </AdminContext.Provider>
  );
}
