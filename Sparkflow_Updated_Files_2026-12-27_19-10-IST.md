# Sparkflow v3.0 — Complete Codeless Automation Upgrade (2026-12-27_19-10-IST)

> **Complete standalone ZIP**: `Sparkflow_2026-12-27_19-10-IST.zip` contains ALL **82** files (configs, Firebase rules/indexes, all libs, API routes, UI components & pages). Below are the 24 newly added and upgraded core files with exact paths and full code.

## Summary of Key Added / Updated Files

| # | Status | Exact File Path | Summary |
|---|--------|-----------------|---------|
| 1 | **UPDATED** | `src/lib/types.ts` | Extended types for multi-type Webhooks, Router/Switch branches, Split children, Field `show_if` rules, Failure Alerts, Email provider & Step traces |
| 2 | **ADDED** | `src/lib/file-detect.ts` | Auto file extension, MIME type & category detector (magic bytes + Content-Disposition + Content-Type + URL) |
| 3 | **UPDATED** | `src/lib/template.ts` | Added `resolveVariable`, `evaluateCondition`, `evaluateBranch`, `parseKeyValueConfig`, and typed `flattenPayloadKeys` |
| 4 | **ADDED** | `src/lib/icons.ts` | Shared compact Lucide icon registry (`getModuleIcon`, `ICON_NAMES`) |
| 5 | **ADDED** | `src/lib/module-catalog.ts` | 28 Make.com & n8n-style core modules (Webhooks w/ 6 types, Schedule, Manual, Auto-Detect Downloader, HTTP Request, Router, Switch, Filter, Split/Iterator, Aggregator, Set Variable, Delay, 6 Telegram nodes, Facebook Video/Post, Instagram, Pinterest, Discord, Slack, Email, AI, Google Sheets, Notion) |
| 6 | **UPDATED** | `src/lib/firebase/bootstrap.ts` | Auto-seeds all 28 core modules (`seeded_modules_v3`) + global email alert defaults |
| 7 | **UPDATED** | `src/lib/workflow-secrets.ts` | Recursive AES-256-GCM encryption/masking across Router branches, Split children & `alert_config.telegram_bot_token` |
| 8 | **ADDED** | `src/lib/alerts.ts` | Failure notification dispatcher (Telegram Bot + Email via Resend/Brevo HTTPS REST API) |
| 9 | **ADDED** | `src/lib/execution-engine.ts` | Shared execution engine (Router parallel/sequential branches, reusable Blob <=15 MB, Split loops, Auto-Detect downloads, 28 module handlers, dynamic JSON-module executor, step traces) |
| 10 | **ADDED** | `src/components/CustomSelect.tsx` | Accessible searchable custom dropdown & multi-select (ZERO browser native `<select>` tags anywhere) |
| 11 | **ADDED** | `src/components/ModulePickerModal.tsx` | Searchable categorized module picker with compact icons |
| 12 | **ADDED** | `src/components/VariablePickerPopover.tsx` | 1-click Pick Data popover fetching outputs from previous modules |
| 13 | **UPDATED** | `src/components/WorkflowBuilder.tsx` | Blank canvas (zero default modules), required Automation Name, Webhook type dropdown, `+` node picker, Router/Split editor, Live Test runner modal, Failure Alert panel, Clone & Delete modals |
| 14 | **UPDATED** | `src/components/WorkflowsClient.tsx` | CustomSelect status filter, 1-click Clone modal, Delete confirm modal, Auto-paused reason badge |
| 15 | **UPDATED** | `src/components/AdminModulesClient.tsx` | Visual CRUD + JSON Code Runner (`Create via JSON`), Export JSON, CustomSelect dropdowns & value boxes builder |
| 16 | **ADDED** | `src/components/SettingsClient.tsx` | Account default failure alert settings (None/Telegram/Email/Both + encrypted Telegram Bot Token) |
| 17 | **ADDED** | `src/components/AdminSettingsClient.tsx` | Global Admin settings + Resend/Brevo HTTPS email alert provider |
| 18 | **ADDED** | `src/components/AdminUsersClient.tsx` | Inline Admin Role & Max Workflows editor with CustomSelect |
| 19 | **UPDATED** | `src/app/api/webhook/[id]/route.ts` | Supports POST/GET/PUT, all 6 webhook types, HMAC/secret verify, continuous live listening, auto-pause on failure & Telegram/Email alerts |
| 20 | **ADDED** | `src/app/api/workflows/[id]/clone/route.ts` | 1-click workflow clone API (fresh webhook URL, paused by default, preserves encrypted tokens & Router branches) |
| 21 | **ADDED** | `src/app/api/workflows/[id]/test/route.ts` | In-builder Live Test runner returning step-by-step trace & saving real outputs for Pick Data |
| 22 | **ADDED** | `src/app/api/settings/route.ts` | GET/PATCH account alert defaults with encrypted Telegram token |
| 23 | **ADDED** | `src/app/api/admin/modules/import/route.ts` | JSON single/batch module auto-creator API |
| 24 | **UPDATED** | `src/app/api/admin/settings/route.ts` | Encrypted email provider API key & From Email fields |

---

## Full Code of Key Added / Updated Files

### 1. `src/lib/types.ts` (UPDATED)
*Extended types for multi-type Webhooks, Router/Switch branches, Split children, Field `show_if` rules, Failure Alerts, Email provider & Step traces*

```ts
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
}

export interface WorkflowStep {
  id: string;
  module_slug: string;
  label: string;
  config: Record<string, string>;
  disabled?: boolean;
  branches?: RouterBranch[];
  children?: WorkflowStep[];
}

export type AlertChannel = 'none' | 'telegram' | 'email' | 'both';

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
  telegram_bot_token?: string;
  telegram_chat_id?: string;
  telegram_thread_id?: string;
  email_to?: string;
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
  last_step_outputs?: Record<string, Record<string, unknown>> | null;
  steps: WorkflowStep[];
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
  alert_settings?: UserAlertSettings;
  created_at: string;
}

export interface SystemSettings {
  site_name: string;
  allow_public_signups: boolean;
  max_file_size_mb: number;
  default_workflow_limit: number | null;
  email_provider?: 'none' | 'resend' | 'brevo';
  email_api_key?: string;
  email_from?: string;
  seeded_modules_v1?: boolean;
  seeded_modules_v3?: boolean;
  updated_at?: string;
}

export interface StepTraceEntry {
  step_id: string;
  module_slug: string;
  label: string;
  branch_label?: string;
  status: 'success' | 'failed' | 'skipped';
  duration_ms: number;
  output?: Record<string, unknown>;
  error?: string;
}
```

### 2. `src/lib/file-detect.ts` (ADDED)
*Auto file extension, MIME type & category detector (magic bytes + Content-Disposition + Content-Type + URL)*

```ts
export type DetectedFileType =
  | 'video'
  | 'audio'
  | 'document'
  | 'image'
  | 'archive'
  | 'text'
  | 'other';

export interface DetectedFileInfo {
  extension: string;
  mimeType: string;
  fileType: DetectedFileType;
  fileLabel: string;
  fileName: string;
}

const MIME_TO_EXT: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/webm': '.webm',
  'video/x-matroska': '.mkv',
  'video/x-msvideo': '.avi',
  'video/mpeg': '.mpeg',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/ogg': '.ogg',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/flac': '.flac',
  'application/pdf': '.pdf',
  'application/zip': '.zip',
  'application/x-zip-compressed': '.zip',
  'application/x-rar-compressed': '.rar',
  'application/x-7z-compressed': '.7z',
  'application/gzip': '.gz',
  'application/json': '.json',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
  'text/plain': '.txt',
  'text/csv': '.csv',
  'text/html': '.html',
};

const EXT_TO_INFO: Record<string, { mimeType: string; fileType: DetectedFileType; label: string }> = {
  '.mp4': { mimeType: 'video/mp4', fileType: 'video', label: 'Video File' },
  '.mov': { mimeType: 'video/quicktime', fileType: 'video', label: 'Video File' },
  '.webm': { mimeType: 'video/webm', fileType: 'video', label: 'Video File' },
  '.mkv': { mimeType: 'video/x-matroska', fileType: 'video', label: 'Video File' },
  '.avi': { mimeType: 'video/x-msvideo', fileType: 'video', label: 'Video File' },
  '.mpeg': { mimeType: 'video/mpeg', fileType: 'video', label: 'Video File' },
  '.m4v': { mimeType: 'video/mp4', fileType: 'video', label: 'Video File' },
  '.mp3': { mimeType: 'audio/mpeg', fileType: 'audio', label: 'Song / Audio File' },
  '.wav': { mimeType: 'audio/wav', fileType: 'audio', label: 'Song / Audio File' },
  '.m4a': { mimeType: 'audio/mp4', fileType: 'audio', label: 'Song / Audio File' },
  '.ogg': { mimeType: 'audio/ogg', fileType: 'audio', label: 'Song / Audio File' },
  '.aac': { mimeType: 'audio/aac', fileType: 'audio', label: 'Song / Audio File' },
  '.flac': { mimeType: 'audio/flac', fileType: 'audio', label: 'Song / Audio File' },
  '.pdf': { mimeType: 'application/pdf', fileType: 'document', label: 'PDF Document' },
  '.doc': { mimeType: 'application/msword', fileType: 'document', label: 'Word Document' },
  '.docx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    fileType: 'document',
    label: 'Word Document',
  },
  '.xls': { mimeType: 'application/vnd.ms-excel', fileType: 'document', label: 'Spreadsheet' },
  '.xlsx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    fileType: 'document',
    label: 'Spreadsheet',
  },
  '.ppt': { mimeType: 'application/vnd.ms-powerpoint', fileType: 'document', label: 'Presentation' },
  '.pptx': {
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    fileType: 'document',
    label: 'Presentation',
  },
  '.jpg': { mimeType: 'image/jpeg', fileType: 'image', label: 'Image File' },
  '.jpeg': { mimeType: 'image/jpeg', fileType: 'image', label: 'Image File' },
  '.png': { mimeType: 'image/png', fileType: 'image', label: 'Image File' },
  '.webp': { mimeType: 'image/webp', fileType: 'image', label: 'Image File' },
  '.gif': { mimeType: 'image/gif', fileType: 'image', label: 'Animated Image' },
  '.svg': { mimeType: 'image/svg+xml', fileType: 'image', label: 'Vector Image' },
  '.zip': { mimeType: 'application/zip', fileType: 'archive', label: 'ZIP Archive' },
  '.rar': { mimeType: 'application/x-rar-compressed', fileType: 'archive', label: 'RAR Archive' },
  '.7z': { mimeType: 'application/x-7z-compressed', fileType: 'archive', label: '7z Archive' },
  '.gz': { mimeType: 'application/gzip', fileType: 'archive', label: 'GZIP Archive' },
  '.json': { mimeType: 'application/json', fileType: 'text', label: 'JSON Data' },
  '.csv': { mimeType: 'text/csv', fileType: 'text', label: 'CSV Data' },
  '.txt': { mimeType: 'text/plain', fileType: 'text', label: 'Text File' },
  '.html': { mimeType: 'text/html', fileType: 'text', label: 'HTML File' },
};

function matchesBytes(buf: Uint8Array, seq: number[], offset = 0): boolean {
  if (buf.length < offset + seq.length) return false;
  for (let i = 0; i < seq.length; i++) {
    if (buf[offset + i] !== seq[i]) return false;
  }
  return true;
}

export function detectFromMagicBytes(head: Uint8Array): string | null {
  if (!head || head.length < 4) return null;
  if (matchesBytes(head, [0x25, 0x50, 0x44, 0x46])) return '.pdf'; // %PDF
  if (matchesBytes(head, [0x89, 0x50, 0x4e, 0x47])) return '.png'; // PNG
  if (matchesBytes(head, [0xff, 0xd8, 0xff])) return '.jpg'; // JPEG
  if (matchesBytes(head, [0x47, 0x49, 0x46, 0x38])) return '.gif'; // GIF8
  if (matchesBytes(head, [0x49, 0x44, 0x33])) return '.mp3'; // ID3
  if (head[0] === 0xff && (head[1] & 0xe0) === 0xe0) return '.mp3'; // MPEG audio frame
  if (matchesBytes(head, [0x50, 0x4b, 0x03, 0x04])) return '.zip'; // ZIP/DOCX/XLSX
  if (matchesBytes(head, [0x52, 0x61, 0x72, 0x21])) return '.rar'; // RAR!
  if (matchesBytes(head, [0x1a, 0x45, 0xdf, 0xa3])) return '.webm'; // WebM/MKV
  if (matchesBytes(head, [0x4f, 0x67, 0x67, 0x53])) return '.ogg'; // OggS
  if (matchesBytes(head, [0x66, 0x4c, 0x61, 0x43])) return '.flac'; // fLaC
  if (
    matchesBytes(head, [0x52, 0x49, 0x46, 0x46]) &&
    matchesBytes(head, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return '.webp';
  }
  if (
    matchesBytes(head, [0x52, 0x49, 0x46, 0x46]) &&
    matchesBytes(head, [0x57, 0x41, 0x56, 0x45], 8)
  ) {
    return '.wav';
  }
  if (matchesBytes(head, [0x66, 0x74, 0x79, 0x70], 4)) {
    const brand = String.fromCharCode(
      head[8] ?? 0,
      head[9] ?? 0,
      head[10] ?? 0,
      head[11] ?? 0
    ).toLowerCase();
    if (brand.startsWith('qt')) return '.mov';
    if (brand.startsWith('m4a')) return '.m4a';
    return '.mp4';
  }
  return null;
}

function extractFilenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const utfMatch = /filename\*=UTF-8''([^;\s]+)/i.exec(header);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1]).replace(/["']/g, '');
    } catch {
      return utfMatch[1];
    }
  }
  const simpleMatch = /filename="?([^";]+)"?/i.exec(header);
  return simpleMatch?.[1]?.trim() || null;
}

function extractExtFromName(name: string | null): string | null {
  if (!name) return null;
  const clean = name.split('?')[0].split('#')[0].trim();
  const base = clean.split('/').pop() || clean;
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return null;
  const ext = base.slice(dot).toLowerCase();
  if (!/^\.[a-z0-9]{1,8}$/.test(ext)) return null;
  return ext;
}

export function detectFileInfo(params: {
  url: string;
  contentTypeHeader?: string | null;
  contentDispositionHeader?: string | null;
  magicBytes?: Uint8Array | null;
  customFileName?: string | null;
  fallbackMime?: string | null;
}): DetectedFileInfo {
  const dispName = extractFilenameFromDisposition(params.contentDispositionHeader ?? null);
  let urlBaseName: string | null = null;
  try {
    const u = new URL(params.url);
    urlBaseName = decodeURIComponent(u.pathname.split('/').pop() || '') || null;
  } catch {
    urlBaseName = null;
  }

  const rawMime = (params.contentTypeHeader || '').split(';')[0].trim().toLowerCase();
  const fallbackMime = (params.fallbackMime || '').trim().toLowerCase();

  const magicExt = params.magicBytes ? detectFromMagicBytes(params.magicBytes) : null;
  const dispExt = extractExtFromName(dispName);
  const urlExt = extractExtFromName(urlBaseName);
  const mimeExt =
    rawMime && rawMime !== 'application/octet-stream' ? MIME_TO_EXT[rawMime] || null : null;
  const fallbackExt = fallbackMime ? MIME_TO_EXT[fallbackMime] || null : null;

  // Prefer specific office extensions (.docx/.xlsx) over generic ZIP magic bytes
  let extension = magicExt || dispExt || mimeExt || urlExt || fallbackExt || '.bin';
  if (magicExt === '.zip' && dispExt && ['.docx', '.xlsx', '.pptx', '.epub'].includes(dispExt)) {
    extension = dispExt;
  } else if (magicExt === '.zip' && urlExt && ['.docx', '.xlsx', '.pptx', '.epub'].includes(urlExt)) {
    extension = urlExt;
  }

  const known = EXT_TO_INFO[extension];
  const fileType: DetectedFileType =
    known?.fileType ??
    (rawMime.startsWith('video/')
      ? 'video'
      : rawMime.startsWith('audio/')
        ? 'audio'
        : rawMime.startsWith('image/')
          ? 'image'
          : rawMime.startsWith('text/')
            ? 'text'
            : 'other');

  const mimeType =
    known?.mimeType || (rawMime && rawMime !== 'application/octet-stream' ? rawMime : 'application/octet-stream');
  const fileLabel = known?.label || 'File';

  let fileName = (params.customFileName || dispName || urlBaseName || `file${extension}`).trim();
  fileName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  if (!extractExtFromName(fileName)) {
    fileName = `${fileName}${extension}`;
  }

  return { extension, mimeType, fileType, fileLabel, fileName };
}
```

### 3. `src/lib/template.ts` (UPDATED)
*Added `resolveVariable`, `evaluateCondition`, `evaluateBranch`, `parseKeyValueConfig`, and typed `flattenPayloadKeys`*

```ts
import type { BranchCondition, RouterBranch } from './types';

export function getByPath(obj: unknown, path: string): unknown {
  const cleaned = path.replace(/^\{\{\s*|\s*\}\}$/g, '').trim();
  if (!cleaned) return undefined;
  return cleaned.split('.').reduce<unknown>((acc, key) => {
    if (acc === null || acc === undefined) return undefined;
    if (Array.isArray(acc)) return acc[Number(key)];
    if (typeof acc === 'object') return (acc as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

export function resolveVariable(expr: string, context: Record<string, unknown>): unknown {
  const trimmed = expr.trim();
  // Support step-scoped lookup first: steps.step_id.field -> falls back to flat context
  if (trimmed.startsWith('steps.')) {
    const val = getByPath(context, trimmed);
    if (val !== undefined) return val;
  }
  const direct = getByPath(context, trimmed);
  if (direct !== undefined) return direct;
  const stepsObj = context.steps as Record<string, unknown> | undefined;
  if (stepsObj && typeof stepsObj === 'object') {
    const fromSteps = getByPath(stepsObj, trimmed);
    if (fromSteps !== undefined) return fromSteps;
  }
  return undefined;
}

export function interpolateTemplate(template: string, context: Record<string, unknown>): string {
  if (!template) return '';
  return template.replace(/\{\{\s*([^}]+)\s*\}\}/g, (_, expr: string) => {
    const val = resolveVariable(expr, context);
    if (val === undefined || val === null) return '';
    return typeof val === 'object' ? JSON.stringify(val) : String(val);
  });
}

export function flattenPayloadKeys(
  obj: unknown,
  prefix = '',
  maxDepth = 4
): { path: string; preview: string; valueType: string }[] {
  const result: { path: string; preview: string; valueType: string }[] = [];
  if (!obj || typeof obj !== 'object' || maxDepth <= 0) return result;

  for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      result.push(...flattenPayloadKeys(value, fullPath, maxDepth - 1));
    } else if (Array.isArray(value)) {
      result.push({
        path: fullPath,
        preview: `[${value.length} items]`,
        valueType: 'array',
      });
    } else {
      const str = String(value ?? '');
      const inferredType =
        typeof value === 'number'
          ? 'number'
          : typeof value === 'boolean'
            ? 'boolean'
            : /^https?:\/\//i.test(str)
              ? 'url'
              : 'string';
      result.push({
        path: fullPath,
        preview: str.length > 48 ? `${str.slice(0, 45)}...` : str,
        valueType: inferredType,
      });
    }
    if (result.length >= 60) break;
  }
  return result.slice(0, 60);
}

export function evaluateCondition(cond: BranchCondition, context: Record<string, unknown>): boolean {
  if (cond.operator === 'always') return true;
  if (cond.operator === 'fallback') return false;

  const rawField = cond.field?.trim() || '';
  const actualVal = rawField.includes('{{')
    ? interpolateTemplate(rawField, context)
    : resolveVariable(rawField, context);
  const actualStr = actualVal === undefined || actualVal === null ? '' : String(actualVal);
  const targetStr = interpolateTemplate(cond.value ?? '', context);

  switch (cond.operator) {
    case 'equals':
      return actualStr.toLowerCase() === targetStr.toLowerCase();
    case 'not_equals':
      return actualStr.toLowerCase() !== targetStr.toLowerCase();
    case 'contains':
      return actualStr.toLowerCase().includes(targetStr.toLowerCase());
    case 'not_contains':
      return !actualStr.toLowerCase().includes(targetStr.toLowerCase());
    case 'starts_with':
      return actualStr.toLowerCase().startsWith(targetStr.toLowerCase());
    case 'ends_with':
      return actualStr.toLowerCase().endsWith(targetStr.toLowerCase());
    case 'exists':
      return actualVal !== undefined && actualVal !== null && actualStr.trim() !== '';
    case 'not_exists':
      return actualVal === undefined || actualVal === null || actualStr.trim() === '';
    case 'greater_than':
      return Number(actualStr) > Number(targetStr);
    case 'less_than':
      return Number(actualStr) < Number(targetStr);
    case 'regex':
      try {
        return new RegExp(targetStr, 'i').test(actualStr);
      } catch {
        return false;
      }
    default:
      return false;
  }
}

export function evaluateBranch(branch: RouterBranch, context: Record<string, unknown>): boolean {
  if (branch.mode === 'always') return true;
  if (branch.mode === 'fallback') return false;
  const conds = branch.conditions ?? [];
  if (conds.length === 0) return true;
  return branch.mode === 'any'
    ? conds.some((c) => evaluateCondition(c, context))
    : conds.every((c) => evaluateCondition(c, context));
}

export function parseKeyValueConfig(raw?: string): Record<string, string> {
  if (!raw || !raw.trim()) return {};
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (k.trim()) out[k.trim()] = String(v ?? '');
      }
      return out;
    } catch {
      return {};
    }
  }
  const out: Record<string, string> = {};
  for (const line of trimmed.split('\n')) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
}
```

### 4. `src/lib/icons.ts` (ADDED)
*Shared compact Lucide icon registry (`getModuleIcon`, `ICON_NAMES`)*

```ts
import type { ComponentType } from 'react';
import {
  Webhook,
  Download,
  Video,
  Blocks,
  Clock,
  Play,
  Globe,
  GitBranch,
  Split,
  Filter,
  Layers,
  Combine,
  Braces,
  Timer,
  Send,
  MessageSquare,
  Film,
  Image,
  Music,
  FileText,
  Share2,
  Instagram,
  Bookmark,
  MessageCircle,
  Hash,
  Mail,
  Sparkles,
  Table,
  BookOpen,
  Zap,
  Database,
  Code,
  Bell,
  Folder,
  Settings,
} from 'lucide-react';

export const MODULE_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  Webhook,
  Download,
  Video,
  Blocks,
  Clock,
  Play,
  Globe,
  GitBranch,
  Split,
  Filter,
  Layers,
  Combine,
  Braces,
  Timer,
  Send,
  MessageSquare,
  Film,
  Image,
  Music,
  FileText,
  Share2,
  Instagram,
  Bookmark,
  MessageCircle,
  Hash,
  Mail,
  Sparkles,
  Table,
  BookOpen,
  Zap,
  Database,
  Code,
  Bell,
  Folder,
  Settings,
};

export const ICON_NAMES = Object.keys(MODULE_ICONS);

export function getModuleIcon(name?: string | null): ComponentType<{ className?: string }> {
  if (!name) return Blocks;
  return MODULE_ICONS[name] ?? Blocks;
}
```

### 5. `src/lib/module-catalog.ts` (ADDED)
*28 Make.com & n8n-style core modules (Webhooks w/ 6 types, Schedule, Manual, Auto-Detect Downloader, HTTP Request, Router, Switch, Filter, Split/Iterator, Aggregator, Set Variable, Delay, 6 Telegram nodes, Facebook Video/Post, Instagram, Pinterest, Discord, Slack, Email, AI, Google Sheets, Notion)*

