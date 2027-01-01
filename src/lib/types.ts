// ============================================================================
// Sparkflow — Scenarios & Visual Builder Types (Appended)
// ============================================================================

export type ScenarioTriggerType = 'webhook' | 'schedule';

export type ScenarioScheduleFrequency =
  | 'instant'
  | '5m'
  | '15m'
  | '30m'
  | '1h'
  | 'daily'
  | 'cron';

export interface ScenarioSchedule {
  frequency: ScenarioScheduleFrequency;
  dailyTime?: string; // HH:mm
  timezone?: string; // IANA timezone e.g. Asia/Kolkata
  cronExpression?: string;
}

export interface ScenarioSettings {
  autoPauseAfterErrors: number;
  sequential: boolean;
  alertOnFailure: boolean;
  retentionDays: number;
}

export interface ViewportState {
  x: number;
  y: number;
  zoom: number; // 0.25 - 2.0
}

export type ScenarioRunStatus = 'success' | 'error' | 'running' | 'warning';

export type ScenarioNodeType = 'trigger' | 'action' | 'router' | 'utility';

export type NodeErrorStrategy = 'stop' | 'retry' | 'ignore' | 'resume';

export interface NodeErrorHandler {
  strategy: NodeErrorStrategy;
  maxRetries?: number;
  retryDelaySec?: number;
  fallbackValue?: string;
}

export interface RouterBranchMeta {
  id: string;
  label: string;
}

export interface ScenarioNode {
  id: string;
  moduleId: string;
  app: string;
  action: string;
  label: string;
  type: ScenarioNodeType;
  position: { x: number; y: number };
  connectionId?: string;
  webhookId?: string;
  config: Record<string, unknown>;
  errorHandler?: NodeErrorHandler;
  routerBranches?: RouterBranchMeta[];
}

export type FilterOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'not_contains'
  | 'starts_with'
  | 'ends_with'
  | 'exists'
  | 'not_exists'
  | 'greater_than'
  | 'less_than'
  | 'regex';

export interface FilterRule {
  id: string;
  field: string;
  operator: FilterOperator;
  value: string;
}

export interface NodeFilter {
  label?: string;
  logic: 'AND' | 'OR';
  rules: FilterRule[];
}

export interface ScenarioEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourceBranchId?: string;
  label?: string;
  filter?: NodeFilter;
  isErrorRoute?: boolean;
}

export interface Scenario {
  id: string;
  userId?: string;
  name: string;
  folderId: string | null;
  isActive: boolean;
  triggerType: ScenarioTriggerType;
  schedule: ScenarioSchedule;
  settings: ScenarioSettings;
  viewport: ViewportState;
  nodes: ScenarioNode[];
  edges: ScenarioEdge[];
  notes: string;
  lastRunAt: string | null;
  lastRunStatus: ScenarioRunStatus | null;
  lastError?: string | null;
  consecutiveErrors?: number;
  updatedAt: string;
  createdAt: string;
}

export interface ScenarioFolder {
  id: string;
  userId?: string;
  name: string;
  color: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScenarioRunStep {
  nodeId: string;
  label: string;
  app: string;
  action: string;
  status: ScenarioRunStatus;
  durationMs: number;
  itemCount: number;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  error?: string;
  startedAt: string;
  finishedAt: string;
}

export interface ScenarioRunResult {
  id: string;
  scenarioId: string;
  scenarioName: string;
  userId?: string;
  status: ScenarioRunStatus;
  mode: 'manual' | 'webhook' | 'schedule' | 'single_node';
  durationMs: number;
  steps: ScenarioRunStep[];
  errorMessage: string | null;
  createdAt: string;
}

export interface SavedConnection {
  id: string;
  userId?: string;
  app: string;
  name: string;
  status: 'connected' | 'expired' | 'error';
  meta?: Record<string, string>;
  createdAt: string;
}

export interface WebhookCaptureState {
  webhookId: string;
  isListening: boolean;
  lastPayload: Record<string, unknown> | null;
  lastReceivedAt: string | null;
  capturedCount: number;
  updatedAt: string;
}

export type CatalogGroup = 'Triggers' | 'Flow Control' | 'Utilities' | 'Connected Apps';

export type CatalogFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'password'
  | 'url'
  | 'select'
  | 'toggle'
  | 'json';

export interface CatalogSelectOption {
  label: string;
  value: string;
  description?: string;
}

export interface CatalogFieldDef {
  key: string;
  label: string;
  type: CatalogFieldType;
  required?: boolean;
  placeholder?: string;
  description?: string;
  defaultValue?: string | number | boolean;
  options?: CatalogSelectOption[];
  showIf?: {
    key: string;
    equals: string | string[];
  };
}

export interface CatalogActionDef {
  id: string;
  label: string;
  description: string;
  fields: CatalogFieldDef[];
  outputs: { key: string; label: string; type: string }[];
}

export interface ModuleCatalogItem {
  moduleId: string;
  app: string;
  name: string;
  description: string;
  group: CatalogGroup;
  nodeType: ScenarioNodeType;
  icon: string;
  color: string;
  requiresConnection?: boolean;
  isRouter?: boolean;
  isFilterHelper?: boolean;
  isWebhook?: boolean;
  isSchedule?: boolean;
  actions: CatalogActionDef[];
}

export interface ScenarioBlueprint {
  format: 'sparkflow-scenario-blueprint';
  version: 1;
  exportedAt: string;
  scenario: {
    name: string;
    triggerType: ScenarioTriggerType;
    schedule: ScenarioSchedule;
    settings: ScenarioSettings;
    notes: string;
    nodes: ScenarioNode[];
    edges: ScenarioEdge[];
  };
}
