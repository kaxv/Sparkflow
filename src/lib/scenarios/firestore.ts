import {
  collection, deleteDoc, doc, getDoc, onSnapshot, query, setDoc, where,
  type Query, type Unsubscribe,
} from 'firebase/firestore';
import { getFirebaseDb } from '@/lib/firebase/client';
import type { AppSettings, Connection, Execution, ModuleDefinition, Scenario, Webhook } from '@/lib/types';

type OnError = (error: Error) => void;
const now = (): string => new Date().toISOString();
const col = (name: string) => collection(getFirebaseDb(), name);
const ref = (name: string, id: string) => doc(getFirebaseDb(), name, id);

function listen<T extends { id: string }>(q: Query, cb: (items: T[]) => void, onError?: OnError): Unsubscribe {
  return onSnapshot(q, (s) => cb(s.docs.map((d) => ({ ...d.data(), id: d.id }) as T)), onError);
}
const newestFirst = (a: Scenario, b: Scenario): number => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '');

export const subscribeModuleDefinitions = (cb: (items: ModuleDefinition[]) => void, onError?: OnError) =>
  listen<ModuleDefinition>(col('module_definitions'), cb, onError);

export async function upsertModuleDefinition(def: ModuleDefinition): Promise<void> {
  await setDoc(ref('module_definitions', def.moduleId),
    { ...def, id: def.moduleId, createdAt: def.createdAt || now(), updatedAt: now() });
}
export const deleteModuleDefinition = (moduleId: string): Promise<void> =>
  deleteDoc(ref('module_definitions', moduleId));

export function subscribeScenarios(uid: string, cb: (items: Scenario[]) => void, onError?: OnError): Unsubscribe {
  const results: (Scenario[] | null)[] = [null, null];
  const unsubs = (['userId', 'user_id'] as const).map((field, i) =>
    listen<Scenario>(query(col('scenarios'), where(field, '==', uid)), (items) => {
      results[i] = items;
      const unique = new Map<string, Scenario>(results.flatMap((r) => r ?? []).map((s) => [s.id, s]));
      cb([...unique.values()].sort(newestFirst));
    }, onError));
  return () => unsubs.forEach((u) => u());
}

export const subscribeAllScenariosAdmin = (cb: (items: Scenario[]) => void, onError?: OnError) =>
  listen<Scenario>(col('scenarios'), (items) => cb(items.sort(newestFirst)), onError);

export async function saveScenario(id: string, patch: Partial<Omit<Scenario, 'id' | 'createdAt'>>): Promise<void> {
  // mergeFields replaces each given field whole, so removed nodes/config keys do not linger.
  const data = { ...patch, updatedAt: now() };
  const fields = Object.entries(data).filter(([, v]) => v !== undefined).map(([k]) => k);
  await setDoc(ref('scenarios', id), data, { mergeFields: fields });
}

export async function createScenario(uid: string, name: string): Promise<string> {
  const target = doc(col('scenarios'));
  const time = now();
  const scenario: Scenario = {
    id: target.id, userId: uid, name, folderId: null, isActive: false, status: 'draft',
    triggerType: 'webhook', schedule: { frequency: 'instant' },
    settings: { maxRetries: 0, retryDelaySec: 0, autoPauseOnFailures: false },
    viewport: { x: 0, y: 0, zoom: 1 }, nodes: [], edges: [], notes: '',
    lastRunAt: null, lastRunStatus: null, createdAt: time, updatedAt: time,
  };
  await setDoc(target, scenario);
  return target.id;
}

export const deleteScenario = (id: string): Promise<void> => deleteDoc(ref('scenarios', id));

export async function duplicateScenario(id: string, uid: string): Promise<string> {
  const snap = await getDoc(ref('scenarios', id));
  if (!snap.exists()) throw new Error('Scenario not found');
  const source = snap.data() as Scenario;
  const target = doc(col('scenarios'));
  await setDoc(target, {
    ...source, id: target.id, userId: uid, user_id: uid, name: `${source.name} (copy)`,
    isActive: false, status: 'draft', lastRunAt: null, lastRunStatus: null, lastError: null,
    nodes: source.nodes.map(({ webhookId: _webhookId, ...node }) => node),
    createdAt: now(), updatedAt: now(),
  });
  return target.id;
}

const owned = <T extends { id: string }>(name: string, uid: string, cb: (items: T[]) => void, onError?: OnError) =>
  listen<T>(query(col(name), where('userId', '==', uid)), cb, onError);

export const subscribeConnections = (uid: string, cb: (items: Connection[]) => void, onError?: OnError) =>
  owned<Connection>('connections', uid, cb, onError);
export const subscribeWebhooks = (uid: string, cb: (items: Webhook[]) => void, onError?: OnError) =>
  owned<Webhook>('webhooks', uid, cb, onError);
export const subscribeExecutions = (uid: string, cb: (items: Execution[]) => void, onError?: OnError) =>
  owned<Execution>('executions', uid, (items) => cb(items.sort((a, b) => b.createdAt.localeCompare(a.createdAt))), onError);
export const subscribeAppSettings = (cb: (settings: AppSettings | null) => void, onError?: OnError): Unsubscribe =>
  onSnapshot(ref('app_settings', 'global'), (s) => cb(s.exists() ? (s.data() as AppSettings) : null), onError);