```ts
import type { ModuleDefinition } from './types';

export const CORE_MODULE_CATALOG: Omit<ModuleDefinition, 'id'>[] = [
  // ======================== TRIGGERS ========================
  {
    slug: 'webhook_trigger',
    name: 'Webhook Trigger',
    description: 'Receive live HTTP data (JSON, Form, Query Params, Raw Body, Signed Secret, or Mailhook) to trigger your workflow instantly.',
    category: 'trigger',
    icon: 'Webhook',
    color: '#8b5cf6',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'webhook_name', label: 'Webhook Name', type: 'text', required: true, placeholder: 'e.g., Video Pipeline Trigger' },
      {
        key: 'webhook_type',
        label: 'Webhook Type',
        type: 'select',
        required: true,
        default_value: 'custom_json',
        options: [
          { label: 'Custom JSON Webhook (POST/PUT)', value: 'custom_json', description: 'Parses JSON body automatically' },
          { label: 'Form Data / Multipart Webhook', value: 'form_data', description: 'Parses form-urlencoded & multipart fields' },
          { label: 'Query Params / URL Webhook (GET)', value: 'query_params', description: 'Reads ?key=value parameters from URL' },
          { label: 'Raw Body Webhook (Text/XML)', value: 'raw_body', description: 'Captures raw body text unchanged' },
          { label: 'Signed Secret Webhook (HMAC/Header)', value: 'signed_secret', description: 'Validates x-webhook-secret or HMAC signature' },
          { label: 'Mailhook / Inbound Email JSON', value: 'mailhook', description: 'Normalizes from, subject, text, html, attachments' },
        ],
      },
      {
        key: 'webhook_secret',
        label: 'Webhook Verification Secret',
        type: 'password_encrypted',
        placeholder: 'Secret header value for x-webhook-secret',
        show_if: { key: 'webhook_type', equals: 'signed_secret' },
      },
      {
        key: 'response_mode',
        label: 'Response Mode',
        type: 'select',
        default_value: 'after_complete',
        options: [
          { label: 'Return Full Result (after workflow finishes)', value: 'after_complete' },
          { label: 'Quick 200 JSON Ack (minimal body)', value: 'quick_ack' },
        ],
      },
      {
        key: 'custom_response',
        label: 'Custom JSON Response (optional)',
        type: 'json',
        placeholder: '{"received": true}',
      },
    ],
    output_fields: [
      { key: 'video_url', label: 'video_url (sample)', type: 'url' },
      { key: 'file_url', label: 'file_url (sample)', type: 'url' },
      { key: 'title', label: 'title (sample)', type: 'string' },
      { key: 'description', label: 'description (sample)', type: 'string' },
      { key: 'webhook_type', label: 'webhook_type', type: 'string' },
      { key: 'method', label: 'HTTP method', type: 'string' },
      { key: 'received_at', label: 'received_at', type: 'string' },
      { key: 'raw_body', label: 'raw_body', type: 'string' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 1,
  },
  {
    slug: 'schedule_trigger',
    name: 'Schedule / Cron Trigger',
    description: 'Run your automation on a schedule via Cloudflare Cron or external scheduler pinging this workflow webhook URL.',
    category: 'trigger',
    icon: 'Clock',
    color: '#7c3aed',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'schedule_name', label: 'Schedule Name', type: 'text', required: true, placeholder: 'e.g., Daily Morning Run' },
      {
        key: 'interval',
        label: 'Run Frequency',
        type: 'select',
        default_value: 'daily',
        options: [
          { label: 'Every 15 Minutes', value: '15m' },
          { label: 'Every Hour', value: '1h' },
          { label: 'Every 6 Hours', value: '6h' },
          { label: 'Daily', value: 'daily' },
          { label: 'Weekly', value: 'weekly' },
          { label: 'Custom Cron Expression', value: 'custom' },
        ],
      },
      {
        key: 'cron_expression',
        label: 'Custom Cron (UTC)',
        type: 'text',
        placeholder: '0 9 * * *',
        show_if: { key: 'interval', equals: 'custom' },
      },
      { key: 'seed_payload', label: 'Default Trigger JSON', type: 'json', placeholder: '{"source": "schedule"}' },
    ],
    output_fields: [
      { key: 'triggered_at', label: 'triggered_at', type: 'string' },
      { key: 'schedule_name', label: 'schedule_name', type: 'string' },
      { key: 'source', label: 'source', type: 'string' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 2,
  },
  {
    slug: 'manual_trigger',
    name: 'Manual / Test JSON Trigger',
    description: 'Start an automation with a predefined JSON payload directly from the Live Test button or API.',
    category: 'trigger',
    icon: 'Play',
    color: '#a855f7',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'trigger_name', label: 'Trigger Label', type: 'text', required: true, placeholder: 'Manual Run' },
      { key: 'sample_json', label: 'Default JSON Input', type: 'json', placeholder: '{"title": "Test", "video_url": "https://example.com/demo.mp4"}' },
    ],
    output_fields: [
      { key: 'title', label: 'title', type: 'string' },
      { key: 'video_url', label: 'video_url', type: 'url' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 3,
  },

  // ======================== HTTP & FILE DOWNLOAD ========================
  {
    slug: 'http_downloader',
    name: 'HTTP Download File (Auto-Detect)',
    description: 'Downloads any URL (.mp4, .pdf, .mp3, .png, .zip, etc.) via Web Streams and auto-detects extension, MIME type & file category.',
    category: 'http',
    icon: 'Download',
    color: '#0ea5e9',
    endpoint_template: null,
    http_method: 'GET',
    config_schema: [
      { key: 'url_field', label: 'File / Video URL (or variable)', type: 'variable_mapper', required: true, placeholder: '{{video_url}} or https://...' },
      {
        key: 'method',
        label: 'HTTP Method',
        type: 'select',
        default_value: 'GET',
        options: ['GET', 'POST'],
      },
      { key: 'custom_filename', label: 'Override File Name (optional)', type: 'text', placeholder: 'Leave blank for auto name + extension' },
      {
        key: 'auth_type',
        label: 'Authentication',
        type: 'select',
        default_value: 'none',
        options: [
          { label: 'None (Public URL)', value: 'none' },
          { label: 'Bearer Token', value: 'bearer' },
          { label: 'API Key Header', value: 'api_key' },
        ],
      },
      {
        key: 'auth_token',
        label: 'Auth Token / API Key',
        type: 'password_encrypted',
        placeholder: 'Encrypted secret',
        show_if: { key: 'auth_type', equals: ['bearer', 'api_key'] },
      },
      {
        key: 'auth_header_name',
        label: 'Header Name',
        type: 'text',
        default_value: 'X-API-Key',
        show_if: { key: 'auth_type', equals: 'api_key' },
      },
      { key: 'headers', label: 'Extra Headers (key: value per line)', type: 'key_value', placeholder: 'User-Agent: Sparkflow/3.0' },
      {
        key: 'content_type',
        label: 'Fallback MIME Type (if server hides it)',
        type: 'select',
        default_value: '',
        options: [
          { label: 'Auto Detect (Recommended)', value: '' },
          { label: 'Video MP4 (video/mp4)', value: 'video/mp4' },
          { label: 'Audio MP3 (audio/mpeg)', value: 'audio/mpeg' },
          { label: 'PDF Document (application/pdf)', value: 'application/pdf' },
          { label: 'Image JPEG (image/jpeg)', value: 'image/jpeg' },
          { label: 'ZIP Archive (application/zip)', value: 'application/zip' },
        ],
      },
    ],
    output_fields: [
      { key: 'file_name', label: 'file_name', type: 'string' },
      { key: 'file_extension', label: 'file_extension (.mp4/.pdf/.mp3)', type: 'string' },
      { key: 'file_type', label: 'file_type (video/audio/document/image)', type: 'string' },
      { key: 'file_label', label: 'file_label (Video File / PDF Document)', type: 'string' },
      { key: 'mime_type', label: 'mime_type', type: 'string' },
      { key: 'file_size_bytes', label: 'file_size_bytes', type: 'number' },
      { key: 'file_size_mb', label: 'file_size_mb', type: 'number' },
      { key: 'source_url', label: 'source_url', type: 'url' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 10,
  },
  {
    slug: 'http_request',
    name: 'HTTP Request (Make a Request)',
    description: 'Call any REST API endpoint (GET, POST, PUT, PATCH, DELETE) with custom headers, query params, auth, and dynamic JSON/form body.',
    category: 'http',
    icon: 'Globe',
    color: '#0284c7',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'url', label: 'Request URL', type: 'url', required: true, placeholder: 'https://api.example.com/v1/items' },
      {
        key: 'method',
        label: 'HTTP Method',
        type: 'select',
        default_value: 'GET',
        options: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      },
      { key: 'query_params', label: 'Query Params (key: value per line)', type: 'key_value', placeholder: 'limit: 10\napi: true' },
      { key: 'headers', label: 'Headers (key: value per line)', type: 'key_value', placeholder: 'Content-Type: application/json' },
      {
        key: 'auth_type',
        label: 'Auth Type',
        type: 'select',
        default_value: 'none',
        options: [
          { label: 'No Auth', value: 'none' },
          { label: 'Bearer Token', value: 'bearer' },
          { label: 'API Key Header', value: 'api_key' },
          { label: 'Basic Auth (user:pass)', value: 'basic' },
        ],
      },
      {
        key: 'auth_secret',
        label: 'Secret / Token / user:pass',
        type: 'password_encrypted',
        placeholder: 'Stored AES-256-GCM encrypted',
        show_if: { key: 'auth_type', equals: ['bearer', 'api_key', 'basic'] },
      },
      {
        key: 'auth_header_name',
        label: 'API Key Header Name',
        type: 'text',
        default_value: 'X-API-Key',
        show_if: { key: 'auth_type', equals: 'api_key' },
      },
      {
        key: 'body_type',
        label: 'Body Format',
        type: 'select',
        default_value: 'json',
        options: [
          { label: 'JSON Body', value: 'json' },
          { label: 'Form URL Encoded', value: 'form' },
          { label: 'Raw Text', value: 'raw' },
        ],
        show_if: { key: 'method', equals: ['POST', 'PUT', 'PATCH'] },
      },
      {
        key: 'body',
        label: 'Request Body (supports {{variables}})',
        type: 'textarea',
        placeholder: '{"title": "{{title}}", "url": "{{file_url}}"}',
        show_if: { key: 'method', equals: ['POST', 'PUT', 'PATCH'] },
      },
      { key: 'fail_on_error', label: 'Stop workflow if HTTP status >= 400', type: 'toggle', default_value: 'true' },
    ],
    output_fields: [
      { key: 'status', label: 'status code', type: 'number' },
      { key: 'ok', label: 'ok (true/false)', type: 'boolean' },
      { key: 'json', label: 'parsed JSON body', type: 'object' },
      { key: 'body', label: 'raw response text', type: 'string' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 11,
  },

  // ======================== FLOW CONTROL (MAKE/N8N) ========================
  {
    slug: 'flow_router',
    name: 'Router (Multi-Branch Split)',
    description: 'Send the same data/file simultaneously to multiple social media pages, Telegram, Email, or APIs with custom branch filters.',
    category: 'flow',
    icon: 'GitBranch',
    color: '#f59e0b',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      {
        key: 'execution_mode',
        label: 'Branch Execution Mode',
        type: 'select',
        default_value: 'parallel',
        options: [
          { label: 'Parallel (All matching branches at once)', value: 'parallel' },
          { label: 'Sequential (One branch after another)', value: 'sequential' },
        ],
      },
    ],
    output_fields: [
      { key: 'matched_branches', label: 'matched_branches count', type: 'number' },
      { key: 'branch_results', label: 'branch_results summary', type: 'array' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 20,
  },
  {
    slug: 'flow_switch',
    name: 'Switch (Rule-Based Route)',
    description: 'Route incoming files or payloads to the matching branch based on file type (.mp4/.pdf/.mp3) or field value.',
    category: 'flow',
    icon: 'Split',
    color: '#d97706',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'switch_field', label: 'Field to Evaluate', type: 'variable_mapper', default_value: '{{file_type}}', placeholder: '{{file_type}} or {{status}}' },
    ],
    output_fields: [
      { key: 'matched_branches', label: 'matched_branches', type: 'number' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 21,
  },
  {
    slug: 'flow_filter',
    name: 'Filter / IF Condition',
    description: 'Allow data to pass to the next module only if the rule matches (stops cleanly without alerting as a failure).',
    category: 'flow',
    icon: 'Filter',
    color: '#ea580c',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'field', label: 'Field / Variable', type: 'variable_mapper', required: true, placeholder: '{{file_type}} or {{video_url}}' },
      {
        key: 'operator',
        label: 'Condition Operator',
        type: 'select',
        default_value: 'equals',
        options: [
          { label: 'Equals', value: 'equals' },
          { label: 'Not Equals', value: 'not_equals' },
          { label: 'Contains', value: 'contains' },
          { label: 'Does Not Contain', value: 'not_contains' },
          { label: 'Starts With', value: 'starts_with' },
          { label: 'Ends With', value: 'ends_with' },
          { label: 'Exists / Not Empty', value: 'exists' },
          { label: 'Is Empty / Missing', value: 'not_exists' },
          { label: 'Greater Than (>)', value: 'greater_than' },
          { label: 'Less Than (<)', value: 'less_than' },
          { label: 'Matches Regex', value: 'regex' },
        ],
      },
      { key: 'value', label: 'Compare Value', type: 'text', placeholder: 'e.g., video or .pdf' },
    ],
    output_fields: [{ key: 'passed', label: 'passed (boolean)', type: 'boolean' }],
    is_active: true,
    is_system: true,
    sort_order: 22,
  },
  {
    slug: 'flow_split_iterator',
    name: 'Split / Iterator (Loop Array)',
    description: 'Split an array field or comma-separated string into individual items and run following steps for each item (up to 25 per run).',
    category: 'flow',
    icon: 'Layers',
    color: '#ca8a04',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'array_field', label: 'Array / List Variable', type: 'variable_mapper', required: true, placeholder: '{{items}} or {{urls}}' },
      { key: 'delimiter', label: 'Text Split Delimiter (if string)', type: 'text', default_value: ',', placeholder: ', or \\n' },
      { key: 'max_items', label: 'Max Items per Run (1–25)', type: 'number', default_value: '10' },
    ],
    output_fields: [
      { key: 'item', label: 'item (current element)', type: 'string' },
      { key: 'item_index', label: 'item_index (0-based)', type: 'number' },
      { key: 'total_items', label: 'total_items', type: 'number' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 23,
  },
  {
    slug: 'flow_aggregator',
    name: 'Text / Array Aggregator',
    description: 'Combine multiple fields or array items into a single formatted string or JSON list.',
    category: 'flow',
    icon: 'Combine',
    color: '#b45309',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'source_field', label: 'Source Array or Template', type: 'variable_mapper', required: true, placeholder: '{{items}}' },
      { key: 'separator', label: 'Join Separator', type: 'text', default_value: '\\n', placeholder: ', or \\n' },
      { key: 'output_key', label: 'Output Variable Name', type: 'text', default_value: 'combined_text' },
    ],
    output_fields: [
      { key: 'combined_text', label: 'combined_text', type: 'string' },
      { key: 'count', label: 'count', type: 'number' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 24,
  },
  {
    slug: 'flow_set_variable',
    name: 'Set Variable / Transform',
    description: 'Create new variables, rename payload fields, format text (uppercase/lowercase/trim/replace), or parse JSON.',
    category: 'flow',
    icon: 'Braces',
    color: '#0891b2',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'key_name', label: 'Variable Name', type: 'text', required: true, placeholder: 'clean_caption' },
      { key: 'value_template', label: 'Value / Template', type: 'textarea', required: true, placeholder: '{{title}} - {{file_label}}' },
      {
        key: 'transform',
        label: 'Transformation',
        type: 'select',
        default_value: 'none',
        options: [
          { label: 'None (keep as is)', value: 'none' },
          { label: 'Trim Whitespace', value: 'trim' },
          { label: 'UPPERCASE', value: 'uppercase' },
          { label: 'lowercase', value: 'lowercase' },
          { label: 'URL Slugify', value: 'slugify' },
          { label: 'Parse JSON String', value: 'json_parse' },
          { label: 'JSON Stringify', value: 'json_stringify' },
          { label: 'Text Length', value: 'length' },
        ],
      },
      { key: 'extra_json', label: 'Extra Variables JSON (optional)', type: 'json', placeholder: '{"tag": "daily"}' },
    ],
    output_fields: [
      { key: 'value', label: 'value (transformed)', type: 'string' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 25,
  },
  {
    slug: 'flow_delay',
    name: 'Delay / Sleep',
    description: 'Pause execution briefly (1–10 seconds) between API calls to respect rate limits on Cloudflare Workers.',
    category: 'flow',
    icon: 'Timer',
    color: '#64748b',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'seconds', label: 'Wait Seconds (max 10)', type: 'number', default_value: '2', required: true },
    ],
    output_fields: [{ key: 'slept_ms', label: 'slept_ms', type: 'number' }],
    is_active: true,
    is_system: true,
    sort_order: 26,
  },

  // ======================== TELEGRAM SUITE ========================
  {
    slug: 'telegram_auto_send',
    name: 'Telegram Smart Send (Auto File Type)',
    description: 'Automatically picks sendVideo (.mp4), sendAudio (.mp3), sendPhoto (.jpg/.png), sendDocument (.pdf/.zip), or sendMessage!',
    category: 'telegram',
    icon: 'Send',
    color: '#0088cc',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Telegram Bot Token (Encrypted)', type: 'password_encrypted', required: true, placeholder: '123456:ABC-DEF...' },
      { key: 'chat_id', label: 'Chat ID / Channel @username', type: 'text', required: true, placeholder: '-1001234567890' },
      { key: 'thread_id', label: 'Forum Topic / Thread ID (optional)', type: 'text', placeholder: 'e.g., 2 or 8' },
      { key: 'media_url', label: 'Fallback Media URL (optional if downloaded)', type: 'variable_mapper', placeholder: 'Uses downloaded file automatically' },
      { key: 'caption', label: 'Caption / Message Text', type: 'textarea', placeholder: '{{title}}\nType: {{file_label}} ({{file_extension}})' },
      {
        key: 'parse_mode',
        label: 'Formatting',
        type: 'select',
        default_value: 'HTML',
        options: [
          { label: 'Plain Text', value: '' },
          { label: 'HTML', value: 'HTML' },
          { label: 'Markdown', value: 'Markdown' },
        ],
      },
      { key: 'disable_notification', label: 'Send silently', type: 'toggle', default_value: 'false' },
    ],
    output_fields: [
      { key: 'message_id', label: 'message_id', type: 'number' },
      { key: 'telegram_method', label: 'telegram_method used', type: 'string' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 30,
  },
  {
    slug: 'telegram_send_message',
    name: 'Telegram Send Message',
    description: 'Send text alerts, dynamic captions, or reports to any Telegram user, group, channel, or forum topic.',
    category: 'telegram',
    icon: 'MessageSquare',
    color: '#0088cc',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Telegram Bot Token (Encrypted)', type: 'password_encrypted', required: true, placeholder: '123456:ABC...' },
      { key: 'chat_id', label: 'Chat ID / @channel', type: 'text', required: true, placeholder: '-1001234567890' },
      { key: 'thread_id', label: 'Topic / Thread ID (optional)', type: 'text', placeholder: '2' },
      { key: 'text', label: 'Message Text', type: 'textarea', required: true, placeholder: '{{title}}\n{{description}}' },
      {
        key: 'parse_mode',
        label: 'Parse Mode',
        type: 'select',
        default_value: 'HTML',
        options: [
          { label: 'Plain Text', value: '' },
          { label: 'HTML', value: 'HTML' },
          { label: 'Markdown', value: 'Markdown' },
        ],
      },
      { key: 'disable_web_page_preview', label: 'Hide link previews', type: 'toggle', default_value: 'false' },
      { key: 'disable_notification', label: 'Send silently', type: 'toggle', default_value: 'false' },
    ],
    output_fields: [{ key: 'message_id', label: 'message_id', type: 'number' }],
    is_active: true,
    is_system: true,
    sort_order: 31,
  },
  {
    slug: 'telegram_send_video',
    name: 'Telegram Send Video',
    description: 'Upload a downloaded video stream or remote .mp4 URL directly to Telegram with caption & topic support.',
    category: 'telegram',
    icon: 'Film',
    color: '#0284c7',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Telegram Bot Token (Encrypted)', type: 'password_encrypted', required: true, placeholder: '123456:ABC...' },
      { key: 'chat_id', label: 'Chat ID / @channel', type: 'text', required: true },
      { key: 'thread_id', label: 'Topic / Thread ID (optional)', type: 'text' },
      { key: 'media_url', label: 'Video URL (optional if downloaded)', type: 'variable_mapper', placeholder: '{{video_url}}' },
      { key: 'caption', label: 'Video Caption', type: 'textarea', placeholder: '{{title}}' },
    ],
    output_fields: [{ key: 'message_id', label: 'message_id', type: 'number' }, { key: 'file_id', label: 'file_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 32,
  },
  {
    slug: 'telegram_send_photo',
    name: 'Telegram Send Photo',
    description: 'Send downloaded image files (.jpg/.png/.webp) or image URLs to Telegram.',
    category: 'telegram',
    icon: 'Image',
    color: '#0369a1',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Telegram Bot Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'chat_id', label: 'Chat ID / @channel', type: 'text', required: true },
      { key: 'thread_id', label: 'Topic / Thread ID (optional)', type: 'text' },
      { key: 'media_url', label: 'Photo URL (optional if downloaded)', type: 'variable_mapper', placeholder: '{{image_url}}' },
      { key: 'caption', label: 'Caption', type: 'textarea', placeholder: '{{title}}' },
    ],
    output_fields: [{ key: 'message_id', label: 'message_id', type: 'number' }],
    is_active: true,
    is_system: true,
    sort_order: 33,
  },
  {
    slug: 'telegram_send_audio',
    name: 'Telegram Send Audio / Song',
    description: 'Send .mp3, .wav, .m4a songs and audio clips with title & performer metadata.',
    category: 'telegram',
    icon: 'Music',
    color: '#0ea5e9',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Telegram Bot Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'chat_id', label: 'Chat ID / @channel', type: 'text', required: true },
      { key: 'thread_id', label: 'Topic / Thread ID (optional)', type: 'text' },
      { key: 'media_url', label: 'Audio URL (optional if downloaded)', type: 'variable_mapper', placeholder: '{{audio_url}}' },
      { key: 'title', label: 'Song Title', type: 'text', placeholder: '{{title}}' },
      { key: 'performer', label: 'Artist / Performer', type: 'text', placeholder: '{{artist}}' },
      { key: 'caption', label: 'Caption', type: 'textarea' },
    ],
    output_fields: [{ key: 'message_id', label: 'message_id', type: 'number' }],
    is_active: true,
    is_system: true,
    sort_order: 34,
  },
  {
    slug: 'telegram_send_document',
    name: 'Telegram Send Document / PDF',
    description: 'Send PDFs, ZIPs, DOCXs, spreadsheets, or any arbitrary file to Telegram.',
    category: 'telegram',
    icon: 'FileText',
    color: '#06b6d4',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Telegram Bot Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'chat_id', label: 'Chat ID / @channel', type: 'text', required: true },
      { key: 'thread_id', label: 'Topic / Thread ID (optional)', type: 'text' },
      { key: 'media_url', label: 'File URL (optional if downloaded)', type: 'variable_mapper', placeholder: '{{file_url}}' },
      { key: 'caption', label: 'Caption', type: 'textarea', placeholder: '{{file_name}}' },
    ],
    output_fields: [{ key: 'message_id', label: 'message_id', type: 'number' }],
    is_active: true,
    is_system: true,
    sort_order: 35,
  },

  // ======================== SOCIAL MEDIA ========================
  {
    slug: 'facebook_video_uploader',
    name: 'Facebook Pages Video Uploader',
    description: 'Upload video to Facebook Pages via Graph API v21.0 (direct <= 15 MB, 4 MB resumable chunked streaming > 15 MB).',
    category: 'social',
    icon: 'Video',
    color: '#2563eb',
    endpoint_template: 'https://graph-video.facebook.com/v21.0/{page_id}/videos',
    http_method: 'POST',
    config_schema: [
      { key: 'page_id', label: 'Facebook Page ID', type: 'text', required: true, placeholder: '123456789012345' },
      { key: 'page_access_token', label: 'Page Access Token (Encrypted)', type: 'password_encrypted', required: true, placeholder: 'EAAG...' },
      { key: 'title', label: 'Video Title (optional)', type: 'text', placeholder: '{{title}}' },
      { key: 'caption', label: 'Post Caption / Description', type: 'textarea', placeholder: '{{title}}\n\n{{description}}' },
    ],
    output_fields: [{ key: 'fb_video_id', label: 'fb_video_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 40,
  },
  {
    slug: 'facebook_post_creator',
    name: 'Facebook Page Post / Photo',
    description: 'Publish text, link, or photo posts to a Facebook Page via Graph API v21.0.',
    category: 'social',
    icon: 'Share2',
    color: '#1d4ed8',
    endpoint_template: 'https://graph.facebook.com/v21.0/{page_id}',
    http_method: 'POST',
    config_schema: [
      { key: 'page_id', label: 'Facebook Page ID', type: 'text', required: true },
      { key: 'page_access_token', label: 'Page Access Token (Encrypted)', type: 'password_encrypted', required: true },
      {
        key: 'post_type',
        label: 'Post Type',
        type: 'select',
        default_value: 'feed',
        options: [
          { label: 'Text / Link Post', value: 'feed' },
          { label: 'Photo Post (URL)', value: 'photos' },
        ],
      },
      { key: 'message', label: 'Message / Caption', type: 'textarea', required: true, placeholder: '{{title}}' },
      { key: 'link_or_photo_url', label: 'Link or Photo URL (optional)', type: 'variable_mapper', placeholder: '{{image_url}}' },
    ],
    output_fields: [{ key: 'post_id', label: 'post_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 41,
  },
  {
    slug: 'instagram_media_publisher',
    name: 'Instagram Reels / Image Publisher',
    description: 'Create and publish an Instagram Business Reel or Image via Meta Graph API v21.0.',
    category: 'social',
    icon: 'Instagram',
    color: '#e1306c',
    endpoint_template: 'https://graph.facebook.com/v21.0/{ig_user_id}/media',
    http_method: 'POST',
    config_schema: [
      { key: 'ig_user_id', label: 'Instagram Business Account ID', type: 'text', required: true },
      { key: 'access_token', label: 'Access Token (Encrypted)', type: 'password_encrypted', required: true },
      {
        key: 'media_type',
        label: 'Media Type',
        type: 'select',
        default_value: 'REELS',
        options: [
          { label: 'Reel (Video URL)', value: 'REELS' },
          { label: 'Image Post (JPG/PNG URL)', value: 'IMAGE' },
        ],
      },
      { key: 'media_url', label: 'Public Media URL', type: 'variable_mapper', required: true, placeholder: '{{video_url}}' },
      { key: 'caption', label: 'Caption', type: 'textarea', placeholder: '{{title}}' },
    ],
    output_fields: [{ key: 'ig_media_id', label: 'ig_media_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 42,
  },
  {
    slug: 'pinterest_pin_creator',
    name: 'Pinterest Pin Creator',
    description: 'Publish Pins to a Pinterest Board via Pinterest API v5.',
    category: 'social',
    icon: 'Bookmark',
    color: '#e60023',
    endpoint_template: 'https://api.pinterest.com/v5/pins',
    http_method: 'POST',
    config_schema: [
      { key: 'access_token', label: 'Pinterest Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'board_id', label: 'Board ID', type: 'text', required: true },
      { key: 'title', label: 'Pin Title', type: 'text', placeholder: '{{title}}' },
      { key: 'description', label: 'Pin Description', type: 'textarea', placeholder: '{{description}}' },
      { key: 'image_url', label: 'Image URL', type: 'variable_mapper', required: true, placeholder: '{{image_url}}' },
      { key: 'link', label: 'Destination Link', type: 'variable_mapper', placeholder: '{{link}}' },
    ],
    output_fields: [{ key: 'pin_id', label: 'pin_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 43,
  },
  {
    slug: 'discord_webhook',
    name: 'Discord Webhook Message',
    description: 'Send formatted notifications, embeds, or media links to any Discord channel webhook.',
    category: 'social',
    icon: 'MessageCircle',
    color: '#5865f2',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'webhook_url', label: 'Discord Webhook URL (Encrypted)', type: 'password_encrypted', required: true, placeholder: 'https://discord.com/api/webhooks/...' },
      { key: 'username', label: 'Bot Name (optional)', type: 'text', default_value: 'Sparkflow' },
      { key: 'content', label: 'Message Content', type: 'textarea', required: true, placeholder: '{{title}}\n{{file_url}}' },
    ],
    output_fields: [{ key: 'ok', label: 'ok', type: 'boolean' }],
    is_active: true,
    is_system: true,
    sort_order: 44,
  },
  {
    slug: 'slack_webhook',
    name: 'Slack Incoming Webhook',
    description: 'Post alerts and workflow updates to any Slack channel.',
    category: 'social',
    icon: 'Hash',
    color: '#4a154b',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'webhook_url', label: 'Slack Webhook URL (Encrypted)', type: 'password_encrypted', required: true, placeholder: 'https://hooks.slack.com/services/...' },
      { key: 'text', label: 'Message Text', type: 'textarea', required: true, placeholder: '{{title}} - {{description}}' },
    ],
    output_fields: [{ key: 'ok', label: 'ok', type: 'boolean' }],
    is_active: true,
    is_system: true,
    sort_order: 45,
  },

  // ======================== EMAIL ========================
  {
    slug: 'email_send',
    name: 'Send Email (Resend / Brevo / API)',
    description: 'Send HTML/text emails over HTTPS REST (Cloudflare Workers compatible — works with Resend, Brevo, or custom email API).',
    category: 'email',
    icon: 'Mail',
    color: '#10b981',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      {
        key: 'provider',
        label: 'Email Provider',
        type: 'select',
        default_value: 'resend',
        options: [
          { label: 'Resend API', value: 'resend' },
          { label: 'Brevo (Sendinblue) API', value: 'brevo' },
          { label: 'Admin Global Provider', value: 'system' },
        ],
      },
      {
        key: 'api_key',
        label: 'Provider API Key (Encrypted)',
        type: 'password_encrypted',
        placeholder: 're_... or xkeysib-...',
        show_if: { key: 'provider', equals: ['resend', 'brevo'] },
      },
      {
        key: 'from_email',
        label: 'From Email',
        type: 'text',
        placeholder: 'alerts@yourdomain.com',
        show_if: { key: 'provider', equals: ['resend', 'brevo'] },
      },
      { key: 'to_email', label: 'To Email', type: 'text', required: true, placeholder: 'you@example.com' },
      { key: 'subject', label: 'Subject', type: 'text', required: true, placeholder: '{{title}}' },
      { key: 'body', label: 'Email Body (HTML or Text)', type: 'textarea', required: true, placeholder: 'Hello,\n\n{{description}}' },
    ],
    output_fields: [{ key: 'email_sent', label: 'email_sent', type: 'boolean' }],
    is_active: true,
    is_system: true,
    sort_order: 50,
  },

  // ======================== AI & PRODUCTIVITY ========================
  {
    slug: 'ai_openai_compatible',
    name: 'AI Text Generator (OpenAI / Groq / CF)',
    description: 'Generate captions, summaries, titles, or JSON using any OpenAI-compatible API (OpenAI, Groq, OpenRouter, DeepSeek, Cloudflare AI).',
    category: 'ai',
    icon: 'Sparkles',
    color: '#9333ea',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'endpoint', label: 'Chat Completions URL', type: 'url', default_value: 'https://api.openai.com/v1/chat/completions', required: true },
      { key: 'api_key', label: 'API Key (Encrypted)', type: 'password_encrypted', required: true, placeholder: 'sk-...' },
      { key: 'model', label: 'Model ID', type: 'text', default_value: 'gpt-4o-mini', required: true },
      { key: 'system_prompt', label: 'System Prompt', type: 'textarea', placeholder: 'You write short engaging captions.' },
      { key: 'user_prompt', label: 'User Prompt', type: 'textarea', required: true, placeholder: 'Write a caption for: {{title}}' },
    ],
    output_fields: [
      { key: 'text', label: 'text (AI response)', type: 'string' },
      { key: 'model', label: 'model', type: 'string' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 60,
  },
  {
    slug: 'google_sheets_append',
    name: 'Google Sheets (Apps Script / Webhook)',
    description: 'Append structured workflow rows into a Google Sheet via a deployed Apps Script Web App URL.',
    category: 'utility',
    icon: 'Table',
    color: '#16a34a',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'webapp_url', label: 'Google Apps Script Web App URL', type: 'url', required: true, placeholder: 'https://script.google.com/macros/s/.../exec' },
      { key: 'row_json', label: 'Row Data JSON', type: 'json', required: true, placeholder: '{"title": "{{title}}", "url": "{{file_url}}", "type": "{{file_type}}"}' },
    ],
    output_fields: [{ key: 'ok', label: 'ok', type: 'boolean' }],
    is_active: true,
    is_system: true,
    sort_order: 70,
  },
  {
    slug: 'notion_create_page',
    name: 'Notion Create Database Item',
    description: 'Create a new page inside a Notion database using Notion API.',
    category: 'utility',
    icon: 'BookOpen',
    color: '#334155',
    endpoint_template: 'https://api.notion.com/v1/pages',
    http_method: 'POST',
    config_schema: [
      { key: 'api_key', label: 'Notion Integration Secret (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'database_id', label: 'Database ID', type: 'text', required: true },
      { key: 'title_property', label: 'Title Property Name', type: 'text', default_value: 'Name' },
      { key: 'title', label: 'Page Title', type: 'text', required: true, placeholder: '{{title}}' },
    ],
    output_fields: [{ key: 'page_id', label: 'page_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 71,
  },
];
```

