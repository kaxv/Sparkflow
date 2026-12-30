'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  SEED_API_TOKENS, SEED_AUDIT_LOGS, SEED_CONNECTIONS, SEED_CUSTOM_APPS,
  SEED_DATA_STORES, SEED_DATA_STRUCTURES, SEED_DEVICES, SEED_FOLDERS,
  SEED_INCOMPLETE, SEED_INVOICES, SEED_MEMBERS, SEED_NOTIFICATIONS,
  SEED_ORG_SETTINGS, SEED_VAULT_KEYS, SEED_WORKSPACES,
} from '@/lib/workspace-seed';
import type {
  ApiTokenRecord, AuditLogRecord, ConnectionRecord, CustomAppItem, DataStoreRecord,
  DataStructureRecord, DeviceAgentRecord, IncompleteExecutionRecord, InvoiceRecord,
  OrgSettingsState, ScenarioFolder, TeamMemberRecord, ToastItem, WorkspaceItem,
  WorkspaceNotification, WorkspaceRole, WorkspaceVaultKey,
} from '@/lib/workspace-types';

const STORAGE_KEY = 'sparkflow_v6_workspace_state';

interface PersistedState {
  workspaces: WorkspaceItem[];
  activeWorkspaceId: string;
  folders: ScenarioFolder[];
  notifications: WorkspaceNotification[];
  connections: ConnectionRecord[];
  customApps: CustomAppItem[];
  dataStructures: DataStructureRecord[];
  dataStores: DataStoreRecord[];
  devices: DeviceAgentRecord[];
  incomplete: IncompleteExecutionRecord[];
  auditLogs: AuditLogRecord[];
  members: TeamMemberRecord[];
  invoices: InvoiceRecord[];
  apiTokens: ApiTokenRecord[];
  vaultKeys: WorkspaceVaultKey[];
  orgSettings: OrgSettingsState;
  scenarioFoldersMap: Record<string, string>;
}

const DEFAULT_STATE: PersistedState = {
  workspaces: SEED_WORKSPACES,
  activeWorkspaceId: SEED_WORKSPACES[0].id,
  folders: SEED_FOLDERS,
  notifications: SEED_NOTIFICATIONS,
  connections: SEED_CONNECTIONS,
  customApps: SEED_CUSTOM_APPS,
  dataStructures: SEED_DATA_STRUCTURES,
  dataStores: SEED_DATA_STORES,
  devices: SEED_DEVICES,
  incomplete: SEED_INCOMPLETE,
  auditLogs: SEED_AUDIT_LOGS,
  members: SEED_MEMBERS,
  invoices: SEED_INVOICES,
  apiTokens: SEED_API_TOKENS,
  vaultKeys: SEED_VAULT_KEYS,
  orgSettings: SEED_ORG_SETTINGS,
  scenarioFoldersMap: {},
};

interface WorkspaceContextValue extends PersistedState {
  activeWorkspace: WorkspaceItem;
  userRole: WorkspaceRole;
  isAdmin: boolean;
  canEdit: boolean;
  toasts: ToastItem[];
  pushToast: (kind: ToastItem['kind'], title: string, message?: string) => void;
  dismissToast: (id: string) => void;
  switchWorkspace: (id: string) => void;
  createWorkspace: (name: string, type: 'Personal' | 'Team') => void;
  createFolder: (name: string, color: string) => ScenarioFolder;
  deleteFolder: (id: string) => void;
  assignScenarioFolder: (scenarioId: string, folderId: string | null) => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;
  addAuditLog: (action: AuditLogRecord['action'], target: string, details: string) => void;
  updateState: (updater: (prev: PersistedState) => PersistedState) => void;
  createScenarioModalOpen: boolean;
  openCreateScenarioModal: (opts?: { folderId?: string | null }) => void;
  closeCreateScenarioModal: () => void;
  pendingFolderId: string | null;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  helpOpen: boolean;
  setHelpOpen: (open: boolean) => void;
  quickCreateScenario: (params: { name: string; purpose: string; folderId?: string | null; schedule?: string; steps?: unknown[] }) => Promise<string | null>;
}

