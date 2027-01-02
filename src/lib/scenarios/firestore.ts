'use client';
// src/lib/scenarios/firestore.ts
import {  addDoc,  collection,  deleteDoc,  doc,  getDoc,  getDocs,  limit, onSnapshot,  orderBy,  query,  setDoc,  updateDoc,  where,  writeBatch,  type Unsubscribe,} from 'firebase/firestore';
import { getFirebaseDb, getFirebaseAuth } from '@/lib/firebase/client'; // apne repo ka exact path lagayein
import type { ModuleDefinition,  SavedConnection,  Scenario,  ScenarioFolder, ScenarioRunResult,  ScenarioSchedule,  ScenarioSettings,  WebhookCaptureState,} from '@/lib/types';

export async function listUserScenarios(uid: string): Promise<Scenario[]> {
  const db = getFirebaseDb();
  const col = collection(db, 'scenarios');

  // Query both userId and user_id to catch legacy & new documents
  const [snapCamel, snapSnake] = await Promise.all([
    getDocs(query(col, where('userId', '==', uid))),
    getDocs(query(col, where('user_id', '==', uid))),
  ]);

  const map = new Map<string, Scenario>();
  for (const d of [...snapCamel.docs, ...snapSnake.docs]) {
    map.set(d.id, { id: d.id, ...d.data() } as Scenario);
  }

  return Array.from(map.values()).sort(
    (a, b) => Number(b.updatedAt ?? 0) - Number(a.updatedAt ?? 0)
  );
}


export const DEFAULT_SCENARIO_SETTINGS: ScenarioSettings = {
  autoPauseAfterErrors: 3,
  sequential: false,
  alertOnFailure: true,
  retentionDays: 30,
};

export const DEFAULT_SCENARIO_SCHEDULE: ScenarioSchedule = {
  frequency: 'instant',
  dailyTime: '09:00',
  timezone: 'Asia/Kolkata',
  cronExpression: '0 * * * *',
};

function currentUid(): string | null {
  try {
    return getFirebaseAuth().currentUser?.uid ?? null;
  } catch {
    return null;
  }
}

function stripUndefined<T>(value: T): T {
  if (value === null || value === undefined) return null as T;
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return (Number.isFinite(value) ? value : 0) as T;
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as T;
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}

function normalizeScenario(id: string, raw: Record<string, unknown>): Scenario {
  const schedRaw = (raw.schedule && typeof raw.schedule === 'object' ? raw.schedule : {}) as Record<string, unknown>;
  const settingsRaw = (raw.settings && typeof raw.settings === 'object' ? raw.settings : {}) as Record<string, unknown>;
  const vpRaw = (raw.viewport && typeof raw.viewport === 'object' ? raw.viewport : {}) as Record<string, unknown>;
  const now = new Date().toISOString();

  return {
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : typeof raw.user_id === 'string' ? raw.user_id : undefined,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'Untitled Scenario',
    folderId: typeof raw.folderId === 'string' && raw.folderId ? raw.folderId : null,
    isActive: Boolean(raw.isActive),
    triggerType: raw.triggerType === 'schedule' ? 'schedule' : 'webhook',
    schedule: {
      frequency:
        typeof schedRaw.frequency === 'string' &&
        ['instant', '5m', '15m', '30m', '1h', 'daily', 'cron'].includes(schedRaw.frequency)
          ? (schedRaw.frequency as ScenarioSchedule['frequency'])
          : 'instant',
      dailyTime: typeof schedRaw.dailyTime === 'string' ? schedRaw.dailyTime : '09:00',
      timezone: typeof schedRaw.timezone === 'string' ? schedRaw.timezone : 'Asia/Kolkata',
      cronExpression: typeof schedRaw.cronExpression === 'string' ? schedRaw.cronExpression : '0 * * * *',
    },
    settings: {
      autoPauseAfterErrors: Number.isFinite(Number(settingsRaw.autoPauseAfterErrors))
        ? Math.max(1, Number(settingsRaw.autoPauseAfterErrors))
        : 3,
      sequential: Boolean(settingsRaw.sequential),
      alertOnFailure: settingsRaw.alertOnFailure !== false,
      retentionDays: Number.isFinite(Number(settingsRaw.retentionDays))
        ? Math.max(1, Number(settingsRaw.retentionDays))
        : 30,
    },
    viewport: {
      x: Number.isFinite(Number(vpRaw.x)) ? Number(vpRaw.x) : 0,
      y: Number.isFinite(Number(vpRaw.y)) ? Number(vpRaw.y) : 0,
      zoom: Number.isFinite(Number(vpRaw.zoom))
        ? Math.min(2, Math.max(0.25, Number(vpRaw.zoom)))
        : 1,
    },
    nodes: Array.isArray(raw.nodes) ? (raw.nodes as Scenario['nodes']) : [],
    edges: Array.isArray(raw.edges) ? (raw.edges as Scenario['edges']) : [],
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    lastRunAt: typeof raw.lastRunAt === 'string' ? raw.lastRunAt : null,
    lastRunStatus:
      raw.lastRunStatus === 'success' ||
      raw.lastRunStatus === 'error' ||
      raw.lastRunStatus === 'running' ||
      raw.lastRunStatus === 'warning'
        ? raw.lastRunStatus
        : null,
    lastError: typeof raw.lastError === 'string' ? raw.lastError : null,
    consecutiveErrors: Number.isFinite(Number(raw.consecutiveErrors))
      ? Number(raw.consecutiveErrors)
      : 0,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
  };
}