### 6. `src/lib/firebase/bootstrap.ts` (UPDATED)
*Auto-seeds all 28 core modules (`seeded_modules_v3`) + global email alert defaults*

```ts
import { fsGetDoc, fsSetDoc, fsUpdateDoc } from './firestore-rest';
import { CORE_MODULE_CATALOG } from '../module-catalog';
import type { SystemSettings } from '../types';

export const DEFAULT_SETTINGS: SystemSettings = {
  site_name: 'Sparkflow',
  allow_public_signups: true,
  max_file_size_mb: 100,
  default_workflow_limit: null,
  email_provider: 'none',
  email_api_key: '',
  email_from: '',
  seeded_modules_v1: true,
  seeded_modules_v3: true,
};

let isolateBootstrapped = false;

export async function ensureSeedData(): Promise<void> {
  if (isolateBootstrapped) return;
  const now = new Date().toISOString();

  const existing = await fsGetDoc<SystemSettings>('system_settings/global');
  if (!existing) {
    await fsSetDoc('system_settings/global', { ...DEFAULT_SETTINGS, updated_at: now });
    await Promise.all(
      CORE_MODULE_CATALOG.map((m) =>
        fsSetDoc(`module_definitions/${m.slug}`, {
          ...m,
          created_at: now,
          updated_at: now,
        })
      )
    );
    isolateBootstrapped = true;
    return;
  }

  if (!existing.seeded_modules_v3) {
    await Promise.all(
      CORE_MODULE_CATALOG.map(async (m) => {
        const mod = await fsGetDoc(`module_definitions/${m.slug}`);
        if (!mod) {
          await fsSetDoc(`module_definitions/${m.slug}`, {
            ...m,
            created_at: now,
            updated_at: now,
          });
        }
      })
    );
    await fsUpdateDoc('system_settings/global', {
      seeded_modules_v1: true,
      seeded_modules_v3: true,
      updated_at: now,
    });
  }

  isolateBootstrapped = true;
}

export async function getSystemSettings(): Promise<SystemSettings> {
  await ensureSeedData();
  const doc = await fsGetDoc<SystemSettings>('system_settings/global');
  return doc ? { ...DEFAULT_SETTINGS, ...doc } : DEFAULT_SETTINGS;
}
```

### 7. `src/lib/workflow-secrets.ts` (UPDATED)
*Recursive AES-256-GCM encryption/masking across Router branches, Split children & `alert_config.telegram_bot_token`*

```ts
import { encrypt, isEncrypted, MASK_TOKEN } from './crypto';
import type { ModuleDefinition, RouterBranch, WorkflowAlertConfig, WorkflowStep } from './types';

function collectExistingSteps(steps: WorkflowStep[] = [], map = new Map<string, WorkflowStep>()) {
  for (const s of steps) {
    map.set(s.id, s);
    if (Array.isArray(s.branches)) {
      for (const br of s.branches) {
        collectExistingSteps(br.steps ?? [], map);
      }
    }
    if (Array.isArray(s.children)) {
      collectExistingSteps(s.children, map);
    }
  }
  return map;
}

async function encryptStepTree(
  steps: WorkflowStep[],
  moduleMap: Map<string, ModuleDefinition>,
  existingMap: Map<string, WorkflowStep>
): Promise<WorkflowStep[]> {
  return Promise.all(
    steps.map(async (step) => {
      const def = moduleMap.get(step.module_slug);
      const oldStep = existingMap.get(step.id);
      const secretKeys = new Set(
        (def?.config_schema ?? [])
          .filter((f) => f.type === 'password_encrypted')
          .map((f) => f.key)
      );

      const cleanConfig: Record<string, string> = {};
      for (const [key, rawVal] of Object.entries(step.config ?? {})) {
        const val = typeof rawVal === 'string' ? rawVal.trim() : String(rawVal ?? '');
        if (secretKeys.has(key)) {
          const oldVal = oldStep?.config?.[key];
          if (!val || val === MASK_TOKEN) {
            cleanConfig[key] = oldVal && isEncrypted(oldVal) ? oldVal : '';
          } else if (isEncrypted(val)) {
            cleanConfig[key] = oldVal === val ? val : '';
          } else {
            cleanConfig[key] = await encrypt(val);
          }
        } else {
          cleanConfig[key] = val;
        }
      }

      const out: WorkflowStep = {
        id: step.id,
        module_slug: step.module_slug,
        label: step.label || def?.name || step.module_slug,
        config: cleanConfig,
        disabled: Boolean(step.disabled),
      };

      if (Array.isArray(step.branches)) {
        out.branches = await Promise.all(
          step.branches.map(async (br): Promise<RouterBranch> => ({
            id: br.id,
            label: br.label || 'Route',
            mode: br.mode || 'always',
            conditions: Array.isArray(br.conditions) ? br.conditions : [],
            steps: await encryptStepTree(br.steps ?? [], moduleMap, existingMap),
          }))
        );
      }

      if (Array.isArray(step.children)) {
        out.children = await encryptStepTree(step.children, moduleMap, existingMap);
      }

      return out;
    })
  );
}

export async function encryptWorkflowSteps(
  steps: WorkflowStep[],
  modules: ModuleDefinition[],
  existingSteps: WorkflowStep[] = []
): Promise<WorkflowStep[]> {
  const moduleMap = new Map(modules.map((m) => [m.slug, m]));
  const existingMap = collectExistingSteps(existingSteps);
  return encryptStepTree(steps, moduleMap, existingMap);
}

function maskStepTree(
  steps: WorkflowStep[],
  moduleMap: Map<string, ModuleDefinition>
): WorkflowStep[] {
  return steps.map((step) => {
    const def = moduleMap.get(step.module_slug);
    const secretKeys = new Set(
      (def?.config_schema ?? [])
        .filter((f) => f.type === 'password_encrypted')
        .map((f) => f.key)
    );
    const maskedConfig: Record<string, string> = {};
    for (const [key, val] of Object.entries(step.config ?? {})) {
      maskedConfig[key] = secretKeys.has(key) && val ? MASK_TOKEN : val;
    }

    const out: WorkflowStep = {
      ...step,
      config: maskedConfig,
    };
    if (Array.isArray(step.branches)) {
      out.branches = step.branches.map((br) => ({
        ...br,
        steps: maskStepTree(br.steps ?? [], moduleMap),
      }));
    }
    if (Array.isArray(step.children)) {
      out.children = maskStepTree(step.children, moduleMap);
    }
    return out;
  });
}

export function maskWorkflowSteps(
  steps: WorkflowStep[],
  modules: ModuleDefinition[]
): WorkflowStep[] {
  const moduleMap = new Map(modules.map((m) => [m.slug, m]));
  return maskStepTree(steps, moduleMap);
}

export async function encryptAlertConfig(
  incoming: WorkflowAlertConfig | undefined,
  existing: WorkflowAlertConfig | undefined
): Promise<WorkflowAlertConfig> {
  const base: WorkflowAlertConfig = {
    auto_pause_on_failure: incoming?.auto_pause_on_failure ?? true,
    channel: incoming?.channel ?? 'none',
    use_account_defaults: incoming?.use_account_defaults ?? true,
    telegram_chat_id: (incoming?.telegram_chat_id ?? '').trim(),
    telegram_thread_id: (incoming?.telegram_thread_id ?? '').trim(),
    email_to: (incoming?.email_to ?? '').trim(),
    telegram_bot_token: '',
  };

  const rawTok = (incoming?.telegram_bot_token ?? '').trim();
  const oldTok = existing?.telegram_bot_token;
  if (!rawTok || rawTok === MASK_TOKEN) {
    base.telegram_bot_token = oldTok && isEncrypted(oldTok) ? oldTok : '';
  } else if (isEncrypted(rawTok)) {
    base.telegram_bot_token = oldTok === rawTok ? rawTok : '';
  } else {
    base.telegram_bot_token = await encrypt(rawTok);
  }

  return base;
}

export function maskAlertConfig(cfg: WorkflowAlertConfig | undefined): WorkflowAlertConfig {
  return {
    auto_pause_on_failure: cfg?.auto_pause_on_failure ?? true,
    channel: cfg?.channel ?? 'none',
    use_account_defaults: cfg?.use_account_defaults ?? true,
    telegram_chat_id: cfg?.telegram_chat_id ?? '',
    telegram_thread_id: cfg?.telegram_thread_id ?? '',
    email_to: cfg?.email_to ?? '',
    telegram_bot_token: cfg?.telegram_bot_token ? MASK_TOKEN : '',
  };
}
```

### 8. `src/lib/alerts.ts` (ADDED)
*Failure notification dispatcher (Telegram Bot + Email via Resend/Brevo HTTPS REST API)*

```ts
import { decrypt, isEncrypted } from './crypto';
import { getSystemSettings } from './firebase/bootstrap';
import { fsGetDoc } from './firebase/firestore-rest';
import type { AlertChannel, Profile, Workflow } from './types';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function sendEmailViaRest(params: {
  provider: 'resend' | 'brevo';
  apiKey: string;
  fromEmail: string;
  toEmail: string;
  subject: string;
  body: string;
}): Promise<void> {
  if (params.provider === 'resend') {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: params.fromEmail,
        to: [params.toEmail],
        subject: params.subject,
        html: params.body.includes('<') ? params.body : `<pre style="font-family:sans-serif;white-space:pre-wrap;">${escapeHtml(params.body)}</pre>`,
        text: params.body,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Resend email failed (${res.status}): ${txt.slice(0, 200)}`);
    }
    return;
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': params.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: { email: params.fromEmail },
      to: [{ email: params.toEmail }],
      subject: params.subject,
      htmlContent: params.body.includes('<')
        ? params.body
        : `<pre style="font-family:sans-serif;white-space:pre-wrap;">${escapeHtml(params.body)}</pre>`,
      textContent: params.body,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Brevo email failed (${res.status}): ${txt.slice(0, 200)}`);
  }
}

export async function dispatchFailureAlert(params: {
  workflow: Workflow;
  failedStepLabel: string;
  errorMessage: string;
  autoPaused: boolean;
  originUrl?: string;
}): Promise<{ telegram?: string; email?: string }> {
  const { workflow, failedStepLabel, errorMessage, autoPaused, originUrl } = params;
  const wfCfg = workflow.alert_config;
  const profile = await fsGetDoc<Profile>(`profiles/${workflow.user_id}`).catch(() => null);
  const acct = profile?.alert_settings;

  const useDefaults = wfCfg?.use_account_defaults !== false;
  const channel: AlertChannel =
    wfCfg?.channel && wfCfg.channel !== 'none'
      ? wfCfg.channel
      : useDefaults && acct?.default_channel
        ? acct.default_channel
        : 'none';

  if (channel === 'none') return {};

  const outcome: { telegram?: string; email?: string } = {};
  const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const linkLine = originUrl ? `\nLink: ${originUrl}/workflows/${workflow.id}` : '';
  const statusLine = autoPaused ? 'PAUSED (Auto-paused due to failure)' : 'ACTIVE';

  const plainMessage = [
    `Sparkflow Automation Failed`,
    `Automation: ${workflow.name}`,
    `Failed Module: ${failedStepLabel}`,
    `Status: ${statusLine}`,
    `Time (IST): ${timestamp}`,
    `Error: ${errorMessage}`,
    linkLine,
  ]
    .filter(Boolean)
    .join('\n');

  if (channel === 'telegram' || channel === 'both') {
    try {
      const encBot =
        wfCfg?.telegram_bot_token && isEncrypted(wfCfg.telegram_bot_token)
          ? wfCfg.telegram_bot_token
          : useDefaults && acct?.telegram_bot_token && isEncrypted(acct.telegram_bot_token)
            ? acct.telegram_bot_token
            : '';
      const chatId = (wfCfg?.telegram_chat_id || (useDefaults ? acct?.telegram_chat_id : '') || '').trim();
      const threadId = (wfCfg?.telegram_thread_id || (useDefaults ? acct?.telegram_thread_id : '') || '').trim();

      if (encBot && chatId) {
        const botToken = await decrypt(encBot);
        const body: Record<string, unknown> = {
          chat_id: chatId,
          text: plainMessage,
          disable_web_page_preview: true,
        };
        if (threadId && /^\d+$/.test(threadId)) {
          body.message_thread_id = Number(threadId);
        }
        const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(12_000),
        });
        outcome.telegram = tgRes.ok ? 'sent' : `failed_${tgRes.status}`;
      } else {
        outcome.telegram = 'missing_bot_token_or_chat_id';
      }
    } catch (err) {
      outcome.telegram = err instanceof Error ? err.message.slice(0, 120) : 'error';
    }
  }

  if (channel === 'email' || channel === 'both') {
    try {
      const sys = await getSystemSettings();
      const toEmail = (
        wfCfg?.email_to ||
        (useDefaults ? acct?.email_to : '') ||
        profile?.email ||
        ''
      ).trim();

      if (
        sys.email_provider &&
        sys.email_provider !== 'none' &&
        sys.email_api_key &&
        isEncrypted(sys.email_api_key) &&
        sys.email_from &&
        toEmail
      ) {
        const apiKey = await decrypt(sys.email_api_key);
        await sendEmailViaRest({
          provider: sys.email_provider,
          apiKey,
          fromEmail: sys.email_from,
          toEmail,
          subject: `[Sparkflow] Failed: ${workflow.name}`,
          body: plainMessage,
        });
        outcome.email = 'sent';
      } else {
        outcome.email = 'admin_email_provider_not_configured';
      }
    } catch (err) {
      outcome.email = err instanceof Error ? err.message.slice(0, 120) : 'error';
    }
  }

  return outcome;
}
```

### 9. `src/lib/execution-engine.ts` (ADDED)
*Shared execution engine (Router parallel/sequential branches, reusable Blob <=15 MB, Split loops, Auto-Detect downloads, 28 module handlers, dynamic JSON-module executor, step traces)*