const WorkspaceCtx = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  children,
  isAdmin,
  initialWorkspaceRole = 'owner',
  userEmail = 'owner@sparkflow.app',
  userName = 'Workspace Owner',
}: {
  children: ReactNode;
  isAdmin: boolean;
  initialWorkspaceRole?: WorkspaceRole;
  userEmail?: string;
  userName?: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<PersistedState>(DEFAULT_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [createScenarioModalOpen, setCreateScenarioModalOpen] = useState(false);
  const [pendingFolderId, setPendingFolderId] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        setState((prev) => ({
          ...prev,
          ...parsed,
          orgSettings: { ...prev.orgSettings, ...(parsed.orgSettings ?? {}) },
        }));
      } else {
        setState((prev) => ({
          ...prev,
          members: prev.members.map((m, i) => (i === 0 ? { ...m, name: userName || m.name, email: userEmail || m.email } : m)),
        }));
      }
    } catch {
      /* ignore corrupt storage */
    } finally {
      setHydrated(true);
    }
  }, [userEmail, userName]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore quota error */
    }
  }, [state, hydrated]);

  // Global Ctrl+K / Cmd+K shortcut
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

  const pushToast = useCallback((kind: ToastItem['kind'], title: string, message?: string) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-4), { id, kind, title, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updateState = useCallback((updater: (prev: PersistedState) => PersistedState) => {
    setState((prev) => updater(prev));
  }, []);

  const addAuditLog = useCallback(
    (action: AuditLogRecord['action'], target: string, details: string) => {
      const ts = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';
      const entry: AuditLogRecord = {
        id: `al_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        timestamp: ts,
        user: userName || userEmail || 'Owner',
        action,
        target,
        details,
      };
      setState((prev) => ({ ...prev, auditLogs: [entry, ...prev.auditLogs].slice(0, 150) }));
    },
    [userName, userEmail]
  );

  const switchWorkspace = useCallback(
    (id: string) => {
      setState((prev) => ({ ...prev, activeWorkspaceId: id }));
      const ws = state.workspaces.find((w) => w.id === id);
      pushToast('info', 'Workspace Switched', ws ? `Now viewing ${ws.name}` : undefined);
    },
    [state.workspaces, pushToast]
  );

  const createWorkspace = useCallback(
    (name: string, type: 'Personal' | 'Team') => {
      const nw: WorkspaceItem = {
        id: `ws_${Date.now()}`,
        name: name.trim(),
        plan: type === 'Team' ? 'Pro' : 'Core',
        type,
        membersCount: 1,
        operationsUsed: 0,
        operationsLimit: type === 'Team' ? 50000 : 10000,
        dataTransferMb: 0,
        dataTransferLimitMb: type === 'Team' ? 10240 : 2048,
        resetDate: 'Jan 01, 2027',
      };
      setState((prev) => ({
        ...prev,
        workspaces: [...prev.workspaces, nw],
        activeWorkspaceId: nw.id,
      }));
      pushToast('success', 'Workspace Created', `${nw.name} is ready.`);
    },
    [pushToast]
  );

  const createFolder = useCallback(
    (name: string, color: string) => {
      const nf: ScenarioFolder = { id: `fld_${Date.now()}`, name: name.trim(), color };
      setState((prev) => ({ ...prev, folders: [...prev.folders, nf] }));
      pushToast('success', 'Folder Created', nf.name);
      return nf;
    },
    [pushToast]
  );

  const deleteFolder = useCallback((id: string) => {
    setState((prev) => {
      const nextMap = { ...prev.scenarioFoldersMap };
      for (const [k, v] of Object.entries(nextMap)) {
        if (v === id) delete nextMap[k];
      }
      return {
        ...prev,
        folders: prev.folders.filter((f) => f.id !== id),
        scenarioFoldersMap: nextMap,
      };
    });
  }, []);

  const assignScenarioFolder = useCallback((scenarioId: string, folderId: string | null) => {
    setState((prev) => {
      const nextMap = { ...prev.scenarioFoldersMap };
      if (!folderId) delete nextMap[scenarioId];
      else nextMap[scenarioId] = folderId;
      return { ...prev, scenarioFoldersMap: nextMap };
    });
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const openCreateScenarioModal = useCallback((opts?: { folderId?: string | null }) => {
    setPendingFolderId(opts?.folderId ?? null);
    setCreateScenarioModalOpen(true);
  }, []);

  const closeCreateScenarioModal = useCallback(() => {
    setCreateScenarioModalOpen(false);
    setPendingFolderId(null);
  }, []);

  const quickCreateScenario = useCallback(
    async (params: { name: string; purpose: string; folderId?: string | null; schedule?: string; steps?: unknown[] }) => {
      const res = await fetch('/api/workflows', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: params.name.trim(),
          purpose: params.purpose.trim(),
          description: params.purpose.trim(),
          folder_id: params.folderId ?? null,
          schedule: params.schedule || 'instant',
          is_active: false,
          is_draft: true,
          steps: params.steps ?? [],
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
      if (!res.ok || !data.id) {
        pushToast('error', 'Could not create scenario', data.error || 'Please try again.');
        return null;
      }
      if (params.folderId) assignScenarioFolder(data.id, params.folderId);
      addAuditLog('scenario.edited', params.name.trim(), `Created scenario: ${params.purpose.trim().slice(0, 80)}`);
      pushToast('success', 'Scenario Created', 'Add your first module on the canvas.');
      setCreateScenarioModalOpen(false);
      router.push(`/scenarios/${data.id}/edit`);
      return data.id;
    },
    [pushToast, assignScenarioFolder, addAuditLog, router]
  );

  const activeWorkspace =
    state.workspaces.find((w) => w.id === state.activeWorkspaceId) ?? state.workspaces[0];
  const userRole: WorkspaceRole = isAdmin ? 'owner' : initialWorkspaceRole;
  const canEdit = userRole !== 'viewer';

  return (
    <WorkspaceCtx.Provider
      value={{
        ...state,
        activeWorkspace,
        userRole,
        isAdmin,
        canEdit,
        toasts,
        pushToast,
        dismissToast,
        switchWorkspace,
        createWorkspace,
        createFolder,
        deleteFolder,
        assignScenarioFolder,
        markAllNotificationsRead,
        markNotificationRead,
        addAuditLog,
        updateState,
        createScenarioModalOpen,
        openCreateScenarioModal,
        closeCreateScenarioModal,
        pendingFolderId,
        commandOpen,
        setCommandOpen,
        helpOpen,
        setHelpOpen,
        quickCreateScenario,
      }}
    >
      {children}
    </WorkspaceCtx.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceCtx);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