// ============================================================================
// Scenarios CRUD & Realtime Subscriptions
// ============================================================================

export function subscribeScenarios(
  onData: (scenarios: Scenario[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const db = getFirebaseDb();
  const uid = currentUid();
  const colRef = collection(db, 'scenarios');
  const q = uid
    ? query(colRef, where('userId', '==', uid), limit(250))
    : query(colRef, limit(250));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .filter((d) => d.id !== '_meta' && d.data()?._deleted !== true)
        .map((d) => normalizeScenario(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
      onData(list);
    },
    (err) => onError(err instanceof Error ? err : new Error(String(err)))
  );
}

export async function getScenarioById(id: string): Promise<Scenario | null> {
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, 'scenarios', id));
  if (!snap.exists()) return null;
  const data = snap.data() as Record<string, unknown>;
  if (data?._deleted === true) return null;
  return normalizeScenario(snap.id, data);
}

export async function createScenario(
  input: Partial<Omit<Scenario, 'id' | 'createdAt' | 'updatedAt'>>
): Promise<Scenario> {
  const db = getFirebaseDb();
  const uid = currentUid();
  const now = new Date().toISOString();
  const docRef = doc(collection(db, 'scenarios'));
  const scenario: Scenario = {
    id: docRef.id,
    ...(uid ? { userId: uid } : {}),
    name: (input.name ?? 'Untitled Scenario').trim() || 'Untitled Scenario',
    folderId: input.folderId ?? null,
    isActive: Boolean(input.isActive),
    triggerType: input.triggerType === 'schedule' ? 'schedule' : 'webhook',
    schedule: input.schedule ?? { ...DEFAULT_SCENARIO_SCHEDULE },
    settings: input.settings ?? { ...DEFAULT_SCENARIO_SETTINGS },
    viewport: input.viewport ?? { x: 0, y: 0, zoom: 1 },
    nodes: Array.isArray(input.nodes) ? input.nodes : [],
    edges: Array.isArray(input.edges) ? input.edges : [],
    notes: input.notes ?? '',
    lastRunAt: null,
    lastRunStatus: null,
    lastError: null,
    consecutiveErrors: 0,
    createdAt: now,
    updatedAt: now,
  };

  await setDoc(docRef, stripUndefined(scenario) as unknown as Record<string, unknown>);
  return scenario;
}

export async function saveScenario(
  id: string,
  patch: Partial<Omit<Scenario, 'id' | 'createdAt'>>
): Promise<void> {
  const db = getFirebaseDb();
  const uid = currentUid();
  const now = new Date().toISOString();
  const payload: Record<string, unknown> = {
    ...patch,
    updatedAt: now,
  };
  if (uid && !payload.userId) payload.userId = uid;
  await updateDoc(doc(db, 'scenarios', id), stripUndefined(payload));
}

export async function deleteScenario(id: string): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, 'scenarios', id));
}