```ts
import { decrypt, isEncrypted } from './crypto';
import { sendEmailViaRest } from './alerts';
import { detectFileInfo, type DetectedFileType } from './file-detect';
import { getSystemSettings } from './firebase/bootstrap';
import { fsQuery } from './firebase/firestore-rest';
import {
  evaluateBranch,
  evaluateCondition,
  interpolateTemplate,
  parseKeyValueConfig,
  resolveVariable,
} from './template';
import { assertSafeExternalUrl } from './url-guard';
import type {
  ConditionOperator,
  ModuleDefinition,
  StepTraceEntry,
  Workflow,
  WorkflowStep,
} from './types';

const DIRECT_UPLOAD_THRESHOLD = 15 * 1024 * 1024; // 15 MB
const MAX_BUFFERED_RAM_BYTES = 45 * 1024 * 1024;  // 45 MB Worker RAM cap
const RESUMABLE_CHUNK_BYTES = 4 * 1024 * 1024;    // 4 MB chunked FB uploads

interface FileState {
  sourceUrl: string;
  requestMethod: 'GET' | 'POST';
  requestHeaders: Record<string, string>;
  contentLength: number;
  sizeBytes: number;
  fileName: string;
  extension: string;
  mimeType: string;
  fileType: DetectedFileType;
  fileLabel: string;
  cachedBlob: Blob | null;
}

interface ExecState {
  payload: Record<string, unknown>;
  stepsMap: Record<string, Record<string, unknown>>;
  flat: Record<string, unknown>;
  file: FileState | null;
  totalBytesTransferred: number;
  fbVideoId: string | null;
  trace: StepTraceEntry[];
  maxBytes: number;
  moduleMap: Map<string, ModuleDefinition>;
  isDryRun: boolean;
}

export interface ExecutionOutcome {
  ok: boolean;
  bytesTransferred: number;
  fbVideoId: string | null;
  durationMs: number;
  failedStepLabel?: string;
  errorMessage?: string;
  stepOutputs: Record<string, Record<string, unknown>>;
  trace: StepTraceEntry[];
}

function buildContext(state: ExecState): Record<string, unknown> {
  return {
    ...state.flat,
    payload: state.payload,
    steps: state.stepsMap,
  };
}

function cloneStateForBranch(state: ExecState): ExecState {
  return {
    payload: state.payload,
    stepsMap: { ...state.stepsMap },
    flat: { ...state.flat },
    file: state.file ? { ...state.file } : null,
    totalBytesTransferred: 0,
    fbVideoId: null,
    trace: state.trace,
    maxBytes: state.maxBytes,
    moduleMap: state.moduleMap,
    isDryRun: state.isDryRun,
  };
}

async function resolveSecret(raw: string | undefined): Promise<string> {
  if (!raw) return '';
  return isEncrypted(raw) ? decrypt(raw) : raw;
}

async function safeFetchWithRedirects(
  urlStr: string,
  init: RequestInit = {},
  maxRedirects = 3
): Promise<Response> {
  let current = urlStr;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const safeUrl = await assertSafeExternalUrl(current);
    const res = await fetch(safeUrl.toString(), {
      ...init,
      redirect: 'manual',
      signal: init.signal ?? AbortSignal.timeout(45_000),
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) throw new Error('Redirect response missing Location header.');
      current = new URL(location, safeUrl).toString();
      continue;
    }
    return res;
  }
  throw new Error('Too many redirects while fetching external URL.');
}

async function readStreamBounded(
  body: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<{ blobParts: Uint8Array[]; sizeBytes: number; head: Uint8Array }> {
  const reader = body.getReader();
  const blobParts: Uint8Array[] = [];
  let total = 0;
  let head = new Uint8Array(0);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      if (head.length < 32) {
        const needed = 32 - head.length;
        const slice = value.subarray(0, needed);
        const merged = new Uint8Array(head.length + slice.length);
        merged.set(head, 0);
        merged.set(slice, head.length);
        head = merged;
      }
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(
          `Download aborted: exceeded ${(maxBytes / 1048576).toFixed(0)} MB Cloudflare Worker memory cap.`
        );
      }
      blobParts.push(value);
    }
    if (total === 0) throw new Error('Downloaded file was empty (0 bytes).');
    return { blobParts, sizeBytes: total, head };
  } finally {
    reader.releaseLock();
  }
}

async function peekMagicBytes(body: ReadableStream<Uint8Array>): Promise<{
  head: Uint8Array;
  cancel: () => Promise<void>;
}> {
  const reader = body.getReader();
  let head = new Uint8Array(0);
  try {
    while (head.length < 32) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const take = Math.min(32 - head.length, value.byteLength);
      const merged = new Uint8Array(head.length + take);
      merged.set(head, 0);
      merged.set(value.subarray(0, take), head.length);
      head = merged;
    }
  } catch {
    // ignore
  }
  return {
    head,
    cancel: async () => {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    },
  };
}

class StreamChunkReader {
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private leftover: Uint8Array = new Uint8Array(0);
  private done = false;

  constructor(body: ReadableStream<Uint8Array>) {
    this.reader = body.getReader();
  }

  async readExactUpTo(targetBytes: number): Promise<Uint8Array> {
    const pieces: Uint8Array[] = [];
    let collected = 0;

    if (this.leftover.byteLength > 0) {
      const take = Math.min(targetBytes, this.leftover.byteLength);
      pieces.push(this.leftover.subarray(0, take));
      this.leftover = this.leftover.subarray(take);
      collected += take;
    }

    while (collected < targetBytes && !this.done) {
      const { done, value } = await this.reader.read();
      if (done) {
        this.done = true;
        break;
      }
      if (!value || value.byteLength === 0) continue;
      const needed = targetBytes - collected;
      if (value.byteLength <= needed) {
        pieces.push(value);
        collected += value.byteLength;
      } else {
        pieces.push(value.subarray(0, needed));
        this.leftover = value.subarray(needed);
        collected += needed;
      }
    }

    if (pieces.length === 1) return pieces[0];
    const merged = new Uint8Array(collected);
    let offset = 0;
    for (const p of pieces) {
      merged.set(p, offset);
      offset += p.byteLength;
    }
    return merged;
  }

  async close(): Promise<void> {
    try {
      if (!this.done) await this.reader.cancel().catch(() => {});
    } finally {
      this.reader.releaseLock();
    }
  }
}

async function getReusableBlob(file: FileState, maxBytes: number): Promise<Blob> {
  if (file.cachedBlob) return file.cachedBlob;
  const res = await safeFetchWithRedirects(file.sourceUrl, {
    method: file.requestMethod,
    headers: file.requestHeaders,
  });
  if (!res.ok || !res.body) {
    await res.body?.cancel().catch(() => {});
    throw new Error(`Re-download failed (${res.status}).`);
  }
  const effectiveCap = Math.min(maxBytes, MAX_BUFFERED_RAM_BYTES);
  const { blobParts } = await readStreamBounded(res.body, effectiveCap);
  const blob = new Blob(blobParts as BlobPart[], { type: file.mimeType });
  if (blob.size <= DIRECT_UPLOAD_THRESHOLD) {
    file.cachedBlob = blob;
  }
  return blob;
}

async function uploadResumableToFacebook(
  endpoint: string,
  accessToken: string,
  title: string,
  caption: string,
  file: FileState
): Promise<{ videoId: string | null; sizeBytes: number }> {
  const res = await safeFetchWithRedirects(file.sourceUrl, {
    method: file.requestMethod,
    headers: file.requestHeaders,
  });
  if (!res.ok || !res.body) {
    await res.body?.cancel().catch(() => {});
    throw new Error(`Video stream fetch failed (${res.status}).`);
  }
  const contentLength = file.contentLength || Number(res.headers.get('content-length') || 0);
  if (contentLength <= 0) {
    await res.body.cancel().catch(() => {});
    throw new Error('Content-Length missing for >15 MB resumable Facebook upload.');
  }

  const startForm = new FormData();
  startForm.append('access_token', accessToken);
  startForm.append('upload_phase', 'start');
  startForm.append('file_size', String(contentLength));
  const startRes = await fetch(endpoint, {
    method: 'POST',
    body: startForm,
    signal: AbortSignal.timeout(30_000),
  });
  const startJson = (await startRes.json().catch(() => ({}))) as {
    upload_session_id?: string;
    video_id?: string;
    start_offset?: string;
    end_offset?: string;
    error?: { message?: string };
  };
  if (!startRes.ok || startJson.error || !startJson.upload_session_id) {
    await res.body.cancel().catch(() => {});
    throw new Error(startJson.error?.message || `Facebook resumable start failed (${startRes.status}).`);
  }

  const sessionId = startJson.upload_session_id;
  let currentStart = Number(startJson.start_offset ?? 0);
  let currentEnd = Number(startJson.end_offset ?? contentLength);
  let sentBytes = 0;

  const chunkReader = new StreamChunkReader(res.body);
  try {
    while (currentStart < contentLength) {
      const requested = Math.max(0, currentEnd - currentStart);
      if (requested === 0) break;
      const chunk = await chunkReader.readExactUpTo(Math.min(requested, RESUMABLE_CHUNK_BYTES));
      if (chunk.byteLength === 0) {
        throw new Error(`Video stream ended early at ${sentBytes}/${contentLength} bytes.`);
      }
      const trForm = new FormData();
      trForm.append('access_token', accessToken);
      trForm.append('upload_phase', 'transfer');
      trForm.append('upload_session_id', sessionId);
      trForm.append('start_offset', String(currentStart));
      trForm.append(
        'video_file_chunk',
        new Blob([chunk as BlobPart], { type: 'application/octet-stream' }),
        `chunk${file.extension}`
      );
      const trRes = await fetch(endpoint, {
        method: 'POST',
        body: trForm,
        signal: AbortSignal.timeout(90_000),
      });
      const trJson = (await trRes.json().catch(() => ({}))) as {
        start_offset?: string;
        end_offset?: string;
        error?: { message?: string };
      };
      if (!trRes.ok || trJson.error) {
        throw new Error(trJson.error?.message || `Facebook transfer failed (${trRes.status}).`);
      }
      const expectedNext = currentStart + chunk.byteLength;
      const nextStart = Number(trJson.start_offset ?? expectedNext);
      const nextEnd = Number(trJson.end_offset ?? contentLength);
      if (nextStart !== expectedNext) {
        throw new Error(`Resumable offset mismatch (${expectedNext} vs ${nextStart}).`);
      }
      sentBytes += chunk.byteLength;
      currentStart = nextStart;
      currentEnd = nextEnd;
    }
  } finally {
    await chunkReader.close();
  }

  const finForm = new FormData();
  finForm.append('access_token', accessToken);
  finForm.append('upload_phase', 'finish');
  finForm.append('upload_session_id', sessionId);
  if (title) finForm.append('title', title);
  if (caption) finForm.append('description', caption);
  const finRes = await fetch(endpoint, {
    method: 'POST',
    body: finForm,
    signal: AbortSignal.timeout(45_000),
  });
  const finJson = (await finRes.json().catch(() => ({}))) as {
    success?: boolean;
    error?: { message?: string };
  };
  if (!finRes.ok || finJson.error || finJson.success === false) {
    throw new Error(finJson.error?.message || `Facebook resumable finish failed (${finRes.status}).`);
  }
  return { videoId: startJson.video_id ?? null, sizeBytes: sentBytes };
}

async function sendTelegramAction(params: {
  slug: string;
  config: Record<string, string>;
  state: ExecState;
  ctx: Record<string, unknown>;
}): Promise<Record<string, unknown>> {
  const { slug, config, state, ctx } = params;
  const botToken = await resolveSecret(config.bot_token);
  if (!botToken) throw new Error('Telegram Bot Token is required.');
  const chatId = interpolateTemplate(config.chat_id || '', ctx).trim();
  if (!chatId) throw new Error('Telegram Chat ID is required.');
  const threadId = interpolateTemplate(config.thread_id || '', ctx).trim();
  const parseMode = config.parse_mode ?? '';
  const silent = config.disable_notification === 'true';

  if (slug === 'telegram_send_message') {
    const text = interpolateTemplate(config.text || '', ctx);
    const body: Record<string, unknown> = {
      chat_id: chatId,
      text: text || '(empty message)',
      disable_notification: silent,
      disable_web_page_preview: config.disable_web_page_preview === 'true',
    };
    if (parseMode) body.parse_mode = parseMode;
    if (threadId && /^\d+$/.test(threadId)) body.message_thread_id = Number(threadId);
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string; result?: { message_id?: number } };
    if (!res.ok || !j.ok) throw new Error(j.description || `Telegram sendMessage failed (${res.status})`);
    return { message_id: j.result?.message_id ?? null, telegram_method: 'sendMessage', ok: true };
  }

  // Decide Telegram media method (smart auto-detect supported!)
  let method: 'sendVideo' | 'sendPhoto' | 'sendAudio' | 'sendDocument' | 'sendMessage' = 'sendDocument';
  let fieldKey = 'document';
  if (slug === 'telegram_send_video') { method = 'sendVideo'; fieldKey = 'video'; }
  else if (slug === 'telegram_send_photo') { method = 'sendPhoto'; fieldKey = 'photo'; }
  else if (slug === 'telegram_send_audio') { method = 'sendAudio'; fieldKey = 'audio'; }
  else if (slug === 'telegram_send_document') { method = 'sendDocument'; fieldKey = 'document'; }
  else if (slug === 'telegram_auto_send') {
    const fType = state.file?.fileType;
    if (fType === 'video') { method = 'sendVideo'; fieldKey = 'video'; }
    else if (fType === 'audio') { method = 'sendAudio'; fieldKey = 'audio'; }
    else if (fType === 'image') { method = 'sendPhoto'; fieldKey = 'photo'; }
    else if (fType) { method = 'sendDocument'; fieldKey = 'document'; }
    else if (!interpolateTemplate(config.media_url || '', ctx).trim()) {
      method = 'sendMessage';
    }
  }

  const caption = interpolateTemplate(config.caption || '', ctx);
  if (method === 'sendMessage') {
    const body: Record<string, unknown> = { chat_id: chatId, text: caption || 'Sparkflow trigger received.', disable_notification: silent };
    if (parseMode) body.parse_mode = parseMode;
    if (threadId && /^\d+$/.test(threadId)) body.message_thread_id = Number(threadId);
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string; result?: { message_id?: number } };
    if (!res.ok || !j.ok) throw new Error(j.description || `Telegram sendMessage failed (${res.status})`);
    return { message_id: j.result?.message_id ?? null, telegram_method: 'sendMessage', ok: true };
  }

  const fallbackUrl = interpolateTemplate(config.media_url || '', ctx).trim();
  const form = new FormData();
  form.append('chat_id', chatId);
  if (threadId && /^\d+$/.test(threadId)) form.append('message_thread_id', threadId);
  if (caption) form.append('caption', caption.slice(0, 1024));
  if (parseMode) form.append('parse_mode', parseMode);
  if (silent) form.append('disable_notification', 'true');
  if (method === 'sendAudio') {
    const title = interpolateTemplate(config.title || '', ctx).trim();
    const performer = interpolateTemplate(config.performer || '', ctx).trim();
    if (title) form.append('title', title);
    if (performer) form.append('performer', performer);
  }

  if (state.file && !fallbackUrl) {
    if (state.file.cachedBlob && state.file.cachedBlob.size <= 45 * 1024 * 1024) {
      form.append(fieldKey, state.file.cachedBlob, state.file.fileName);
    } else if (state.file.sourceUrl) {
      form.append(fieldKey, state.file.sourceUrl);
    }
  } else if (fallbackUrl) {
    form.append(fieldKey, fallbackUrl);
  } else {
    throw new Error(`Telegram ${method}: no downloaded file or Media URL provided.`);
  }

  const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(60_000),
  });
  const j = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    description?: string;
    result?: { message_id?: number; video?: { file_id?: string }; document?: { file_id?: string } };
  };
  if (!res.ok || !j.ok) throw new Error(j.description || `Telegram ${method} failed (${res.status})`);
  return {
    message_id: j.result?.message_id ?? null,
    file_id: j.result?.video?.file_id || j.result?.document?.file_id || null,
    telegram_method: method,
    ok: true,
  };
}

async function executeSingleStep(
  step: WorkflowStep,
  state: ExecState,
  branchLabel?: string,
  remainingSiblings: WorkflowStep[] = []
): Promise<{ output: Record<string, unknown>; stopBranch?: boolean; consumedSiblings?: boolean }> {
  const ctx = buildContext(state);
  const cfg = step.config ?? {};
  const slug = step.module_slug;

  // TRIGGERS (output normalized payload)
  if (slug === 'webhook_trigger' || slug === 'schedule_trigger' || slug === 'manual_trigger') {
    return { output: { ...state.payload } };
  }

  // HTTP FILE DOWNLOADER (AUTO-EXTENSION & TYPE DETECTION)
  if (slug === 'http_downloader') {
    const rawMapping = cfg.url_field || '';
    const resolvedUrl = (
      rawMapping.includes('{{')
        ? interpolateTemplate(rawMapping, ctx)
        : String(resolveVariable(rawMapping, ctx) ?? rawMapping)
    ).trim();

    if (!resolvedUrl) {
      throw new Error(`HTTP File Downloader: missing URL for "${rawMapping}".`);
    }

    const method = cfg.method === 'POST' ? 'POST' : 'GET';
    const headersMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(parseKeyValueConfig(cfg.headers))) {
      headersMap[k] = interpolateTemplate(v, ctx);
    }
    if (cfg.auth_type === 'bearer' && cfg.auth_token) {
      headersMap.Authorization = `Bearer ${await resolveSecret(cfg.auth_token)}`;
    } else if (cfg.auth_type === 'api_key' && cfg.auth_token) {
      headersMap[cfg.auth_header_name || 'X-API-Key'] = await resolveSecret(cfg.auth_token);
    }

    const res = await safeFetchWithRedirects(resolvedUrl, { method, headers: headersMap });
    if (!res.ok || !res.body) {
      await res.body?.cancel().catch(() => {});
      throw new Error(`HTTP download failed (${res.status} ${res.statusText}).`);
    }

    const contentLength = Number(res.headers.get('content-length') || 0);
    if (contentLength > state.maxBytes) {
      await res.body.cancel().catch(() => {});
      throw new Error(
        `File size (${(contentLength / 1048576).toFixed(1)} MB) exceeds admin limit (${(state.maxBytes / 1048576).toFixed(0)} MB).`
      );
    }

    let cachedBlob: Blob | null = null;
    let sizeBytes = contentLength;
    let magicBytes: Uint8Array = new Uint8Array(0);

    // Cache small/medium files (<= 15 MB) in RAM so Router branches share exact bytes without re-downloading
    if (contentLength > 0 && contentLength <= DIRECT_UPLOAD_THRESHOLD) {
      const dl = await readStreamBounded(res.body, Math.min(state.maxBytes, MAX_BUFFERED_RAM_BYTES));
      sizeBytes = dl.sizeBytes;
      magicBytes = dl.head;
      cachedBlob = new Blob(dl.blobParts as BlobPart[]);
    } else if (contentLength === 0) {
      const dl = await readStreamBounded(res.body, Math.min(state.maxBytes, MAX_BUFFERED_RAM_BYTES));
      sizeBytes = dl.sizeBytes;
      magicBytes = dl.head;
      cachedBlob = new Blob(dl.blobParts as BlobPart[]);
    } else {
      // > 15 MB: peek magic bytes and let downstream modules stream directly in chunks
      const peek = await peekMagicBytes(res.body);
      magicBytes = peek.head;
      await peek.cancel();
    }

    const customName = interpolateTemplate(cfg.custom_filename || '', ctx).trim();
    const detected = detectFileInfo({
      url: res.url || resolvedUrl,
      contentTypeHeader: res.headers.get('content-type'),
      contentDispositionHeader: res.headers.get('content-disposition'),
      magicBytes,
      customFileName: customName || null,
      fallbackMime: cfg.content_type || null,
    });

    if (cachedBlob) {
      cachedBlob = new Blob([cachedBlob], { type: detected.mimeType });
    }

    state.file = {
      sourceUrl: resolvedUrl,
      requestMethod: method,
      requestHeaders: headersMap,
      contentLength: contentLength || sizeBytes,
      sizeBytes,
      fileName: detected.fileName,
      extension: detected.extension,
      mimeType: detected.mimeType,
      fileType: detected.fileType,
      fileLabel: detected.fileLabel,
      cachedBlob,
    };
    state.totalBytesTransferred += sizeBytes;

    return {
      output: {
        file_name: detected.fileName,
        file_extension: detected.extension,
        file_type: detected.fileType,
        file_label: detected.fileLabel,
        mime_type: detected.mimeType,
        file_size_bytes: sizeBytes,
        file_size_mb: Number((sizeBytes / 1048576).toFixed(2)),
        source_url: resolvedUrl,
      },
    };
  }

  // HTTP REQUEST (MAKE / N8N STYLE)
  if (slug === 'http_request') {
    const rawUrl = interpolateTemplate(cfg.url || '', ctx).trim();
    if (!rawUrl) throw new Error('HTTP Request: URL is required.');
    const targetUrl = new URL(rawUrl);
    for (const [k, v] of Object.entries(parseKeyValueConfig(cfg.query_params))) {
      targetUrl.searchParams.set(k, interpolateTemplate(v, ctx));
    }

    const method = (cfg.method || 'GET').toUpperCase();
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(parseKeyValueConfig(cfg.headers))) {
      headers[k] = interpolateTemplate(v, ctx);
    }
    if (cfg.auth_type === 'bearer' && cfg.auth_secret) {
      headers.Authorization = `Bearer ${await resolveSecret(cfg.auth_secret)}`;
    } else if (cfg.auth_type === 'api_key' && cfg.auth_secret) {
      headers[cfg.auth_header_name || 'X-API-Key'] = await resolveSecret(cfg.auth_secret);
    } else if (cfg.auth_type === 'basic' && cfg.auth_secret) {
      headers.Authorization = `Basic ${btoa(await resolveSecret(cfg.auth_secret))}`;
    }

    let body: string | undefined;
    if (['POST', 'PUT', 'PATCH'].includes(method) && cfg.body) {
      const rendered = interpolateTemplate(cfg.body, ctx);
      if (cfg.body_type === 'form') {
        headers['Content-Type'] = headers['Content-Type'] || 'application/x-www-form-urlencoded';
        body = new URLSearchParams(parseKeyValueConfig(rendered)).toString();
      } else if (cfg.body_type === 'raw') {
        headers['Content-Type'] = headers['Content-Type'] || 'text/plain';
        body = rendered;
      } else {
        headers['Content-Type'] = headers['Content-Type'] || 'application/json';
        body = rendered;
      }
    }

    const res = await safeFetchWithRedirects(targetUrl.toString(), { method, headers, body });
    const text = await res.text();
    let parsedJson: unknown = null;
    try {
      parsedJson = JSON.parse(text);
    } catch {
      parsedJson = null;
    }

    if (!res.ok && cfg.fail_on_error !== 'false') {
      throw new Error(`HTTP Request failed (${res.status} ${res.statusText}): ${text.slice(0, 200)}`);
    }

    return {
      output: {
        status: res.status,
        ok: res.ok,
        json: parsedJson,
        body: text.slice(0, 3000),
      },
    };
  }

  // FLOW CONTROL: FILTER
  if (slug === 'flow_filter') {
    const passed = evaluateCondition(
      {
        field: cfg.field || '',
        operator: (cfg.operator || 'equals') as ConditionOperator,
        value: cfg.value || '',
      },
      ctx
    );
    return { output: { passed }, stopBranch: !passed };
  }

  // FLOW CONTROL: SET VARIABLE / TRANSFORM
  if (slug === 'flow_set_variable') {
    const keyName = (cfg.key_name || 'value').trim();
    let val: unknown = interpolateTemplate(cfg.value_template || '', ctx);
    const t = cfg.transform || 'none';
    if (t === 'trim') val = String(val).trim();
    else if (t === 'uppercase') val = String(val).toUpperCase();
    else if (t === 'lowercase') val = String(val).toLowerCase();
    else if (t === 'slugify')
      val = String(val).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    else if (t === 'length') val = String(val).length;
    else if (t === 'json_stringify') val = JSON.stringify(val);
    else if (t === 'json_parse') {
      try { val = JSON.parse(String(val)); } catch { /* keep string */ }
    }

    const out: Record<string, unknown> = { [keyName]: val, value: val };
    if (cfg.extra_json?.trim()) {
      try {
        const extra = JSON.parse(interpolateTemplate(cfg.extra_json, ctx)) as Record<string, unknown>;
        Object.assign(out, extra);
      } catch {
        // ignore invalid optional JSON
      }
    }
    return { output: out };
  }

  // FLOW CONTROL: AGGREGATOR
  if (slug === 'flow_aggregator') {
    const raw = resolveVariable(cfg.source_field || '', ctx);
    const arr = Array.isArray(raw) ? raw : raw !== undefined ? [raw] : [];
    const sep = (cfg.separator || '\n').replace(/\\n/g, '\n');
    const joined = arr.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(sep);
    const outKey = (cfg.output_key || 'combined_text').trim();
    return { output: { [outKey]: joined, combined_text: joined, count: arr.length } };
  }

  // FLOW CONTROL: DELAY (bounded 0-10s for Cloudflare Workers)
  if (slug === 'flow_delay') {
    const secs = Math.min(10, Math.max(0, Number(cfg.seconds || 1)));
    await new Promise((r) => setTimeout(r, secs * 1000));
    return { output: { slept_ms: Math.round(secs * 1000) } };
  }

  // FLOW CONTROL: ROUTER & SWITCH (Multi-Branch Parallel / Sequential!)
  if (slug === 'flow_router' || slug === 'flow_switch') {
    const branches = step.branches ?? [];
    if (branches.length === 0) {
      return { output: { matched_branches: 0, branch_results: [] } };
    }

    const conditional = branches.filter((b) => b.mode !== 'fallback');
    const fallbacks = branches.filter((b) => b.mode === 'fallback');

    let matched = conditional.filter((br) => {
      if (slug === 'flow_switch' && cfg.switch_field) {
        const switchVal = String(
          cfg.switch_field.includes('{{')
            ? interpolateTemplate(cfg.switch_field, ctx)
            : resolveVariable(cfg.switch_field, ctx) ?? ''
        );
        return evaluateBranch(br, { ...ctx, switch_value: switchVal });
      }
      return evaluateBranch(br, ctx);
    });
    if (matched.length === 0 && fallbacks.length > 0) {
      matched = fallbacks;
    }

    const runBranch = async (br: typeof branches[number]) => {
      const brState = cloneStateForBranch(state);
      await executeStepList(br.steps ?? [], brState, br.label);
      return { branch: br.label, bytes: brState.totalBytesTransferred, fbVideoId: brState.fbVideoId };
    };

    const branchResults: { branch: string; ok: boolean; error?: string }[] = [];
    if (cfg.execution_mode === 'sequential') {
      for (const br of matched) {
        const r = await runBranch(br);
        if (r.fbVideoId) state.fbVideoId = r.fbVideoId;
        branchResults.push({ branch: r.branch, ok: true });
      }
    } else {
      const settled = await Promise.allSettled(matched.map((br) => runBranch(br)));
      const errors: string[] = [];
      settled.forEach((res, idx) => {
        const label = matched[idx].label;
        if (res.status === 'fulfilled') {
          if (res.value.fbVideoId) state.fbVideoId = res.value.fbVideoId;
          branchResults.push({ branch: label, ok: true });
        } else {
          const msg = res.reason instanceof Error ? res.reason.message : String(res.reason);
          branchResults.push({ branch: label, ok: false, error: msg });
          errors.push(`[${label}] ${msg}`);
        }
      });
      if (errors.length > 0) {
        throw new Error(`Router branch failure: ${errors.join(' | ')}`);
      }
    }

    return {
      output: { matched_branches: matched.length, branch_results: branchResults },
    };
  }

  // FLOW CONTROL: SPLIT / ITERATOR
  if (slug === 'flow_split_iterator') {
    const rawVal = resolveVariable(cfg.array_field || '', ctx);
    let items: unknown[] = [];
    if (Array.isArray(rawVal)) {
      items = rawVal;
    } else if (typeof rawVal === 'string' && rawVal.trim()) {
      const delim = (cfg.delimiter || ',').replace(/\\n/g, '\n');
      items = rawVal.split(delim).map((s) => s.trim()).filter(Boolean);
    } else if (rawVal !== undefined && rawVal !== null) {
      items = [rawVal];
    }

    const maxItems = Math.min(25, Math.max(1, Number(cfg.max_items || 10)));
    const slice = items.slice(0, maxItems);
    const loopSteps = step.children?.length ? step.children : remainingSiblings;

    for (let i = 0; i < slice.length; i++) {
      const itemState = cloneStateForBranch(state);
      const itemVal = slice[i];
      itemState.flat = {
        ...itemState.flat,
        item: itemVal,
        item_index: i,
        total_items: slice.length,
        ...(itemVal && typeof itemVal === 'object' ? (itemVal as Record<string, unknown>) : {}),
      };
      await executeStepList(loopSteps, itemState, `${branchLabel ? branchLabel + ' / ' : ''}Item ${i + 1}`);
      if (itemState.fbVideoId) state.fbVideoId = itemState.fbVideoId;
      state.totalBytesTransferred += itemState.totalBytesTransferred;
    }

    return {
      output: { total_items: slice.length, item: slice[0] ?? null, item_index: 0 },
      consumedSiblings: !step.children?.length && remainingSiblings.length > 0,
    };
  }

  // TELEGRAM SUITE
  if (slug.startsWith('telegram_')) {
    const out = await sendTelegramAction({ slug, config: cfg, state, ctx });
    return { output: out };
  }

  // FACEBOOK VIDEO UPLOADER
  if (slug === 'facebook_video_uploader') {
    if (!state.file) {
      throw new Error('No downloaded file found. Add "HTTP Download File" before Facebook Video Uploader.');
    }
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    if (!/^[0-9]+$/.test(pageId)) throw new Error('Facebook Page ID must contain digits only.');
    const accessToken = await resolveSecret(cfg.page_access_token);
    if (!accessToken) throw new Error('Facebook Page Access Token is missing.');
    const title = interpolateTemplate(cfg.title || '', ctx).trim();
    const caption = interpolateTemplate(cfg.caption || '', ctx);

    const def = state.moduleMap.get('facebook_video_uploader');
    const endpoint = (
      def?.endpoint_template || 'https://graph-video.facebook.com/v21.0/{page_id}/videos'
    ).replace('{page_id}', encodeURIComponent(pageId));

    if (state.file.contentLength > DIRECT_UPLOAD_THRESHOLD && !state.file.cachedBlob) {
      const uploaded = await uploadResumableToFacebook(endpoint, accessToken, title, caption, state.file);
      state.fbVideoId = uploaded.videoId;
      return { output: { fb_video_id: uploaded.videoId, size_bytes: uploaded.sizeBytes } };
    }

    const blob = await getReusableBlob(state.file, state.maxBytes);
    const form = new FormData();
    form.append('access_token', accessToken);
    if (title) form.append('title', title);
    if (caption) form.append('description', caption);
    form.append('source', blob, state.file.fileName);

    const fbRes = await fetch(endpoint, { method: 'POST', body: form, signal: AbortSignal.timeout(120_000) });
    const fbJson = (await fbRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!fbRes.ok || fbJson.error) {
      throw new Error(fbJson.error?.message || `Facebook API error (${fbRes.status}).`);
    }
    state.fbVideoId = fbJson.id ?? null;
    return { output: { fb_video_id: fbJson.id ?? null, size_bytes: blob.size } };
  }

  // FACEBOOK POST / PHOTO
  if (slug === 'facebook_post_creator') {
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    const accessToken = await resolveSecret(cfg.page_access_token);
    if (!pageId || !accessToken) throw new Error('Facebook Page ID and Access Token are required.');
    const edge = cfg.post_type === 'photos' ? 'photos' : 'feed';
    const message = interpolateTemplate(cfg.message || '', ctx);
    const linkOrPhoto = interpolateTemplate(cfg.link_or_photo_url || '', ctx).trim();
    const params = new URLSearchParams({ access_token: accessToken });
    if (edge === 'photos') {
      params.set('caption', message);
      if (linkOrPhoto) params.set('url', linkOrPhoto);
    } else {
      params.set('message', message);
      if (linkOrPhoto) params.set('link', linkOrPhoto);
    }
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/${edge}`, {
      method: 'POST',
      body: params,
      signal: AbortSignal.timeout(30_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; post_id?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Facebook post failed (${res.status}).`);
    return { output: { post_id: j.post_id || j.id || null } };
  }

  // INSTAGRAM REELS / IMAGE PUBLISHER
  if (slug === 'instagram_media_publisher') {
    const igId = interpolateTemplate(cfg.ig_user_id || '', ctx).trim();
    const token = await resolveSecret(cfg.access_token);
    const mediaUrl = interpolateTemplate(cfg.media_url || '', ctx).trim();
    const caption = interpolateTemplate(cfg.caption || '', ctx);
    if (!igId || !token || !mediaUrl) throw new Error('Instagram ID, Token, and Media URL are required.');

    const createParams = new URLSearchParams({ access_token: token, caption });
    if (cfg.media_type === 'IMAGE') {
      createParams.set('image_url', mediaUrl);
    } else {
      createParams.set('media_type', 'REELS');
      createParams.set('video_url', mediaUrl);
    }
    const createRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
      method: 'POST',
      body: createParams,
      signal: AbortSignal.timeout(30_000),
    });
    const createJson = (await createRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!createRes.ok || createJson.error || !createJson.id) {
      throw new Error(createJson.error?.message || `Instagram container failed (${createRes.status}).`);
    }
    const pubParams = new URLSearchParams({ access_token: token, creation_id: createJson.id });
    const pubRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`, {
      method: 'POST',
      body: pubParams,
      signal: AbortSignal.timeout(30_000),
    });
    const pubJson = (await pubRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!pubRes.ok || pubJson.error) {
      throw new Error(pubJson.error?.message || `Instagram publish failed (${pubRes.status}).`);
    }
    return { output: { ig_media_id: pubJson.id ?? createJson.id } };
  }

  // PINTEREST PIN
  if (slug === 'pinterest_pin_creator') {
    const token = await resolveSecret(cfg.access_token);
    const boardId = interpolateTemplate(cfg.board_id || '', ctx).trim();
    const imageUrl = interpolateTemplate(cfg.image_url || '', ctx).trim();
    if (!token || !boardId || !imageUrl) throw new Error('Pinterest token, Board ID, and Image URL required.');
    const res = await fetch('https://api.pinterest.com/v5/pins', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        board_id: boardId,
        title: interpolateTemplate(cfg.title || '', ctx).slice(0, 100),
        description: interpolateTemplate(cfg.description || '', ctx).slice(0, 500),
        link: interpolateTemplate(cfg.link || '', ctx).trim() || undefined,
        media_source: { source_type: 'image_url', url: imageUrl },
      }),
      signal: AbortSignal.timeout(25_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(j.message || `Pinterest API error (${res.status}).`);
    return { output: { pin_id: j.id ?? null } };
  }

  // DISCORD WEBHOOK
  if (slug === 'discord_webhook') {
    const url = await resolveSecret(cfg.webhook_url);
    if (!url) throw new Error('Discord Webhook URL is required.');
    await assertSafeExternalUrl(url);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: interpolateTemplate(cfg.username || 'Sparkflow', ctx),
        content: interpolateTemplate(cfg.content || '', ctx).slice(0, 2000),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Discord webhook failed (${res.status}).`);
    return { output: { ok: true } };
  }

  // SLACK WEBHOOK
  if (slug === 'slack_webhook') {
    const url = await resolveSecret(cfg.webhook_url);
    if (!url) throw new Error('Slack Webhook URL is required.');
    await assertSafeExternalUrl(url);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: interpolateTemplate(cfg.text || '', ctx) }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Slack webhook failed (${res.status}).`);
    return { output: { ok: true } };
  }

  // EMAIL SEND (RESEND / BREVO / GLOBAL ADMIN)
  if (slug === 'email_send') {
    const toEmail = interpolateTemplate(cfg.to_email || '', ctx).trim();
    const subject = interpolateTemplate(cfg.subject || 'Sparkflow Notification', ctx);
    const body = interpolateTemplate(cfg.body || '', ctx);
    if (!toEmail) throw new Error('Email: recipient To Email is required.');

    let provider: 'resend' | 'brevo' = cfg.provider === 'brevo' ? 'brevo' : 'resend';
    let apiKey = await resolveSecret(cfg.api_key);
    let fromEmail = interpolateTemplate(cfg.from_email || '', ctx).trim();

    if (cfg.provider === 'system') {
      const sys = await getSystemSettings();
      if (!sys.email_provider || sys.email_provider === 'none' || !sys.email_api_key || !sys.email_from) {
        throw new Error('Admin Global Email Provider is not configured in /admin/settings.');
      }
      provider = sys.email_provider;
      apiKey = await decrypt(sys.email_api_key);
      fromEmail = sys.email_from;
    }

    if (!apiKey || !fromEmail) throw new Error('Email API Key and From Email are required.');
    await sendEmailViaRest({ provider, apiKey, fromEmail, toEmail, subject, body });
    return { output: { email_sent: true, to_email: toEmail } };
  }

  // AI OPENAI-COMPATIBLE
  if (slug === 'ai_openai_compatible') {
    const endpoint = interpolateTemplate(cfg.endpoint || 'https://api.openai.com/v1/chat/completions', ctx).trim();
    const apiKey = await resolveSecret(cfg.api_key);
    const model = interpolateTemplate(cfg.model || 'gpt-4o-mini', ctx).trim();
    const prompt = interpolateTemplate(cfg.user_prompt || '', ctx);
    if (!apiKey || !prompt) throw new Error('AI node: API Key and User Prompt are required.');
    await assertSafeExternalUrl(endpoint);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          ...(cfg.system_prompt ? [{ role: 'system', content: interpolateTemplate(cfg.system_prompt, ctx) }] : []),
          { role: 'user', content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });
    const j = (await res.json().catch(() => ({}))) as {
      choices?: { message?: { content?: string } }[];
      error?: { message?: string };
    };
    if (!res.ok || j.error) throw new Error(j.error?.message || `AI API error (${res.status}).`);
    const text = j.choices?.[0]?.message?.content ?? '';
    return { output: { text, model } };
  }

  // GOOGLE SHEETS APPS SCRIPT WEBHOOK
  if (slug === 'google_sheets_append') {
    const webappUrl = interpolateTemplate(cfg.webapp_url || '', ctx).trim();
    if (!webappUrl) throw new Error('Google Sheets Web App URL is required.');
    await assertSafeExternalUrl(webappUrl);
    const rendered = interpolateTemplate(cfg.row_json || '{}', ctx);
    const res = await fetch(webappUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: rendered,
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`Google Sheets webhook failed (${res.status}).`);
    return { output: { ok: true } };
  }

  // NOTION CREATE PAGE
  if (slug === 'notion_create_page') {
    const apiKey = await resolveSecret(cfg.api_key);
    const databaseId = interpolateTemplate(cfg.database_id || '', ctx).trim();
    const titleProp = interpolateTemplate(cfg.title_property || 'Name', ctx).trim();
    const title = interpolateTemplate(cfg.title || '', ctx);
    if (!apiKey || !databaseId) throw new Error('Notion API Key and Database ID are required.');
    const res = await fetch('https://api.notion.com/v1/pages', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        parent: { database_id: databaseId },
        properties: { [titleProp]: { title: [{ text: { content: title } }] } },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(j.message || `Notion API failed (${res.status}).`);
    return { output: { page_id: j.id ?? null } };
  }

  // DYNAMIC ADMIN / JSON-IMPORTED CUSTOM MODULE
  const customDef = state.moduleMap.get(slug);
  if (customDef?.endpoint_template) {
    let targetUrl = customDef.endpoint_template;
    const bodyData: Record<string, string> = {};
    const templateVars: Record<string, unknown> = { ...ctx };

    for (const field of customDef.config_schema ?? []) {
      const raw = cfg[field.key] ?? field.default_value ?? '';
      const value =
        field.type === 'password_encrypted' && isEncrypted(raw)
          ? await decrypt(raw)
          : interpolateTemplate(raw, ctx);
      templateVars[field.key] = value;

      if (targetUrl.includes(`{${field.key}}`)) {
        targetUrl = targetUrl.replaceAll(`{${field.key}}`, encodeURIComponent(value));
      } else {
        bodyData[field.key] = value;
      }
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (customDef.headers_template) {
      for (const [k, v] of Object.entries(customDef.headers_template)) {
        headers[k] = interpolateTemplate(v, templateVars);
      }
    }

    const safeTarget = await assertSafeExternalUrl(targetUrl);
    const method = customDef.http_method || 'POST';
    const renderedBody = customDef.body_template
      ? interpolateTemplate(customDef.body_template, templateVars)
      : JSON.stringify({ ...bodyData, payload: ctx });

    const customRes = await fetch(safeTarget.toString(), {
      method,
      headers,
      body: method === 'GET' ? undefined : renderedBody,
      signal: AbortSignal.timeout(30_000),
    });

    const text = await customRes.text();
    if (!customRes.ok) {
      throw new Error(`Module "${customDef.name}" failed (${customRes.status}): ${text.slice(0, 200)}`);
    }
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      return { output: typeof parsed === 'object' && parsed ? parsed : { value: parsed } };
    } catch {
      return { output: { response_text: text.slice(0, 1000), status: customRes.status } };
    }
  }

  return { output: { skipped: true, reason: `No handler found for module "${slug}"` } };
}

