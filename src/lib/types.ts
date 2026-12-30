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

export interface StepPosition {
  x: number;
  y: number;
}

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
  placeholder_pos?: StepPosition;
  steps: WorkflowStep[];
}

export type ErrorHandlerStrategy = 'stop' | 'ignore' | 'resume' | 'rollback' | 'retry';

export interface WorkflowStep {
  id: string;
  module_slug: string;
  label: string;
  config: Record<string, string>;
  disabled?: boolean;
  position?: StepPosition;
  note?: string;
  retry_count?: number;
  continue_on_error?: boolean;
  error_strategy?: ErrorHandlerStrategy;
  connection_id?: string;
  branches?: RouterBranch[];
  children?: WorkflowStep[];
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

export interface ManagedWebhook {
  id: string;
  user_id: string;
  name: string;
  kind: 'webhook' | 'mailhook';
  webhook_type: string;
  endpoint_token: string;
  linked_workflow_id?: string | null;
  linked_workflow_name?: string | null;
  is_detecting: boolean;
  ip_allowlist?: string;
  json_passthrough?: boolean;
  auth_header_name?: string;
  auth_header_value?: string;
  last_payload: Record<string, unknown> | null;
  last_received_at: string | null;
  saved_payload: Record<string, unknown> | null;
  saved_at: string | null;
  saved_pinned: boolean;
  queue: WebhookCaptureRecord[];
  captured_count: number;
  created_at: string;
  updated_at: string;
}

export interface ScenarioSettings {
  max_errors: number;
  sequential_processing: boolean;
  data_retention_days: number;
  allow_incomplete_storage: boolean;
}

export interface Workflow {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  purpose?: string;
  folder_id?: string | null;
  schedule?: string;
  webhook_id: string;
  webhook_ref_id?: string | null;
  webhook_type?: string;
  webhook_secret?: string | null;
  is_active: boolean;
  is_draft?: boolean;
  is_listening_test: boolean;
  last_test_payload: Record<string, unknown> | null;
  last_test_received_at: string | null;
  saved_test_payload?: Record<string, unknown> | null;
  saved_payload_pinned?: boolean;
  saved_payload_at?: string | null;
  last_capture_mode?: WebhookCaptureMode | null;
  captured_count?: number;
  recent_webhook_payloads?: WebhookCaptureRecord[];
  last_step_outputs?: Record<string, Record<string, unknown>> | null;
  steps: WorkflowStep[];
  unlinked_steps?: WorkflowStep[];
  settings?: ScenarioSettings;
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
}

export interface ExecutionLog {
  id: string;
  workflow_id: string | null;
  user_id: string;
  workflow_name: string;
  status: 'success' | 'failed' | 'skipped' | 'warning' | 'running';
  file_size_bytes: number;
  error_message: string | null;
  fb_video_id: string | null;
  duration_ms: number | null;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: 'user' | 'admin';
  workspace_role?: 'owner' | 'admin' | 'member' | 'viewer';
  max_workflows: number | null;
  is_blocked?: boolean;
  account_status?: 'active' | 'suspended' | 'banned' | 'pending';
  email_verified?: boolean;
  force_logout_at?: string;
  bonus_operations?: number;
  admin_notes?: string;
  is_unlimited?: boolean;
  plan_id?: string | null;
  plan_name?: string;
  billing_cycle?: string;
  plan_expires_at?: string | null;
  operations_used?: number;
  operations_limit?: number | null;
  alert_settings?: UserAlertSettings;
  created_at: string;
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
  maintenance_message?: string;
  default_currency?: 'INR' | 'USD';
  default_timezone?: string;
  signup_mode?: 'open' | 'invite_only' | 'closed';
  global_cron_paused?: boolean;
  active_incident?: boolean;
  active_incident_note?: string;
  auto_pause_threshold?: number;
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
  razorpay_mode?: 'test' | 'live';
  razorpay_key_id?: string;
  razorpay_key_secret?: string;
  razorpay_webhook_secret?: string;
  credit_pack_ops?: number;
  credit_pack_price_inr?: number;
  seeded_modules_v1?: boolean;
  seeded_modules_v3?: boolean;
  seeded_modules_v4?: boolean;
  seeded_modules_v5?: boolean;
  seeded_modules_v6?: boolean;
  updated_at?: string;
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
  attempts?: number;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string;
}

export interface BillingPlan {
  id: string;
  name: string;
  description?: string;
  price_monthly_inr: number;
  price_annual_inr: number;
  ops_quota: number;
  active_scenarios_limit: number;
  sort_order?: number;
  is_active?: boolean;
  features?: Record<string, boolean>;
}

export interface BillingTransaction {
  id: string;
  user_id: string;
  user_name?: string;
  user_email?: string;
  plan_or_addon: string;
  credits_to_grant: number;
  base_amount_inr: number;
  discount_inr?: number;
  tax_pct: number;
  amount_inr: number;
  status: 'paid' | 'pending' | 'failed';
  created_at: string;
}