export async function bulkUpdateScenarios(
  ids: string[],
  patch: Partial<Pick<Scenario, 'isActive' | 'folderId'>>
): Promise<void> {
  if (ids.length === 0) return;
  const db = getFirebaseDb();
  const batch = writeBatch(db);
  const now = new Date().toISOString();
  for (const id of ids) {
    batch.update(doc(db, 'scenarios', id), stripUndefined({ ...patch, updatedAt: now }));
  }
  await batch.commit();
}

export async function bulkDeleteScenarios(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const db = getFirebaseDb();
  const batch = writeBatch(db);
  for (const id of ids) {
    batch.delete(doc(db, 'scenarios', id));
  }
  await batch.commit();
}

export async function duplicateScenario(source: Scenario): Promise<Scenario> {
  const now = new Date().toISOString();
  const idMap = new Map<string, string>();
  const nodes = source.nodes.map((n) => {
    const newId = `node_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    idMap.set(n.id, newId);
    return {
      ...n,
      id: newId,
      ...(n.webhookId
        ? { webhookId: `wh_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}` }
        : {}),
      config: { ...n.config },
      position: { ...n.position },
    };
  });

  const edges = source.edges
    .filter((e) => idMap.has(e.sourceNodeId) && idMap.has(e.targetNodeId))
    .map((e) => ({
      ...e,
      id: `edge_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      sourceNodeId: idMap.get(e.sourceNodeId)!,
      targetNodeId: idMap.get(e.targetNodeId)!,
    }));

  return createScenario({
    name: `${source.name} (Copy)`,
    folderId: source.folderId,
    isActive: false,
    triggerType: source.triggerType,
    schedule: { ...source.schedule },
    settings: { ...source.settings },
    viewport: { ...source.viewport },
    nodes,
    edges,
    notes: source.notes,
    lastRunAt: null,
    lastRunStatus: null,
    createdAt: now,
  } as Partial<Omit<Scenario, 'id' | 'createdAt' | 'updatedAt'>>);
}

// ============================================================================
// Folders CRUD
// ============================================================================

export function subscribeFolders(
  onData: (folders: ScenarioFolder[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = getFirebaseDb();
  const uid = currentUid();
  const colRef = collection(db, 'scenario_folders');
  const q = uid
    ? query(colRef, where('userId', '==', uid), limit(100))
    : query(colRef, limit(100));

  return onSnapshot(
    q,
    (snap) => {
      const list: ScenarioFolder[] = snap.docs
        .filter((d) => d.id !== '_meta' && d.data()?._deleted !== true)
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            userId: typeof data.userId === 'string' ? data.userId : undefined,
            name: String(data.name || 'Folder'),
            color: String(data.color || '#6366f1'),
            createdAt: String(data.createdAt || ''),
            updatedAt: String(data.updatedAt || ''),
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (err) => onError?.(err instanceof Error ? err : new Error(String(err)))
  );
}

export async function createFolder(name: string, color = '#6366f1'): Promise<ScenarioFolder> {
  const db = getFirebaseDb();
  const uid = currentUid();
  const now = new Date().toISOString();
  const docRef = await addDoc(collection(db, 'scenario_folders'), {
    ...(uid ? { userId: uid } : {}),
    name: name.trim(),
    color,
    createdAt: now,
    updatedAt: now,
  });
  return {
    id: docRef.id,
    ...(uid ? { userId: uid } : {}),
    name: name.trim(),
    color,
    createdAt: now,
    updatedAt: now,
  };
}

export async function deleteFolder(folderId: string): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, 'scenario_folders', folderId));
}

// ============================================================================
// Execution History (scenario_runs)
// ============================================================================

export async function recordScenarioRun(run: Omit<ScenarioRunResult, 'id'>): Promise<string> {
  const db = getFirebaseDb();
  const uid = currentUid();
  const docRef = await addDoc(
    collection(db, 'scenario_runs'),
    stripUndefined({
      ...run,
      ...(uid ? { userId: uid } : {}),
    })
  );
  return docRef.id;
}

export async function fetchScenarioRuns(
  scenarioId: string,
  maxItems = 20
): Promise<ScenarioRunResult[]> {
  const db = getFirebaseDb();
  const q = query(
    collection(db, 'scenario_runs'),
    where('scenarioId', '==', scenarioId),
    orderBy('createdAt', 'desc'),
    limit(maxItems)
  );
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ScenarioRunResult, 'id'>),
    }));
  } catch {
    // Fallback without orderBy if composite index isn't deployed yet
    const fallbackSnap = await getDocs(
      query(collection(db, 'scenario_runs'), where('scenarioId', '==', scenarioId), limit(maxItems))
    );
    return fallbackSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ScenarioRunResult, 'id'>) }))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }
}