async function executeStepList(
  steps: WorkflowStep[],
  state: ExecState,
  branchLabel?: string
): Promise<void> {
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (step.disabled) {
      state.trace.push({
        step_id: step.id,
        module_slug: step.module_slug,
        label: step.label,
        branch_label: branchLabel,
        status: 'skipped',
        duration_ms: 0,
      });
      continue;
    }

    const stepStart = Date.now();
    try {
      const remaining = steps.slice(i + 1);
      const res = await executeSingleStep(step, state, branchLabel, remaining);
      state.stepsMap[step.id] = res.output;
      state.flat = { ...state.flat, ...res.output };

      state.trace.push({
        step_id: step.id,
        module_slug: step.module_slug,
        label: step.label,
        branch_label: branchLabel,
        status: 'success',
        duration_ms: Date.now() - stepStart,
        output: res.output,
      });

      if (res.stopBranch || res.consumedSiblings) break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      state.trace.push({
        step_id: step.id,
        module_slug: step.module_slug,
        label: step.label,
        branch_label: branchLabel,
        status: 'failed',
        duration_ms: Date.now() - stepStart,
        error: msg,
      });
      const wrapped = new Error(msg) as Error & { stepLabel?: string };
      wrapped.stepLabel = branchLabel ? `${branchLabel} → ${step.label}` : step.label;
      throw wrapped;
    }
  }
}

export async function executeWorkflow(params: {
  workflow: Workflow;
  payload: Record<string, unknown>;
  isDryRun?: boolean;
}): Promise<ExecutionOutcome> {
  const startedAt = Date.now();
  const [settings, moduleRows] = await Promise.all([
    getSystemSettings(),
    fsQuery<ModuleDefinition>('module_definitions', {
      where: [{ field: 'is_active', op: 'EQUAL', value: true }],
    }),
  ]);

  const state: ExecState = {
    payload: params.payload,
    stepsMap: {},
    flat: { ...params.payload },
    file: null,
    totalBytesTransferred: 0,
    fbVideoId: null,
    trace: [],
    maxBytes: (settings.max_file_size_mb ?? 100) * 1024 * 1024,
    moduleMap: new Map(moduleRows.map((m) => [m.slug, m])),
    isDryRun: Boolean(params.isDryRun),
  };

  try {
    await executeStepList(params.workflow.steps ?? [], state);
    return {
      ok: true,
      bytesTransferred: state.totalBytesTransferred,
      fbVideoId: state.fbVideoId,
      durationMs: Date.now() - startedAt,
      stepOutputs: state.stepsMap,
      trace: state.trace,
    };
  } catch (err) {
    const typed = err as Error & { stepLabel?: string };
    return {
      ok: false,
      bytesTransferred: state.totalBytesTransferred,
      fbVideoId: state.fbVideoId,
      durationMs: Date.now() - startedAt,
      failedStepLabel: typed.stepLabel || 'Execution Engine',
      errorMessage: typed.message || 'Unexpected execution failure.',
      stepOutputs: state.stepsMap,
      trace: state.trace,
    };
  }
}
```

### 10. `src/components/CustomSelect.tsx` (ADDED)
*Accessible searchable custom dropdown & multi-select (ZERO browser native `<select>` tags anywhere)*

```tsx
'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import type { SelectOption } from '@/lib/types';

