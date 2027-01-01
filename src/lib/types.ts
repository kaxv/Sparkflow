// ============================================================================
// Sparkflow — Scenarios & Visual Builder Types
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

// ============================================================================
// Sparkflow v3 / v4 / v6 Compatibility Types
// ============================================================================

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'password_encrypted'
  | 'url'
  | 'select'
  | 'multi_select'
  | 'toggle'
  | 'variable_mapper'
  | 'key_value'
  | 'json';

export type ModuleCategory =
  | 'trigger'
  | 'http'
  | 'flow'
  | 'telegram'
  | 'social'
  | 'video'
  | 'email'
  | 'ai'
  | 'utility';

export interface SelectOption {
  label: string;
  value: string;
  description?: string;
}

export interface ModuleFieldSchema {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  description?: string;
  default_value?: string;
  options?: (string | SelectOption)[];
  show_if?: {
    key: string;
    equals: string | string[];
  };
}

export interface ModuleOutputField {
  key: string;
  label: string;
  type: string;
}

export interface ModuleDefinition {
  id: string;
  slug: string;
  name: string;
  app_key?: string;
  app_name?: string;
  app_color?: string;
  app_icon?: string;
  description: string;
  category: ModuleCategory;
  icon: string;
  color: string;
  endpoint_template: string | null;
  http_method: 'POST' | 'PUT' | 'PATCH' | 'GET' | 'DELETE';
  headers_template?: Record<string, string> | null;
  body_template?: string | null;
  config_schema: ModuleFieldSchema[];
  output_fields?: ModuleOutputField[];
  is_active: boolean;
  is_system: boolean;
  sort_order: number;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export type ConditionOperator =
  | 'always'
  | 'fallback'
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

export interface BranchCondition {
  field: string;
  operator: ConditionOperator;
  value: string;
}

export interface RouterBranch {
  id: string;
  label: string;
  mode: 'all' | 'any' | 'always' | 'fallback';
  conditions: BranchCondition[];
  steps: WorkflowStep[];
  placeholder_pos?: { x: number; y: number };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export type WorkflowErrorStrategy = 'stop' | 'retry' | 'ignore' | 'resume' | string;

export interface WorkflowStep {
  id: string;
  module_slug: string;
  label: string;
  config: Record<string, string>;
  disabled?: boolean;
  branches?: RouterBranch[];
  children?: WorkflowStep[];
  // Legacy / canvas / error-handling fields used by workflow-secrets.ts, router-helpers.ts & execution-engine.ts
  position?: { x: number; y: number };
  note?: string;
  retry_count?: number;
  continue_on_error?: boolean;
  error_strategy?: WorkflowErrorStrategy;
  connection_id?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export type AlertChannel = 'none' | 'telegram' | 'email' | 'both';
export type EmailProviderType = 'none' | 'gmail' | 'gmail_relay' | 'resend' | 'brevo' | 'system';

export interface WorkflowAlertConfig {
  auto_pause_on_failure: boolean;
  channel: AlertChannel;
  use_account_defaults: boolean;
  telegram_bot_token?: string;
  telegram_chat_id?: string;
  telegram_thread_id?: string;
  email_to?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export interface UserAlertSettings {
  default_channel: AlertChannel;
  auto_pause_default?: boolean;
  telegram_bot_token?: string;
  telegram_chat_id?: string;
  telegram_thread_id?: string;
  email_provider?: EmailProviderType;
  gmail_user?: string;
  gmail_app_password?: string;
  gmail_relay_url?: string;
  email_api_key?: string;
  email_from?: string;
  email_to?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export type WebhookCaptureMode = 'live' | 'test_listen' | 'paused' | 'manual_test' | 'cloned';

export interface WebhookCaptureRecord {
  id: string;
  received_at: string;
  method: string;
  mode: WebhookCaptureMode;
  webhook_type: string;
  keys: string[];
  payload: Record<string, unknown>;
}

export interface Workflow {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  webhook_id: string;
  webhook_type?: string;
  webhook_secret?: string | null;
  is_active: boolean;
  is_listening_test: boolean;
  last_test_payload: Record<string, unknown> | null;
  last_test_received_at: string | null;
  last_capture_mode?: WebhookCaptureMode | null;
  captured_count?: number;
  recent_webhook_payloads?: WebhookCaptureRecord[];
  last_step_outputs?: Record<string, Record<string, unknown>> | null;
  steps: WorkflowStep[];
  unlinked_steps?: WorkflowStep[];
  alert_config?: WorkflowAlertConfig;
  total_runs: number;
  success_runs: number;
  failed_runs: number;
  total_bytes_transferred: number;
  last_error?: string | null;
  last_run_at?: string | null;
  paused_reason?: string | null;
  created_at: string;
  updated_at: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export interface ExecutionLog {
  id: string;
  workflow_id: string | null;
  user_id: string;
  workflow_name: string;
  status: 'success' | 'failed' | 'skipped' | 'running' | 'warning' | string;
  file_size_bytes: number;
  error_message: string | null;
  fb_video_id: string | null;
  duration_ms: number | null;
  metadata?: Record<string, unknown>;
  created_at: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: 'user' | 'admin';
  workspace_role?: 'owner' | 'admin' | 'member' | 'viewer' | string;
  max_workflows: number | null;
  bonus_operations?: number;
  email_verified?: boolean;
  plan?: string;
  plan_slug?: string;
  admin_notes?: string;
  force_logout_at?: string;
  is_blocked?: boolean;
  account_status?: 'active' | 'suspended' | 'banned' | 'pending' | string;
  alert_settings?: UserAlertSettings;
  created_at: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export interface SystemSettings {
  site_name: string;
  site_tagline?: string;
  favicon_url?: string;
  logo_url?: string;
  accent_color?: 'indigo' | 'violet' | 'emerald' | 'sky' | 'amber' | 'rose';
  default_theme?: 'dark' | 'light';
  support_email?: string;
  footer_text?: string;
  maintenance_mode?: boolean;
  global_cron_paused?: boolean;
  active_incident?: boolean;
  active_incident_note?: string;
  allow_public_signups: boolean;
  max_registered_users?: number | null;
  invite_code_required?: boolean;
  invite_code?: string;
  allowed_email_domains?: string;
  max_file_size_mb: number;
  default_workflow_limit: number | null;
  default_auto_pause_on_failure?: boolean;
  email_provider?: 'none' | 'gmail' | 'gmail_relay' | 'resend' | 'brevo';
  gmail_user?: string;
  gmail_app_password?: string;
  gmail_relay_url?: string;
  email_api_key?: string;
  email_from?: string;
  razorpay_enabled?: boolean;
  razorpay_mode?: 'test' | 'live' | string;
  razorpay_key_id?: string;
  razorpay_key_secret?: string;
  razorpay_webhook_secret?: string;
  seeded_modules_v1?: boolean;
  seeded_modules_v3?: boolean;
  seeded_modules_v4?: boolean;
  seeded_webhook_json_v1?: boolean;
  updated_at?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export interface PublicAppConfig {
  site_name: string;
  site_tagline: string;
  favicon_url: string;
  logo_url: string;
  accent_color: string;
  default_theme: 'dark' | 'light';
  support_email: string;
  footer_text: string;
  maintenance_mode: boolean;
  allow_public_signups: boolean;
  signup_limit_reached: boolean;
  invite_code_required: boolean;
}

export interface StepTraceEntry {
  step_id: string;
  module_slug: string;
  label: string;
  branch_label?: string;
  status: 'success' | 'failed' | 'skipped';
  duration_ms: number;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export interface BillingPlan {
  id: string;
  name?: string;
  slug?: string;
  is_active?: boolean;
  isActive?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export interface BillingTransaction {
  id: string;
  user_id?: string;
  status?: string;
  created_at?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

export interface ManagedWebhook {
  id: string;
  user_id?: string;
  name?: string;
  webhook_id?: string;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}