// ============================================================================
// Dynamic App Registry & Saved Connections
// ============================================================================

export async function fetchModuleRegistry(): Promise<ModuleDefinition[]> {
  try {
    const db = getFirebaseDb();
    const snap = await getDocs(query(collection(db, 'module_definitions'), limit(200)));
        return snap.docs
      .filter((d) => d.id !== '_meta' && d.data()?.is_active !== false)
      .map((d) => {
        const raw = (d.data() || {}) as Partial<ModuleDefinition>;
        return {
          ...raw,
          id: d.id,
          slug: raw.slug ?? d.id,
          name: raw.name ?? d.id,
          description: raw.description ?? '',
          category: raw.category ?? 'utility',
          icon: raw.icon ?? 'Box',
          color: raw.color ?? '#6366f1',
          endpoint_template: raw.endpoint_template ?? null,
          http_method: raw.http_method ?? 'POST',
          config_schema: Array.isArray(raw.config_schema) ? raw.config_schema : [],
          is_active: raw.is_active !== false,
          is_system: Boolean(raw.is_system),
          sort_order: Number(raw.sort_order ?? 0) || 0,
        } as ModuleDefinition;
      });

  } catch {
    return [];
  }
}

export async function fetchSavedConnections(): Promise<SavedConnection[]> {
  try {
    const db = getFirebaseDb();
    const uid = currentUid();
    const colRef = collection(db, 'credentials');
    const q = uid ? query(colRef, where('userId', '==', uid), limit(100)) : query(colRef, limit(100));
    const snap = await getDocs(q).catch(() =>
      getDocs(query(colRef, ...(uid ? [where('user_id', '==', uid)] : []), limit(100)))
    );
    return snap.docs
      .filter((d) => d.id !== '_meta' && d.data()?._deleted !== true)
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          userId: typeof raw.userId === 'string' ? raw.userId : typeof raw.user_id === 'string' ? raw.user_id : undefined,
          app: String(raw.app || raw.provider || raw.service || 'Integration'),
          name: String(raw.name || raw.label || d.id),
          status:
            raw.status === 'expired' || raw.status === 'error' ? raw.status : 'connected',
          createdAt: String(raw.createdAt || raw.created_at || ''),
        };
      });
  } catch {
    return [];
  }
}

export async function createSavedConnection(input: {
  app: string;
  name: string;
  apiKey?: string;
  extraMeta?: Record<string, string>;
}): Promise<SavedConnection> {
  const db = getFirebaseDb();
  const uid = currentUid();
  const now = new Date().toISOString();
  const docRef = await addDoc(collection(db, 'credentials'), {
    ...(uid ? { userId: uid, user_id: uid } : {}),
    app: input.app.trim(),
    name: input.name.trim(),
    status: 'connected',
    ...(input.apiKey?.trim() ? { api_key_hint: `••••${input.apiKey.trim().slice(-4)}` } : {}),
    ...(input.extraMeta ? { meta: input.extraMeta } : {}),
    createdAt: now,
    created_at: now,
    updatedAt: now,
  });
  return {
    id: docRef.id,
    ...(uid ? { userId: uid } : {}),
    app: input.app.trim(),
    name: input.name.trim(),
    status: 'connected',
    meta: input.extraMeta,
    createdAt: now,
  };
}

// ============================================================================
// Webhook Detect / Listen State (immediately clears old data on listen start)
// ============================================================================

export async function startWebhookListening(webhookId: string): Promise<void> {
  const db = getFirebaseDb();
  const uid = currentUid();
  const now = new Date().toISOString();
  // Immediately wipe any old caught payload so only fresh data is detected
  await setDoc(doc(db, 'workflow_test_listeners', webhookId), {
    ...(uid ? { user_id: uid, userId: uid } : {}),
    webhookId,
    is_listening_test: true,
    isListening: true,
    last_test_payload: null,
    lastPayload: null,
    last_test_received_at: null,
    lastReceivedAt: null,
    captured_count: 0,
    capturedCount: 0,
    recent_webhook_payloads: [],
    last_step_outputs: {},
    updated_at: now,
    updatedAt: now,
  });
}

