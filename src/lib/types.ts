export type FieldType =
  | 'text'
  | 'textarea'
  | 'password_encrypted'
  | 'url'
  | 'select'
  | 'variable_mapper';

export interface ModuleFieldSchema {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
}

export interface ModuleDefinition {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: 'trigger' | 'downloader' | 'action' | 'processor';
  icon: string;
  color: string;
  endpoint_template: string | null;
  http_method: 'POST' | 'PUT' | 'PATCH' | 'GET';
  config_schema: ModuleFieldSchema[];
  is_active: boolean;
  is_system: boolean;
  sort_order: number;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface WorkflowStep {
  id: string;
  module_slug: string;
  label: string;
  config: Record<string, string>;
}

export interface Workflow {
  id: string;
  user_id: string;
  name: string;
  webhook_id: string;
  webhook_secret?: string | null;
  is_active: boolean;
  is_listening_test: boolean;
  last_test_payload: Record<string, unknown> | null;
  last_test_received_at: string | null;
  steps: WorkflowStep[];
  total_runs: number;
  success_runs: number;
  failed_runs: number;
  total_bytes_transferred: number;
  created_at: string;
  updated_at: string;
}

export interface ExecutionLog {
  id: string;
  workflow_id: string | null;
  user_id: string;
  workflow_name: string;
  status: 'success' | 'failed' | 'skipped';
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
  max_workflows: number | null;
  created_at: string;
}

export interface SystemSettings {
  site_name: string;
  allow_public_signups: boolean;
  max_file_size_mb: number;
  default_workflow_limit: number | null;
  seeded_modules_v1?: boolean;
  updated_at?: string;
}