export function normalizeOptions(options: (string | SelectOption)[] = []): SelectOption[] {
  return options.map((opt) =>
    typeof opt === 'string' ? { label: opt || 'Default', value: opt } : opt
  );
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = 'Select an option...',
  searchable = false,
  disabled = false,
  className = '',
  compact = false,
}: {
  value: string;
  onChange: (nextValue: string) => void;
  options: (string | SelectOption)[];
  placeholder?: string;
  searchable?: boolean;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const normalized = useMemo(() => normalizeOptions(options), [options]);
  const selected = useMemo(
    () => normalized.find((o) => o.value === value),
    [normalized, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalized;
    return normalized.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.description || '').toLowerCase().includes(q)
    );
  }, [normalized, query]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    }
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    if (searchable) {
      setTimeout(() => inputRef.current?.focus(), 20);
    }
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, searchable]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 text-left transition hover:border-indigo-400 focus:border-indigo-500 focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3 py-2 text-sm'
        } ${open ? 'border-indigo-500 ring-2 ring-indigo-500/20' : ''}`}
      >
        <span className={`truncate ${selected ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 max-h-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
          {searchable && (
            <div className="border-b border-slate-100 p-2 dark:border-slate-800">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search options..."
                  className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-7 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="max-h-52 overflow-y-auto p-1">
            {filtered.map((opt) => {
              const isSelected = opt.value === value;
              return (
                <button
                  key={`${opt.value}-${opt.label}`}
                  type="button"
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition ${
                    isSelected
                      ? 'bg-indigo-600/10 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">{opt.label}</p>
                    {opt.description && (
                      <p className="mt-0.5 text-[11px] text-slate-400 leading-tight">{opt.description}</p>
                    )}
                  </div>
                  {isSelected && <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500" />}
                </button>
              );
            })}
            {filtered.length === 0 && (
              <p className="px-3 py-4 text-center text-xs text-slate-400">No matching options.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function CustomMultiSelect({
  values,
  onChange,
  options,
  placeholder = 'Select options...',
}: {
  values: string[];
  onChange: (nextValues: string[]) => void;
  options: (string | SelectOption)[];
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const normalized = useMemo(() => normalizeOptions(options), [options]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  function toggleVal(v: string) {
    if (values.includes(v)) onChange(values.filter((x) => x !== v));
    else onChange([...values, v]);
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((x) => !x)}
        className="flex min-h-[38px] w-full flex-wrap items-center justify-between gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs dark:border-slate-700 dark:bg-slate-950"
      >
        <div className="flex flex-wrap gap-1">
          {values.length === 0 ? (
            <span className="text-slate-400">{placeholder}</span>
          ) : (
            values.map((v) => {
              const label = normalized.find((o) => o.value === v)?.label || v;
              return (
                <span
                  key={v}
                  className="inline-flex items-center gap-1 rounded bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-600 dark:text-indigo-300"
                >
                  {label}
                </span>
              );
            })
          )}
        </div>
        <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          {normalized.map((opt) => {
            const checked = values.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => toggleVal(opt.value)}
                className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <span>{opt.label}</span>
                {checked && <Check className="h-3.5 w-3.5 text-indigo-500" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
```

### 11. `src/components/ModulePickerModal.tsx` (ADDED)
*Searchable categorized module picker with compact icons*

```tsx
'use client';
import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';
import type { ModuleCategory, ModuleDefinition } from '@/lib/types';

const CATEGORY_TABS: { key: 'all' | ModuleCategory; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'trigger', label: 'Triggers' },
  { key: 'http', label: 'HTTP & Files' },
  { key: 'flow', label: 'Router & Flow' },
  { key: 'telegram', label: 'Telegram' },
  { key: 'social', label: 'Social' },
  { key: 'email', label: 'Email' },
  { key: 'ai', label: 'AI' },
  { key: 'utility', label: 'Utility' },
];

export function ModulePickerModal({
  modules,
  title = 'Select a Module',
  onlyTriggers = false,
  hideTriggers = false,
  onSelect,
  onClose,
}: {
  modules: ModuleDefinition[];
  title?: string;
  onlyTriggers?: boolean;
  hideTriggers?: boolean;
  onSelect: (mod: ModuleDefinition) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | ModuleCategory>(onlyTriggers ? 'trigger' : 'all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return modules.filter((m) => {
      if (onlyTriggers && m.category !== 'trigger') return false;
      if (hideTriggers && m.category === 'trigger') return false;
      if (category !== 'all' && m.category !== category) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.slug.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
      );
    });
  }, [modules, search, category, onlyTriggers, hideTriggers]);

  const visibleTabs = useMemo(() => {
    if (onlyTriggers) return CATEGORY_TABS.filter((t) => t.key === 'trigger');
    if (hideTriggers) return CATEGORY_TABS.filter((t) => t.key !== 'trigger');
    return CATEGORY_TABS;
  }, [onlyTriggers, hideTriggers]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-[1px]">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold">{title}</h2>
            <p className="text-xs text-slate-400">
              {onlyTriggers
                ? 'Choose how your automation should start.'
                : 'Pick the next app, flow router, or action to connect.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Categories */}
        <div className="space-y-3 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Webhook, Telegram, Router, HTTP, Facebook, Email..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {visibleTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCategory(tab.key)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  category === tab.key
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Compact Module Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid gap-2.5 sm:grid-cols-2">
            {filtered.map((mod) => {
              const Icon = getModuleIcon(mod.icon);
              return (
                <button
                  key={mod.slug}
                  type="button"
                  onClick={() => onSelect(mod)}
                  className="group flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-left transition hover:border-indigo-500 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-indigo-500/70 dark:hover:bg-indigo-950/20"
                >
                  <div
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white shadow-sm"
                    style={{ backgroundColor: mod.color || '#6366f1' }}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-slate-800 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-300">
                        {mod.name}
                      </p>
                      <span className="shrink-0 rounded bg-slate-200/70 px-1.5 py-0.5 text-[10px] font-medium capitalize text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        {mod.category}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                      {mod.description}
                    </p>
                  </div>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <p className="col-span-full py-10 text-center text-xs text-slate-400">
                No modules match &ldquo;{search}&rdquo;. Add custom modules from Admin → Module Manager (JSON Import).
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
```

### 12. `src/components/VariablePickerPopover.tsx` (ADDED)
*1-click Pick Data popover fetching outputs from previous modules*

```tsx
'use client';
import { useEffect, useRef, useState } from 'react';
import { Braces } from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';

export interface VariableGroupItem {
  token: string;
  label: string;
  preview?: string;
  type?: string;
}

export interface VariableGroup {
  stepId: string;
  title: string;
  icon: string;
  color: string;
  items: VariableGroupItem[];
}

export function VariablePickerPopover({
  groups,
  onPick,
}: {
  groups: VariableGroup[];
  onPick: (token: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  if (groups.length === 0) return null;

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Insert data from previous module"
        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium transition ${
          open
            ? 'border-indigo-500 bg-indigo-600 text-white'
            : 'border-indigo-500/30 bg-indigo-500/10 text-indigo-600 hover:bg-indigo-500/20 dark:text-indigo-300'
        }`}
      >
        <Braces className="h-3 w-3" />
        Pick Data
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-1.5 max-h-72 w-72 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          <p className="px-2 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Data from Previous Modules
          </p>
          <div className="space-y-2.5">
            {groups.map((grp) => {
              const Icon = getModuleIcon(grp.icon);
              return (
                <div key={grp.stepId} className="space-y-1">
                  <div className="flex items-center gap-1.5 px-1.5">
                    <span
                      className="flex h-4 w-4 items-center justify-center rounded text-white"
                      style={{ backgroundColor: grp.color || '#6366f1' }}
                    >
                      <Icon className="h-2.5 w-2.5" />
                    </span>
                    <span className="truncate text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      {grp.title}
                    </span>
                  </div>
                  <div className="space-y-0.5 pl-1">
                    {grp.items.map((item) => (
                      <button
                        key={`${grp.stepId}-${item.token}`}
                        type="button"
                        onClick={() => {
                          onPick(item.token);
                          setOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-mono text-[11px] font-medium text-indigo-600 dark:text-indigo-300">
                            {item.label}
                          </p>
                          {item.preview && (
                            <p className="truncate text-[10px] text-slate-400">{item.preview}</p>
                          )}
                        </div>
                        {item.type && (
                          <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[9px] uppercase text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {item.type}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
```

### 13. `src/components/WorkflowBuilder.tsx` (UPDATED)
*Blank canvas (zero default modules), required Automation Name, Webhook type dropdown, `+` node picker, Router/Split editor, Live Test runner modal, Failure Alert panel, Clone & Delete modals*

```tsx
'use client';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowUp,
  BellRing,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Files,
  GitBranch,
  Play,
  Plus,
  Radio,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';
import { flattenPayloadKeys } from '@/lib/template';
import type {
  AlertChannel,
  BranchCondition,
  ConditionOperator,
  ModuleDefinition,
  ModuleFieldSchema,
  RouterBranch,
  StepTraceEntry,
  Workflow,
  WorkflowAlertConfig,
  WorkflowStep,
} from '@/lib/types';
import { CustomMultiSelect, CustomSelect } from './CustomSelect';
import { ModulePickerModal } from './ModulePickerModal';
import { VariablePickerPopover, type VariableGroup } from './VariablePickerPopover';

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

const CONDITION_OPS: { label: string; value: ConditionOperator }[] = [
  { label: 'Equals', value: 'equals' },
  { label: 'Not Equals', value: 'not_equals' },
  { label: 'Contains', value: 'contains' },
  { label: 'Does Not Contain', value: 'not_contains' },
  { label: 'Starts With', value: 'starts_with' },
  { label: 'Ends With', value: 'ends_with' },
  { label: 'Exists (Not Empty)', value: 'exists' },
  { label: 'Is Empty', value: 'not_exists' },
  { label: 'Greater Than (>)', value: 'greater_than' },
  { label: 'Less Than (<)', value: 'less_than' },
  { label: 'Matches Regex', value: 'regex' },
];

const BRANCH_MODES: { label: string; value: RouterBranch['mode']; description?: string }[] = [
  { label: 'Always Run', value: 'always', description: 'Send every item down this route' },
  { label: 'Match ALL Rules (AND)', value: 'all', description: 'Every condition must match' },
  { label: 'Match ANY Rule (OR)', value: 'any', description: 'At least one condition matches' },
  { label: 'Fallback (If others fail)', value: 'fallback', description: 'Runs only if no other route matched' },
];

const ALERT_CHANNELS: { label: string; value: AlertChannel; description?: string }[] = [
  { label: 'Use Account Default / None', value: 'none', description: 'Follow /settings default or silent' },
  { label: 'Telegram Alert Only', value: 'telegram', description: 'Send failure message to Telegram' },
  { label: 'Email Alert Only', value: 'email', description: 'Send failure email via Resend/Brevo' },
  { label: 'Both (Telegram + Email)', value: 'both', description: 'Alert on Telegram and Email together' },
];

function createStepFromModule(mod: ModuleDefinition): WorkflowStep {
  const config: Record<string, string> = {};
  for (const field of mod.config_schema ?? []) {
    if (field.default_value !== undefined) {
      config[field.key] = field.default_value;
    }
  }
  const step: WorkflowStep = {
    id: uid('step'),
    module_slug: mod.slug,
    label: mod.name,
    config,
  };
  if (mod.slug === 'flow_router' || mod.slug === 'flow_switch') {
    step.branches = [
      { id: uid('br'), label: 'Route 1', mode: 'always', conditions: [], steps: [] },
      { id: uid('br'), label: 'Route 2', mode: 'always', conditions: [], steps: [] },
    ];
  }
  if (mod.slug === 'flow_split_iterator') {
    step.children = [];
  }
  return step;
}

type PickerTarget =
  | { kind: 'root'; insertIndex: number; onlyTriggers?: boolean }
  | { kind: 'branch'; routerPath: string; branchId: string; insertIndex: number }
  | { kind: 'children'; stepId: string; insertIndex: number };

function updateStepInTree(
  steps: WorkflowStep[],
  targetId: string,
  updater: (step: WorkflowStep) => WorkflowStep
): WorkflowStep[] {
  return steps.map((s) => {
    if (s.id === targetId) return updater(s);
    let next = s;
    if (s.branches) {
      next = {
        ...next,
        branches: s.branches.map((br) => ({
          ...br,
          steps: updateStepInTree(br.steps ?? [], targetId, updater),
        })),
      };
    }
    if (next.children) {
      next = {
        ...next,
        children: updateStepInTree(next.children, targetId, updater),
      };
    }
    return next;
  });
}

function removeStepInTree(steps: WorkflowStep[], targetId: string): WorkflowStep[] {
  return steps
    .filter((s) => s.id !== targetId)
    .map((s) => ({
      ...s,
      branches: s.branches?.map((br) => ({
        ...br,
        steps: removeStepInTree(br.steps ?? [], targetId),
      })),
      children: s.children ? removeStepInTree(s.children, targetId) : undefined,
    }));
}

function insertIntoBranch(
  steps: WorkflowStep[],
  routerId: string,
  branchId: string,
  insertIndex: number,
  newStep: WorkflowStep
): WorkflowStep[] {
  return updateStepInTree(steps, routerId, (router) => ({
    ...router,
    branches: (router.branches ?? []).map((br) => {
      if (br.id !== branchId) return br;
      const copy = [...(br.steps ?? [])];
      copy.splice(insertIndex, 0, newStep);
      return { ...br, steps: copy };
    }),
  }));
}

function insertIntoChildren(
  steps: WorkflowStep[],
  parentId: string,
  insertIndex: number,
  newStep: WorkflowStep
): WorkflowStep[] {
  return updateStepInTree(steps, parentId, (parent) => {
    const copy = [...(parent.children ?? [])];
    copy.splice(insertIndex, 0, newStep);
    return { ...parent, children: copy };
  });
}

function fieldVisible(field: ModuleFieldSchema, config: Record<string, string>): boolean {
  if (!field.show_if) return true;
  const current = config[field.show_if.key] ?? '';
  if (Array.isArray(field.show_if.equals)) {
    return field.show_if.equals.includes(current);
  }
  return current === field.show_if.equals;
}

export function WorkflowBuilder({
  modules,
  initialWorkflow,
}: {
  modules: ModuleDefinition[];
  initialWorkflow?: Workflow | null;
}) {
  const router = useRouter();
  const moduleMap = useMemo(() => new Map(modules.map((m) => [m.slug, m])), [modules]);

  // NO default modules on Create Automation! Starts completely empty.
  const [origin, setOrigin] = useState('');
  const [workflowId, setWorkflowId] = useState<string | null>(initialWorkflow?.id ?? null);
  const [webhookId, setWebhookId] = useState<string | null>(initialWorkflow?.webhook_id ?? null);
  const [name, setName] = useState(initialWorkflow?.name ?? '');
  const [isActive, setIsActive] = useState(initialWorkflow?.is_active ?? false);
  const [pausedReason, setPausedReason] = useState<string | null>(
    initialWorkflow?.paused_reason ?? null
  );
  const [steps, setSteps] = useState<WorkflowStep[]>(initialWorkflow?.steps ?? []);
  const [alertConfig, setAlertConfig] = useState<WorkflowAlertConfig>(
    initialWorkflow?.alert_config ?? {
      auto_pause_on_failure: true,
      channel: 'none',
      use_account_defaults: true,
      telegram_bot_token: '',
      telegram_chat_id: '',
      telegram_thread_id: '',
      email_to: '',
    }
  );
  const [showAlertsPanel, setShowAlertsPanel] = useState(false);

  const [listening, setListening] = useState(initialWorkflow?.is_listening_test ?? false);
  const [testPayload, setTestPayload] = useState<Record<string, unknown> | null>(
    initialWorkflow?.last_test_payload ?? null
  );
  const [stepOutputs, setStepOutputs] = useState<Record<string, Record<string, unknown>>>(
    initialWorkflow?.last_step_outputs ?? {}
  );
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});
  const [revealMap, setRevealMap] = useState<Record<string, boolean>>({});

  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'info' | 'ok' | 'err'; text: string } | null>(null);

  // Live Test Runner Modal
  const [showTestModal, setShowTestModal] = useState(false);
  const [testJsonText, setTestJsonText] = useState(
    JSON.stringify(
      initialWorkflow?.last_test_payload ?? {
        title: 'Demo Test Post',
        description: 'Sent from Sparkflow Live Tester',
        video_url: 'https://example.com/sample.mp4',
      },
      null,
      2
    )
  );
  const [testing, setTesting] = useState(false);
  const [testTrace, setTestTrace] = useState<StepTraceEntry[] | null>(null);
  const [testSummary, setTestSummary] = useState<string | null>(null);

  // Clone / Delete modals
  const [showCloneModal, setShowCloneModal] = useState(false);
  const [cloneName, setCloneName] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  // Lazy-load Firestore client listener for Webhook Test Data
  useEffect(() => {
    if (!workflowId || !listening) return;
    let active = true;
    let unsub: (() => void) | undefined;

    void (async () => {
      try {
        const [{ doc, onSnapshot }, { getFirebaseDb }] = await Promise.all([
          import('firebase/firestore'),
          import('@/lib/firebase/client'),
        ]);
        if (!active) return;

        const db = getFirebaseDb();
        unsub = onSnapshot(
          doc(db, 'workflow_test_listeners', workflowId),
          (snap) => {
            if (!active || !snap.exists()) return;
            const data = snap.data() as {
              last_test_payload?: Record<string, unknown> | null;
              is_listening_test?: boolean;
            };
            if (data.last_test_payload && data.is_listening_test === false) {
              setTestPayload(data.last_test_payload);
              setTestJsonText(JSON.stringify(data.last_test_payload, null, 2));
              setListening(false);
              setNotice({
                kind: 'ok',
                text: 'Test payload captured! Ab kisi bhi next module mein "Pick Data" dabakar fields select karein.',
              });
            }
          },
          () => {
            if (active) setNotice({ kind: 'err', text: 'Live test listener error — check Firestore Rules.' });
          }
        );
      } catch {
        if (active) setNotice({ kind: 'err', text: 'Browser Firestore listener init failed.' });
      }
    })();

    return () => {
      active = false;
      unsub?.();
    };
  }, [workflowId, listening]);

  const webhookUrl =
    webhookId && origin
      ? `${origin}/api/webhook/${webhookId}`
      : webhookId
        ? `/api/webhook/${webhookId}`
        : '';

  // Build VariablePicker groups from all previous modules (live outputs + declared output_fields)
  function getVariableGroupsBefore(targetStepId: string, rootAncestorList: WorkflowStep[] = steps): VariableGroup[] {
    const groups: VariableGroup[] = [];
    let found = false;

    const visit = (list: WorkflowStep[]) => {
      for (const s of list) {
        if (s.id === targetStepId) {
          found = true;
          return;
        }
        const def = moduleMap.get(s.module_slug);
        const liveOut = stepOutputs[s.id] || (s.module_slug === 'webhook_trigger' ? testPayload : null);
        const itemMap = new Map<string, { token: string; label: string; preview?: string; type?: string }>();

        if (liveOut) {
          for (const fk of flattenPayloadKeys(liveOut)) {
            itemMap.set(fk.path, {
              token: `{{${fk.path}}}`,
              label: fk.path,
              preview: fk.preview,
              type: fk.valueType,
            });
          }
        }
        for (const ofield of def?.output_fields ?? []) {
          if (!itemMap.has(ofield.key)) {
            itemMap.set(ofield.key, {
              token: `{{${ofield.key}}}`,
              label: ofield.key,
              preview: ofield.label,
              type: ofield.type,
            });
          }
        }

        if (itemMap.size > 0) {
          groups.push({
            stepId: s.id,
            title: s.label || def?.name || s.module_slug,
            icon: def?.icon || 'Blocks',
            color: def?.color || '#6366f1',
            items: Array.from(itemMap.values()),
          });
        }

        // Check if target is nested inside a Router branch or Split children
        if (s.branches) {
          for (const br of s.branches) {
            const insideBranch = JSON.stringify(br.steps ?? []).includes(`"${targetStepId}"`);
            if (insideBranch) {
              visit(br.steps ?? []);
              if (found) return;
            }
          }
        }
        if (s.children) {
          const insideChildren = JSON.stringify(s.children).includes(`"${targetStepId}"`);
          if (insideChildren) {
            groups.push({
              stepId: `${s.id}_item`,
              title: `${s.label} (Current Loop Item)`,
              icon: 'Layers',
              color: '#ca8a04',
              items: [
                { token: '{{item}}', label: 'item', preview: 'Current array item', type: 'any' },
                { token: '{{item_index}}', label: 'item_index', preview: '0, 1, 2...', type: 'number' },
              ],
            });
            visit(s.children);
            if (found) return;
          }
        }
      }
    };

    visit(rootAncestorList);
    return groups;
  }

  function handleSelectModule(mod: ModuleDefinition) {
    if (!pickerTarget) return;
    const newStep = createStepFromModule(mod);
    setExpandedMap((prev) => ({ ...prev, [newStep.id]: true }));

    if (pickerTarget.kind === 'root') {
      setSteps((prev) => {
        const copy = [...prev];
        copy.splice(pickerTarget.insertIndex, 0, newStep);
        return copy;
      });
    } else if (pickerTarget.kind === 'branch') {
      setSteps((prev) =>
        insertIntoBranch(prev, pickerTarget.routerPath, pickerTarget.branchId, pickerTarget.insertIndex, newStep)
      );
    } else if (pickerTarget.kind === 'children') {
      setSteps((prev) => insertIntoChildren(prev, pickerTarget.stepId, pickerTarget.insertIndex, newStep));
    }

    setPickerTarget(null);
  }

  function updateStepConfig(stepId: string, key: string, value: string) {
    setSteps((prev) =>
      updateStepInTree(prev, stepId, (s) => ({ ...s, config: { ...s.config, [key]: value } }))
    );
  }

  function moveRootStep(index: number, dir: -1 | 1) {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= steps.length) return;
    setSteps((prev) => {
      const copy = [...prev];
      [copy[index], copy[nextIdx]] = [copy[nextIdx], copy[index]];
      return copy;
    });
  }

  function addBranch(routerId: string) {
    setSteps((prev) =>
      updateStepInTree(prev, routerId, (s) => ({
        ...s,
        branches: [
          ...(s.branches ?? []),
          {
            id: uid('br'),
            label: `Route ${(s.branches?.length ?? 0) + 1}`,
            mode: 'all',
            conditions: [{ field: '{{file_type}}', operator: 'equals', value: 'video' }],
            steps: [],
          },
        ],
      }))
    );
  }

  function updateBranch(routerId: string, branchId: string, patch: Partial<RouterBranch>) {
    setSteps((prev) =>
      updateStepInTree(prev, routerId, (s) => ({
        ...s,
        branches: (s.branches ?? []).map((b) => (b.id === branchId ? { ...b, ...patch } : b)),
      }))
    );
  }

  function deleteBranch(routerId: string, branchId: string) {
    setSteps((prev) =>
      updateStepInTree(prev, routerId, (s) => ({
        ...s,
        branches: (s.branches ?? []).filter((b) => b.id !== branchId),
      }))
    );
  }

  async function saveWorkflow(opts?: {
    enableListening?: boolean;
    overrideActive?: boolean;
    silentRedirect?: boolean;
  }): Promise<Workflow | null> {
    if (!name.trim()) {
      setNotice({ kind: 'err', text: 'Pehle upar Automation Name likhein.' });
      return null;
    }

    setSaving(true);
    setNotice(null);
    const body = {
      name: name.trim(),
      is_active: opts?.overrideActive ?? isActive,
      steps,
      alert_config: alertConfig,
      ...(typeof opts?.enableListening === 'boolean' ? { is_listening_test: opts.enableListening } : {}),
    };

    const res = workflowId
      ? await fetch(`/api/workflows/${workflowId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      : await fetch('/api/workflows', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

    const data = (await res.json().catch(() => ({}))) as Workflow & { error?: string };
    setSaving(false);

    if (!res.ok) {
      setNotice({ kind: 'err', text: data.error || 'Could not save automation.' });
      return null;
    }

    setWorkflowId(data.id);
    setWebhookId(data.webhook_id);
    setIsActive(data.is_active);
    if (data.is_active) setPausedReason(null);
    setSteps(data.steps ?? steps);
    if (data.alert_config) setAlertConfig(data.alert_config);
    setNotice({
      kind: opts?.enableListening ? 'info' : 'ok',
      text: opts?.enableListening
        ? 'Listening for incoming test data on your Webhook URL…'
        : 'Automation saved & secrets encrypted!',
    });

    if (!initialWorkflow && !opts?.silentRedirect && data.id) {
      router.replace(`/workflows/${data.id}`);
    }
    return data;
  }

  async function handleListenTest() {
    setListening(true);
    const saved = await saveWorkflow({ enableListening: true, silentRedirect: true });
    if (!saved) setListening(false);
  }

  async function runLiveTest() {
    const saved = await saveWorkflow({ silentRedirect: true });
    if (!saved) return;
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(testJsonText || '{}') as Record<string, unknown>;
    } catch {
      setTestSummary('Invalid JSON syntax in Test Payload box.');
      return;
    }

    setTesting(true);
    setTestTrace(null);
    setTestSummary(null);
    const res = await fetch(`/api/workflows/${saved.id}/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      errorMessage?: string;
      failedStepLabel?: string;
      durationMs?: number;
      stepOutputs?: Record<string, Record<string, unknown>>;
      trace?: StepTraceEntry[];
    };
    setTesting(false);
    setTestTrace(data.trace ?? []);
    if (data.stepOutputs) setStepOutputs(data.stepOutputs);
    setTestSummary(
      res.ok
        ? `Live Test Passed (${data.durationMs ?? 0} ms)! Real module outputs are now loaded into "Pick Data".`
        : `Failed at ${data.failedStepLabel || 'module'}: ${data.errorMessage || 'Error'}`
    );
  }

  async function handleClone() {
    if (!workflowId) return;
    const res = await fetch(`/api/workflows/${workflowId}/clone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cloneName.trim() || `${name} (Copy)` }),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
    if (res.ok && data.id) {
      setShowCloneModal(false);
      router.push(`/workflows/${data.id}`);
    } else {
      setNotice({ kind: 'err', text: data.error || 'Clone failed.' });
    }
  }

  async function handleDelete() {
    if (!workflowId) return;
    await fetch(`/api/workflows/${workflowId}`, { method: 'DELETE' });
    router.push('/workflows');
  }

  function renderField(step: WorkflowStep, field: ModuleFieldSchema, varGroups: VariableGroup[]) {
    const val = step.config?.[field.key] ?? '';
    const revealKey = `${step.id}-${field.key}`;
    const revealed = Boolean(revealMap[revealKey]);
    const supportsDataPick = ['text', 'textarea', 'url', 'variable_mapper', 'key_value', 'json', 'number'].includes(field.type);

    return (
      <div key={field.key} className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
            {field.label} {field.required && <span className="text-rose-500">*</span>}
          </label>
          {supportsDataPick && varGroups.length > 0 && (
            <VariablePickerPopover
              groups={varGroups}
              onPick={(token) =>
                updateStepConfig(
                  step.id,
                  field.key,
                  field.type === 'variable_mapper' && !val.includes('{{') && val.length === 0
                    ? token
                    : `${val}${token}`
                )
              }
            />
          )}
        </div>

        {field.type === 'select' ? (
          <CustomSelect
            value={val}
            onChange={(v) => updateStepConfig(step.id, field.key, v)}
            options={field.options ?? []}
            placeholder={field.placeholder || 'Choose an option...'}
            searchable={(field.options?.length ?? 0) > 5}
            compact
          />
        ) : field.type === 'multi_select' ? (
          <CustomMultiSelect
            values={(() => {
              try { return val ? (JSON.parse(val) as string[]) : []; } catch { return []; }
            })()}
            onChange={(arr) => updateStepConfig(step.id, field.key, JSON.stringify(arr))}
            options={field.options ?? []}
            placeholder={field.placeholder || 'Choose options...'}
          />
        ) : field.type === 'toggle' ? (
          <button
            type="button"
            onClick={() => updateStepConfig(step.id, field.key, val === 'true' ? 'false' : 'true')}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
          >
            <span
              className={`h-4 w-7 rounded-full p-0.5 transition ${
                val === 'true' ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                  val === 'true' ? 'translate-x-3' : 'translate-x-0'
                }`}
              />
            </span>
            <span>{val === 'true' ? 'Enabled' : 'Disabled'}</span>
          </button>
        ) : field.type === 'password_encrypted' ? (
          <div className="relative">
            <input
              type={revealed ? 'text' : 'password'}
              value={val}
              onChange={(e) => updateStepConfig(step.id, field.key, e.target.value)}
              placeholder={field.placeholder}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-9 py-1.5 text-xs font-mono outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="button"
              onClick={() => setRevealMap((r) => ({ ...r, [revealKey]: !r[revealKey] }))}
              className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
            >
              {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        ) : field.type === 'textarea' || field.type === 'json' || field.type === 'key_value' ? (
          <textarea
            rows={field.type === 'json' ? 3 : 2}
            value={val}
            onChange={(e) => updateStepConfig(step.id, field.key, e.target.value)}
            placeholder={field.placeholder}
            className={`w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 ${
              field.type === 'json' || field.type === 'key_value' ? 'font-mono' : ''
            }`}
          />
        ) : (
          <input
            type={field.type === 'number' ? 'number' : 'text'}
            value={val}
            onChange={(e) => updateStepConfig(step.id, field.key, e.target.value)}
            placeholder={field.placeholder}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
          />
        )}

        {field.description && <p className="text-[10px] text-slate-400">{field.description}</p>}
      </div>
    );
  }

  function renderStepNode(
    step: WorkflowStep,
    index: number,
    siblings: WorkflowStep[],
    contextOpts: { isRoot: boolean; branchInfo?: { routerId: string; branchId: string }; parentSplitId?: string }
  ) {
    const def = moduleMap.get(step.module_slug);
    const Icon = getModuleIcon(def?.icon);
    const isExpanded = expandedMap[step.id] ?? true;
    const isTrigger = def?.category === 'trigger';
    const isRouter = step.module_slug === 'flow_router' || step.module_slug === 'flow_switch';
    const isSplit = step.module_slug === 'flow_split_iterator';
    const varGroups = getVariableGroupsBefore(step.id);

    return (
      <div key={step.id} className="w-full">
        <div
          className={`rounded-xl border bg-white shadow-sm transition dark:bg-slate-900 ${
            step.disabled
              ? 'border-dashed border-slate-300 opacity-60 dark:border-slate-700'
              : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          {/* Compact Card Header */}
          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
            <button
              type="button"
              onClick={() => setExpandedMap((prev) => ({ ...prev, [step.id]: !isExpanded }))}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
            >
              <div
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white shadow-sm"
                style={{ backgroundColor: def?.color || '#6366f1' }}
              >
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Step {index + 1} · {def?.category || 'module'}
                </p>
                <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                  {step.config?.webhook_name || step.config?.trigger_name || def?.name || step.label}
                </p>
              </div>
              {isExpanded ? (
                <ChevronDown className="ml-1 h-3.5 w-3.5 shrink-0 text-slate-400" />
              ) : (
                <ChevronRight className="ml-1 h-3.5 w-3.5 shrink-0 text-slate-400" />
              )}
            </button>

            <div className="flex items-center gap-0.5">
              {contextOpts.isRoot && !isTrigger && index > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => moveRootStep(index, -1)}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
                    title="Move Up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveRootStep(index, 1)}
                    disabled={index === siblings.length - 1}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                    title="Move Down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() =>
                  setSteps((prev) => removeStepInTree(prev, step.id))
                }
                className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                title="Remove Module"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Module Body & Dynamic Value Boxes */}
          {isExpanded && (
            <div className="space-y-3 border-t border-slate-100 p-3.5 dark:border-slate-800">
              {(def?.config_schema ?? [])
                .filter((field) => fieldVisible(field, step.config ?? {}))
                .map((field) => renderField(step, field, varGroups))}

              {/* Webhook Endpoint Box (Live Continuous Listener + Test Capture) */}
              {(step.module_slug === 'webhook_trigger' || step.module_slug === 'schedule_trigger') && (
                <div className="space-y-2.5 rounded-lg border border-dashed border-indigo-400/50 bg-indigo-50/50 p-3 dark:bg-indigo-950/20">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      Unique Webhook Endpoint URL
                    </span>
                    <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-medium text-indigo-600 dark:text-indigo-300">
                      {isActive ? 'Live Listening' : 'Save & Activate to Listen'}
                    </span>
                  </div>

                  {webhookUrl ? (
                    <div className="flex gap-1.5">
                      <input
                        readOnly
                        value={webhookUrl}
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-mono dark:border-slate-700 dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(webhookUrl);
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1500);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white dark:bg-slate-100 dark:text-slate-900"
                      >
                        {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">
                      <b>Listen for Test Data</b> ya <b>Save</b> dabate hi unique Webhook URL generate ho jayega.
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleListenTest()}
                    disabled={saving}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                      listening
                        ? 'bg-amber-500 text-white animate-pulse'
                        : 'bg-indigo-600 text-white hover:bg-indigo-700'
                    }`}
                  >
                    <Radio className="h-3 w-3" />
                    {listening ? 'Waiting for incoming POST/GET…' : 'Listen for Test Data'}
                  </button>

                  {testPayload && (
                    <pre className="max-h-32 overflow-auto rounded-lg bg-slate-950 p-2.5 text-[10px] text-emerald-300">
                      {JSON.stringify(testPayload, null, 2)}
                    </pre>
                  )}
                </div>
              )}

              {/* ROUTER / SWITCH MULTI-BRANCH EDITOR */}
              {isRouter && (
                <div className="space-y-3 rounded-xl border border-amber-400/40 bg-amber-50/40 p-3 dark:bg-amber-950/10">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                      <GitBranch className="h-3.5 w-3.5" />
                      Branches ({step.branches?.length ?? 0})
                    </span>
                    <button
                      type="button"
                      onClick={() => addBranch(step.id)}
                      className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-600"
                    >
                      <Plus className="h-3 w-3" />
                      Add Route
                    </button>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    {(step.branches ?? []).map((br) => (
                      <div
                        key={br.id}
                        className="space-y-2.5 rounded-lg border border-amber-300/60 bg-white p-3 dark:border-amber-800/50 dark:bg-slate-950/80"
                      >
                        <div className="flex items-center gap-1.5">
                          <input
                            value={br.label}
                            onChange={(e) => updateBranch(step.id, br.id, { label: e.target.value })}
                            className="flex-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => deleteBranch(step.id, br.id)}
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <CustomSelect
                          compact
                          value={br.mode}
                          onChange={(m) => {
                            const mode = m as RouterBranch['mode'];
                            updateBranch(step.id, br.id, {
                              mode,
                              conditions:
                                (mode === 'all' || mode === 'any') && br.conditions.length === 0
                                  ? [{ field: '{{file_type}}', operator: 'equals', value: 'video' }]
                                  : br.conditions,
                            });
                          }}
                          options={BRANCH_MODES}
                        />

                        {(br.mode === 'all' || br.mode === 'any') && (
                          <div className="space-y-1.5">
                            {br.conditions.map((cond: BranchCondition, cIdx: number) => (
                              <div key={cIdx} className="space-y-1 rounded border border-slate-200 p-2 dark:border-slate-800">
                                <div className="flex items-center justify-between gap-1">
                                  <input
                                    value={cond.field}
                                    onChange={(e) => {
                                      const next = [...br.conditions];
                                      next[cIdx] = { ...cond, field: e.target.value };
                                      updateBranch(step.id, br.id, { conditions: next });
                                    }}
                                    placeholder="{{file_type}}"
                                    className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-mono dark:border-slate-700 dark:bg-slate-900"
                                  />
                                  <VariablePickerPopover
                                    groups={varGroups}
                                    onPick={(tok) => {
                                      const next = [...br.conditions];
                                      next[cIdx] = { ...cond, field: tok };
                                      updateBranch(step.id, br.id, { conditions: next });
                                    }}
                                  />
                                </div>
                                <div className="flex gap-1">
                                  <CustomSelect
                                    compact
                                    className="flex-1"
                                    value={cond.operator}
                                    onChange={(op) => {
                                      const next = [...br.conditions];
                                      next[cIdx] = { ...cond, operator: op as ConditionOperator };
                                      updateBranch(step.id, br.id, { conditions: next });
                                    }}
                                    options={CONDITION_OPS}
                                  />
                                  {cond.operator !== 'exists' && cond.operator !== 'not_exists' && (
                                    <input
                                      value={cond.value}
                                      onChange={(e) => {
                                        const next = [...br.conditions];
                                        next[cIdx] = { ...cond, value: e.target.value };
                                        updateBranch(step.id, br.id, { conditions: next });
                                      }}
                                      placeholder="value"
                                      className="w-24 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900"
                                    />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateBranch(step.id, br.id, {
                                        conditions: br.conditions.filter((_, i) => i !== cIdx),
                                      })
                                    }
                                    className="px-1 text-rose-500"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </div>
                              </div>
                            ))}
                            <button
                              type="button"
                              onClick={() =>
                                updateBranch(step.id, br.id, {
                                  conditions: [
                                    ...br.conditions,
                                    { field: '{{file_extension}}', operator: 'equals', value: '.mp4' },
                                  ],
                                })
                              }
                              className="text-[10px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                            >
                              + Add Filter Condition
                            </button>
                          </div>
                        )}

                        {/* Steps inside this Router branch */}
                        <div className="space-y-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                          {(br.steps ?? []).map((bStep, bIdx) =>
                            renderStepNode(bStep, bIdx, br.steps, {
                              isRoot: false,
                              branchInfo: { routerId: step.id, branchId: br.id },
                            })
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setPickerTarget({
                                kind: 'branch',
                                routerPath: step.id,
                                branchId: br.id,
                                insertIndex: br.steps?.length ?? 0,
                              })
                            }
                            className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-amber-400/70 py-1.5 text-[11px] font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950/30"
                          >
                            <Plus className="h-3 w-3" />
                            Add Module to {br.label}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SPLIT / ITERATOR CHILD STEPS */}
              {isSplit && (
                <div className="space-y-2 rounded-xl border border-yellow-400/40 bg-yellow-50/40 p-3 dark:bg-yellow-950/10">
                  <p className="text-[11px] font-semibold text-yellow-700 dark:text-yellow-300">
                    Loop Steps (runs for every item — use {'{{item}}'} inside)
                  </p>
                  {(step.children ?? []).map((cStep, cIdx) =>
                    renderStepNode(cStep, cIdx, step.children ?? [], {
                      isRoot: false,
                      parentSplitId: step.id,
                    })
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setPickerTarget({
                        kind: 'children',
                        stepId: step.id,
                        insertIndex: step.children?.length ?? 0,
                      })
                    }
                    className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-yellow-500/60 py-1.5 text-[11px] font-medium text-yellow-700 hover:bg-yellow-50 dark:text-yellow-300"
                  >
                    <Plus className="h-3 w-3" />
                    Add Step Inside Loop
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-12">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Automation Name *
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Video Auto-Post (FB + Telegram)"
            className="w-full bg-transparent text-base font-bold outline-none placeholder:text-slate-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsActive((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
              isActive
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                : 'bg-slate-500/15 text-slate-500'
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            {isActive ? 'Live' : 'Paused'}
          </button>

          <button
            type="button"
            onClick={() => setShowAlertsPanel((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              showAlertsPanel || alertConfig.channel !== 'none'
                ? 'border-amber-500/50 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300'
            }`}
          >
            <BellRing className="h-3.5 w-3.5" />
            Alerts
          </button>

          <button
            type="button"
            disabled={steps.length === 0}
            onClick={() => setShowTestModal(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-500/20 disabled:opacity-40 dark:text-indigo-300"
          >
            <Play className="h-3.5 w-3.5" />
            Live Test
          </button>

          {workflowId && (
            <>
              <button
                type="button"
                title="Clone Automation"
                onClick={() => { setCloneName(`${name} (Copy)`); setShowCloneModal(true); }}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Files className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                title="Delete Automation"
                onClick={() => setShowDeleteModal(true)}
                className="rounded-lg border border-rose-200 p-1.5 text-rose-500 hover:bg-rose-50 dark:border-rose-900/50 dark:hover:bg-rose-950/30"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => void saveWorkflow()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      {pausedReason && !isActive && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-700 dark:text-amber-300">
          <b>Paused:</b> {pausedReason}
        </div>
      )}

      {notice && (
        <div
          className={`rounded-lg border px-3.5 py-2 text-xs ${
            notice.kind === 'err'
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300'
              : notice.kind === 'ok'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Failure Handling & Alert Settings Panel */}
      {showAlertsPanel && (
        <div className="space-y-3 rounded-xl border border-amber-400/40 bg-white p-4 dark:border-amber-800/50 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Failure Protection &amp; Alert System
            </h3>
            <button type="button" onClick={() => setShowAlertsPanel(false)} className="text-slate-400">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium">Alert Notification Channel</label>
              <CustomSelect
                compact
                value={alertConfig.channel}
                onChange={(v) => setAlertConfig((c) => ({ ...c, channel: v as AlertChannel }))}
                options={ALERT_CHANNELS}
              />
            </div>

            <div className="flex flex-col justify-center gap-2 pt-3">
              <button
                type="button"
                onClick={() =>
                  setAlertConfig((c) => ({ ...c, auto_pause_on_failure: !c.auto_pause_on_failure }))
                }
                className="flex items-center gap-2 text-xs"
              >
                <span
                  className={`h-4 w-7 rounded-full p-0.5 transition ${
                    alertConfig.auto_pause_on_failure ? 'bg-rose-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                      alertConfig.auto_pause_on_failure ? 'translate-x-3' : 'translate-x-0'
                    }`}
                  />
                </span>
                <span>Auto-Pause automation immediately on failure</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setAlertConfig((c) => ({ ...c, use_account_defaults: !c.use_account_defaults }))
                }
                className="flex items-center gap-2 text-xs text-slate-500"
              >
                <span
                  className={`h-4 w-7 rounded-full p-0.5 transition ${
                    alertConfig.use_account_defaults ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`block h-3 w-3 rounded-full bg-white transition-transform ${
                      alertConfig.use_account_defaults ? 'translate-x-3' : 'translate-x-0'
                    }`}
                  />
                </span>
                <span>Use Telegram/Email defaults from Settings</span>
              </button>
            </div>
          </div>

          {(alertConfig.channel === 'telegram' || alertConfig.channel === 'both') && !alertConfig.use_account_defaults && (
            <div className="grid gap-2.5 sm:grid-cols-3 border-t border-slate-100 pt-3 dark:border-slate-800">
              <input
                type="password"
                value={alertConfig.telegram_bot_token ?? ''}
                onChange={(e) => setAlertConfig((c) => ({ ...c, telegram_bot_token: e.target.value }))}
                placeholder="Telegram Bot Token (Encrypted)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                value={alertConfig.telegram_chat_id ?? ''}
                onChange={(e) => setAlertConfig((c) => ({ ...c, telegram_chat_id: e.target.value }))}
                placeholder="Chat ID (e.g. -100...)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                value={alertConfig.telegram_thread_id ?? ''}
                onChange={(e) => setAlertConfig((c) => ({ ...c, telegram_thread_id: e.target.value }))}
                placeholder="Topic / Thread ID (optional)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          )}

          {(alertConfig.channel === 'email' || alertConfig.channel === 'both') && !alertConfig.use_account_defaults && (
            <input
              type="email"
              value={alertConfig.email_to ?? ''}
              onChange={(e) => setAlertConfig((c) => ({ ...c, email_to: e.target.value }))}
              placeholder="Alert recipient email address"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          )}
        </div>
      )}

      {/* BLANK CANVAS STATE (Zero default modules!) */}
      {steps.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white/70 px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={() => setPickerTarget({ kind: 'root', insertIndex: 0 })}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition hover:scale-105 hover:bg-indigo-700"
            title="Select First Module"
          >
            <Plus className="h-6 w-6" />
          </button>
          <h2 className="mt-4 text-sm font-bold">Start Building Your Automation</h2>
          <p className="mt-1 max-w-sm text-xs text-slate-500">
            Koi default module pre-added nahi hai. Upar apna <b>Automation Name</b> likhein aur <b>+</b> click karke pehla module (Webhook, Schedule, HTTP, Telegram, Router, etc.) select karein.
          </p>
          <button
            type="button"
            onClick={() => setPickerTarget({ kind: 'root', insertIndex: 0 })}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Select First Module
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          {steps.map((step, idx) => (
            <div key={step.id} className="w-full flex flex-col items-center">
              {idx > 0 && (
                <div className="flex flex-col items-center py-1">
                  <div className="h-3 w-0.5 bg-slate-300 dark:bg-slate-700" />
                  <button
                    type="button"
                    onClick={() => setPickerTarget({ kind: 'root', insertIndex: idx })}
                    title="Insert module here"
                    className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-300 bg-white text-slate-400 transition hover:border-indigo-500 hover:bg-indigo-600 hover:text-white dark:border-slate-700 dark:bg-slate-900"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                  <div className="h-3 w-0.5 bg-slate-300 dark:bg-slate-700" />
                </div>
              )}

              {renderStepNode(step, idx, steps, { isRoot: true })}
            </div>
          ))}

          {/* Bottom Add Icon Button */}
          <div className="flex flex-col items-center pt-1">
            <div className="h-5 w-0.5 bg-slate-300 dark:bg-slate-700" />
            <button
              type="button"
              onClick={() => setPickerTarget({ kind: 'root', insertIndex: steps.length })}
              className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-indigo-400 bg-white px-4 py-2 text-xs font-semibold text-indigo-600 shadow-sm transition hover:bg-indigo-600 hover:text-white dark:bg-slate-900 dark:text-indigo-300"
            >
              <Plus className="h-4 w-4" />
              Add Next Module
            </button>
          </div>
        </div>
      )}

      {/* Module Picker Modal */}
      {pickerTarget && (
        <ModulePickerModal
          modules={modules}
          title={
            pickerTarget.kind === 'root' && pickerTarget.insertIndex === 0
              ? 'Select First Module'
              : 'Add Module to Automation'
          }
          hideTriggers={pickerTarget.kind !== 'root' || pickerTarget.insertIndex > 0}
          onSelect={handleSelectModule}
          onClose={() => setPickerTarget(null)}
        />
      )}

      {/* Live Test Runner Modal */}
      {showTestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Run Live Test (All Connected Modules)</h3>
              <button type="button" onClick={() => setShowTestModal(false)}><X className="h-4 w-4" /></button>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-500">Test Input JSON Payload</label>
              <textarea
                rows={6}
                value={testJsonText}
                onChange={(e) => setTestJsonText(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-slate-950 p-3 font-mono text-xs text-emerald-300 dark:border-slate-700"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowTestModal(false)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">
                Close
              </button>
              <button
                type="button"
                disabled={testing}
                onClick={() => void runLiveTest()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {testing ? 'Running…' : 'Save & Run Test'}
              </button>
            </div>

            {testSummary && (
              <div className={`rounded-lg border p-2.5 text-xs ${testSummary.startsWith('Live Test Passed') ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' : 'border-rose-500/40 bg-rose-500/10 text-rose-500'}`}>
                {testSummary}
              </div>
            )}

            {testTrace && (
              <div className="space-y-2">
                {testTrace.map((t, i) => (
                  <div key={`${t.step_id}-${i}`} className="rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">
                        {t.branch_label ? `${t.branch_label} → ` : ''}{t.label}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${t.status === 'success' ? 'bg-emerald-500/15 text-emerald-500' : t.status === 'failed' ? 'bg-rose-500/15 text-rose-500' : 'bg-slate-500/15 text-slate-400'}`}>
                        {t.status} · {t.duration_ms}ms
                      </span>
                    </div>
                    {t.error && <p className="mt-1 text-rose-500">{t.error}</p>}
                    {t.output && (
                      <pre className="mt-1.5 max-h-28 overflow-auto rounded bg-slate-950 p-2 text-[10px] text-sky-300">
                        {JSON.stringify(t.output, null, 2)}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Clone Modal */}
      {showCloneModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Clone Automation</h3>
            <p className="text-xs text-slate-500">Same module chain &amp; Router branches copy honge (status Paused + naya Webhook URL).</p>
            <input
              value={cloneName}
              onChange={(e) => setCloneName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowCloneModal(false)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button onClick={() => void handleClone()} className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white">Clone</button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-rose-500">Delete Automation?</h3>
            <p className="text-xs text-slate-500"><b>{name}</b> permanently delete ho jayega.</p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowDeleteModal(false)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button onClick={() => void handleDelete()} className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

### 14. `src/components/WorkflowsClient.tsx` (UPDATED)
*CustomSelect status filter, 1-click Clone modal, Delete confirm modal, Auto-paused reason badge*

```tsx
'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Search, Copy, Check, Trash2, Edit3, Files, AlertTriangle } from 'lucide-react';
import { CustomSelect } from './CustomSelect';
import type { Workflow } from '@/lib/types';

export function WorkflowsClient() {
  const router = useRouter();
  const [items, setItems] = useState<Workflow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [cloneTarget, setCloneTarget] = useState<Workflow | null>(null);
  const [cloneName, setCloneName] = useState('');
  const [cloning, setCloning] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Workflow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams({ q, status, page: String(page), limit: '12' });
    const res = await fetch(`/api/workflows?${params}`);
    const data = (await res.json().catch(() => ({}))) as { items?: Workflow[]; total?: number };
    setItems(data.items ?? []);
    setTotal(data.total ?? 0);
    setLoading(false);
  }, [q, status, page]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 200);
    return () => clearTimeout(t);
  }, [load]);

  async function toggleActive(wf: Workflow) {
    const next = !wf.is_active;
    setItems((prev) => prev.map((w) => (w.id === wf.id ? { ...w, is_active: next, paused_reason: next ? null : w.paused_reason } : w)));
    await fetch(`/api/workflows/${wf.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: next }),
    });
  }

  async function confirmClone() {
    if (!cloneTarget) return;
    setCloning(true);
    const res = await fetch(`/api/workflows/${cloneTarget.id}/clone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cloneName.trim() || `${cloneTarget.name} (Copy)` }),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
    setCloning(false);
    if (res.ok && data.id) {
      setCloneTarget(null);
      router.push(`/workflows/${data.id}`);
    } else {
      alert(data.error || 'Clone failed.');
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    await fetch(`/api/workflows/${deleteTarget.id}`, { method: 'DELETE' });
    setDeleteTarget(null);
    void load();
  }

  const totalPages = Math.max(1, Math.ceil(total / 12));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">My Automations ({total})</h1>
          <p className="text-xs text-slate-500">Create unlimited automations, clone templates in 1 click, or manage status.</p>
        </div>
        <Link
          href="/workflows/new"
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700"
        >
          <Plus className="h-3.5 w-3.5" />
          Create Automation
        </Link>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            value={q}
            onChange={(e) => { setPage(1); setQ(e.target.value); }}
            placeholder="Search automations…"
            className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <CustomSelect
          className="w-40"
          compact
          value={status}
          onChange={(v) => { setPage(1); setStatus(v); }}
          options={[
            { label: 'All Status', value: 'all' },
            { label: 'Active Only', value: 'active' },
            { label: 'Paused Only', value: 'paused' },
          ]}
        />
      </div>

      {loading ? (
        <p className="text-xs text-slate-500">Loading automations…</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {items.map((wf) => (
            <div key={wf.id} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-2">
                <Link href={`/workflows/${wf.id}`} className="truncate text-sm font-semibold hover:text-indigo-500">
                  {wf.name}
                </Link>
                <button
                  onClick={() => void toggleActive(wf)}
                  aria-label="Toggle automation"
                  className={`relative h-5 w-9 shrink-0 rounded-full transition ${
                    wf.is_active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span className={`block h-3.5 w-3.5 rounded-full bg-white transition-transform ${wf.is_active ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className={`rounded-full px-2 py-0.5 font-medium ${wf.is_active ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'}`}>
                  {wf.is_active ? 'Live' : 'Paused'}
                </span>
                <span className="text-slate-400">{wf.steps?.length || 0} modules</span>
                <span className="text-slate-400">{wf.success_runs} ok / {wf.failed_runs} fail</span>
              </div>
              {wf.paused_reason && !wf.is_active && (
                <p className="mt-2 flex items-center gap-1 truncate rounded bg-amber-500/10 px-2 py-1 text-[10px] text-amber-600 dark:text-amber-300">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span className="truncate">{wf.paused_reason}</span>
                </p>
              )}
              <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5 dark:border-slate-800">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`${window.location.origin}/api/webhook/${wf.webhook_id}`);
                    setCopiedId(wf.id);
                    setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-indigo-500"
                >
                  {copiedId === wf.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                  {copiedId === wf.id ? 'Copied' : 'Copy URL'}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    title="Clone / Duplicate"
                    onClick={() => { setCloneTarget(wf); setCloneName(`${wf.name} (Copy)`); }}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-indigo-500 dark:hover:bg-slate-800"
                  >
                    <Files className="h-3.5 w-3.5" />
                  </button>
                  <Link href={`/workflows/${wf.id}`} title="Edit" className="rounded p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <Edit3 className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    title="Delete"
                    onClick={() => setDeleteTarget(wf)}
                    className="rounded p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {items.length === 0 && (
            <p className="col-span-full py-8 text-center text-xs text-slate-500">
              No automations found. Click Create Automation to build one from scratch.
            </p>
          )}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-2">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="rounded-lg border px-3 py-1 text-xs disabled:opacity-40 dark:border-slate-700">
            Prev
          </button>
          <span className="text-xs text-slate-500">Page {page} / {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-lg border px-3 py-1 text-xs disabled:opacity-40 dark:border-slate-700">
            Next
          </button>
        </div>
      )}

      {/* Clone Modal */}
      {cloneTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Clone Automation</h3>
            <p className="text-xs text-slate-500">
              Same module logic, Router branches &amp; tokens copy honge — naya unique webhook URL milega aur status <b>Paused</b> rahega taaki aap data replace karke live kar sakein.
            </p>
            <input
              autoFocus
              value={cloneName}
              onChange={(e) => setCloneName(e.target.value)}
              placeholder="New automation name"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setCloneTarget(null)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">
                Cancel
              </button>
              <button disabled={cloning} onClick={() => void confirmClone()} className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
                {cloning ? 'Cloning…' : 'Create Clone'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold text-rose-500">Delete Automation?</h3>
            <p className="text-xs text-slate-500">
              <b>{deleteTarget.name}</b> aur uska webhook URL permanently delete ho jayega.
            </p>
            <div className="flex justify-end gap-2">
              <button onClick={() => setDeleteTarget(null)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">
                Cancel
              </button>
              <button onClick={() => void confirmDelete()} className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-rose-700">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

### 15. `src/components/AdminModulesClient.tsx` (UPDATED)
*Visual CRUD + JSON Code Runner (`Create via JSON`), Export JSON, CustomSelect dropdowns & value boxes builder*

```tsx
'use client';
import { useState } from 'react';
import { Plus, Edit3, Trash2, Save, X, Code, Download } from 'lucide-react';
import { getModuleIcon, ICON_NAMES } from '@/lib/icons';
import type { FieldType, ModuleCategory, ModuleDefinition, ModuleFieldSchema } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

const EXAMPLE_JSON = JSON.stringify(
  {
    slug: 'telegram_custom_notify',
    name: 'Telegram Custom Alert',
    description: 'Send formatted message using custom JSON-created module.',
    category: 'telegram',
    icon: 'Bell',
    color: '#0088cc',
    endpoint_template: 'https://api.telegram.org/bot{bot_token}/sendMessage',
    http_method: 'POST',
    body_template: '{"chat_id":"{{chat_id}}","text":"{{message}}","parse_mode":"HTML"}',
    config_schema: [
      { key: 'bot_token', label: 'Bot Token', type: 'password_encrypted', required: true, placeholder: '123456:ABC...' },
      { key: 'chat_id', label: 'Chat ID', type: 'text', required: true, default_value: '', placeholder: '-100...' },
      { key: 'message', label: 'Message Text', type: 'textarea', required: true, default_value: '{{title}}' },
    ],
    output_fields: [{ key: 'ok', label: 'ok', type: 'boolean' }],
  },
  null,
  2
);

const EMPTY_MODULE: Partial<ModuleDefinition> = {
  slug: '',
  name: '',
  description: '',
  category: 'utility',
  icon: 'Blocks',
  color: '#6366f1',
  endpoint_template: '',
  http_method: 'POST',
  body_template: '',
  config_schema: [],
  is_active: true,
  sort_order: 100,
};

const CATEGORY_OPTIONS: { label: string; value: ModuleCategory }[] = [
  { label: 'Trigger', value: 'trigger' },
  { label: 'HTTP & Files', value: 'http' },
  { label: 'Flow / Router', value: 'flow' },
  { label: 'Telegram', value: 'telegram' },
  { label: 'Social Media', value: 'social' },
  { label: 'Email', value: 'email' },
  { label: 'AI', value: 'ai' },
  { label: 'Utility', value: 'utility' },
];

const FIELD_TYPE_OPTIONS: { label: string; value: FieldType }[] = [
  { label: 'Text', value: 'text' },
  { label: 'Textarea (Multi-line)', value: 'textarea' },
  { label: 'Number', value: 'number' },
  { label: 'Secret (AES-256 Encrypted)', value: 'password_encrypted' },
  { label: 'URL', value: 'url' },
  { label: 'Variable Mapper', value: 'variable_mapper' },
  { label: 'Custom Dropdown (Select)', value: 'select' },
  { label: 'Multi-Select Dropdown', value: 'multi_select' },
  { label: 'Toggle Switch', value: 'toggle' },
  { label: 'Key:Value Headers/Params', value: 'key_value' },
  { label: 'JSON Box', value: 'json' },
];

export function AdminModulesClient({ initialModules }: { initialModules: ModuleDefinition[] }) {
  const [modules, setModules] = useState<ModuleDefinition[]>(initialModules);
  const [editing, setEditing] = useState<Partial<ModuleDefinition> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // JSON Code Importer
  const [showJsonImporter, setShowJsonImporter] = useState(false);
  const [jsonCode, setJsonCode] = useState(EXAMPLE_JSON);
  const [overwriteExisting, setOverwriteExisting] = useState(true);
  const [jsonResult, setJsonResult] = useState<string | null>(null);
  const [runningJson, setRunningJson] = useState(false);

  async function refresh() {
    const res = await fetch('/api/admin/modules');
    if (res.ok) setModules((await res.json()) as ModuleDefinition[]);
  }

  async function toggleActive(mod: ModuleDefinition) {
    await fetch(`/api/admin/modules/${mod.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: !mod.is_active }),
    });
    void refresh();
  }

  async function remove(mod: ModuleDefinition) {
    if (!confirm(`Delete module "${mod.name}"?`)) return;
    await fetch(`/api/admin/modules/${mod.id}`, { method: 'DELETE' });
    void refresh();
  }

  function exportJson(mod: ModuleDefinition) {
    const clean = {
      slug: mod.slug,
      name: mod.name,
      description: mod.description,
      category: mod.category,
      icon: mod.icon,
      color: mod.color,
      endpoint_template: mod.endpoint_template,
      http_method: mod.http_method,
      headers_template: mod.headers_template ?? undefined,
      body_template: mod.body_template ?? undefined,
      config_schema: mod.config_schema,
      output_fields: mod.output_fields ?? [],
    };
    setJsonCode(JSON.stringify(clean, null, 2));
    setJsonResult(null);
    setShowJsonImporter(true);
  }

  async function runJsonImport() {
    setRunningJson(true);
    setJsonResult(null);
    const res = await fetch('/api/admin/modules/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ json: jsonCode, overwrite: overwriteExisting }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      created?: string[];
      updated?: string[];
      errors?: string[];
      error?: string;
    };
    setRunningJson(false);
    if (!res.ok) {
      setJsonResult(`Error: ${data.error || 'Import failed'}`);
      return;
    }
    const parts: string[] = [];
    if (data.created?.length) parts.push(`Created (${data.created.length}): ${data.created.join(', ')}`);
    if (data.updated?.length) parts.push(`Updated (${data.updated.length}): ${data.updated.join(', ')}`);
    if (data.errors?.length) parts.push(`Errors: ${data.errors.join(' | ')}`);
    setJsonResult(parts.join('\n') || 'Done.');
    void refresh();
  }

  async function save() {
    if (!editing) return;
    setSaving(true);
    setError(null);
    const isUpdate = Boolean(editing.id);
    const res = await fetch(
      isUpdate ? `/api/admin/modules/${editing.id}` : '/api/admin/modules',
      {
        method: isUpdate ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing),
      }
    );
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setSaving(false);
    if (!res.ok) {
      setError(data.error || 'Save failed');
      return;
    }
    setEditing(null);
    void refresh();
  }

  function addSchemaField() {
    if (!editing) return;
    const next: ModuleFieldSchema = {
      key: `field_${(editing.config_schema?.length ?? 0) + 1}`,
      label: 'New Value Box',
      type: 'text',
      required: false,
      default_value: '',
      placeholder: '',
    };
    setEditing({ ...editing, config_schema: [...(editing.config_schema ?? []), next] });
  }

  function updateSchemaField(idx: number, patch: Partial<ModuleFieldSchema>) {
    if (!editing) return;
    const list = [...(editing.config_schema ?? [])];
    list[idx] = { ...list[idx], ...patch };
    setEditing({ ...editing, config_schema: list });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Admin · Module Manager ({modules.length})</h1>
          <p className="text-xs text-slate-500">
            Visual CRUD ya seedha JSON code run karke naya module (value boxes + API template) create karein.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => { setJsonResult(null); setShowJsonImporter(true); }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-600 hover:bg-indigo-500/20 dark:text-indigo-300"
          >
            <Code className="h-3.5 w-3.5" />
            Create via JSON
          </button>
          <button
            onClick={() => setEditing({ ...EMPTY_MODULE, config_schema: [] })}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Module
          </button>
        </div>
      </div>

      {/* JSON Importer Panel */}
      {showJsonImporter && (
        <div className="space-y-3 rounded-xl border border-indigo-400/40 bg-white p-4 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold">Run JSON Code → Auto Create Module</h2>
              <p className="text-[11px] text-slate-500">Single JSON object ya array of modules paste karein — value boxes (`config_schema`) automatically ban jayenge.</p>
            </div>
            <button onClick={() => setShowJsonImporter(false)}><X className="h-4 w-4" /></button>
          </div>

          <textarea
            rows={12}
            value={jsonCode}
            onChange={(e) => setJsonCode(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-950 p-3 font-mono text-xs text-emerald-300 dark:border-slate-700"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setOverwriteExisting((v) => !v)}
              className="inline-flex items-center gap-2 text-xs"
            >
              <span className={`h-4 w-7 rounded-full p-0.5 transition ${overwriteExisting ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}>
                <span className={`block h-3 w-3 rounded-full bg-white transition-transform ${overwriteExisting ? 'translate-x-3' : 'translate-x-0'}`} />
              </span>
              Overwrite if slug already exists
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setJsonCode(EXAMPLE_JSON)}
                className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700"
              >
                Load Example
              </button>
              <button
                type="button"
                disabled={runningJson}
                onClick={() => void runJsonImport()}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {runningJson ? 'Running…' : 'Run JSON & Create Module'}
              </button>
            </div>
          </div>

          {jsonResult && (
            <pre className="whitespace-pre-wrap rounded-lg bg-slate-100 p-2.5 text-xs dark:bg-slate-950 dark:text-emerald-300">
              {jsonResult}
            </pre>
          )}
        </div>
      )}

      {/* Existing Modules Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-2.5">Module</th>
              <th className="px-4 py-2.5">Slug</th>
              <th className="px-4 py-2.5">Category</th>
              <th className="px-4 py-2.5">Fields</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {modules.map((m) => {
              const Icon = getModuleIcon(m.icon);
              return (
                <tr key={m.id}>
                  <td className="px-4 py-2.5 font-medium">
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-white"
                        style={{ backgroundColor: m.color || '#6366f1' }}
                      >
                        <Icon className="h-3 w-3" />
                      </span>
                      <span className="truncate">{m.name}</span>
                      {m.is_system && (
                        <span className="rounded bg-slate-200 px-1 py-0.5 text-[9px] font-semibold dark:bg-slate-800">
                          CORE
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">{m.slug}</td>
                  <td className="px-4 py-2.5 capitalize">{m.category}</td>
                  <td className="px-4 py-2.5">{m.config_schema?.length ?? 0}</td>
                  <td className="px-4 py-2.5">
                    <button
                      onClick={() => void toggleActive(m)}
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        m.is_active ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'
                      }`}
                    >
                      {m.is_active ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                  <td className="px-4 py-2.5 text-right space-x-1 whitespace-nowrap">
                    <button title="Export JSON" onClick={() => exportJson(m)} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button title="Edit" onClick={() => setEditing(JSON.parse(JSON.stringify(m)))} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button title="Delete" onClick={() => void remove(m)} className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Modal (ZERO native <select>!) */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-white p-5 space-y-3.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">{editing.id ? 'Edit Module' : 'Create Module'}</h2>
              <button onClick={() => setEditing(null)}><X className="h-4 w-4" /></button>
            </div>
            {error && <p className="rounded bg-rose-500/15 p-2 text-xs text-rose-500">{error}</p>}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="text-[11px] font-medium">Module Name</label>
                <input
                  value={editing.name || ''}
                  onChange={(e) => {
                    const nm = e.target.value;
                    setEditing({
                      ...editing,
                      name: nm,
                      slug: editing.id ? editing.slug : nm.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
                    });
                  }}
                  className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium">Slug (unique key)</label>
                <input
                  disabled={Boolean(editing.id)}
                  value={editing.slug || ''}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium">Category</label>
                <CustomSelect
                  compact
                  className="mt-1"
                  value={editing.category || 'utility'}
                  onChange={(v) => setEditing({ ...editing, category: v as ModuleCategory })}
                  options={CATEGORY_OPTIONS}
                />
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-[11px] font-medium">Icon</label>
                  <CustomSelect
                    compact
                    searchable
                    className="mt-1"
                    value={editing.icon || 'Blocks'}
                    onChange={(v) => setEditing({ ...editing, icon: v })}
                    options={ICON_NAMES}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium block">Color</label>
                  <input
                    type="color"
                    value={editing.color || '#6366f1'}
                    onChange={(e) => setEditing({ ...editing, color: e.target.value })}
                    className="mt-1 h-8 w-10 rounded border cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium">Description</label>
              <input
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-3">
                <label className="text-[11px] font-medium">Endpoint Template (optional; supports {'{field_key}'})</label>
                <input
                  value={editing.endpoint_template || ''}
                  onChange={(e) => setEditing({ ...editing, endpoint_template: e.target.value })}
                  placeholder="https://api.example.com/v1/{action}"
                  className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
                />
              </div>
              <div>
                <label className="text-[11px] font-medium">Method</label>
                <CustomSelect
                  compact
                  className="mt-1"
                  value={editing.http_method || 'POST'}
                  onChange={(v) => setEditing({ ...editing, http_method: v as ModuleDefinition['http_method'] })}
                  options={['POST', 'GET', 'PUT', 'PATCH', 'DELETE']}
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-medium">Body Template JSON (optional; supports {'{{var}}'})</label>
              <textarea
                rows={2}
                value={editing.body_template || ''}
                onChange={(e) => setEditing({ ...editing, body_template: e.target.value })}
                placeholder='{"title":"{{title}}"}'
                className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
              />
            </div>

            {/* Dynamic Value Boxes Schema Builder */}
            <div className="space-y-2 border-t pt-3 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">Input Value Boxes (`config_schema`)</span>
                <button type="button" onClick={addSchemaField} className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2 py-1 text-[11px] font-medium text-white">
                  <Plus className="h-3 w-3" /> Add Box
                </button>
              </div>
              {(editing.config_schema ?? []).map((f, i) => (
                <div key={i} className="grid gap-1.5 rounded-lg border p-2 sm:grid-cols-12 dark:border-slate-700">
                  <input
                    value={f.key}
                    onChange={(e) => updateSchemaField(i, { key: e.target.value.replace(/[^a-z0-9_]/gi, '') })}
                    placeholder="key"
                    className="sm:col-span-3 rounded border px-2 py-1 text-[11px] font-mono dark:border-slate-700 dark:bg-slate-950"
                  />
                  <input
                    value={f.label}
                    onChange={(e) => updateSchemaField(i, { label: e.target.value })}
                    placeholder="Label"
                    className="sm:col-span-3 rounded border px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-950"
                  />
                  <div className="sm:col-span-3">
                    <CustomSelect
                      compact
                      searchable
                      value={f.type}
                      onChange={(v) => updateSchemaField(i, { type: v as FieldType })}
                      options={FIELD_TYPE_OPTIONS}
                    />
                  </div>
                  <input
                    value={f.default_value || ''}
                    onChange={(e) => updateSchemaField(i, { default_value: e.target.value })}
                    placeholder="default value"
                    className="sm:col-span-2 rounded border px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-950"
                  />
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, config_schema: (editing.config_schema ?? []).filter((_, idx) => idx !== i) })}
                    className="sm:col-span-1 flex items-center justify-center text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t dark:border-slate-800">
              <button onClick={() => setEditing(null)} className="rounded-lg border px-3.5 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button disabled={saving} onClick={() => void save()} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving…' : 'Save Module'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

### 16. `src/components/SettingsClient.tsx` (ADDED)
*Account default failure alert settings (None/Telegram/Email/Both + encrypted Telegram Bot Token)*

```tsx
'use client';
import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import type { AlertChannel, Profile, UserAlertSettings } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

export function SettingsClient({ initialProfile }: { initialProfile: Profile }) {
  const [fullName, setFullName] = useState(initialProfile.full_name || '');
  const [channel, setChannel] = useState<AlertChannel>(
    initialProfile.alert_settings?.default_channel ?? 'none'
  );
  const [botToken, setBotToken] = useState(
    initialProfile.alert_settings?.telegram_bot_token ?? ''
  );
  const [chatId, setChatId] = useState(initialProfile.alert_settings?.telegram_chat_id ?? '');
  const [threadId, setThreadId] = useState(initialProfile.alert_settings?.telegram_thread_id ?? '');
  const [emailTo, setEmailTo] = useState(initialProfile.alert_settings?.email_to || initialProfile.email);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { alert_settings?: UserAlertSettings } | null) => {
        if (!d?.alert_settings) return;
        setChannel(d.alert_settings.default_channel);
        setBotToken(d.alert_settings.telegram_bot_token || '');
        setChatId(d.alert_settings.telegram_chat_id || '');
        setThreadId(d.alert_settings.telegram_thread_id || '');
        if (d.alert_settings.email_to) setEmailTo(d.alert_settings.email_to);
      })
      .catch(() => {});
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const res = await fetch('/api/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: fullName,
        alert_settings: {
          default_channel: channel,
          telegram_bot_token: botToken,
          telegram_chat_id: chatId,
          telegram_thread_id: threadId,
          email_to: emailTo,
        },
      }),
    });
    setSaving(false);
    setMsg(res.ok ? 'Settings & alert preferences saved!' : 'Failed to save settings.');
  }

  return (
    <form onSubmit={(e) => void save(e)} className="max-w-2xl space-y-5">
      <h1 className="text-xl font-bold">Account &amp; Failure Alert Settings</h1>

      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-medium text-slate-500">Display Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="text-[11px] font-medium text-slate-500">Email</label>
            <input
              disabled
              value={initialProfile.email}
              className="mt-1 w-full rounded-lg border px-3 py-2 text-xs opacity-60 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        </div>
        <div className="flex gap-6 pt-1 text-slate-500">
          <span>Role: <b className="uppercase text-slate-800 dark:text-slate-100">{initialProfile.role}</b></span>
          <span>Workflow Limit: <b className="text-slate-800 dark:text-slate-100">{initialProfile.max_workflows ?? 'Unlimited'}</b></span>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h2 className="text-sm font-bold">Default Failure Alert System</h2>
          <p className="text-xs text-slate-500">
            Jab koi automation fail hoga aur auto-pause hoga, tab in details par alert bheja jayega (Telegram token AES-256-GCM encrypted).
          </p>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium">Default Alert Channel</label>
          <CustomSelect
            value={channel}
            onChange={(v) => setChannel(v as AlertChannel)}
            options={[
              { label: 'Disabled (No Alerts)', value: 'none' },
              { label: 'Telegram Only', value: 'telegram' },
              { label: 'Email Only (Admin provider required)', value: 'email' },
              { label: 'Both (Telegram + Email)', value: 'both' },
            ]}
          />
        </div>

        {(channel === 'telegram' || channel === 'both') && (
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-[11px] font-medium">Bot Token (Encrypted)</label>
              <input
                type="password"
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                placeholder="123456:ABC..."
                className="mt-1 w-full rounded-lg border px-2.5 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium">Chat ID</label>
              <input
                value={chatId}
                onChange={(e) => setChatId(e.target.value)}
                placeholder="-1001234567890"
                className="mt-1 w-full rounded-lg border px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="text-[11px] font-medium">Thread/Topic ID</label>
              <input
                value={threadId}
                onChange={(e) => setThreadId(e.target.value)}
                placeholder="Optional (e.g. 2)"
                className="mt-1 w-full rounded-lg border px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
        )}

        {(channel === 'email' || channel === 'both') && (
          <div>
            <label className="text-[11px] font-medium">Failure Alert Email</label>
            <input
              type="email"
              value={emailTo}
              onChange={(e) => setEmailTo(e.target.value)}
              className="mt-1 w-full rounded-lg border px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving…' : 'Save Settings'}
          </button>
          {msg && <span className="text-xs text-emerald-500">{msg}</span>}
        </div>
      </div>
    </form>
  );
}
```

### 17. `src/components/AdminSettingsClient.tsx` (ADDED)
*Global Admin settings + Resend/Brevo HTTPS email alert provider*

```tsx
'use client';
import { useEffect, useState } from 'react';
import { CustomSelect } from './CustomSelect';

export function AdminSettingsClient() {
  const [siteName, setSiteName] = useState('Sparkflow');
  const [allowSignups, setAllowSignups] = useState(true);
  const [maxFileMb, setMaxFileMb] = useState(100);
  const [defaultLimit, setDefaultLimit] = useState('');
  const [emailProvider, setEmailProvider] = useState('none');
  const [emailApiKey, setEmailApiKey] = useState('');
  const [emailFrom, setEmailFrom] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setSiteName(data.site_name ?? 'Sparkflow');
        setAllowSignups(Boolean(data.allow_public_signups));
        setMaxFileMb(Number(data.max_file_size_mb ?? 100));
        setDefaultLimit(data.default_workflow_limit ?? '');
        setEmailProvider(data.email_provider ?? 'none');
        setEmailApiKey(data.email_api_key ?? '');
        setEmailFrom(data.email_from ?? '');
      })
      .catch(() => {});
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        site_name: siteName,
        allow_public_signups: allowSignups,
        max_file_size_mb: maxFileMb,
        default_workflow_limit: defaultLimit === '' ? null : Number(defaultLimit),
        email_provider: emailProvider,
        email_api_key: emailApiKey,
        email_from: emailFrom,
      }),
    });
    setMsg(res.ok ? 'System settings updated!' : 'Failed (Admin only).');
  }

  return (
    <form onSubmit={(e) => void save(e)} className="max-w-xl space-y-4 rounded-xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h1 className="text-lg font-bold">Global System Settings</h1>
      <div>
        <label className="text-[11px] font-medium">Platform Name</label>
        <input value={siteName} onChange={(e) => setSiteName(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
      </div>
      <div>
        <label className="text-[11px] font-medium">Max Download File Size (MB)</label>
        <input type="number" value={maxFileMb} onChange={(e) => setMaxFileMb(Number(e.target.value))} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
        <p className="mt-1 text-[10px] text-slate-400">
          Files &le;15 MB cached safely in Worker RAM for Router fan-out. Larger known-length videos stream in 4 MB chunks.
        </p>
      </div>
      <div>
        <label className="text-[11px] font-medium">Default Workflow Limit (Blank = Unlimited)</label>
        <input type="number" value={defaultLimit} onChange={(e) => setDefaultLimit(e.target.value)} placeholder="Unlimited" className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800">
        <h2 className="text-xs font-bold uppercase tracking-wider text-amber-500">Global Email Alert Provider (HTTPS REST)</h2>
        <div>
          <label className="mb-1 block text-[11px] font-medium">Provider</label>
          <CustomSelect
            compact
            value={emailProvider}
            onChange={setEmailProvider}
            options={[
              { label: 'Disabled', value: 'none' },
              { label: 'Resend API (Recommended)', value: 'resend' },
              { label: 'Brevo (Sendinblue) API', value: 'brevo' },
            ]}
          />
        </div>
        {emailProvider !== 'none' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-medium">API Key (Encrypted)</label>
              <input type="password" value={emailApiKey} onChange={(e) => setEmailApiKey(e.target.value)} className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
            </div>
            <div>
              <label className="text-[11px] font-medium">Verified From Email</label>
              <input type="email" value={emailFrom} onChange={(e) => setEmailFrom(e.target.value)} placeholder="alerts@yourdomain.com" className="mt-1 w-full rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => setAllowSignups((v) => !v)}
        className="flex items-center gap-2 text-xs"
      >
        <span className={`h-4 w-7 rounded-full p-0.5 transition ${allowSignups ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}>
          <span className={`block h-3 w-3 rounded-full bg-white transition-transform ${allowSignups ? 'translate-x-3' : 'translate-x-0'}`} />
        </span>
        Allow new user signups
      </button>

      <div className="flex items-center gap-3">
        <button className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-600">Save Settings</button>
        {msg && <p className="text-xs text-emerald-500">{msg}</p>}
      </div>
    </form>
  );
}
```

### 18. `src/components/AdminUsersClient.tsx` (ADDED)
*Inline Admin Role & Max Workflows editor with CustomSelect*

```tsx
'use client';
import { useState } from 'react';
import { Save } from 'lucide-react';
import type { Profile } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

export function AdminUsersClient({ initialUsers }: { initialUsers: Profile[] }) {
  const [users, setUsers] = useState<Profile[]>(initialUsers);
  const [drafts, setDrafts] = useState<Record<string, { role: string; max: string }>>(() => {
    const map: Record<string, { role: string; max: string }> = {};
    for (const u of initialUsers) {
      map[u.id] = {
        role: u.role,
        max: u.max_workflows === null || u.max_workflows === undefined ? '' : String(u.max_workflows),
      };
    }
    return map;
  });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function saveUser(userId: string) {
    const draft = drafts[userId];
    if (!draft) return;
    setSavingId(userId);
    setMsg(null);
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        role: draft.role,
        max_workflows: draft.max.trim() === '' ? null : Number(draft.max),
      }),
    });
    setSavingId(null);
    if (res.ok) {
      const updated = (await res.json()) as Profile;
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      setMsg(`Updated ${updated.email}`);
    } else {
      setMsg('Update failed.');
    }
  }

  return (
    <div className="space-y-3">
      {msg && <p className="text-xs text-emerald-500">{msg}</p>}
      <div className="overflow-x-auto rounded-xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-2.5">Email</th>
              <th className="px-4 py-2.5">Role</th>
              <th className="px-4 py-2.5">Max Workflows (blank = Unlimited)</th>
              <th className="px-4 py-2.5">Joined</th>
              <th className="px-4 py-2.5 text-right">Save</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {users.map((u) => {
              const d = drafts[u.id] ?? { role: u.role, max: '' };
              const joined = u.created_at ? new Date(u.created_at) : null;
              return (
                <tr key={u.id}>
                  <td className="px-4 py-2.5 font-medium">{u.email}</td>
                  <td className="px-4 py-2.5 w-32">
                    <CustomSelect
                      compact
                      value={d.role}
                      onChange={(v) => setDrafts((prev) => ({ ...prev, [u.id]: { ...d, role: v } }))}
                      options={[
                        { label: 'User', value: 'user' },
                        { label: 'Admin', value: 'admin' },
                      ]}
                    />
                  </td>
                  <td className="px-4 py-2.5">
                    <input
                      type="number"
                      min={1}
                      value={d.max}
                      placeholder="Unlimited"
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [u.id]: { ...d, max: e.target.value } }))}
                      className="w-28 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                    />
                  </td>
                  <td className="px-4 py-2.5 text-slate-500">
                    {joined && !Number.isNaN(joined.getTime()) ? joined.toLocaleDateString() : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      disabled={savingId === u.id}
                      onClick={() => void saveUser(u.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <Save className="h-3 w-3" />
                      {savingId === u.id ? '…' : 'Save'}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

### 19. `src/app/api/webhook/[id]/route.ts` (UPDATED)
*Supports POST/GET/PUT, all 6 webhook types, HMAC/secret verify, continuous live listening, auto-pause on failure & Telegram/Email alerts*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { dispatchFailureAlert } from '@/lib/alerts';
import { decrypt, hmacSha256Hex, isEncrypted, safeCompare } from '@/lib/crypto';
import { executeWorkflow } from '@/lib/execution-engine';
import {
  fsCreateDoc,
  fsIncrementWorkflowStats,
  fsQuery,
  fsSetDoc,
  fsUpdateDoc,
} from '@/lib/firebase/firestore-rest';
import type { Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

async function parseIncomingPayload(
  req: NextRequest,
  webhookType: string
): Promise<{ payload: Record<string, unknown>; rawText: string }> {
  const queryParams: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((v, k) => {
    queryParams[k] = v;
  });

  if (req.method === 'GET' || webhookType === 'query_params') {
    return {
      payload: {
        ...queryParams,
        webhook_type: webhookType,
        method: req.method,
        received_at: new Date().toISOString(),
      },
      rawText: JSON.stringify(queryParams),
    };
  }

  const ct = (req.headers.get('content-type') || '').toLowerCase();

  if (webhookType === 'form_data' || ct.includes('multipart/form-data') || ct.includes('application/x-www-form-urlencoded')) {
    const out: Record<string, unknown> = { ...queryParams };
    const form = await req.formData();
    form.forEach((val, key) => {
      if (typeof val === 'string') {
        out[key] = val;
      } else {
        out[key] = { name: val.name, type: val.type, size: val.size };
      }
    });
    return {
      payload: { ...out, webhook_type: 'form_data', method: req.method, received_at: new Date().toISOString() },
      rawText: JSON.stringify(out),
    };
  }

  const rawText = await req.text();
  if (webhookType === 'raw_body') {
    return {
      payload: {
        ...queryParams,
        raw_body: rawText,
        content_type: ct || 'text/plain',
        length: rawText.length,
        webhook_type: 'raw_body',
        method: req.method,
        received_at: new Date().toISOString(),
      },
      rawText,
    };
  }

  let bodyObj: Record<string, unknown> = {};
  if (rawText.trim()) {
    try {
      const parsed = JSON.parse(rawText);
      bodyObj = parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : { data: parsed };
    } catch {
      bodyObj = { raw_body: rawText };
    }
  }

  if (webhookType === 'mailhook') {
    return {
      payload: {
        from: bodyObj.from ?? bodyObj.sender ?? '',
        to: bodyObj.to ?? bodyObj.recipient ?? '',
        subject: bodyObj.subject ?? '',
        text: bodyObj.text ?? bodyObj.body ?? '',
        html: bodyObj.html ?? '',
        attachments: bodyObj.attachments ?? [],
        ...bodyObj,
        webhook_type: 'mailhook',
        method: req.method,
        received_at: new Date().toISOString(),
      },
      rawText,
    };
  }

  return {
    payload: {
      ...queryParams,
      ...bodyObj,
      raw_body: rawText.slice(0, 2000),
      webhook_type: webhookType,
      method: req.method,
      received_at: new Date().toISOString(),
    },
    rawText,
  };
}

async function handleWebhook(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const startedAt = Date.now();
  const { id: webhookId } = await context.params;

  const matches = await fsQuery<Workflow>('workflows', {
    where: [{ field: 'webhook_id', op: 'EQUAL', value: webhookId }],
    limit: 1,
  });

  if (matches.length === 0) {
    return NextResponse.json({ ok: false, error: 'Webhook endpoint not found.' }, { status: 404 });
  }

  const workflow = matches[0];
  const triggerStep = (workflow.steps ?? []).find((s) => s.module_slug === 'webhook_trigger');
  const webhookType = triggerStep?.config?.webhook_type || workflow.webhook_type || 'custom_json';

  let parsed: { payload: Record<string, unknown>; rawText: string };
  try {
    parsed = await parseIncomingPayload(req, webhookType);
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Invalid request payload.' },
      { status: 400 }
    );
  }

  // Signed secret verification (header x-webhook-secret or x-hub-signature-256 HMAC)
  const encSecret = triggerStep?.config?.webhook_secret || workflow.webhook_secret || '';
  if (webhookType === 'signed_secret' || (encSecret && isEncrypted(encSecret))) {
    if (encSecret && isEncrypted(encSecret)) {
      const expected = await decrypt(encSecret);
      const headerSecret = req.headers.get('x-webhook-secret') || '';
      const hmacSig = req.headers.get('x-hub-signature-256') || '';
      let valid = headerSecret ? safeCompare(headerSecret, expected) : false;
      if (!valid && hmacSig.startsWith('sha256=')) {
        const computed = `sha256=${await hmacSha256Hex(expected, parsed.rawText)}`;
        valid = safeCompare(hmacSig, computed);
      }
      if (!valid) {
        return NextResponse.json({ ok: false, error: 'Invalid webhook signature / secret.' }, { status: 401 });
      }
    }
  }

  // One-shot Test Data Capture Mode (when user clicks "Listen for Test Data" in builder)
  if (workflow.is_listening_test) {
    const now = new Date().toISOString();
    await Promise.all([
      fsUpdateDoc(`workflows/${workflow.id}`, {
        last_test_payload: parsed.payload,
        last_test_received_at: now,
        is_listening_test: false,
        updated_at: now,
      }),
      fsSetDoc(`workflow_test_listeners/${workflow.id}`, {
        user_id: workflow.user_id,
        last_test_payload: parsed.payload,
        last_test_received_at: now,
        is_listening_test: false,
      }),
    ]);

    return NextResponse.json({
      ok: true,
      mode: 'test_capture',
      webhook_type: webhookType,
      received_keys: Object.keys(parsed.payload),
    });
  }

  // If workflow is paused, log as skipped
  if (!workflow.is_active) {
    await fsCreateDoc('execution_logs', {
      workflow_id: workflow.id,
      user_id: workflow.user_id,
      workflow_name: workflow.name,
      status: 'skipped',
      file_size_bytes: 0,
      error_message: workflow.paused_reason || 'Workflow is paused.',
      fb_video_id: null,
      duration_ms: Date.now() - startedAt,
      metadata: { webhook_type: webhookType },
      created_at: new Date().toISOString(),
    });
    return NextResponse.json({ ok: false, skipped: true, reason: 'Workflow is paused.' }, { status: 200 });
  }

  // Continuous Live Mode: forward incoming payload immediately to all connected modules & Router branches!
  const outcome = await executeWorkflow({ workflow, payload: parsed.payload, isDryRun: false });
  const now = new Date().toISOString();

  if (outcome.ok) {
    await Promise.all([
      fsCreateDoc('execution_logs', {
        workflow_id: workflow.id,
        user_id: workflow.user_id,
        workflow_name: workflow.name,
        status: 'success',
        file_size_bytes: outcome.bytesTransferred,
        error_message: null,
        fb_video_id: outcome.fbVideoId,
        duration_ms: outcome.durationMs,
        metadata: {
          webhook_type: webhookType,
          steps_run: outcome.trace.length,
        },
        created_at: now,
      }),
      fsIncrementWorkflowStats(workflow.id, true, outcome.bytesTransferred),
      fsUpdateDoc(`workflows/${workflow.id}`, {
        last_run_at: now,
        last_error: null,
        last_step_outputs: outcome.stepOutputs,
        updated_at: now,
      }),
    ]);

    if (triggerStep?.config?.response_mode === 'quick_ack') {
      if (triggerStep.config.custom_response?.trim()) {
        try {
          return NextResponse.json(JSON.parse(triggerStep.config.custom_response));
        } catch {
          // ignore
        }
      }
      return NextResponse.json({ ok: true, status: 'accepted' });
    }

    return NextResponse.json({
      ok: true,
      status: 'success',
      bytes_transferred: outcome.bytesTransferred,
      fb_video_id: outcome.fbVideoId,
      duration_ms: outcome.durationMs,
      steps: outcome.trace.map((t) => ({ label: t.label, status: t.status, branch: t.branch_label })),
    });
  }

  // FAILURE: Auto-pause (default ON) + Send Alert Notification (Telegram / Email / Both)
  const autoPause = workflow.alert_config?.auto_pause_on_failure !== false;
  const errMsg = outcome.errorMessage || 'Unknown workflow error';
  const failedLabel = outcome.failedStepLabel || 'Unknown Module';

  if (autoPause) {
    await fsUpdateDoc(`workflows/${workflow.id}`, {
      is_active: false,
      paused_reason: `Auto-paused after failure in ${failedLabel}: ${errMsg.slice(0, 200)}`,
      last_error: errMsg.slice(0, 500),
      last_run_at: now,
      updated_at: now,
    });
  } else {
    await fsUpdateDoc(`workflows/${workflow.id}`, {
      last_error: errMsg.slice(0, 500),
      last_run_at: now,
      updated_at: now,
    });
  }

  const originUrl = req.nextUrl.origin;
  const alertResult = await dispatchFailureAlert({
    workflow,
    failedStepLabel: failedLabel,
    errorMessage: errMsg,
    autoPaused: autoPause,
    originUrl,
  });

  await Promise.all([
    fsCreateDoc('execution_logs', {
      workflow_id: workflow.id,
      user_id: workflow.user_id,
      workflow_name: workflow.name,
      status: 'failed',
      file_size_bytes: outcome.bytesTransferred,
      error_message: `[${failedLabel}] ${errMsg}`.slice(0, 1000),
      fb_video_id: null,
      duration_ms: outcome.durationMs,
      metadata: {
        webhook_type: webhookType,
        auto_paused: autoPause,
        alert_result: alertResult,
      },
      created_at: now,
    }),
    fsIncrementWorkflowStats(workflow.id, false, 0),
  ]);

  return NextResponse.json(
    {
      ok: false,
      status: 'failed',
      failed_step: failedLabel,
      error: errMsg,
      auto_paused: autoPause,
      alerts: alertResult,
    },
    { status: 500 }
  );
}

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  return handleWebhook(req, context);
}

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  return handleWebhook(req, context);
}

export async function PUT(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  return handleWebhook(req, context);
}
```

### 20. `src/app/api/workflows/[id]/clone/route.ts` (ADDED)
*1-click workflow clone API (fresh webhook URL, paused by default, preserves encrypted tokens & Router branches)*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { generateWebhookId } from '@/lib/crypto';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsCount, fsCreateDoc, fsGetDoc, fsQuery, fsSetDoc } from '@/lib/firebase/firestore-rest';
import { maskAlertConfig, maskWorkflowSteps } from '@/lib/workflow-secrets';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await fsGetDoc<Workflow>(`workflows/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Workflow not found.' }, { status: 404 });
  }

  const limitCap = user.profile.max_workflows;
  if (limitCap !== null && limitCap !== undefined) {
    const count = await fsCount('workflows', [
      { field: 'user_id', op: 'EQUAL', value: user.userId },
    ]);
    if (count >= limitCap) {
      return NextResponse.json(
        { error: `Workflow limit (${limitCap}) reached.` },
        { status: 403 }
      );
    }
  }

  let body: { name?: string } = {};
  try {
    body = (await req.json()) as { name?: string };
  } catch {
    body = {};
  }

  await ensureSeedData();
  const modules = await fsQuery<ModuleDefinition>('module_definitions');
  const now = new Date().toISOString();
  const cloneName = body.name?.trim() || `${existing.name} (Copy)`;

  // Keep encrypted tokens intact so user can simply swap Page ID / values inside cloned workflow!
  const cloned = await fsCreateDoc<Workflow>('workflows', {
    user_id: user.userId,
    name: cloneName,
    description: existing.description || '',
    webhook_id: generateWebhookId(),
    webhook_type: existing.webhook_type || 'custom_json',
    webhook_secret: existing.webhook_secret || null,
    is_active: false, // Paused on clone to avoid accidental duplicate posting
    is_listening_test: false,
    last_test_payload: existing.last_test_payload ?? null,
    last_test_received_at: null,
    last_step_outputs: null,
    steps: existing.steps ?? [],
    alert_config: existing.alert_config ?? {
      auto_pause_on_failure: true,
      channel: 'none',
      use_account_defaults: true,
    },
    total_runs: 0,
    success_runs: 0,
    failed_runs: 0,
    total_bytes_transferred: 0,
    last_error: null,
    last_run_at: null,
    paused_reason: 'Cloned — review settings & activate when ready.',
    created_at: now,
    updated_at: now,
  });

  await fsSetDoc(`workflow_test_listeners/${cloned.id}`, {
    user_id: user.userId,
    is_listening_test: false,
    last_test_payload: null,
    last_test_received_at: null,
  });

  return NextResponse.json(
    {
      ...cloned,
      steps: maskWorkflowSteps((cloned.steps ?? []) as WorkflowStep[], modules),
      alert_config: maskAlertConfig(cloned.alert_config),
    },
    { status: 201 }
  );
}
```

### 21. `src/app/api/workflows/[id]/test/route.ts` (ADDED)
*In-builder Live Test runner returning step-by-step trace & saving real outputs for Pick Data*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { executeWorkflow } from '@/lib/execution-engine';
import { fsCreateDoc, fsGetDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const wf = await fsGetDoc<Workflow>(`workflows/${id}`);
  if (!wf || wf.user_id !== user.userId) {
    return NextResponse.json({ error: 'Workflow not found.' }, { status: 404 });
  }

  let body: { payload?: Record<string, unknown> } = {};
  try {
    body = (await req.json()) as { payload?: Record<string, unknown> };
  } catch {
    body = {};
  }

  const testPayload =
    body.payload && typeof body.payload === 'object'
      ? body.payload
      : wf.last_test_payload ?? {
          title: 'Sparkflow Live Test',
          description: 'Sample test payload from visual builder',
          video_url: 'https://example.com/sample.mp4',
        };

  const outcome = await executeWorkflow({ workflow: wf, payload: testPayload, isDryRun: true });
  const now = new Date().toISOString();

  await Promise.all([
    fsUpdateDoc(`workflows/${wf.id}`, {
      last_test_payload: testPayload,
      last_step_outputs: outcome.stepOutputs,
      last_run_at: now,
      updated_at: now,
    }),
    fsCreateDoc('execution_logs', {
      workflow_id: wf.id,
      user_id: wf.user_id,
      workflow_name: `${wf.name} [TEST]`,
      status: outcome.ok ? 'success' : 'failed',
      file_size_bytes: outcome.bytesTransferred,
      error_message: outcome.ok ? null : `[${outcome.failedStepLabel}] ${outcome.errorMessage}`.slice(0, 1000),
      fb_video_id: outcome.fbVideoId,
      duration_ms: outcome.durationMs,
      metadata: { mode: 'live_test', steps_run: outcome.trace.length },
      created_at: now,
    }),
  ]);

  return NextResponse.json(outcome, { status: outcome.ok ? 200 : 500 });
}
```

### 22. `src/app/api/settings/route.ts` (ADDED)
*GET/PATCH account alert defaults with encrypted Telegram token*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { encrypt, isEncrypted, MASK_TOKEN } from '@/lib/crypto';
import { fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { AlertChannel, Profile, UserAlertSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

function maskUserAlert(cfg?: UserAlertSettings): UserAlertSettings {
  return {
    default_channel: cfg?.default_channel ?? 'none',
    telegram_bot_token: cfg?.telegram_bot_token ? MASK_TOKEN : '',
    telegram_chat_id: cfg?.telegram_chat_id ?? '',
    telegram_thread_id: cfg?.telegram_thread_id ?? '',
    email_to: cfg?.email_to ?? '',
  };
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({
    profile: {
      id: user.profile.id,
      email: user.profile.email,
      full_name: user.profile.full_name,
      role: user.profile.role,
      max_workflows: user.profile.max_workflows,
    },
    alert_settings: maskUserAlert(user.profile.alert_settings),
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json()) as {
    full_name?: string;
    alert_settings?: Partial<UserAlertSettings>;
  };

  const patch: Record<string, unknown> = {};
  if (typeof body.full_name === 'string' && body.full_name.trim()) {
    patch.full_name = body.full_name.trim();
  }

  if (body.alert_settings) {
    const oldCfg = user.profile.alert_settings;
    const rawTok = (body.alert_settings.telegram_bot_token ?? '').trim();
    let encTok = '';
    if (!rawTok || rawTok === MASK_TOKEN) {
      encTok = oldCfg?.telegram_bot_token && isEncrypted(oldCfg.telegram_bot_token)
        ? oldCfg.telegram_bot_token
        : '';
    } else if (isEncrypted(rawTok)) {
      encTok = oldCfg?.telegram_bot_token === rawTok ? rawTok : '';
    } else {
      encTok = await encrypt(rawTok);
    }

    const validChannels: AlertChannel[] = ['none', 'telegram', 'email', 'both'];
    const ch = body.alert_settings.default_channel ?? 'none';

    patch.alert_settings = {
      default_channel: validChannels.includes(ch) ? ch : 'none',
      telegram_bot_token: encTok,
      telegram_chat_id: (body.alert_settings.telegram_chat_id ?? '').trim(),
      telegram_thread_id: (body.alert_settings.telegram_thread_id ?? '').trim(),
      email_to: (body.alert_settings.email_to ?? '').trim(),
    };
  }

  const updated = await fsUpdateDoc<Profile>(`profiles/${user.userId}`, patch);
  return NextResponse.json({
    ok: true,
    alert_settings: maskUserAlert(updated.alert_settings),
  });
}
```

### 23. `src/app/api/admin/modules/import/route.ts` (ADDED)
*JSON single/batch module auto-creator API*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsGetDoc, fsSetDoc } from '@/lib/firebase/firestore-rest';
import type { FieldType, ModuleCategory, ModuleDefinition, ModuleFieldSchema } from '@/lib/types';

export const dynamic = 'force-dynamic';

const VALID_CATEGORIES = new Set<ModuleCategory>([
  'trigger',
  'http',
  'flow',
  'telegram',
  'social',
  'email',
  'ai',
  'utility',
]);

const VALID_FIELD_TYPES = new Set<FieldType>([
  'text',
  'textarea',
  'number',
  'password_encrypted',
  'url',
  'select',
  'multi_select',
  'toggle',
  'variable_mapper',
  'key_value',
  'json',
]);

const VALID_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

function sanitizeSlug(raw: unknown, fallbackName: string): string {
  const base = String(raw || fallbackName || '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return base;
}

function normalizeSchema(rawSchema: unknown): ModuleFieldSchema[] {
  if (!Array.isArray(rawSchema)) return [];
  const out: ModuleFieldSchema[] = [];
  for (const item of rawSchema) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const key = sanitizeSlug(obj.key, String(obj.label || ''));
    if (!key) continue;
    const rawType = String(obj.type || 'text') as FieldType;
    const type: FieldType = VALID_FIELD_TYPES.has(rawType) ? rawType : 'text';
    out.push({
      key,
      label: String(obj.label || key),
      type,
      required: Boolean(obj.required),
      placeholder: obj.placeholder ? String(obj.placeholder) : undefined,
      description: obj.description ? String(obj.description) : undefined,
      default_value:
        obj.default_value !== undefined
          ? String(obj.default_value)
          : obj.value !== undefined
            ? String(obj.value)
            : undefined,
      options: Array.isArray(obj.options) ? (obj.options as ModuleFieldSchema['options']) : undefined,
    });
  }
  return out;
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden: Admin only' }, { status: 403 });
  }

  let body: { json?: unknown; overwrite?: boolean } = {};
  try {
    body = (await req.json()) as { json?: unknown; overwrite?: boolean };
  } catch {
    return NextResponse.json({ error: 'Invalid request JSON.' }, { status: 400 });
  }

  let parsedInput: unknown = body.json;
  if (typeof parsedInput === 'string') {
    try {
      parsedInput = JSON.parse(parsedInput);
    } catch {
      return NextResponse.json({ error: 'Module JSON syntax is invalid.' }, { status: 400 });
    }
  }

  const list = Array.isArray(parsedInput)
    ? parsedInput
    : parsedInput && typeof parsedInput === 'object'
      ? [parsedInput]
      : [];

  if (list.length === 0) {
    return NextResponse.json({ error: 'Provide a module JSON object or non-empty array.' }, { status: 400 });
  }

  const created: string[] = [];
  const updated: string[] = [];
  const errors: string[] = [];
  const now = new Date().toISOString();

  for (let i = 0; i < list.length; i++) {
    const raw = list[i];
    if (!raw || typeof raw !== 'object') {
      errors.push(`Item ${i + 1}: must be an object.`);
      continue;
    }
    const obj = raw as Record<string, unknown>;
    const name = String(obj.name || '').trim();
    const slug = sanitizeSlug(obj.slug, name);
    if (!name || !slug) {
      errors.push(`Item ${i + 1}: missing valid "name" or "slug".`);
      continue;
    }

    const existing = await fsGetDoc<ModuleDefinition>(`module_definitions/${slug}`);
    if (existing && !body.overwrite) {
      errors.push(`"${slug}": already exists (enable Overwrite to update).`);
      continue;
    }

    const rawCat = String(obj.category || 'utility').toLowerCase() as ModuleCategory;
    const category: ModuleCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : 'utility';
    const rawMethod = String(obj.http_method || 'POST').toUpperCase();
    const httpMethod = (VALID_METHODS.has(rawMethod) ? rawMethod : 'POST') as ModuleDefinition['http_method'];

    const docData: Omit<ModuleDefinition, 'id'> = {
      slug,
      name,
      description: String(obj.description || '').trim(),
      category,
      icon: String(obj.icon || 'Blocks'),
      color: String(obj.color || '#6366f1'),
      endpoint_template: obj.endpoint_template ? String(obj.endpoint_template).trim() : null,
      http_method: httpMethod,
      headers_template:
        obj.headers_template && typeof obj.headers_template === 'object'
          ? (obj.headers_template as Record<string, string>)
          : null,
      body_template: obj.body_template ? String(obj.body_template) : null,
      config_schema: normalizeSchema(obj.config_schema ?? obj.fields),
      output_fields: Array.isArray(obj.output_fields)
        ? (obj.output_fields as ModuleDefinition['output_fields'])
        : [],
      is_active: obj.is_active !== false,
      is_system: existing?.is_system ?? false,
      sort_order: Number(obj.sort_order ?? 100),
      created_by: user.userId,
      created_at: existing?.created_at || now,
      updated_at: now,
    };

    await fsSetDoc(`module_definitions/${slug}`, docData);
    if (existing) updated.push(slug);
    else created.push(slug);
  }

  return NextResponse.json({
    ok: created.length > 0 || updated.length > 0,
    created,
    updated,
    errors,
  });
}
```

### 24. `src/app/api/admin/settings/route.ts` (UPDATED)
*Encrypted email provider API key & From Email fields*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { encrypt, isEncrypted, MASK_TOKEN } from '@/lib/crypto';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { SystemSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

function maskSystem(s: SystemSettings): SystemSettings {
  return {
    ...s,
    email_api_key: s.email_api_key ? MASK_TOKEN : '',
  };
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const settings = await getSystemSettings();
  return NextResponse.json(maskSystem(settings));
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const existing = await getSystemSettings();
  const body = (await req.json()) as Partial<SystemSettings>;

  let encEmailKey = existing.email_api_key || '';
  if (typeof body.email_api_key === 'string') {
    const raw = body.email_api_key.trim();
    if (!raw) encEmailKey = '';
    else if (raw !== MASK_TOKEN) {
      encEmailKey = isEncrypted(raw) ? existing.email_api_key || '' : await encrypt(raw);
    }
  }

  const emailProvider =
    body.email_provider === 'resend' || body.email_provider === 'brevo'
      ? body.email_provider
      : 'none';

  const updated = await fsUpdateDoc<SystemSettings>('system_settings/global', {
    site_name: String(body.site_name || 'Sparkflow'),
    allow_public_signups: Boolean(body.allow_public_signups),
    max_file_size_mb: Math.max(5, Math.min(2000, Number(body.max_file_size_mb || 100))),
    default_workflow_limit:
      body.default_workflow_limit === null || body.default_workflow_limit === undefined || String(body.default_workflow_limit) === ''
        ? null
        : Math.max(1, Number(body.default_workflow_limit)),
    email_provider: emailProvider,
    email_api_key: encEmailKey,
    email_from: String(body.email_from || '').trim(),
    updated_at: new Date().toISOString(),
  });
  return NextResponse.json(maskSystem(updated));
}
```
