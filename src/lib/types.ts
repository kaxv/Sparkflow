export type ModuleFieldType = 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'json' | 'url' | 'secret';
export type NodeType = 'trigger' | 'action' | 'router' | 'utility';
export type RunStatus = 'success' | 'warning' | 'error' | 'running';

export interface ModuleFieldDef {
  key: string; label: string; type: ModuleFieldType; required?: boolean; placeholder?: string;
  description?: string; defaultValue?: string | number | boolean;
  options?: { label: string; value: string }[];
}

export interface ModuleDefinition {
  id: string; moduleId: string; slug: string; app: string; name: string;
  category: 'trigger' | 'action' | 'flow_control' | 'utility';
  type: NodeType; icon: string; color: string; description?: string;
  authRequired: boolean; authType?: 'none' | 'api_key' | 'oauth2' | 'bearer' | 'basic';
  endpointUrl?: string; httpMethod?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  fields: ModuleFieldDef[]; status: 'enabled' | 'disabled' | 'draft';
  createdAt: string; updatedAt: string;
}

export interface ModuleCatalogItem extends ModuleDefinition {
  nodeType: NodeType;
  actions: { id: string; label: string; fields: ModuleFieldDef[]; outputs: { key: string; label: string }[] }[];
  isRouter?: boolean; isWebhook?: boolean; isSchedule?: boolean;
}

export interface ScenarioNode {
  id: string; moduleId: string; app: string; action: string; label: string; type: NodeType;
  position: { x: number; y: number }; config: Record<string, unknown>;
  connectionId?: string | null; webhookId?: string;
  routerBranches?: { id: string; label: string }[];
}

export interface ScenarioEdge {
  id: string; sourceNodeId: string; targetNodeId: string; sourceBranchId?: string;
  label?: string; isErrorRoute?: boolean;
  filter?: {
    label?: string;
    rules: { field: string; operator: 'equals' | 'not_equals' | 'contains' | 'exists' | 'gt' | 'lt'; value?: string }[];
  };
}

export interface Scenario {
  id: string; userId: string; user_id?: string; name: string; folderId: string | null;
  isActive: boolean; status: 'live' | 'draft'; triggerType: 'webhook' | 'schedule';
  schedule: {
    frequency: 'instant' | '5m' | '15m' | '30m' | '1h' | 'daily' | 'cron';
    dailyTime?: string; timezone?: string; cronExpression?: string;
  };
  settings: { maxRetries: number; retryDelaySec: number; autoPauseOnFailures: boolean };
  viewport: { x: number; y: number; zoom: number };
  nodes: ScenarioNode[]; edges: ScenarioEdge[]; notes: string;
  lastRunAt: string | null; lastRunStatus: RunStatus | null; lastError?: string | null;
  createdAt: string; updatedAt: string;
}

export interface Connection {
  id: string; userId: string; name: string; app: string;
  authType: 'api_key' | 'oauth2' | 'bearer' | 'basic'; maskedPreview: string;
  status: 'connected' | 'expired' | 'error'; lastTestedAt: string | null;
  createdAt: string; updatedAt: string;
}

export interface Webhook {
  id: string; userId: string; name: string; url: string; secret?: string;
  scenarioId: string | null; lastPayload: Record<string, unknown> | null;
  listening: boolean; lastReceivedAt: string | null; createdAt: string; updatedAt: string;
}

export interface Execution {
  id: string; userId: string; scenarioId: string; scenarioName: string;
  mode: 'live' | 'manual' | 'retry'; status: RunStatus; durationMs: number;
  errorMessage?: string | null;
  steps: {
    nodeId: string; nodeLabel: string; app: string; status: 'success' | 'warning' | 'error' | 'skipped';
    durationMs: number; input: unknown; output: unknown; error?: string | null;
  }[];
  createdAt: string;
}

export interface AppSettings {
  id: 'global'; appName: string; logoUrl?: string; faviconUrl?: string; defaultTimezone: string;
  failureAutoPauseThreshold: number; emergencyPauseSchedules: boolean;
  failureAlertWebhook?: string; updatedAt: string;
}