export async function stopWebhookListening(webhookId: string): Promise<void> {
  const db = getFirebaseDb();
  const now = new Date().toISOString();
  await setDoc(
    doc(db, 'workflow_test_listeners', webhookId),
    {
      is_listening_test: false,
      isListening: false,
      updated_at: now,
      updatedAt: now,
    },
    { merge: true }
  );
}

export function subscribeWebhookListener(
  webhookId: string,
  onChange: (state: WebhookCaptureState) => void
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    doc(db, 'workflow_test_listeners', webhookId),
    (snap) => {
      if (!snap.exists()) {
        onChange({
          webhookId,
          isListening: false,
          lastPayload: null,
          lastReceivedAt: null,
          capturedCount: 0,
          updatedAt: '',
        });
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      const payloadRaw = d.last_test_payload ?? d.lastPayload;
      onChange({
        webhookId,
        isListening: Boolean(d.is_listening_test ?? d.isListening),
        lastPayload:
          payloadRaw && typeof payloadRaw === 'object' && !Array.isArray(payloadRaw)
            ? (payloadRaw as Record<string, unknown>)
            : null,
        lastReceivedAt:
          typeof d.last_test_received_at === 'string'
            ? d.last_test_received_at
            : typeof d.lastReceivedAt === 'string'
              ? d.lastReceivedAt
              : null,
        capturedCount: Number(d.captured_count ?? d.capturedCount ?? 0) || 0,
        updatedAt: String(d.updated_at ?? d.updatedAt ?? ''),
      });
    },
    () => {
      // ignore transient listener permission errors
    }
  );
}
import { BUILTIN_MODULE_CATALOG, mergeDynamicModules } from '@/lib/scenarios/catalog';
import type { ModuleCatalogItem, ModuleDefinition } from '@/lib/types';

// Real-time listener for Admin "Apps & Module Registry"
export function subscribeAllModulesRegistry(
  onUpdate: (modules: ModuleCatalogItem[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = getFirebaseDb();
  const col = collection(db, 'module_definitions');

  return onSnapshot(
    col,
    (snap) => {
      const firestoreMods = snap.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as unknown as ModuleDefinition
      );
      // Built-in catalog + Firestore registry ko merge karo (no dummy data loss)
      const merged = mergeDynamicModules(firestoreMods, []);
      onUpdate(merged);
    },
    (err) => {
      // Fallback: agar permission/network issue ho to bhi built-in modules dikhein
      onUpdate(BUILTIN_MODULE_CATALOG);
      onError?.(err as Error);
    }
  );
}
// Real-time listener: User ke saare Draft + Live scenarios (userId aur user_id dono support)
export function subscribeUserScenarios(
  uid: string,
  onUpdate: (scenarios: Scenario[]) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const db = getFirebaseDb();
  const col = collection(db, 'scenarios');

  let docsCamel: Scenario[] = [];
  let docsSnake: Scenario[] = [];

  const emitMerged = () => {
    const map = new Map<string, Scenario>();
    for (const s of [...docsCamel, ...docsSnake]) {
      map.set(s.id, s);
    }
    const sorted = Array.from(map.values()).sort((a, b) => {
      const ta = new Date(a.updatedAt || a.createdAt || 0).getTime();
      const tb = new Date(b.updatedAt || b.createdAt || 0).getTime();
      return tb - ta;
    });
    onUpdate(sorted);
  };

  const unsubCamel = onSnapshot(
    query(col, where('userId', '==', uid)),
    (snap) => {
      docsCamel = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Scenario);
      emitMerged();
    },
    (err) => onError?.(err as Error)
  );

  const unsubSnake = onSnapshot(
    query(col, where('user_id', '==', uid)),
    (snap) => {
      docsSnake = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Scenario);
      emitMerged();
    },
    (err) => onError?.(err as Error)
  );

  return () => {
    unsubCamel();
    unsubSnake();
  };
}

// Direct Delete helper (real-time UI apne aap update hoga)
export async function deleteScenarioById(scenarioId: string): Promise<void> {
  const db = getFirebaseDb();
  await deleteDoc(doc(db, 'scenarios', scenarioId));
}
