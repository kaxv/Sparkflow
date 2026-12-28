# Sparkflow v4.0 — Complete Standalone Upgrade (2026-12-28_10-15-IST)

> **Complete standalone ZIP**: `Sparkflow_2026-12-28_10-15-IST.zip` contains ALL **98** files (configs, Firebase rules/indexes, dynamic `[id]` routes, 53 modules across 25 apps, ChunkLoad recovery, 24/7 webhook catching, Inline Green/Red execution UI, Alerts menu with Personal Gmail App Password, and Admin General Settings + Favicon Preview + User Registration Limits).

## Summary of Added & Updated Key Files

| # | Status | Exact File Path | Summary |
|---|--------|-----------------|---------|
| 1 | **UPDATED** | `next.config.ts` | Added `cloudflare:sockets` external handling for Cloudflare Workers SMTPS Gmail alerts |
| 2 | **ADDED** | `src/types/cloudflare-sockets.d.ts` | TypeScript declaration for `cloudflare:sockets` |
| 3 | **UPDATED** | `src/lib/types.ts` | Added `app_key`/`app_name` grouping, `UserAlertSettings` Gmail fields, `max_registered_users`, `invite_code`, `favicon_url`, `logo_url`, `is_blocked`, and webhook catch types |
| 4 | **ADDED** | `src/lib/telegram-utils.ts` | Auto-converts `t.me/c/...` links to `-100...` Chat ID & ignores `thread_id=1` (General topic) |
| 5 | **ADDED** | `src/lib/smtp-gmail.ts` | Zero-dependency SMTPS client (`smtp.gmail.com:465`) using Personal Gmail 16-char App Password + Apps Script HTTPS Relay fallback |
| 6 | **UPDATED** | `src/lib/alerts.ts` | Unified failure alert dispatcher supporting Telegram + Personal Gmail App Password + Gmail Relay + Resend + Brevo |
| 7 | **UPDATED** | `src/lib/module-catalog.ts` | 53 Make.com & n8n-style modules across 25 apps |
| 8 | **UPDATED** | `src/lib/execution-engine.ts` | Handlers for all 53 modules incl. YouTube Long/Shorts, Facebook Reel/Photo/Video/Info, Instagram Story/Carousel, X, LinkedIn, TikTok, Threads, Reddit, Bluesky, WhatsApp, Personal Gmail & Telegram auto-fix |
| 9 | **UPDATED** | `src/lib/firebase/bootstrap.ts` | Auto-seeds all 53 modules (`seeded_modules_v4`) + backfills `app_key`/`app_name` metadata + General Settings defaults |
| 10 | **UPDATED** | `src/lib/auth.ts` | Blocks suspended users (`is_blocked: true`) from authenticated routes and APIs |
| 11 | **UPDATED** | `src/components/ModulePickerModal.tsx` | 2-step App -> Action drill-down picker with rounded-square tiles; never hides already-used modules |
| 12 | **UPDATED** | `src/components/WorkflowBuilder.tsx` | Rounded-square Make/n8n nodes, inline Run Existing / Wait New bar (no popup), full GREEN border on success, full RED border on error, inline output/error viewer & 24/7 webhook catching |
| 13 | **UPDATED** | `src/components/AppShell.tsx` | Dynamic site name & logo, dedicated `/alerts` menu, Admin `General Settings` & `All Workflows` menus |
| 14 | **ADDED** | `src/components/AlertsClient.tsx` | Dedicated `/alerts` center (Telegram + Personal Gmail App Password + Relay + Test buttons + Delivery History) |
| 15 | **ADDED** | `src/components/AdminGeneralClient.tsx` | Admin General Settings (`/admin/general`): Site Name, Tagline, Favicon URL + Live Preview (Tab, 16px, 32px, 48px), Logo URL, Accent, Theme, Maintenance Mode |
| 16 | **UPDATED** | `src/components/AdminUsersClient.tsx` | Registration Limit counter (`X / Max Users`), Search, Role filter, Block/Unblock, Workflow Limit & Delete |
| 17 | **ADDED** | `src/components/AdminWorkflowsClient.tsx` | Admin All Workflows manager (filter, Pause/Activate, Delete) |
| 18 | **ADDED** | `src/components/AdminLogsClient.tsx` | Admin Global Logs with status filter, search & Clear 30d+/All cleanup |
| 19 | **UPDATED** | `src/components/AdminSettingsClient.tsx` | Max Registered Users cap, Invite Code, Allowed Email Domains, Auto-pause default & Global Gmail/Resend/Brevo provider |
| 20 | **UPDATED** | `src/components/AdminModulesClient.tsx` | App Group field, `select` dropdown options editor, core-delete guard & JSON auto-creator |
| 21 | **UPDATED** | `src/app/layout.tsx` | Dynamic `generateMetadata()` loading live Favicon URL & Platform Name + `<ChunkErrorHandler />` |
| 22 | **UPDATED** | `src/app/login/page.tsx` | Dynamic Logo/Name, Registration Limit Reached banner & Invite Code field |
| 23 | **UPDATED** | `src/app/api/auth/session/route.ts` | Server-side enforcement of `max_registered_users`, `allow_public_signups`, `invite_code`, `allowed_email_domains` & `is_blocked` |
| 24 | **ADDED** | `src/app/api/alerts/test/route.ts` | Authenticated test alert endpoint for Telegram & Personal Gmail / Email |
| 25 | **ADDED** | `src/app/api/admin/workflows/route.ts` | Admin GET/PATCH/DELETE across all users' workflows |
| 26 | **ADDED** | `src/app/api/admin/logs/route.ts` | Admin GET filtered logs & DELETE old/all logs |

---

## Full Code of Key Files

### 1. `next.config.ts` (UPDATED)
*Added `cloudflare:sockets` external handling for Cloudflare Workers SMTPS Gmail alerts*

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ['cloudflare:sockets'],
  webpack: (config, { isServer }) => {
    if (isServer) {
      const prev = config.externals;
      const cfExternal = { 'cloudflare:sockets': 'commonjs cloudflare:sockets' };
      config.externals = Array.isArray(prev)
        ? [...prev, cfExternal]
        : prev
          ? [prev, cfExternal]
          : [cfExternal];
    }
    return config;
  },
};

export default nextConfig;
```

### 2. `src/types/cloudflare-sockets.d.ts` (ADDED)
*TypeScript declaration for `cloudflare:sockets`*

```ts
declare module 'cloudflare:sockets' {
  export interface SocketAddress {
    hostname: string;
    port: number;
  }
  export interface SocketOptions {
    secureTransport?: 'off' | 'on' | 'starttls';
    allowHalfOpen?: boolean;
  }
  export interface Socket {
    readonly readable: ReadableStream<Uint8Array>;
    readonly writable: WritableStream<Uint8Array>;
    readonly closed: Promise<void>;
    readonly opened: Promise<{ remoteAddress?: string; localAddress?: string }>;
    close(): Promise<void>;
    startTls(): Socket;
  }
  export function connect(address: SocketAddress | string, options?: SocketOptions): Socket;
}
```

### 3. `src/lib/types.ts` (UPDATED)
*Added `app_key`/`app_name` grouping, `UserAlertSettings` Gmail fields, `max_registered_users`, `invite_code`, `favicon_url`, `logo_url`, `is_blocked`, and webhook catch types*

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
  is_blocked?: boolean;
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
  seeded_modules_v1?: boolean;
  seeded_modules_v3?: boolean;
  seeded_modules_v4?: boolean;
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
  output?: Record<string, unknown>;
  error?: string;
}
```

### 4. `src/lib/telegram-utils.ts` (ADDED)
*Auto-converts `t.me/c/...` links to `-100...` Chat ID & ignores `thread_id=1` (General topic)*

```ts
export interface NormalizedTelegramTarget {
  chatId: string;
  threadId?: number;
  note?: string;
}

export function normalizeTelegramTarget(rawChatId: string, rawThreadId?: string): NormalizedTelegramTarget {
  let chat = (rawChatId || '').trim();
  let threadRaw = (rawThreadId || '').trim();
  let note: string | undefined;

  // Handle pasted private Telegram links like https://t.me/c/3736021533/1 or https://t.me/c/3736021533/8/42
  const privateLink = /(?:https?:\/\/)?(?:www\.)?t\.me\/c\/(\d+)(?:\/(\d+))?(?:\/(\d+))?/i.exec(chat);
  if (privateLink) {
    chat = `-100${privateLink[1]}`;
    if (!threadRaw && privateLink[3] && privateLink[2]) {
      threadRaw = privateLink[2];
    } else if (!threadRaw && privateLink[2] && privateLink[2] !== '1') {
      threadRaw = privateLink[2];
    }
    note = `Converted t.me/c link to ${chat}`;
  } else {
    // Public link like https://t.me/channelname/123
    const publicLink = /(?:https?:\/\/)?(?:www\.)?t\.me\/([a-zA-Z0-9_]{4,})(?:\/(\d+))?/i.exec(chat);
    if (publicLink && publicLink[1].toLowerCase() !== 'c') {
      chat = `@${publicLink[1]}`;
    }
  }

  // If someone pasted a t.me/c/... link inside Thread ID box
  const threadLink = /(?:https?:\/\/)?(?:www\.)?t\.me\/c\/\d+\/(\d+)(?:\/\d+)?/i.exec(threadRaw);
  if (threadLink) {
    threadRaw = threadLink[1];
  }

  // Telegram General topic has id=1, which MUST be omitted from message_thread_id
  let threadId: number | undefined;
  if (threadRaw && /^\d+$/.test(threadRaw)) {
    const parsed = Number(threadRaw);
    if (parsed > 1) {
      threadId = parsed;
    } else {
      note = 'Ignored thread_id=1 (General topic sends without message_thread_id).';
    }
  }

  return { chatId: chat, threadId, note };
}
```

### 5. `src/lib/smtp-gmail.ts` (ADDED)
*Zero-dependency SMTPS client (`smtp.gmail.com:465`) using Personal Gmail 16-char App Password + Apps Script HTTPS Relay fallback*

```ts
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(input: string): string {
  const bytes = encoder.encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function sanitizeHeader(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function dotStuff(body: string): string {
  return body.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');
}

class SmtpLineReader {
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private buffer = '';

  constructor(readable: ReadableStream<Uint8Array>) {
    this.reader = readable.getReader();
  }

  async readResponse(): Promise<{ code: number; text: string }> {
    const lines: string[] = [];
    while (true) {
      let nlIdx = this.buffer.indexOf('\n');
      while (nlIdx === -1) {
        const { done, value } = await this.reader.read();
        if (done) {
          throw new Error(`SMTP connection closed unexpectedly. Partial: ${lines.join(' ')}`);
        }
        this.buffer += decoder.decode(value, { stream: true });
        nlIdx = this.buffer.indexOf('\n');
      }
      const line = this.buffer.slice(0, nlIdx).replace(/\r$/, '');
      this.buffer = this.buffer.slice(nlIdx + 1);
      lines.push(line);

      // Final line of SMTP reply has space at index 3 (e.g. "250 OK"), continuation has "-" ("250-SIZE")
      if (/^\d{3} /.test(line) || /^\d{3}$/.test(line)) {
        return {
          code: Number(line.slice(0, 3)),
          text: lines.join('\n'),
        };
      }
    }
  }

  async release() {
    try {
      this.reader.releaseLock();
    } catch {
      // ignore
    }
  }
}

export async function sendViaGmailAppPassword(params: {
  gmailUser: string;
  appPassword: string;
  toEmail: string;
  subject: string;
  body: string;
  fromName?: string;
}): Promise<void> {
  const user = params.gmailUser.trim();
  const cleanPass = params.appPassword.replace(/\s+/g, '');
  const to = params.toEmail.trim();
  if (!user || !cleanPass || !to) {
    throw new Error('Gmail address, 16-char App Password, and recipient email are required.');
  }

  // Dynamic import with webpackIgnore so Next.js doesn't try to bundle Workers built-in module
  let socketsMod: { connect: (addr: { hostname: string; port: number }, opts?: { secureTransport?: 'off' | 'on' | 'starttls' }) => { readable: ReadableStream<Uint8Array>; writable: WritableStream<Uint8Array>; close(): Promise<void> } };
  try {
    socketsMod = await import(/* webpackIgnore: true */ 'cloudflare:sockets');
  } catch {
    throw new Error(
      'Direct Gmail SMTP (cloudflare:sockets) is only available on Cloudflare Workers runtime. Use a Gmail Apps Script Relay URL for local Node testing.'
    );
  }

  const socket = socketsMod.connect(
    { hostname: 'smtp.gmail.com', port: 465 },
    { secureTransport: 'on' }
  );

  const writer = socket.writable.getWriter();
  const reader = new SmtpLineReader(socket.readable);

  const send = async (cmd: string, expectedCodes: number[]) => {
    await writer.write(encoder.encode(`${cmd}\r\n`));
    const res = await reader.readResponse();
    if (!expectedCodes.includes(res.code)) {
      throw new Error(`Gmail SMTP error (${res.code}) after "${cmd.split(' ')[0]}": ${res.text.slice(0, 180)}`);
    }
    return res;
  };

  try {
    const greet = await reader.readResponse();
    if (greet.code !== 220) {
      throw new Error(`Gmail SMTP greeting failed (${greet.code}): ${greet.text.slice(0, 180)}`);
    }

    await send('EHLO sparkflow.workers.dev', [250]);
    await send('AUTH LOGIN', [334]);
    await send(toBase64(user), [334]);
    await send(toBase64(cleanPass), [235]);
    await send(`MAIL FROM:<${user}>`, [250]);
    await send(`RCPT TO:<${to}>`, [250, 251]);
    await send('DATA', [354]);

    const fromDisplay = sanitizeHeader(params.fromName || 'Sparkflow Alerts');
    const subjectSafe = `=?UTF-8?B?${toBase64(sanitizeHeader(params.subject))}?=`;
    const isHtml = /<[a-z][\s\S]*>/i.test(params.body);

    const mimeLines = [
      `From: "${fromDisplay}" <${user}>`,
      `To: <${to}>`,
      `Subject: ${subjectSafe}`,
      `Date: ${new Date().toUTCString()}`,
      `MIME-Version: 1.0`,
      isHtml
        ? `Content-Type: text/html; charset=UTF-8`
        : `Content-Type: text/plain; charset=UTF-8`,
      `Content-Transfer-Encoding: 8bit`,
      ``,
      dotStuff(params.body),
      `.`,
    ].join('\r\n');

    await writer.write(encoder.encode(`${mimeLines}\r\n`));
    const dataRes = await reader.readResponse();
    if (dataRes.code !== 250) {
      throw new Error(`Gmail SMTP DATA rejected (${dataRes.code}): ${dataRes.text.slice(0, 180)}`);
    }

    await writer.write(encoder.encode('QUIT\r\n')).catch(() => {});
  } finally {
    await reader.release();
    try {
      writer.releaseLock();
    } catch {
      // ignore
    }
    await socket.close().catch(() => {});
  }
}

export async function sendViaGmailAppsScriptRelay(params: {
  relayUrl: string;
  toEmail: string;
  subject: string;
  body: string;
}): Promise<void> {
  const url = params.relayUrl.trim();
  if (!url.startsWith('https://')) {
    throw new Error('Gmail Apps Script Relay URL must start with https://');
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to: params.toEmail.trim(),
      subject: params.subject,
      body: params.body,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`Gmail Relay failed (${res.status}): ${t.slice(0, 200)}`);
  }
}
```

### 6. `src/lib/alerts.ts` (UPDATED)
*Unified failure alert dispatcher supporting Telegram + Personal Gmail App Password + Gmail Relay + Resend + Brevo*

```ts
import { decrypt, isEncrypted } from './crypto';
import { getSystemSettings } from './firebase/bootstrap';
import { fsGetDoc } from './firebase/firestore-rest';
import { sendViaGmailAppPassword, sendViaGmailAppsScriptRelay } from './smtp-gmail';
import { normalizeTelegramTarget } from './telegram-utils';
import type { AlertChannel, Profile, UserAlertSettings, Workflow } from './types';

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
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
        html: params.body.includes('<')
          ? params.body
          : `<pre style="font-family:sans-serif;white-space:pre-wrap;">${escapeHtml(params.body)}</pre>`,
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

export async function sendEmailFromSettings(params: {
  acct?: UserAlertSettings;
  toEmail: string;
  subject: string;
  body: string;
  siteName?: string;
}): Promise<string> {
  const { acct, toEmail, subject, body, siteName } = params;
  const userProvider = acct?.email_provider;

  // 1) User's personal Gmail App Password
  if (userProvider === 'gmail' && acct?.gmail_user && acct?.gmail_app_password && isEncrypted(acct.gmail_app_password)) {
    const appPass = await decrypt(acct.gmail_app_password);
    await sendViaGmailAppPassword({
      gmailUser: acct.gmail_user,
      appPassword: appPass,
      toEmail,
      subject,
      body,
      fromName: `${siteName || 'Sparkflow'} Alerts`,
    });
    return 'sent_gmail_smtp';
  }

  // 2) User's Google Apps Script Gmail Relay URL
  if (userProvider === 'gmail_relay' && acct?.gmail_relay_url) {
    await sendViaGmailAppsScriptRelay({
      relayUrl: acct.gmail_relay_url,
      toEmail,
      subject,
      body,
    });
    return 'sent_gmail_relay';
  }

  // 3) User's Resend / Brevo API key
  if (
    (userProvider === 'resend' || userProvider === 'brevo') &&
    acct?.email_api_key &&
    isEncrypted(acct.email_api_key) &&
    acct?.email_from
  ) {
    await sendEmailViaRest({
      provider: userProvider,
      apiKey: await decrypt(acct.email_api_key),
      fromEmail: acct.email_from,
      toEmail,
      subject,
      body,
    });
    return `sent_${userProvider}`;
  }

  // 4) Fallback to Admin Global Email Provider
  const sys = await getSystemSettings();
  if (sys.email_provider === 'gmail' && sys.gmail_user && sys.gmail_app_password && isEncrypted(sys.gmail_app_password)) {
    await sendViaGmailAppPassword({
      gmailUser: sys.gmail_user,
      appPassword: await decrypt(sys.gmail_app_password),
      toEmail,
      subject,
      body,
      fromName: `${sys.site_name || 'Sparkflow'} Alerts`,
    });
    return 'sent_system_gmail';
  }
  if (sys.email_provider === 'gmail_relay' && sys.gmail_relay_url) {
    await sendViaGmailAppsScriptRelay({
      relayUrl: sys.gmail_relay_url,
      toEmail,
      subject,
      body,
    });
    return 'sent_system_gmail_relay';
  }
  if (
    (sys.email_provider === 'resend' || sys.email_provider === 'brevo') &&
    sys.email_api_key &&
    isEncrypted(sys.email_api_key) &&
    sys.email_from
  ) {
    await sendEmailViaRest({
      provider: sys.email_provider,
      apiKey: await decrypt(sys.email_api_key),
      fromEmail: sys.email_from,
      toEmail,
      subject,
      body,
    });
    return `sent_system_${sys.email_provider}`;
  }

  throw new Error('No email alert provider configured (add Personal Gmail App Password in Alerts page or Admin System Settings).');
}

export async function sendTelegramAlertMessage(params: {
  botToken: string;
  rawChatId: string;
  rawThreadId?: string;
  text: string;
}): Promise<void> {
  const target = normalizeTelegramTarget(params.rawChatId, params.rawThreadId);
  if (!target.chatId) {
    throw new Error('Telegram Chat ID is required.');
  }
  const body: Record<string, unknown> = {
    chat_id: target.chatId,
    text: params.text,
    disable_web_page_preview: true,
  };
  if (target.threadId) {
    body.message_thread_id = target.threadId;
  }
  const tgRes = await fetch(`https://api.telegram.org/bot${params.botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12_000),
  });
  const j = (await tgRes.json().catch(() => ({}))) as { ok?: boolean; description?: string };
  if (!tgRes.ok || !j.ok) {
    throw new Error(j.description || `Telegram alert failed (${tgRes.status}).`);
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
  const [profile, sys] = await Promise.all([
    fsGetDoc<Profile>(`profiles/${workflow.user_id}`).catch(() => null),
    getSystemSettings().catch(() => null),
  ]);
  const acct = profile?.alert_settings;
  const siteName = sys?.site_name || 'Sparkflow';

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
    `${siteName} Automation Failed`,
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
      const rawChatId = (wfCfg?.telegram_chat_id || (useDefaults ? acct?.telegram_chat_id : '') || '').trim();
      const rawThreadId = (wfCfg?.telegram_thread_id || (useDefaults ? acct?.telegram_thread_id : '') || '').trim();

      if (encBot && rawChatId) {
        const botToken = await decrypt(encBot);
        await sendTelegramAlertMessage({
          botToken,
          rawChatId,
          rawThreadId,
          text: plainMessage,
        });
        outcome.telegram = 'sent';
      } else {
        outcome.telegram = 'missing_bot_token_or_chat_id';
      }
    } catch (err) {
      outcome.telegram = err instanceof Error ? err.message.slice(0, 140) : 'error';
    }
  }

  if (channel === 'email' || channel === 'both') {
    try {
      const toEmail = (
        wfCfg?.email_to ||
        (useDefaults ? acct?.email_to || acct?.gmail_user : '') ||
        profile?.email ||
        ''
      ).trim();

      if (!toEmail) {
        outcome.email = 'missing_recipient_email';
      } else {
        outcome.email = await sendEmailFromSettings({
          acct: useDefaults ? acct : undefined,
          toEmail,
          subject: `[${siteName}] Failed: ${workflow.name}`,
          body: plainMessage,
          siteName,
        });
      }
    } catch (err) {
      outcome.email = err instanceof Error ? err.message.slice(0, 140) : 'error';
    }
  }

  return outcome;
}
```

### 7. `src/lib/module-catalog.ts` (UPDATED)
*53 Make.com & n8n-style modules across 25 apps*

```ts
import type { ModuleDefinition } from './types';

export const CORE_MODULE_CATALOG: Omit<ModuleDefinition, 'id'>[] = [
  // ======================== TRIGGERS ========================
  {
    slug: 'webhook_trigger',
    name: 'Custom Webhook Trigger',
    app_key: 'webhooks',
    app_name: 'Webhooks',
    app_color: '#8b5cf6',
    app_icon: 'Webhook',
    description: 'Receive live HTTP data 24/7 (JSON, Form, Query Params, Raw Body, Signed Secret, or Mailhook) with real-time catching.',
    category: 'trigger',
    icon: 'Webhook',
    color: '#8b5cf6',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'webhook_name', label: 'Webhook Name', type: 'text', required: true, placeholder: 'e.g., Video Auto-Post Trigger' },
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
        label: 'Verification Secret',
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
          { label: 'Return Full Result (after run finishes)', value: 'after_complete' },
          { label: 'Quick 200 JSON Ack', value: 'quick_ack' },
        ],
      },
      { key: 'custom_response', label: 'Custom JSON Response (optional)', type: 'json', placeholder: '{"received": true}' },
    ],
    output_fields: [
      { key: 'video_url', label: 'video_url (sample)', type: 'url' },
      { key: 'image_url', label: 'image_url (sample)', type: 'url' },
      { key: 'file_url', label: 'file_url (sample)', type: 'url' },
      { key: 'title', label: 'title (sample)', type: 'string' },
      { key: 'description', label: 'description (sample)', type: 'string' },
      { key: 'hashtags', label: 'hashtags (sample)', type: 'string' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 1,
  },
  {
    slug: 'schedule_trigger',
    name: 'Schedule / Cron Trigger',
    app_key: 'schedule',
    app_name: 'Schedule',
    app_color: '#7c3aed',
    app_icon: 'Clock',
    description: 'Run workflow on schedule using Cloudflare Cron or cron-job.org pinging this webhook URL.',
    category: 'trigger',
    icon: 'Clock',
    color: '#7c3aed',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'schedule_name', label: 'Schedule Name', type: 'text', required: true, placeholder: 'Daily Morning Post' },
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
      { key: 'cron_expression', label: 'Custom Cron (UTC)', type: 'text', placeholder: '0 9 * * *', show_if: { key: 'interval', equals: 'custom' } },
      { key: 'seed_payload', label: 'Default Trigger JSON', type: 'json', placeholder: '{"source": "schedule"}' },
    ],
    output_fields: [
      { key: 'triggered_at', label: 'triggered_at', type: 'string' },
      { key: 'schedule_name', label: 'schedule_name', type: 'string' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 2,
  },
  {
    slug: 'manual_trigger',
    name: 'Manual / Test JSON Trigger',
    app_key: 'webhooks',
    app_name: 'Webhooks',
    app_color: '#8b5cf6',
    app_icon: 'Webhook',
    description: 'Start an automation manually from the Live Test button with custom JSON.',
    category: 'trigger',
    icon: 'Play',
    color: '#a855f7',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'trigger_name', label: 'Trigger Label', type: 'text', required: true, placeholder: 'Manual Trigger' },
      { key: 'sample_json', label: 'Default JSON Input', type: 'json', placeholder: '{"title": "Demo", "video_url": "https://example.com/demo.mp4"}' },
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
    name: 'Download File (Auto Extension Detect)',
    app_key: 'http',
    app_name: 'HTTP / Files',
    app_color: '#0ea5e9',
    app_icon: 'Globe',
    description: 'Download any URL (.mp4, .pdf, .mp3, .jpg, .zip) via Web Streams & auto-detect file type, extension & MIME.',
    category: 'http',
    icon: 'Download',
    color: '#0ea5e9',
    endpoint_template: null,
    http_method: 'GET',
    config_schema: [
      { key: 'url_field', label: 'File / Video / Image URL', type: 'variable_mapper', required: true, placeholder: '{{video_url}} or https://...' },
      { key: 'method', label: 'HTTP Method', type: 'select', default_value: 'GET', options: ['GET', 'POST'] },
      { key: 'custom_filename', label: 'Override File Name (optional)', type: 'text', placeholder: 'Auto name + extension if blank' },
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
      { key: 'auth_token', label: 'Auth Token / API Key', type: 'password_encrypted', show_if: { key: 'auth_type', equals: ['bearer', 'api_key'] } },
      { key: 'auth_header_name', label: 'Header Name', type: 'text', default_value: 'X-API-Key', show_if: { key: 'auth_type', equals: 'api_key' } },
      { key: 'headers', label: 'Extra Headers (key: value)', type: 'key_value', placeholder: 'User-Agent: Sparkflow/4.0' },
      {
        key: 'content_type',
        label: 'Fallback MIME Type',
        type: 'select',
        default_value: '',
        options: [
          { label: 'Auto Detect (Recommended)', value: '' },
          { label: 'Video MP4', value: 'video/mp4' },
          { label: 'Audio MP3', value: 'audio/mpeg' },
          { label: 'PDF Document', value: 'application/pdf' },
          { label: 'Image JPEG', value: 'image/jpeg' },
          { label: 'Image PNG', value: 'image/png' },
          { label: 'ZIP Archive', value: 'application/zip' },
        ],
      },
    ],
    output_fields: [
      { key: 'file_name', label: 'file_name', type: 'string' },
      { key: 'file_extension', label: 'file_extension (.mp4/.pdf/.mp3)', type: 'string' },
      { key: 'file_type', label: 'file_type (video/audio/document/image)', type: 'string' },
      { key: 'file_label', label: 'file_label', type: 'string' },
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
    name: 'Make a REST Request (GET/POST/PUT)',
    app_key: 'http',
    app_name: 'HTTP / Files',
    app_color: '#0ea5e9',
    app_icon: 'Globe',
    description: 'Call any external REST API endpoint with custom headers, query params, auth, and dynamic JSON/form body.',
    category: 'http',
    icon: 'Globe',
    color: '#0284c7',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'url', label: 'Request URL', type: 'url', required: true, placeholder: 'https://api.example.com/v1/items' },
      { key: 'method', label: 'HTTP Method', type: 'select', default_value: 'GET', options: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] },
      { key: 'query_params', label: 'Query Params (key: value)', type: 'key_value' },
      { key: 'headers', label: 'Headers (key: value)', type: 'key_value', placeholder: 'Content-Type: application/json' },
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
      { key: 'auth_secret', label: 'Secret / Token', type: 'password_encrypted', show_if: { key: 'auth_type', equals: ['bearer', 'api_key', 'basic'] } },
      { key: 'auth_header_name', label: 'API Key Header Name', type: 'text', default_value: 'X-API-Key', show_if: { key: 'auth_type', equals: 'api_key' } },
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
      { key: 'body', label: 'Request Body', type: 'textarea', placeholder: '{"title": "{{title}}"}', show_if: { key: 'method', equals: ['POST', 'PUT', 'PATCH'] } },
      { key: 'fail_on_error', label: 'Fail on HTTP status >= 400', type: 'toggle', default_value: 'true' },
    ],
    output_fields: [
      { key: 'status', label: 'status code', type: 'number' },
      { key: 'ok', label: 'ok', type: 'boolean' },
      { key: 'json', label: 'json response', type: 'object' },
      { key: 'body', label: 'raw body', type: 'string' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 11,
  },

  // ======================== FLOW CONTROL ========================
  {
    slug: 'flow_router',
    name: 'Router (Multi-Branch Split)',
    app_key: 'flow',
    app_name: 'Flow Control',
    app_color: '#f59e0b',
    app_icon: 'GitBranch',
    description: 'Send same data/file simultaneously to Facebook, YouTube, Instagram, Telegram, etc. with branch filters.',
    category: 'flow',
    icon: 'GitBranch',
    color: '#f59e0b',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      {
        key: 'execution_mode',
        label: 'Execution Mode',
        type: 'select',
        default_value: 'parallel',
        options: [
          { label: 'Parallel (All routes at once)', value: 'parallel' },
          { label: 'Sequential (One by one)', value: 'sequential' },
        ],
      },
    ],
    output_fields: [
      { key: 'matched_branches', label: 'matched_branches', type: 'number' },
      { key: 'branch_results', label: 'branch_results', type: 'array' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 20,
  },
  {
    slug: 'flow_switch',
    name: 'Switch (Rule-Based Route)',
    app_key: 'flow',
    app_name: 'Flow Control',
    app_color: '#f59e0b',
    app_icon: 'GitBranch',
    description: 'Route incoming items based on detected file type (.mp4/.pdf/.mp3) or field value.',
    category: 'flow',
    icon: 'Split',
    color: '#d97706',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'switch_field', label: 'Field to Evaluate', type: 'variable_mapper', default_value: '{{file_type}}' },
    ],
    output_fields: [{ key: 'matched_branches', label: 'matched_branches', type: 'number' }],
    is_active: true,
    is_system: true,
    sort_order: 21,
  },
  {
    slug: 'flow_filter',
    name: 'Filter / IF Condition',
    app_key: 'flow',
    app_name: 'Flow Control',
    app_color: '#f59e0b',
    app_icon: 'GitBranch',
    description: 'Allow data to continue only when condition matches.',
    category: 'flow',
    icon: 'Filter',
    color: '#ea580c',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'field', label: 'Field / Variable', type: 'variable_mapper', required: true, placeholder: '{{file_type}}' },
      {
        key: 'operator',
        label: 'Operator',
        type: 'select',
        default_value: 'equals',
        options: [
          { label: 'Equals', value: 'equals' },
          { label: 'Not Equals', value: 'not_equals' },
          { label: 'Contains', value: 'contains' },
          { label: 'Does Not Contain', value: 'not_contains' },
          { label: 'Starts With', value: 'starts_with' },
          { label: 'Ends With', value: 'ends_with' },
          { label: 'Exists', value: 'exists' },
          { label: 'Is Empty', value: 'not_exists' },
          { label: 'Greater Than', value: 'greater_than' },
          { label: 'Less Than', value: 'less_than' },
          { label: 'Matches Regex', value: 'regex' },
        ],
      },
      { key: 'value', label: 'Compare Value', type: 'text', placeholder: 'video' },
    ],
    output_fields: [{ key: 'passed', label: 'passed', type: 'boolean' }],
    is_active: true,
    is_system: true,
    sort_order: 22,
  },
  {
    slug: 'flow_split_iterator',
    name: 'Split / Iterator (Loop Array)',
    app_key: 'flow',
    app_name: 'Flow Control',
    app_color: '#f59e0b',
    app_icon: 'GitBranch',
    description: 'Loop over an array or comma-separated list (up to 25 items per run).',
    category: 'flow',
    icon: 'Layers',
    color: '#ca8a04',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'array_field', label: 'Array / List Variable', type: 'variable_mapper', required: true, placeholder: '{{items}}' },
      { key: 'delimiter', label: 'Delimiter (if text)', type: 'text', default_value: ',' },
      { key: 'max_items', label: 'Max Items (1-25)', type: 'number', default_value: '10' },
    ],
    output_fields: [
      { key: 'item', label: 'item', type: 'string' },
      { key: 'item_index', label: 'item_index', type: 'number' },
      { key: 'total_items', label: 'total_items', type: 'number' },
    ],
    is_active: true,
    is_system: true,
    sort_order: 23,
  },
  {
    slug: 'flow_aggregator',
    name: 'Text / Array Aggregator',
    app_key: 'flow',
    app_name: 'Flow Control',
    app_color: '#f59e0b',
    app_icon: 'GitBranch',
    description: 'Join multiple items/arrays into a single string.',
    category: 'flow',
    icon: 'Combine',
    color: '#b45309',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'source_field', label: 'Source Array / Variable', type: 'variable_mapper', required: true },
      { key: 'separator', label: 'Separator', type: 'text', default_value: '\\n' },
      { key: 'output_key', label: 'Output Key', type: 'text', default_value: 'combined_text' },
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
    name: 'Set Variable / Transform Text',
    app_key: 'flow',
    app_name: 'Flow Control',
    app_color: '#f59e0b',
    app_icon: 'GitBranch',
    description: 'Create variables, transform case/slug/trim, or parse JSON.',
    category: 'flow',
    icon: 'Braces',
    color: '#0891b2',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'key_name', label: 'Variable Name', type: 'text', required: true, placeholder: 'clean_caption' },
      { key: 'value_template', label: 'Value / Template', type: 'textarea', required: true, placeholder: '{{title}} {{hashtags}}' },
      {
        key: 'transform',
        label: 'Transform',
        type: 'select',
        default_value: 'none',
        options: [
          { label: 'None', value: 'none' },
          { label: 'Trim', value: 'trim' },
          { label: 'UPPERCASE', value: 'uppercase' },
          { label: 'lowercase', value: 'lowercase' },
          { label: 'Slugify', value: 'slugify' },
          { label: 'Parse JSON', value: 'json_parse' },
          { label: 'JSON Stringify', value: 'json_stringify' },
          { label: 'Text Length', value: 'length' },
        ],
      },
      { key: 'extra_json', label: 'Extra Variables JSON (optional)', type: 'json' },
    ],
    output_fields: [{ key: 'value', label: 'value', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 25,
  },
  {
    slug: 'flow_delay',
    name: 'Delay / Sleep (1-10s)',
    app_key: 'flow',
    app_name: 'Flow Control',
    app_color: '#f59e0b',
    app_icon: 'GitBranch',
    description: 'Pause briefly between API calls.',
    category: 'flow',
    icon: 'Timer',
    color: '#64748b',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'seconds', label: 'Seconds (max 10)', type: 'number', default_value: '2', required: true },
    ],
    output_fields: [{ key: 'slept_ms', label: 'slept_ms', type: 'number' }],
    is_active: true,
    is_system: true,
    sort_order: 26,
  },

  // ======================== TELEGRAM (9 ACTIONS!) ========================
  {
    slug: 'telegram_send_message',
    name: 'Send Text Message',
    app_key: 'telegram',
    app_name: 'Telegram',
    app_color: '#0088cc',
    app_icon: 'Send',
    description: 'Send text message to any Telegram chat, channel, group, or topic (auto-ignores thread_id=1 & converts t.me/c links).',
    category: 'telegram',
    icon: 'MessageSquare',
    color: '#0088cc',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Bot Token (Encrypted)', type: 'password_encrypted', required: true, placeholder: '123456:ABC...' },
      { key: 'chat_id', label: 'Chat ID / @channel / t.me link', type: 'text', required: true, placeholder: '-1003736021533' },
      { key: 'thread_id', label: 'Topic / Thread ID (blank for General)', type: 'text', placeholder: 'Leave empty for General / Channel' },
      { key: 'text', label: 'Message Text', type: 'textarea', required: true, placeholder: '{{title}}\n{{description}}' },
      { key: 'parse_mode', label: 'Parse Mode', type: 'select', default_value: 'HTML', options: [{ label: 'Plain Text', value: '' }, { label: 'HTML', value: 'HTML' }, { label: 'Markdown', value: 'Markdown' }] },
      { key: 'disable_web_page_preview', label: 'Hide link previews', type: 'toggle', default_value: 'false' },
      { key: 'disable_notification', label: 'Send silently', type: 'toggle', default_value: 'false' },
    ],
    output_fields: [{ key: 'message_id', label: 'message_id', type: 'number' }, { key: 'telegram_method', label: 'telegram_method', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 30,
  },
  {
    slug: 'telegram_send_photo',
    name: 'Send Photo / Image',
    app_key: 'telegram',
    app_name: 'Telegram',
    app_color: '#0088cc',
    app_icon: 'Send',
    description: 'Send downloaded image or image URL to Telegram.',
    category: 'telegram',
    icon: 'Image',
    color: '#0284c7',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Bot Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'chat_id', label: 'Chat ID / @channel / t.me link', type: 'text', required: true, placeholder: '-1003736021533' },
      { key: 'thread_id', label: 'Topic / Thread ID (blank for General)', type: 'text', placeholder: 'Leave empty for General' },
      { key: 'media_url', label: 'Photo URL (optional if downloaded)', type: 'variable_mapper', placeholder: '{{image_url}}' },
      { key: 'caption', label: 'Caption', type: 'textarea', placeholder: '{{title}}' },
      { key: 'parse_mode', label: 'Parse Mode', type: 'select', default_value: 'HTML', options: [{ label: 'Plain Text', value: '' }, { label: 'HTML', value: 'HTML' }, { label: 'Markdown', value: 'Markdown' }] },
    ],
    output_fields: [{ key: 'message_id', label: 'message_id', type: 'number' }, { key: 'file_id', label: 'file_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 31,
  },
  {
    slug: 'telegram_send_video',
    name: 'Send Video',
    app_key: 'telegram',
    app_name: 'Telegram',
    app_color: '#0088cc',
    app_icon: 'Send',
    description: 'Upload downloaded video or .mp4 URL to Telegram.',
    category: 'telegram',
    icon: 'Film',
    color: '#0369a1',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Bot Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'chat_id', label: 'Chat ID / @channel / t.me link', type: 'text', required: true },
      { key: 'thread_id', label: 'Topic / Thread ID (blank for General)', type: 'text' },
      { key: 'media_url', label: 'Video URL (optional if downloaded)', type: 'variable_mapper', placeholder: '{{video_url}}' },
      { key: 'caption', label: 'Caption', type: 'textarea', placeholder: '{{title}}' },
    ],
    output_fields: [{ key: 'message_id', label: 'message_id', type: 'number' }, { key: 'file_id', label: 'file_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 32,
  },
  {
    slug: 'telegram_send_document',
    name: 'Send File / Document / PDF',
    app_key: 'telegram',
    app_name: 'Telegram',
    app_color: '#0088cc',
    app_icon: 'Send',
    description: 'Send PDF, ZIP, DOCX, XLSX, or any file to Telegram.',
    category: 'telegram',
    icon: 'FileText',
    color: '#06b6d4',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Bot Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'chat_id', label: 'Chat ID / @channel / t.me link', type: 'text', required: true },
      { key: 'thread_id', label: 'Topic / Thread ID (blank for General)', type: 'text' },
      { key: 'media_url', label: 'File URL (optional if downloaded)', type: 'variable_mapper', placeholder: '{{file_url}}' },
      { key: 'caption', label: 'Caption', type: 'textarea', placeholder: '{{file_name}}' },
    ],
    output_fields: [{ key: 'message_id', label: 'message_id', type: 'number' }, { key: 'file_id', label: 'file_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 33,
  },
  {
    slug: 'telegram_send_audio',
    name: 'Send Audio / Song (MP3)',
    app_key: 'telegram',
    app_name: 'Telegram',
    app_color: '#0088cc',
    app_icon: 'Send',
    description: 'Send .mp3, .wav, .m4a audio tracks with title & artist metadata.',
    category: 'telegram',
    icon: 'Music',
    color: '#0ea5e9',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Bot Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'chat_id', label: 'Chat ID / @channel / t.me link', type: 'text', required: true },
      { key: 'thread_id', label: 'Topic / Thread ID (blank for General)', type: 'text' },
      { key: 'media_url', label: 'Audio URL (optional if downloaded)', type: 'variable_mapper', placeholder: '{{audio_url}}' },
      { key: 'title', label: 'Song Title', type: 'text', placeholder: '{{title}}' },
      { key: 'performer', label: 'Artist / Performer', type: 'text' },
      { key: 'caption', label: 'Caption', type: 'textarea' },
    ],
    output_fields: [{ key: 'message_id', label: 'message_id', type: 'number' }],
    is_active: true,
    is_system: true,
    sort_order: 34,
  },
  {
    slug: 'telegram_auto_send',
    name: 'Smart Send (Auto File Type)',
    app_key: 'telegram',
    app_name: 'Telegram',
    app_color: '#0088cc',
    app_icon: 'Send',
    description: 'Automatically picks sendVideo, sendPhoto, sendAudio, sendDocument, or sendMessage from detected file type.',
    category: 'telegram',
    icon: 'Send',
    color: '#0088cc',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Bot Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'chat_id', label: 'Chat ID / @channel / t.me link', type: 'text', required: true },
      { key: 'thread_id', label: 'Topic / Thread ID (blank for General)', type: 'text' },
      { key: 'media_url', label: 'Fallback Media URL', type: 'variable_mapper' },
      { key: 'caption', label: 'Caption / Message', type: 'textarea', placeholder: '{{title}}\n{{file_label}}' },
      { key: 'parse_mode', label: 'Parse Mode', type: 'select', default_value: 'HTML', options: [{ label: 'Plain Text', value: '' }, { label: 'HTML', value: 'HTML' }, { label: 'Markdown', value: 'Markdown' }] },
      { key: 'disable_notification', label: 'Send silently', type: 'toggle', default_value: 'false' },
    ],
    output_fields: [{ key: 'message_id', label: 'message_id', type: 'number' }, { key: 'telegram_method', label: 'telegram_method', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 35,
  },
  {
    slug: 'telegram_send_animation',
    name: 'Send GIF / Animation',
    app_key: 'telegram',
    app_name: 'Telegram',
    app_color: '#0088cc',
    app_icon: 'Send',
    description: 'Send animated GIF or looping MP4 animation.',
    category: 'telegram',
    icon: 'Repeat',
    color: '#0284c7',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Bot Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'chat_id', label: 'Chat ID / @channel / t.me link', type: 'text', required: true },
      { key: 'thread_id', label: 'Topic / Thread ID (blank for General)', type: 'text' },
      { key: 'media_url', label: 'GIF URL', type: 'variable_mapper', required: true },
      { key: 'caption', label: 'Caption', type: 'textarea' },
    ],
    output_fields: [{ key: 'message_id', label: 'message_id', type: 'number' }],
    is_active: true,
    is_system: true,
    sort_order: 36,
  },
  {
    slug: 'telegram_edit_message',
    name: 'Edit Existing Message',
    app_key: 'telegram',
    app_name: 'Telegram',
    app_color: '#0088cc',
    app_icon: 'Send',
    description: 'Edit text of an already sent Telegram message using message_id.',
    category: 'telegram',
    icon: 'Pencil',
    color: '#0369a1',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Bot Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'chat_id', label: 'Chat ID / @channel', type: 'text', required: true },
      { key: 'message_id', label: 'Message ID', type: 'variable_mapper', required: true, placeholder: '{{message_id}}' },
      { key: 'text', label: 'New Text', type: 'textarea', required: true },
    ],
    output_fields: [{ key: 'ok', label: 'ok', type: 'boolean' }],
    is_active: true,
    is_system: true,
    sort_order: 37,
  },
  {
    slug: 'telegram_delete_message',
    name: 'Delete Message',
    app_key: 'telegram',
    app_name: 'Telegram',
    app_color: '#0088cc',
    app_icon: 'Send',
    description: 'Delete a Telegram message using chat_id and message_id.',
    category: 'telegram',
    icon: 'Trash2',
    color: '#075985',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'bot_token', label: 'Bot Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'chat_id', label: 'Chat ID / @channel', type: 'text', required: true },
      { key: 'message_id', label: 'Message ID', type: 'variable_mapper', required: true, placeholder: '{{message_id}}' },
    ],
    output_fields: [{ key: 'ok', label: 'ok', type: 'boolean' }],
    is_active: true,
    is_system: true,
    sort_order: 38,
  },

  // ======================== FACEBOOK (5 ACTIONS!) ========================
  {
    slug: 'facebook_video_uploader',
    name: 'Upload Page Video (Long / HD)',
    app_key: 'facebook',
    app_name: 'Facebook',
    app_color: '#1877f2',
    app_icon: 'Facebook',
    description: 'Upload video to Facebook Page (Graph API v21.0; direct <=15 MB, 4 MB resumable chunked >15 MB).',
    category: 'social',
    icon: 'Video',
    color: '#1877f2',
    endpoint_template: 'https://graph-video.facebook.com/v21.0/{page_id}/videos',
    http_method: 'POST',
    config_schema: [
      { key: 'page_id', label: 'Facebook Page ID', type: 'text', required: true },
      { key: 'page_access_token', label: 'Page Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'title', label: 'Video Title', type: 'text', placeholder: '{{title}}' },
      { key: 'caption', label: 'Video Description / Caption', type: 'textarea', placeholder: '{{title}}\n\n{{description}}' },
    ],
    output_fields: [{ key: 'fb_video_id', label: 'fb_video_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 40,
  },
  {
    slug: 'facebook_reel_uploader',
    name: 'Upload Facebook Reel (9:16)',
    app_key: 'facebook',
    app_name: 'Facebook',
    app_color: '#1877f2',
    app_icon: 'Facebook',
    description: 'Publish vertical Reels directly to a Facebook Page via Graph API v21.0 video_reels.',
    category: 'social',
    icon: 'Film',
    color: '#2563eb',
    endpoint_template: 'https://graph.facebook.com/v21.0/{page_id}/video_reels',
    http_method: 'POST',
    config_schema: [
      { key: 'page_id', label: 'Facebook Page ID', type: 'text', required: true },
      { key: 'page_access_token', label: 'Page Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'video_url', label: 'Public Reel Video URL (optional if downloaded)', type: 'variable_mapper', placeholder: '{{video_url}}' },
      { key: 'description', label: 'Reel Caption & Hashtags', type: 'textarea', placeholder: '{{title}} {{hashtags}}' },
    ],
    output_fields: [{ key: 'fb_reel_id', label: 'fb_reel_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 41,
  },
  {
    slug: 'facebook_photo_upload',
    name: 'Upload Page Photo',
    app_key: 'facebook',
    app_name: 'Facebook',
    app_color: '#1877f2',
    app_icon: 'Facebook',
    description: 'Upload a photo (URL or downloaded file) with caption to a Facebook Page.',
    category: 'social',
    icon: 'Image',
    color: '#1d4ed8',
    endpoint_template: 'https://graph.facebook.com/v21.0/{page_id}/photos',
    http_method: 'POST',
    config_schema: [
      { key: 'page_id', label: 'Facebook Page ID', type: 'text', required: true },
      { key: 'page_access_token', label: 'Page Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'image_url', label: 'Photo URL (optional if downloaded)', type: 'variable_mapper', placeholder: '{{image_url}}' },
      { key: 'caption', label: 'Photo Caption', type: 'textarea', required: true, placeholder: '{{title}}' },
    ],
    output_fields: [{ key: 'post_id', label: 'post_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 42,
  },
  {
    slug: 'facebook_post_creator',
    name: 'Create Page Text / Link Post',
    app_key: 'facebook',
    app_name: 'Facebook',
    app_color: '#1877f2',
    app_icon: 'Facebook',
    description: 'Publish text, link, or photo feed posts to a Facebook Page.',
    category: 'social',
    icon: 'Share2',
    color: '#1e40af',
    endpoint_template: 'https://graph.facebook.com/v21.0/{page_id}',
    http_method: 'POST',
    config_schema: [
      { key: 'page_id', label: 'Facebook Page ID', type: 'text', required: true },
      { key: 'page_access_token', label: 'Page Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'post_type', label: 'Post Type', type: 'select', default_value: 'feed', options: [{ label: 'Text / Link Post', value: 'feed' }, { label: 'Photo Post', value: 'photos' }] },
      { key: 'message', label: 'Message / Caption', type: 'textarea', required: true, placeholder: '{{title}}' },
      { key: 'link_or_photo_url', label: 'Link or Photo URL (optional)', type: 'variable_mapper', placeholder: '{{link}}' },
    ],
    output_fields: [{ key: 'post_id', label: 'post_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 43,
  },
  {
    slug: 'facebook_get_page_info',
    name: 'Get Page Info & Insights',
    app_key: 'facebook',
    app_name: 'Facebook',
    app_color: '#1877f2',
    app_icon: 'Facebook',
    description: 'Fetch Facebook Page name, followers count, and metadata.',
    category: 'social',
    icon: 'Database',
    color: '#1d4ed8',
    endpoint_template: 'https://graph.facebook.com/v21.0/{page_id}',
    http_method: 'GET',
    config_schema: [
      { key: 'page_id', label: 'Facebook Page ID', type: 'text', required: true },
      { key: 'page_access_token', label: 'Page Access Token (Encrypted)', type: 'password_encrypted', required: true },
    ],
    output_fields: [{ key: 'name', label: 'name', type: 'string' }, { key: 'followers_count', label: 'followers_count', type: 'number' }],
    is_active: true,
    is_system: true,
    sort_order: 44,
  },

  // ======================== YOUTUBE (4 ACTIONS!) ========================
  {
    slug: 'youtube_upload_long',
    name: 'Upload Long Video (YouTube)',
    app_key: 'youtube',
    app_name: 'YouTube',
    app_color: '#ff0000',
    app_icon: 'Youtube',
    description: 'Upload standard landscape YouTube video via YouTube Data API v3 resumable upload using OAuth Access Token.',
    category: 'video',
    icon: 'Youtube',
    color: '#ff0000',
    endpoint_template: 'https://www.googleapis.com/upload/youtube/v3/videos',
    http_method: 'POST',
    config_schema: [
      { key: 'access_token', label: 'YouTube OAuth Access Token (Encrypted)', type: 'password_encrypted', required: true, placeholder: 'ya29...' },
      { key: 'video_url', label: 'Video URL (optional if downloaded)', type: 'variable_mapper', placeholder: '{{video_url}}' },
      { key: 'title', label: 'Video Title', type: 'text', required: true, placeholder: '{{title}}' },
      { key: 'description', label: 'Description', type: 'textarea', placeholder: '{{description}}\n{{hashtags}}' },
      { key: 'tags', label: 'Tags (comma separated)', type: 'text', placeholder: 'news, viral, update' },
      {
        key: 'privacy_status',
        label: 'Privacy Status',
        type: 'select',
        default_value: 'private',
        options: [
          { label: 'Public', value: 'public' },
          { label: 'Unlisted', value: 'unlisted' },
          { label: 'Private', value: 'private' },
        ],
      },
      { key: 'category_id', label: 'Category ID', type: 'text', default_value: '22', placeholder: '22 (People & Blogs)' },
      { key: 'made_for_kids', label: 'Made for Kids', type: 'toggle', default_value: 'false' },
    ],
    output_fields: [{ key: 'youtube_video_id', label: 'youtube_video_id', type: 'string' }, { key: 'youtube_url', label: 'youtube_url', type: 'url' }],
    is_active: true,
    is_system: true,
    sort_order: 50,
  },
  {
    slug: 'youtube_upload_shorts',
    name: 'Upload YouTube Shorts (#Shorts)',
    app_key: 'youtube',
    app_name: 'YouTube',
    app_color: '#ff0000',
    app_icon: 'Youtube',
    description: 'Upload vertical Short video with automatic #Shorts tag formatting via YouTube Data API v3.',
    category: 'video',
    icon: 'Film',
    color: '#dc2626',
    endpoint_template: 'https://www.googleapis.com/upload/youtube/v3/videos',
    http_method: 'POST',
    config_schema: [
      { key: 'access_token', label: 'YouTube OAuth Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'video_url', label: 'Short Video URL (optional if downloaded)', type: 'variable_mapper', placeholder: '{{video_url}}' },
      { key: 'title', label: 'Shorts Title (auto adds #Shorts)', type: 'text', required: true, placeholder: '{{title}}' },
      { key: 'description', label: 'Description', type: 'textarea', placeholder: '{{description}} #Shorts' },
      { key: 'tags', label: 'Tags (comma separated)', type: 'text', placeholder: 'shorts, viral' },
      {
        key: 'privacy_status',
        label: 'Privacy Status',
        type: 'select',
        default_value: 'public',
        options: [
          { label: 'Public', value: 'public' },
          { label: 'Unlisted', value: 'unlisted' },
          { label: 'Private', value: 'private' },
        ],
      },
    ],
    output_fields: [{ key: 'youtube_video_id', label: 'youtube_video_id', type: 'string' }, { key: 'shorts_url', label: 'shorts_url', type: 'url' }],
    is_active: true,
    is_system: true,
    sort_order: 51,
  },
  {
    slug: 'youtube_update_video',
    name: 'Update Video Title / Tags',
    app_key: 'youtube',
    app_name: 'YouTube',
    app_color: '#ff0000',
    app_icon: 'Youtube',
    description: 'Update metadata (title, description, tags, privacy) on an existing YouTube video.',
    category: 'video',
    icon: 'Pencil',
    color: '#b91c1c',
    endpoint_template: 'https://www.googleapis.com/youtube/v3/videos?part=snippet,status',
    http_method: 'PUT',
    config_schema: [
      { key: 'access_token', label: 'YouTube OAuth Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'video_id', label: 'YouTube Video ID', type: 'variable_mapper', required: true, placeholder: '{{youtube_video_id}}' },
      { key: 'title', label: 'New Title', type: 'text', required: true },
      { key: 'description', label: 'New Description', type: 'textarea' },
      { key: 'privacy_status', label: 'Privacy', type: 'select', default_value: 'public', options: ['public', 'unlisted', 'private'] },
    ],
    output_fields: [{ key: 'youtube_video_id', label: 'youtube_video_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 52,
  },
  {
    slug: 'youtube_post_comment',
    name: 'Post Comment on Video',
    app_key: 'youtube',
    app_name: 'YouTube',
    app_color: '#ff0000',
    app_icon: 'Youtube',
    description: 'Post a top-level comment on any YouTube video.',
    category: 'video',
    icon: 'MessageSquare',
    color: '#ef4444',
    endpoint_template: 'https://www.googleapis.com/youtube/v3/commentThreads?part=snippet',
    http_method: 'POST',
    config_schema: [
      { key: 'access_token', label: 'YouTube OAuth Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'video_id', label: 'Video ID', type: 'variable_mapper', required: true, placeholder: '{{youtube_video_id}}' },
      { key: 'comment_text', label: 'Comment Text', type: 'textarea', required: true },
    ],
    output_fields: [{ key: 'comment_id', label: 'comment_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 53,
  },

  // ======================== INSTAGRAM (4 ACTIONS!) ========================
  {
    slug: 'instagram_media_publisher',
    name: 'Publish Reel (Video)',
    app_key: 'instagram',
    app_name: 'Instagram',
    app_color: '#e1306c',
    app_icon: 'Instagram',
    description: 'Publish Instagram Business Reel via Meta Graph API v21.0.',
    category: 'social',
    icon: 'Film',
    color: '#e1306c',
    endpoint_template: 'https://graph.facebook.com/v21.0/{ig_user_id}/media',
    http_method: 'POST',
    config_schema: [
      { key: 'ig_user_id', label: 'Instagram Business Account ID', type: 'text', required: true },
      { key: 'access_token', label: 'Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'media_type', label: 'Media Type', type: 'select', default_value: 'REELS', options: [{ label: 'Reel (Video URL)', value: 'REELS' }, { label: 'Image Post', value: 'IMAGE' }] },
      { key: 'media_url', label: 'Public Media URL', type: 'variable_mapper', required: true, placeholder: '{{video_url}}' },
      { key: 'caption', label: 'Caption', type: 'textarea', placeholder: '{{title}} {{hashtags}}' },
    ],
    output_fields: [{ key: 'ig_media_id', label: 'ig_media_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 60,
  },
  {
    slug: 'instagram_publish_photo',
    name: 'Publish Photo Post',
    app_key: 'instagram',
    app_name: 'Instagram',
    app_color: '#e1306c',
    app_icon: 'Instagram',
    description: 'Publish JPG/PNG image post to an Instagram Business account.',
    category: 'social',
    icon: 'Image',
    color: '#db2777',
    endpoint_template: 'https://graph.facebook.com/v21.0/{ig_user_id}/media',
    http_method: 'POST',
    config_schema: [
      { key: 'ig_user_id', label: 'Instagram Business Account ID', type: 'text', required: true },
      { key: 'access_token', label: 'Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'media_url', label: 'Public Image URL', type: 'variable_mapper', required: true, placeholder: '{{image_url}}' },
      { key: 'caption', label: 'Caption', type: 'textarea', placeholder: '{{title}}' },
    ],
    output_fields: [{ key: 'ig_media_id', label: 'ig_media_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 61,
  },
  {
    slug: 'instagram_publish_story',
    name: 'Publish Story (Photo / Video)',
    app_key: 'instagram',
    app_name: 'Instagram',
    app_color: '#e1306c',
    app_icon: 'Instagram',
    description: 'Publish an Instagram Story (image or video URL) via Graph API v21.0.',
    category: 'social',
    icon: 'Camera',
    color: '#be185d',
    endpoint_template: 'https://graph.facebook.com/v21.0/{ig_user_id}/media',
    http_method: 'POST',
    config_schema: [
      { key: 'ig_user_id', label: 'Instagram Business Account ID', type: 'text', required: true },
      { key: 'access_token', label: 'Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'story_kind', label: 'Story Type', type: 'select', default_value: 'IMAGE', options: [{ label: 'Image Story', value: 'IMAGE' }, { label: 'Video Story', value: 'VIDEO' }] },
      { key: 'media_url', label: 'Public Media URL', type: 'variable_mapper', required: true },
    ],
    output_fields: [{ key: 'ig_media_id', label: 'ig_media_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 62,
  },
  {
    slug: 'instagram_publish_carousel',
    name: 'Publish Carousel (Multi-Photo)',
    app_key: 'instagram',
    app_name: 'Instagram',
    app_color: '#e1306c',
    app_icon: 'Instagram',
    description: 'Create and publish a multi-image Instagram Carousel (comma-separated image URLs, 2-10 items).',
    category: 'social',
    icon: 'Layers',
    color: '#ec4899',
    endpoint_template: 'https://graph.facebook.com/v21.0/{ig_user_id}/media',
    http_method: 'POST',
    config_schema: [
      { key: 'ig_user_id', label: 'Instagram Business Account ID', type: 'text', required: true },
      { key: 'access_token', label: 'Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'image_urls', label: 'Image URLs (comma or newline separated)', type: 'textarea', required: true },
      { key: 'caption', label: 'Caption', type: 'textarea' },
    ],
    output_fields: [{ key: 'ig_media_id', label: 'ig_media_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 63,
  },

  // ======================== X (TWITTER) ========================
  {
    slug: 'x_create_post',
    name: 'Create Tweet / Post',
    app_key: 'x',
    app_name: 'X (Twitter)',
    app_color: '#111827',
    app_icon: 'Twitter',
    description: 'Publish a text post (up to 280 chars) to X via API v2 using OAuth 2.0 User Access Token.',
    category: 'social',
    icon: 'Twitter',
    color: '#111827',
    endpoint_template: 'https://api.twitter.com/2/tweets',
    http_method: 'POST',
    config_schema: [
      { key: 'access_token', label: 'OAuth 2.0 User Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'text', label: 'Post Text', type: 'textarea', required: true, placeholder: '{{title}}\n{{link}}' },
      { key: 'reply_to_tweet_id', label: 'Reply To Post ID (optional)', type: 'text' },
    ],
    output_fields: [{ key: 'tweet_id', label: 'tweet_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 70,
  },

  // ======================== LINKEDIN ========================
  {
    slug: 'linkedin_create_post',
    name: 'Create Text / Link Post',
    app_key: 'linkedin',
    app_name: 'LinkedIn',
    app_color: '#0a66c2',
    app_icon: 'Linkedin',
    description: 'Publish a post on a LinkedIn personal profile or company page via LinkedIn REST API.',
    category: 'social',
    icon: 'Linkedin',
    color: '#0a66c2',
    endpoint_template: 'https://api.linkedin.com/v2/ugcPosts',
    http_method: 'POST',
    config_schema: [
      { key: 'access_token', label: 'LinkedIn Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'author_urn', label: 'Author URN', type: 'text', required: true, placeholder: 'urn:li:person:XXXX or urn:li:organization:XXXX' },
      { key: 'text', label: 'Post Commentary', type: 'textarea', required: true, placeholder: '{{title}}\n{{description}}' },
      { key: 'article_url', label: 'Link URL (optional)', type: 'variable_mapper' },
    ],
    output_fields: [{ key: 'linkedin_post_id', label: 'linkedin_post_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 71,
  },

  // ======================== PINTEREST (2 ACTIONS) ========================
  {
    slug: 'pinterest_pin_creator',
    name: 'Create Image Pin',
    app_key: 'pinterest',
    app_name: 'Pinterest',
    app_color: '#e60023',
    app_icon: 'Bookmark',
    description: 'Publish an image Pin to a Pinterest Board via API v5.',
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
    sort_order: 72,
  },
  {
    slug: 'pinterest_create_board',
    name: 'Create Board',
    app_key: 'pinterest',
    app_name: 'Pinterest',
    app_color: '#e60023',
    app_icon: 'Bookmark',
    description: 'Create a new Pinterest Board via API v5.',
    category: 'social',
    icon: 'Folder',
    color: '#b91c1c',
    endpoint_template: 'https://api.pinterest.com/v5/boards',
    http_method: 'POST',
    config_schema: [
      { key: 'access_token', label: 'Pinterest Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'name', label: 'Board Name', type: 'text', required: true },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'privacy', label: 'Privacy', type: 'select', default_value: 'PUBLIC', options: ['PUBLIC', 'SECRET'] },
    ],
    output_fields: [{ key: 'board_id', label: 'board_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 73,
  },

  // ======================== TIKTOK / THREADS / REDDIT / BLUESKY ========================
  {
    slug: 'tiktok_publish_video',
    name: 'Post Video from URL (TikTok)',
    app_key: 'tiktok',
    app_name: 'TikTok',
    app_color: '#000000',
    app_icon: 'Video',
    description: 'Initialize direct TikTok video post from public URL via Content Posting API v2.',
    category: 'social',
    icon: 'Video',
    color: '#000000',
    endpoint_template: 'https://open.tiktokapis.com/v2/post/publish/video/init/',
    http_method: 'POST',
    config_schema: [
      { key: 'access_token', label: 'TikTok Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'video_url', label: 'Verified Public Video URL', type: 'variable_mapper', required: true },
      { key: 'title', label: 'Caption / Title', type: 'textarea', required: true, placeholder: '{{title}} {{hashtags}}' },
      { key: 'privacy_level', label: 'Privacy Level', type: 'select', default_value: 'SELF_ONLY', options: ['PUBLIC_TO_EVERYONE', 'MUTUAL_FOLLOW_FRIENDS', 'SELF_ONLY'] },
    ],
    output_fields: [{ key: 'publish_id', label: 'publish_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 74,
  },
  {
    slug: 'threads_create_post',
    name: 'Create Threads Post (Text/Image/Video)',
    app_key: 'threads',
    app_name: 'Threads',
    app_color: '#18181b',
    app_icon: 'AtSign',
    description: 'Publish text, image, or video posts to Meta Threads API.',
    category: 'social',
    icon: 'AtSign',
    color: '#18181b',
    endpoint_template: 'https://graph.threads.net/v1.0/{threads_user_id}/threads',
    http_method: 'POST',
    config_schema: [
      { key: 'threads_user_id', label: 'Threads User ID', type: 'text', required: true },
      { key: 'access_token', label: 'Threads Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'media_type', label: 'Post Type', type: 'select', default_value: 'TEXT', options: ['TEXT', 'IMAGE', 'VIDEO'] },
      { key: 'text', label: 'Text / Caption', type: 'textarea', placeholder: '{{title}}' },
      { key: 'media_url', label: 'Media URL (for IMAGE/VIDEO)', type: 'variable_mapper', show_if: { key: 'media_type', equals: ['IMAGE', 'VIDEO'] } },
    ],
    output_fields: [{ key: 'threads_post_id', label: 'threads_post_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 75,
  },
  {
    slug: 'reddit_submit_post',
    name: 'Submit Reddit Post (Link / Text)',
    app_key: 'reddit',
    app_name: 'Reddit',
    app_color: '#ff4500',
    app_icon: 'Megaphone',
    description: 'Submit a text or link post to a subreddit using Reddit OAuth Access Token.',
    category: 'social',
    icon: 'Megaphone',
    color: '#ff4500',
    endpoint_template: 'https://oauth.reddit.com/api/submit',
    http_method: 'POST',
    config_schema: [
      { key: 'access_token', label: 'Reddit OAuth Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'subreddit', label: 'Subreddit (without r/)', type: 'text', required: true, placeholder: 'technology' },
      { key: 'kind', label: 'Post Type', type: 'select', default_value: 'self', options: [{ label: 'Text Post', value: 'self' }, { label: 'Link Post', value: 'link' }] },
      { key: 'title', label: 'Post Title', type: 'text', required: true },
      { key: 'text_or_url', label: 'Body Text or Link URL', type: 'textarea', required: true },
    ],
    output_fields: [{ key: 'reddit_url', label: 'reddit_url', type: 'url' }],
    is_active: true,
    is_system: true,
    sort_order: 76,
  },
  {
    slug: 'bluesky_create_post',
    name: 'Create Bluesky Post',
    app_key: 'bluesky',
    app_name: 'Bluesky',
    app_color: '#0285ff',
    app_icon: 'Cloud',
    description: 'Publish posts to Bluesky using Handle & App Password (ATProto).',
    category: 'social',
    icon: 'Cloud',
    color: '#0285ff',
    endpoint_template: 'https://bsky.social/xrpc/com.atproto.repo.createRecord',
    http_method: 'POST',
    config_schema: [
      { key: 'handle', label: 'Bluesky Handle', type: 'text', required: true, placeholder: 'yourname.bsky.social' },
      { key: 'app_password', label: 'App Password (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'text', label: 'Post Text (max 300 chars)', type: 'textarea', required: true },
    ],
    output_fields: [{ key: 'uri', label: 'uri', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 77,
  },

  // ======================== WHATSAPP / DISCORD / SLACK ========================
  {
    slug: 'whatsapp_send_message',
    name: 'Send Text Message (Cloud API)',
    app_key: 'whatsapp',
    app_name: 'WhatsApp',
    app_color: '#25d366',
    app_icon: 'PhoneCall',
    description: 'Send WhatsApp Business text message via Meta WhatsApp Cloud API.',
    category: 'social',
    icon: 'PhoneCall',
    color: '#25d366',
    endpoint_template: 'https://graph.facebook.com/v21.0/{phone_number_id}/messages',
    http_method: 'POST',
    config_schema: [
      { key: 'phone_number_id', label: 'Phone Number ID', type: 'text', required: true },
      { key: 'access_token', label: 'Access Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'to_number', label: 'Recipient Number (with country code)', type: 'text', required: true, placeholder: '919876543210' },
      { key: 'message', label: 'Message Text', type: 'textarea', required: true },
    ],
    output_fields: [{ key: 'wa_message_id', label: 'wa_message_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 78,
  },
  {
    slug: 'discord_webhook',
    name: 'Send Channel Message',
    app_key: 'discord',
    app_name: 'Discord',
    app_color: '#5865f2',
    app_icon: 'MessageCircle',
    description: 'Post message or media links to any Discord channel webhook.',
    category: 'social',
    icon: 'MessageCircle',
    color: '#5865f2',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'webhook_url', label: 'Webhook URL (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'username', label: 'Bot Name', type: 'text', default_value: 'Sparkflow' },
      { key: 'content', label: 'Message Content', type: 'textarea', required: true },
    ],
    output_fields: [{ key: 'ok', label: 'ok', type: 'boolean' }],
    is_active: true,
    is_system: true,
    sort_order: 79,
  },
  {
    slug: 'slack_webhook',
    name: 'Send Channel Message',
    app_key: 'slack',
    app_name: 'Slack',
    app_color: '#4a154b',
    app_icon: 'Hash',
    description: 'Post updates to any Slack channel via Incoming Webhook.',
    category: 'social',
    icon: 'Hash',
    color: '#4a154b',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'webhook_url', label: 'Webhook URL (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'text', label: 'Message Text', type: 'textarea', required: true },
    ],
    output_fields: [{ key: 'ok', label: 'ok', type: 'boolean' }],
    is_active: true,
    is_system: true,
    sort_order: 80,
  },

  // ======================== EMAIL / GMAIL ========================
  {
    slug: 'email_gmail_send',
    name: 'Send Email via Personal Gmail',
    app_key: 'gmail',
    app_name: 'Gmail / Email',
    app_color: '#ea4335',
    app_icon: 'Mail',
    description: 'Send emails using your personal Gmail + 16-char App Password (or Google Apps Script Relay URL).',
    category: 'email',
    icon: 'Mail',
    color: '#ea4335',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      {
        key: 'delivery_method',
        label: 'Delivery Method',
        type: 'select',
        default_value: 'smtp',
        options: [
          { label: 'Direct Gmail App Password (SMTPS 465)', value: 'smtp' },
          { label: 'Google Apps Script Gmail Relay URL', value: 'relay' },
        ],
      },
      { key: 'gmail_user', label: 'Your Gmail Address', type: 'text', placeholder: 'you@gmail.com', show_if: { key: 'delivery_method', equals: 'smtp' } },
      { key: 'app_password', label: 'Gmail App Password (16 chars, Encrypted)', type: 'password_encrypted', show_if: { key: 'delivery_method', equals: 'smtp' } },
      { key: 'relay_url', label: 'Apps Script Web App URL', type: 'url', show_if: { key: 'delivery_method', equals: 'relay' } },
      { key: 'to_email', label: 'Recipient Email', type: 'text', required: true, placeholder: 'target@gmail.com' },
      { key: 'subject', label: 'Subject', type: 'text', required: true, placeholder: '{{title}}' },
      { key: 'body', label: 'Body (Text or HTML)', type: 'textarea', required: true, placeholder: '{{description}}' },
    ],
    output_fields: [{ key: 'email_sent', label: 'email_sent', type: 'boolean' }],
    is_active: true,
    is_system: true,
    sort_order: 85,
  },
  {
    slug: 'email_send',
    name: 'Send Email (Resend / Brevo / Global)',
    app_key: 'gmail',
    app_name: 'Gmail / Email',
    app_color: '#ea4335',
    app_icon: 'Mail',
    description: 'Send emails via Resend, Brevo, or the configured Global Admin / Alerts provider.',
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
        default_value: 'system',
        options: [
          { label: 'Use Alerts / Admin Default Provider', value: 'system' },
          { label: 'Resend API', value: 'resend' },
          { label: 'Brevo API', value: 'brevo' },
        ],
      },
      { key: 'api_key', label: 'API Key (Encrypted)', type: 'password_encrypted', show_if: { key: 'provider', equals: ['resend', 'brevo'] } },
      { key: 'from_email', label: 'From Email', type: 'text', show_if: { key: 'provider', equals: ['resend', 'brevo'] } },
      { key: 'to_email', label: 'To Email', type: 'text', required: true },
      { key: 'subject', label: 'Subject', type: 'text', required: true },
      { key: 'body', label: 'Body', type: 'textarea', required: true },
    ],
    output_fields: [{ key: 'email_sent', label: 'email_sent', type: 'boolean' }],
    is_active: true,
    is_system: true,
    sort_order: 86,
  },

  // ======================== AI, BLOGGING & PRODUCTIVITY ========================
  {
    slug: 'ai_openai_compatible',
    name: 'AI Text / Caption Generator',
    app_key: 'ai',
    app_name: 'AI Models',
    app_color: '#9333ea',
    app_icon: 'Sparkles',
    description: 'Works with OpenAI, Groq, OpenRouter, DeepSeek, or any OpenAI-compatible API.',
    category: 'ai',
    icon: 'Sparkles',
    color: '#9333ea',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'endpoint', label: 'Chat Completions URL', type: 'url', default_value: 'https://api.openai.com/v1/chat/completions', required: true },
      { key: 'api_key', label: 'API Key (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'model', label: 'Model ID', type: 'text', default_value: 'gpt-4o-mini', required: true },
      { key: 'system_prompt', label: 'System Prompt', type: 'textarea' },
      { key: 'user_prompt', label: 'User Prompt', type: 'textarea', required: true, placeholder: 'Write viral caption for: {{title}}' },
    ],
    output_fields: [{ key: 'text', label: 'text', type: 'string' }, { key: 'model', label: 'model', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 90,
  },
  {
    slug: 'blogger_create_post',
    name: 'Publish Blogger Post',
    app_key: 'blogger',
    app_name: 'Blogger',
    app_color: '#f57c00',
    app_icon: 'Newspaper',
    description: 'Publish a blog post directly to Google Blogger via API v3.',
    category: 'utility',
    icon: 'Newspaper',
    color: '#f57c00',
    endpoint_template: 'https://www.googleapis.com/blogger/v3/blogs/{blog_id}/posts',
    http_method: 'POST',
    config_schema: [
      { key: 'blog_id', label: 'Blogger Blog ID', type: 'text', required: true },
      { key: 'access_token', label: 'Google OAuth Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'title', label: 'Post Title', type: 'text', required: true },
      { key: 'content', label: 'HTML Content', type: 'textarea', required: true },
      { key: 'labels', label: 'Labels (comma separated)', type: 'text' },
      { key: 'is_draft', label: 'Save as Draft', type: 'toggle', default_value: 'false' },
    ],
    output_fields: [{ key: 'post_url', label: 'post_url', type: 'url' }, { key: 'post_id', label: 'post_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 91,
  },
  {
    slug: 'wordpress_create_post',
    name: 'Publish WordPress Post',
    app_key: 'wordpress',
    app_name: 'WordPress',
    app_color: '#21759b',
    app_icon: 'Globe',
    description: 'Create posts on any WordPress site using Application Password.',
    category: 'utility',
    icon: 'Globe',
    color: '#21759b',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'site_url', label: 'WordPress Site URL', type: 'url', required: true, placeholder: 'https://myblog.com' },
      { key: 'auth_basic', label: 'Username:AppPassword (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'title', label: 'Post Title', type: 'text', required: true },
      { key: 'content', label: 'Content (HTML)', type: 'textarea', required: true },
      { key: 'status', label: 'Status', type: 'select', default_value: 'draft', options: ['publish', 'draft', 'pending'] },
    ],
    output_fields: [{ key: 'post_url', label: 'post_url', type: 'url' }],
    is_active: true,
    is_system: true,
    sort_order: 92,
  },
  {
    slug: 'google_sheets_append',
    name: 'Append Row (Apps Script)',
    app_key: 'google_sheets',
    app_name: 'Google Sheets',
    app_color: '#16a34a',
    app_icon: 'Table',
    description: 'Append workflow rows to Google Sheets via Apps Script Web App URL.',
    category: 'utility',
    icon: 'Table',
    color: '#16a34a',
    endpoint_template: null,
    http_method: 'POST',
    config_schema: [
      { key: 'webapp_url', label: 'Apps Script Web App URL', type: 'url', required: true },
      { key: 'row_json', label: 'Row JSON', type: 'json', required: true, placeholder: '{"title": "{{title}}", "url": "{{file_url}}"}' },
    ],
    output_fields: [{ key: 'ok', label: 'ok', type: 'boolean' }],
    is_active: true,
    is_system: true,
    sort_order: 93,
  },
  {
    slug: 'notion_create_page',
    name: 'Create Database Page',
    app_key: 'notion',
    app_name: 'Notion',
    app_color: '#334155',
    app_icon: 'BookOpen',
    description: 'Insert a new item into a Notion database.',
    category: 'utility',
    icon: 'BookOpen',
    color: '#334155',
    endpoint_template: 'https://api.notion.com/v1/pages',
    http_method: 'POST',
    config_schema: [
      { key: 'api_key', label: 'Notion Secret (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'database_id', label: 'Database ID', type: 'text', required: true },
      { key: 'title_property', label: 'Title Property', type: 'text', default_value: 'Name' },
      { key: 'title', label: 'Page Title', type: 'text', required: true },
    ],
    output_fields: [{ key: 'page_id', label: 'page_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 94,
  },
  {
    slug: 'airtable_create_record',
    name: 'Create Record',
    app_key: 'airtable',
    app_name: 'Airtable',
    app_color: '#18bfff',
    app_icon: 'FileSpreadsheet',
    description: 'Insert a row into any Airtable table using Personal Access Token.',
    category: 'utility',
    icon: 'FileSpreadsheet',
    color: '#18bfff',
    endpoint_template: 'https://api.airtable.com/v0/{base_id}/{table_name}',
    http_method: 'POST',
    config_schema: [
      { key: 'api_key', label: 'Airtable Token (Encrypted)', type: 'password_encrypted', required: true },
      { key: 'base_id', label: 'Base ID (appXXXX)', type: 'text', required: true },
      { key: 'table_name', label: 'Table Name', type: 'text', required: true },
      { key: 'fields_json', label: 'Fields JSON', type: 'json', required: true, placeholder: '{"Title": "{{title}}", "URL": "{{video_url}}"}' },
    ],
    output_fields: [{ key: 'record_id', label: 'record_id', type: 'string' }],
    is_active: true,
    is_system: true,
    sort_order: 95,
  },
];
```

### 8. `src/lib/execution-engine.ts` (UPDATED)
*Handlers for all 53 modules incl. YouTube Long/Shorts, Facebook Reel/Photo/Video/Info, Instagram Story/Carousel, X, LinkedIn, TikTok, Threads, Reddit, Bluesky, WhatsApp, Personal Gmail & Telegram auto-fix*

```ts
import { decrypt, isEncrypted } from './crypto';
import { sendEmailFromSettings, sendEmailViaRest } from './alerts';
import { detectFileInfo, type DetectedFileType } from './file-detect';
import { getSystemSettings } from './firebase/bootstrap';
import { fsGetDoc, fsQuery } from './firebase/firestore-rest';
import { sendViaGmailAppPassword, sendViaGmailAppsScriptRelay } from './smtp-gmail';
import { normalizeTelegramTarget } from './telegram-utils';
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
  Profile,
  StepTraceEntry,
  Workflow,
  WorkflowStep,
} from './types';

const DIRECT_UPLOAD_THRESHOLD = 15 * 1024 * 1024;
const MAX_BUFFERED_RAM_BYTES = 45 * 1024 * 1024;
const RESUMABLE_CHUNK_BYTES = 4 * 1024 * 1024;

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
  userId: string;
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
  return { ...state.flat, payload: state.payload, steps: state.stepsMap };
}

function cloneStateForBranch(state: ExecState): ExecState {
  return {
    userId: state.userId,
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

async function safeFetchWithRedirects(urlStr: string, init: RequestInit = {}, maxRedirects = 3): Promise<Response> {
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

async function readStreamBounded(body: ReadableStream<Uint8Array>, maxBytes: number): Promise<{ blobParts: Uint8Array[]; sizeBytes: number; head: Uint8Array }> {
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
        const take = Math.min(32 - head.length, value.byteLength);
        const merged = new Uint8Array(head.length + take);
        merged.set(head, 0);
        merged.set(value.subarray(0, take), head.length);
        head = merged;
      }
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(`Download aborted: exceeded ${(maxBytes / 1048576).toFixed(0)} MB Worker memory cap.`);
      }
      blobParts.push(value);
    }
    if (total === 0) throw new Error('Downloaded file was empty (0 bytes).');
    return { blobParts, sizeBytes: total, head };
  } finally {
    reader.releaseLock();
  }
}

async function peekMagicBytes(body: ReadableStream<Uint8Array>): Promise<{ head: Uint8Array; cancel: () => Promise<void> }> {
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
  constructor(body: ReadableStream<Uint8Array>) { this.reader = body.getReader(); }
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
      if (done) { this.done = true; break; }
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
    for (const p of pieces) { merged.set(p, offset); offset += p.byteLength; }
    return merged;
  }
  async close(): Promise<void> {
    try { if (!this.done) await this.reader.cancel().catch(() => {}); }
    finally { this.reader.releaseLock(); }
  }
}

async function getReusableBlob(file: FileState, maxBytes: number): Promise<Blob> {
  if (file.cachedBlob) return file.cachedBlob;
  const res = await safeFetchWithRedirects(file.sourceUrl, { method: file.requestMethod, headers: file.requestHeaders });
  if (!res.ok || !res.body) { await res.body?.cancel().catch(() => {}); throw new Error(`Re-download failed (${res.status}).`); }
  const { blobParts } = await readStreamBounded(res.body, Math.min(maxBytes, MAX_BUFFERED_RAM_BYTES));
  const blob = new Blob(blobParts as BlobPart[], { type: file.mimeType });
  if (blob.size <= DIRECT_UPLOAD_THRESHOLD) file.cachedBlob = blob;
  return blob;
}

async function uploadResumableToFacebook(endpoint: string, accessToken: string, title: string, caption: string, file: FileState) {
  const res = await safeFetchWithRedirects(file.sourceUrl, { method: file.requestMethod, headers: file.requestHeaders });
  if (!res.ok || !res.body) { await res.body?.cancel().catch(() => {}); throw new Error(`Video stream fetch failed (${res.status}).`); }
  const contentLength = file.contentLength || Number(res.headers.get('content-length') || 0);
  if (contentLength <= 0) { await res.body.cancel().catch(() => {}); throw new Error('Content-Length missing for >15 MB resumable upload.'); }

  const startForm = new FormData();
  startForm.append('access_token', accessToken);
  startForm.append('upload_phase', 'start');
  startForm.append('file_size', String(contentLength));
  const startRes = await fetch(endpoint, { method: 'POST', body: startForm, signal: AbortSignal.timeout(30_000) });
  const startJson = (await startRes.json().catch(() => ({}))) as { upload_session_id?: string; video_id?: string; start_offset?: string; end_offset?: string; error?: { message?: string } };
  if (!startRes.ok || startJson.error || !startJson.upload_session_id) {
    await res.body.cancel().catch(() => {});
    throw new Error(startJson.error?.message || `Facebook resumable start failed (${startRes.status}).`);
  }

  let currentStart = Number(startJson.start_offset ?? 0);
  let currentEnd = Number(startJson.end_offset ?? contentLength);
  let sentBytes = 0;
  const chunkReader = new StreamChunkReader(res.body);
  try {
    while (currentStart < contentLength) {
      const chunk = await chunkReader.readExactUpTo(Math.min(Math.max(0, currentEnd - currentStart), RESUMABLE_CHUNK_BYTES));
      if (chunk.byteLength === 0) break;
      const trForm = new FormData();
      trForm.append('access_token', accessToken);
      trForm.append('upload_phase', 'transfer');
      trForm.append('upload_session_id', startJson.upload_session_id);
      trForm.append('start_offset', String(currentStart));
      trForm.append('video_file_chunk', new Blob([chunk as BlobPart], { type: 'application/octet-stream' }), `chunk${file.extension}`);
      const trRes = await fetch(endpoint, { method: 'POST', body: trForm, signal: AbortSignal.timeout(90_000) });
      const trJson = (await trRes.json().catch(() => ({}))) as { start_offset?: string; end_offset?: string; error?: { message?: string } };
      if (!trRes.ok || trJson.error) throw new Error(trJson.error?.message || `Facebook transfer failed (${trRes.status}).`);
      sentBytes += chunk.byteLength;
      currentStart = Number(trJson.start_offset ?? currentStart + chunk.byteLength);
      currentEnd = Number(trJson.end_offset ?? contentLength);
    }
  } finally {
    await chunkReader.close();
  }

  const finForm = new FormData();
  finForm.append('access_token', accessToken);
  finForm.append('upload_phase', 'finish');
  finForm.append('upload_session_id', startJson.upload_session_id);
  if (title) finForm.append('title', title);
  if (caption) finForm.append('description', caption);
  const finRes = await fetch(endpoint, { method: 'POST', body: finForm, signal: AbortSignal.timeout(45_000) });
  const finJson = (await finRes.json().catch(() => ({}))) as { success?: boolean; error?: { message?: string } };
  if (!finRes.ok || finJson.error || finJson.success === false) throw new Error(finJson.error?.message || `Facebook finish failed (${finRes.status}).`);
  return { videoId: startJson.video_id ?? null, sizeBytes: sentBytes };
}

async function uploadToYouTube(params: {
  slug: string;
  config: Record<string, string>;
  state: ExecState;
  ctx: Record<string, unknown>;
}): Promise<Record<string, unknown>> {
  const { slug, config, state, ctx } = params;
  const accessToken = await resolveSecret(config.access_token);
  if (!accessToken) throw new Error('YouTube OAuth Access Token is required.');

  const isShort = slug === 'youtube_upload_shorts';
  let title = interpolateTemplate(config.title || '', ctx).trim();
  if (!title) throw new Error('YouTube Video Title is required.');
  if (isShort && !/#shorts/i.test(title)) {
    title = `${title} #Shorts`.slice(0, 100);
  }
  let description = interpolateTemplate(config.description || '', ctx);
  if (isShort && !/#shorts/i.test(description)) {
    description = `${description}\n#Shorts`.trim();
  }
  const tags = interpolateTemplate(config.tags || '', ctx)
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  const privacy = config.privacy_status || (isShort ? 'public' : 'private');
  const categoryId = config.category_id || '22';
  const madeForKids = config.made_for_kids === 'true';

  const videoUrl = interpolateTemplate(config.video_url || '', ctx).trim();
  let videoBlob: Blob;
  if (state.file && !videoUrl) {
    videoBlob = await getReusableBlob(state.file, state.maxBytes);
  } else if (videoUrl) {
    const res = await safeFetchWithRedirects(videoUrl);
    if (!res.ok || !res.body) throw new Error(`Failed to fetch YouTube video URL (${res.status}).`);
    const dl = await readStreamBounded(res.body, Math.min(state.maxBytes, MAX_BUFFERED_RAM_BYTES));
    videoBlob = new Blob(dl.blobParts as BlobPart[], { type: 'video/mp4' });
    state.totalBytesTransferred += dl.sizeBytes;
  } else {
    throw new Error('Provide a Video URL or place "Download File" before YouTube Upload.');
  }

  const initRes = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Length': String(videoBlob.size),
      'X-Upload-Content-Type': videoBlob.type || 'video/mp4',
    },
    body: JSON.stringify({
      snippet: { title: title.slice(0, 100), description: description.slice(0, 5000), tags, categoryId },
      status: { privacyStatus: privacy, selfDeclaredMadeForKids: madeForKids },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const uploadLocation = initRes.headers.get('location');
  if (!initRes.ok || !uploadLocation) {
    const errTxt = await initRes.text().catch(() => '');
    throw new Error(`YouTube init failed (${initRes.status}): ${errTxt.slice(0, 220)}`);
  }

  const putRes = await fetch(uploadLocation, {
    method: 'PUT',
    headers: {
      'Content-Type': videoBlob.type || 'video/mp4',
      'Content-Length': String(videoBlob.size),
    },
    body: videoBlob,
    signal: AbortSignal.timeout(120_000),
  });
  const ytJson = (await putRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (!putRes.ok || ytJson.error) {
    throw new Error(ytJson.error?.message || `YouTube upload failed (${putRes.status}).`);
  }
  const vid = ytJson.id || '';
  return isShort
    ? { youtube_video_id: vid, shorts_url: vid ? `https://youtube.com/shorts/${vid}` : '' }
    : { youtube_video_id: vid, youtube_url: vid ? `https://youtu.be/${vid}` : '' };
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

  const rawChat = interpolateTemplate(config.chat_id || '', ctx);
  const rawThread = interpolateTemplate(config.thread_id || '', ctx);
  const target = normalizeTelegramTarget(rawChat, rawThread);
  if (!target.chatId) throw new Error('Telegram Chat ID is required.');

  const parseMode = config.parse_mode ?? '';
  const silent = config.disable_notification === 'true';

  if (slug === 'telegram_edit_message') {
    const messageId = Number(interpolateTemplate(config.message_id || '', ctx));
    const text = interpolateTemplate(config.text || '', ctx);
    const res = await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: target.chatId, message_id: messageId, text }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
    if (!res.ok || !j.ok) throw new Error(j.description || `Telegram editMessage failed (${res.status})`);
    return { ok: true, message_id: messageId };
  }

  if (slug === 'telegram_delete_message') {
    const messageId = Number(interpolateTemplate(config.message_id || '', ctx));
    const res = await fetch(`https://api.telegram.org/bot${botToken}/deleteMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: target.chatId, message_id: messageId }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
    if (!res.ok || !j.ok) throw new Error(j.description || `Telegram deleteMessage failed (${res.status})`);
    return { ok: true, deleted_message_id: messageId };
  }

  if (slug === 'telegram_send_message') {
    const text = interpolateTemplate(config.text || '', ctx);
    const body: Record<string, unknown> = {
      chat_id: target.chatId,
      text: text || '(empty message)',
      disable_notification: silent,
      disable_web_page_preview: config.disable_web_page_preview === 'true',
    };
    if (parseMode) body.parse_mode = parseMode;
    if (target.threadId) body.message_thread_id = target.threadId;
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string; result?: { message_id?: number } };
    if (!res.ok || !j.ok) throw new Error(j.description || `Telegram sendMessage failed (${res.status})`);
    return { message_id: j.result?.message_id ?? null, telegram_method: 'sendMessage', ok: true, ...(target.note ? { note: target.note } : {}) };
  }

  let method: 'sendVideo' | 'sendPhoto' | 'sendAudio' | 'sendDocument' | 'sendAnimation' | 'sendMessage' = 'sendDocument';
  let fieldKey = 'document';
  if (slug === 'telegram_send_video') { method = 'sendVideo'; fieldKey = 'video'; }
  else if (slug === 'telegram_send_photo') { method = 'sendPhoto'; fieldKey = 'photo'; }
  else if (slug === 'telegram_send_audio') { method = 'sendAudio'; fieldKey = 'audio'; }
  else if (slug === 'telegram_send_document') { method = 'sendDocument'; fieldKey = 'document'; }
  else if (slug === 'telegram_send_animation') { method = 'sendAnimation'; fieldKey = 'animation'; }
  else if (slug === 'telegram_auto_send') {
    const fType = state.file?.fileType;
    if (fType === 'video') { method = 'sendVideo'; fieldKey = 'video'; }
    else if (fType === 'audio') { method = 'sendAudio'; fieldKey = 'audio'; }
    else if (fType === 'image') { method = 'sendPhoto'; fieldKey = 'photo'; }
    else if (fType) { method = 'sendDocument'; fieldKey = 'document'; }
    else if (!interpolateTemplate(config.media_url || '', ctx).trim()) method = 'sendMessage';
  }

  const caption = interpolateTemplate(config.caption || '', ctx);
  if (method === 'sendMessage') {
    const body: Record<string, unknown> = { chat_id: target.chatId, text: caption || 'Sparkflow trigger received.', disable_notification: silent };
    if (parseMode) body.parse_mode = parseMode;
    if (target.threadId) body.message_thread_id = target.threadId;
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
  form.append('chat_id', target.chatId);
  if (target.threadId) form.append('message_thread_id', String(target.threadId));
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
    result?: { message_id?: number; video?: { file_id?: string }; document?: { file_id?: string }; photo?: { file_id?: string }[] };
  };
  if (!res.ok || !j.ok) throw new Error(j.description || `Telegram ${method} failed (${res.status})`);
  const fid =
    j.result?.video?.file_id ||
    j.result?.document?.file_id ||
    (Array.isArray(j.result?.photo) ? j.result?.photo[j.result.photo.length - 1]?.file_id : null) ||
    null;
  return {
    message_id: j.result?.message_id ?? null,
    file_id: fid,
    telegram_method: method,
    ok: true,
    ...(target.note ? { note: target.note } : {}),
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

  if (slug === 'webhook_trigger' || slug === 'schedule_trigger' || slug === 'manual_trigger') {
    return { output: { ...state.payload } };
  }

  if (slug === 'http_downloader') {
    const rawMapping = cfg.url_field || '';
    const resolvedUrl = (rawMapping.includes('{{') ? interpolateTemplate(rawMapping, ctx) : String(resolveVariable(rawMapping, ctx) ?? rawMapping)).trim();
    if (!resolvedUrl) throw new Error(`HTTP File Downloader: missing URL for "${rawMapping}".`);
    const method = cfg.method === 'POST' ? 'POST' : 'GET';
    const headersMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(parseKeyValueConfig(cfg.headers))) headersMap[k] = interpolateTemplate(v, ctx);
    if (cfg.auth_type === 'bearer' && cfg.auth_token) headersMap.Authorization = `Bearer ${await resolveSecret(cfg.auth_token)}`;
    else if (cfg.auth_type === 'api_key' && cfg.auth_token) headersMap[cfg.auth_header_name || 'X-API-Key'] = await resolveSecret(cfg.auth_token);

    const res = await safeFetchWithRedirects(resolvedUrl, { method, headers: headersMap });
    if (!res.ok || !res.body) { await res.body?.cancel().catch(() => {}); throw new Error(`HTTP download failed (${res.status} ${res.statusText}).`); }
    const contentLength = Number(res.headers.get('content-length') || 0);
    if (contentLength > state.maxBytes) { await res.body.cancel().catch(() => {}); throw new Error(`File size exceeds admin limit (${(state.maxBytes / 1048576).toFixed(0)} MB).`); }

    let cachedBlob: Blob | null = null;
    let sizeBytes = contentLength;
    let magicBytes = new Uint8Array(0);
    if (contentLength <= DIRECT_UPLOAD_THRESHOLD) {
      const dl = await readStreamBounded(res.body, Math.min(state.maxBytes, MAX_BUFFERED_RAM_BYTES));
      sizeBytes = dl.sizeBytes;
      magicBytes = dl.head;
      cachedBlob = new Blob(dl.blobParts as BlobPart[]);
    } else {
      const peek = await peekMagicBytes(res.body);
      magicBytes = peek.head;
      await peek.cancel();
    }

    const detected = detectFileInfo({
      url: res.url || resolvedUrl,
      contentTypeHeader: res.headers.get('content-type'),
      contentDispositionHeader: res.headers.get('content-disposition'),
      magicBytes,
      customFileName: interpolateTemplate(cfg.custom_filename || '', ctx).trim() || null,
      fallbackMime: cfg.content_type || null,
    });
    if (cachedBlob) cachedBlob = new Blob([cachedBlob], { type: detected.mimeType });
    state.file = {
      sourceUrl: resolvedUrl, requestMethod: method, requestHeaders: headersMap,
      contentLength: contentLength || sizeBytes, sizeBytes,
      fileName: detected.fileName, extension: detected.extension,
      mimeType: detected.mimeType, fileType: detected.fileType,
      fileLabel: detected.fileLabel, cachedBlob,
    };
    state.totalBytesTransferred += sizeBytes;
    return {
      output: {
        file_name: detected.fileName, file_extension: detected.extension,
        file_type: detected.fileType, file_label: detected.fileLabel,
        mime_type: detected.mimeType, file_size_bytes: sizeBytes,
        file_size_mb: Number((sizeBytes / 1048576).toFixed(2)), source_url: resolvedUrl,
      },
    };
  }

  if (slug === 'http_request') {
    const rawUrl = interpolateTemplate(cfg.url || '', ctx).trim();
    if (!rawUrl) throw new Error('HTTP Request: URL is required.');
    const targetUrl = new URL(rawUrl);
    for (const [k, v] of Object.entries(parseKeyValueConfig(cfg.query_params))) targetUrl.searchParams.set(k, interpolateTemplate(v, ctx));
    const method = (cfg.method || 'GET').toUpperCase();
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(parseKeyValueConfig(cfg.headers))) headers[k] = interpolateTemplate(v, ctx);
    if (cfg.auth_type === 'bearer' && cfg.auth_secret) headers.Authorization = `Bearer ${await resolveSecret(cfg.auth_secret)}`;
    else if (cfg.auth_type === 'api_key' && cfg.auth_secret) headers[cfg.auth_header_name || 'X-API-Key'] = await resolveSecret(cfg.auth_secret);
    else if (cfg.auth_type === 'basic' && cfg.auth_secret) headers.Authorization = `Basic ${btoa(await resolveSecret(cfg.auth_secret))}`;

    let body: string | undefined;
    if (['POST', 'PUT', 'PATCH'].includes(method) && cfg.body) {
      const rendered = interpolateTemplate(cfg.body, ctx);
      if (cfg.body_type === 'form') { headers['Content-Type'] = headers['Content-Type'] || 'application/x-www-form-urlencoded'; body = new URLSearchParams(parseKeyValueConfig(rendered)).toString(); }
      else if (cfg.body_type === 'raw') { headers['Content-Type'] = headers['Content-Type'] || 'text/plain'; body = rendered; }
      else { headers['Content-Type'] = headers['Content-Type'] || 'application/json'; body = rendered; }
    }
    const res = await safeFetchWithRedirects(targetUrl.toString(), { method, headers, body });
    const text = await res.text();
    let parsedJson: unknown = null;
    try { parsedJson = JSON.parse(text); } catch { parsedJson = null; }
    if (!res.ok && cfg.fail_on_error !== 'false') throw new Error(`HTTP Request failed (${res.status}): ${text.slice(0, 200)}`);
    return { output: { status: res.status, ok: res.ok, json: parsedJson, body: text.slice(0, 3000) } };
  }

  if (slug === 'flow_filter') {
    const passed = evaluateCondition({ field: cfg.field || '', operator: (cfg.operator || 'equals') as ConditionOperator, value: cfg.value || '' }, ctx);
    return { output: { passed }, stopBranch: !passed };
  }

  if (slug === 'flow_set_variable') {
    const keyName = (cfg.key_name || 'value').trim();
    let val: unknown = interpolateTemplate(cfg.value_template || '', ctx);
    const t = cfg.transform || 'none';
    if (t === 'trim') val = String(val).trim();
    else if (t === 'uppercase') val = String(val).toUpperCase();
    else if (t === 'lowercase') val = String(val).toLowerCase();
    else if (t === 'slugify') val = String(val).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    else if (t === 'length') val = String(val).length;
    else if (t === 'json_stringify') val = JSON.stringify(val);
    else if (t === 'json_parse') { try { val = JSON.parse(String(val)); } catch { /* keep string */ } }
    const out: Record<string, unknown> = { [keyName]: val, value: val };
    if (cfg.extra_json?.trim()) { try { Object.assign(out, JSON.parse(interpolateTemplate(cfg.extra_json, ctx))); } catch { /* ignore */ } }
    return { output: out };
  }

  if (slug === 'flow_aggregator') {
    const raw = resolveVariable(cfg.source_field || '', ctx);
    const arr = Array.isArray(raw) ? raw : raw !== undefined ? [raw] : [];
    const joined = arr.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join((cfg.separator || '\n').replace(/\\n/g, '\n'));
    const outKey = (cfg.output_key || 'combined_text').trim();
    return { output: { [outKey]: joined, combined_text: joined, count: arr.length } };
  }

  if (slug === 'flow_delay') {
    const secs = Math.min(10, Math.max(0, Number(cfg.seconds || 1)));
    await new Promise((r) => setTimeout(r, secs * 1000));
    return { output: { slept_ms: Math.round(secs * 1000) } };
  }

  if (slug === 'flow_router' || slug === 'flow_switch') {
    const branches = step.branches ?? [];
    if (branches.length === 0) return { output: { matched_branches: 0, branch_results: [] } };
    const conditional = branches.filter((b) => b.mode !== 'fallback');
    const fallbacks = branches.filter((b) => b.mode === 'fallback');
    let matched = conditional.filter((br) => {
      if (slug === 'flow_switch' && cfg.switch_field) {
        const sw = String(cfg.switch_field.includes('{{') ? interpolateTemplate(cfg.switch_field, ctx) : resolveVariable(cfg.switch_field, ctx) ?? '');
        return evaluateBranch(br, { ...ctx, switch_value: sw });
      }
      return evaluateBranch(br, ctx);
    });
    if (matched.length === 0 && fallbacks.length > 0) matched = fallbacks;

    const runBranch = async (br: typeof branches[number]) => {
      const brState = cloneStateForBranch(state);
      await executeStepList(br.steps ?? [], brState, br.label);
      return { branch: br.label, fbVideoId: brState.fbVideoId };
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
        if (res.status === 'fulfilled') {
          if (res.value.fbVideoId) state.fbVideoId = res.value.fbVideoId;
          branchResults.push({ branch: matched[idx].label, ok: true });
        } else {
          const msg = res.reason instanceof Error ? res.reason.message : String(res.reason);
          branchResults.push({ branch: matched[idx].label, ok: false, error: msg });
          errors.push(`[${matched[idx].label}] ${msg}`);
        }
      });
      if (errors.length > 0) throw new Error(`Router branch failure: ${errors.join(' | ')}`);
    }
    return { output: { matched_branches: matched.length, branch_results: branchResults } };
  }

  if (slug === 'flow_split_iterator') {
    const rawVal = resolveVariable(cfg.array_field || '', ctx);
    let items: unknown[] = [];
    if (Array.isArray(rawVal)) items = rawVal;
    else if (typeof rawVal === 'string' && rawVal.trim()) items = rawVal.split((cfg.delimiter || ',').replace(/\\n/g, '\n')).map((s) => s.trim()).filter(Boolean);
    else if (rawVal !== undefined && rawVal !== null) items = [rawVal];
    const slice = items.slice(0, Math.min(25, Math.max(1, Number(cfg.max_items || 10))));
    const loopSteps = step.children?.length ? step.children : remainingSiblings;
    for (let i = 0; i < slice.length; i++) {
      const itemState = cloneStateForBranch(state);
      const itemVal = slice[i];
      itemState.flat = { ...itemState.flat, item: itemVal, item_index: i, total_items: slice.length, ...(itemVal && typeof itemVal === 'object' ? (itemVal as Record<string, unknown>) : {}) };
      await executeStepList(loopSteps, itemState, `${branchLabel ? branchLabel + ' / ' : ''}Item ${i + 1}`);
      if (itemState.fbVideoId) state.fbVideoId = itemState.fbVideoId;
      state.totalBytesTransferred += itemState.totalBytesTransferred;
    }
    return { output: { total_items: slice.length, item: slice[0] ?? null, item_index: 0 }, consumedSiblings: !step.children?.length && remainingSiblings.length > 0 };
  }

  if (slug.startsWith('telegram_')) return { output: await sendTelegramAction({ slug, config: cfg, state, ctx }) };

  // FACEBOOK
  if (slug === 'facebook_video_uploader') {
    if (!state.file) throw new Error('Add "Download File" before Facebook Video Upload.');
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    if (!/^[0-9]+$/.test(pageId)) throw new Error('Facebook Page ID must contain digits only.');
    const accessToken = await resolveSecret(cfg.page_access_token);
    if (!accessToken) throw new Error('Facebook Page Access Token is missing.');
    const title = interpolateTemplate(cfg.title || '', ctx).trim();
    const caption = interpolateTemplate(cfg.caption || '', ctx);
    const endpoint = `https://graph-video.facebook.com/v21.0/${encodeURIComponent(pageId)}/videos`;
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
    if (!fbRes.ok || fbJson.error) throw new Error(fbJson.error?.message || `Facebook API error (${fbRes.status}).`);
    state.fbVideoId = fbJson.id ?? null;
    return { output: { fb_video_id: fbJson.id ?? null, size_bytes: blob.size } };
  }

  if (slug === 'facebook_reel_uploader') {
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    const token = await resolveSecret(cfg.page_access_token);
    if (!pageId || !token) throw new Error('Facebook Page ID and Token required.');
    const startRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/video_reels`, {
      method: 'POST',
      body: new URLSearchParams({ upload_phase: 'start', access_token: token }),
      signal: AbortSignal.timeout(25_000),
    });
    const startJson = (await startRes.json().catch(() => ({}))) as { video_id?: string; upload_url?: string; error?: { message?: string } };
    if (!startRes.ok || startJson.error || !startJson.video_id) throw new Error(startJson.error?.message || `FB Reel start failed (${startRes.status}).`);
    const videoUrl = interpolateTemplate(cfg.video_url || '', ctx).trim();
    if (videoUrl) {
      const upRes = await fetch(`https://rupload.facebook.com/video-upload/v21.0/${startJson.video_id}`, {
        method: 'POST',
        headers: { Authorization: `OAuth ${token}`, file_url: videoUrl },
        signal: AbortSignal.timeout(90_000),
      });
      if (!upRes.ok) throw new Error(`FB Reel file_url upload failed (${upRes.status}).`);
    } else if (state.file) {
      const blob = await getReusableBlob(state.file, state.maxBytes);
      const upRes = await fetch(`https://rupload.facebook.com/video-upload/v21.0/${startJson.video_id}`, {
        method: 'POST',
        headers: { Authorization: `OAuth ${token}`, offset: '0', file_size: String(blob.size) },
        body: blob,
        signal: AbortSignal.timeout(90_000),
      });
      if (!upRes.ok) throw new Error(`FB Reel binary upload failed (${upRes.status}).`);
    } else {
      throw new Error('Provide Video URL or Download File before Facebook Reel Upload.');
    }
    const finRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/video_reels`, {
      method: 'POST',
      body: new URLSearchParams({
        upload_phase: 'finish',
        access_token: token,
        video_id: startJson.video_id,
        video_state: 'PUBLISHED',
        description: interpolateTemplate(cfg.description || '', ctx),
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const finJson = (await finRes.json().catch(() => ({}))) as { success?: boolean; error?: { message?: string } };
    if (!finRes.ok || finJson.error) throw new Error(finJson.error?.message || `FB Reel finish failed (${finRes.status}).`);
    state.fbVideoId = startJson.video_id;
    return { output: { fb_reel_id: startJson.video_id } };
  }

  if (slug === 'facebook_photo_upload') {
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    const token = await resolveSecret(cfg.page_access_token);
    if (!pageId || !token) throw new Error('Facebook Page ID and Token required.');
    const imageUrl = interpolateTemplate(cfg.image_url || '', ctx).trim();
    const caption = interpolateTemplate(cfg.caption || '', ctx);
    const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/photos`;
    let res: Response;
    if (state.file && !imageUrl) {
      const blob = await getReusableBlob(state.file, state.maxBytes);
      const form = new FormData();
      form.append('access_token', token);
      form.append('caption', caption);
      form.append('source', blob, state.file.fileName);
      res = await fetch(endpoint, { method: 'POST', body: form, signal: AbortSignal.timeout(45_000) });
    } else if (imageUrl) {
      res = await fetch(endpoint, { method: 'POST', body: new URLSearchParams({ access_token: token, caption, url: imageUrl }), signal: AbortSignal.timeout(30_000) });
    } else {
      throw new Error('Provide Image URL or Download File before Facebook Photo Upload.');
    }
    const j = (await res.json().catch(() => ({}))) as { id?: string; post_id?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Facebook photo upload failed (${res.status}).`);
    return { output: { post_id: j.post_id || j.id || null } };
  }

  if (slug === 'facebook_post_creator') {
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    const token = await resolveSecret(cfg.page_access_token);
    if (!pageId || !token) throw new Error('Facebook Page ID and Token required.');
    const edge = cfg.post_type === 'photos' ? 'photos' : 'feed';
    const message = interpolateTemplate(cfg.message || '', ctx);
    const linkOrPhoto = interpolateTemplate(cfg.link_or_photo_url || '', ctx).trim();
    const params = new URLSearchParams({ access_token: token });
    if (edge === 'photos') { params.set('caption', message); if (linkOrPhoto) params.set('url', linkOrPhoto); }
    else { params.set('message', message); if (linkOrPhoto) params.set('link', linkOrPhoto); }
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/${edge}`, { method: 'POST', body: params, signal: AbortSignal.timeout(30_000) });
    const j = (await res.json().catch(() => ({}))) as { id?: string; post_id?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Facebook post failed (${res.status}).`);
    return { output: { post_id: j.post_id || j.id || null } };
  }

  if (slug === 'facebook_get_page_info') {
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    const token = await resolveSecret(cfg.page_access_token);
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}?fields=id,name,followers_count,fan_count&access_token=${encodeURIComponent(token)}`, { signal: AbortSignal.timeout(15_000) });
    const j = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Facebook get info failed (${res.status}).`);
    return { output: j };
  }

  // YOUTUBE
  if (slug === 'youtube_upload_long' || slug === 'youtube_upload_shorts') {
    return { output: await uploadToYouTube({ slug, config: cfg, state, ctx }) };
  }
  if (slug === 'youtube_update_video') {
    const token = await resolveSecret(cfg.access_token);
    const videoId = interpolateTemplate(cfg.video_id || '', ctx).trim();
    const res = await fetch('https://www.googleapis.com/youtube/v3/videos?part=snippet,status', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: videoId,
        snippet: { title: interpolateTemplate(cfg.title || '', ctx), description: interpolateTemplate(cfg.description || '', ctx), categoryId: '22' },
        status: { privacyStatus: cfg.privacy_status || 'public' },
      }),
      signal: AbortSignal.timeout(25_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `YouTube update failed (${res.status}).`);
    return { output: { youtube_video_id: j.id || videoId } };
  }
  if (slug === 'youtube_post_comment') {
    const token = await resolveSecret(cfg.access_token);
    const videoId = interpolateTemplate(cfg.video_id || '', ctx).trim();
    const res = await fetch('https://www.googleapis.com/youtube/v3/commentThreads?part=snippet', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ snippet: { videoId, topLevelComment: { snippet: { textOriginal: interpolateTemplate(cfg.comment_text || '', ctx) } } } }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `YouTube comment failed (${res.status}).`);
    return { output: { comment_id: j.id ?? null } };
  }

  // INSTAGRAM
  if (slug === 'instagram_media_publisher' || slug === 'instagram_publish_photo' || slug === 'instagram_publish_story') {
    const igId = interpolateTemplate(cfg.ig_user_id || '', ctx).trim();
    const token = await resolveSecret(cfg.access_token);
    const mediaUrl = interpolateTemplate(cfg.media_url || '', ctx).trim();
    if (!igId || !token || !mediaUrl) throw new Error('Instagram ID, Token, and Media URL required.');
    const createParams = new URLSearchParams({ access_token: token });
    if (slug === 'instagram_publish_story') {
      createParams.set('media_type', 'STORIES');
      if (cfg.story_kind === 'VIDEO') createParams.set('video_url', mediaUrl);
      else createParams.set('image_url', mediaUrl);
    } else if (slug === 'instagram_publish_photo' || cfg.media_type === 'IMAGE') {
      createParams.set('image_url', mediaUrl);
      if (cfg.caption) createParams.set('caption', interpolateTemplate(cfg.caption, ctx));
    } else {
      createParams.set('media_type', 'REELS');
      createParams.set('video_url', mediaUrl);
      if (cfg.caption) createParams.set('caption', interpolateTemplate(cfg.caption, ctx));
    }
    const cRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, { method: 'POST', body: createParams, signal: AbortSignal.timeout(30_000) });
    const cJson = (await cRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!cRes.ok || cJson.error || !cJson.id) throw new Error(cJson.error?.message || `Instagram container failed (${cRes.status}).`);
    const pRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`, { method: 'POST', body: new URLSearchParams({ access_token: token, creation_id: cJson.id }), signal: AbortSignal.timeout(30_000) });
    const pJson = (await pRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!pRes.ok || pJson.error) throw new Error(pJson.error?.message || `Instagram publish failed (${pRes.status}).`);
    return { output: { ig_media_id: pJson.id ?? cJson.id } };
  }

  if (slug === 'instagram_publish_carousel') {
    const igId = interpolateTemplate(cfg.ig_user_id || '', ctx).trim();
    const token = await resolveSecret(cfg.access_token);
    const urls = interpolateTemplate(cfg.image_urls || '', ctx).split(/[\n,]+/).map((u) => u.trim()).filter(Boolean).slice(0, 10);
    if (!igId || !token || urls.length < 2) throw new Error('Instagram Carousel requires 2-10 Image URLs.');
    const childIds: string[] = [];
    for (const u of urls) {
      const cr = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
        method: 'POST',
        body: new URLSearchParams({ access_token: token, image_url: u, is_carousel_item: 'true' }),
        signal: AbortSignal.timeout(25_000),
      });
      const cj = (await cr.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!cr.ok || !cj.id) throw new Error(cj.error?.message || `Carousel item failed (${cr.status}).`);
      childIds.push(cj.id);
    }
    const pr = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
      method: 'POST',
      body: new URLSearchParams({ access_token: token, media_type: 'CAROUSEL', children: childIds.join(','), caption: interpolateTemplate(cfg.caption || '', ctx) }),
      signal: AbortSignal.timeout(30_000),
    });
    const pj = (await pr.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!pr.ok || !pj.id) throw new Error(pj.error?.message || `Carousel container failed (${pr.status}).`);
    const pub = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`, {
      method: 'POST',
      body: new URLSearchParams({ access_token: token, creation_id: pj.id }),
      signal: AbortSignal.timeout(30_000),
    });
    const pubJson = (await pub.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!pub.ok || pubJson.error) throw new Error(pubJson.error?.message || `Carousel publish failed (${pub.status}).`);
    return { output: { ig_media_id: pubJson.id ?? pj.id } };
  }

  // X (TWITTER)
  if (slug === 'x_create_post') {
    const token = await resolveSecret(cfg.access_token);
    const text = interpolateTemplate(cfg.text || '', ctx).slice(0, 280);
    if (!token || !text) throw new Error('X access token and text required.');
    const bodyObj: Record<string, unknown> = { text };
    if (cfg.reply_to_tweet_id?.trim()) bodyObj.reply = { in_reply_to_tweet_id: cfg.reply_to_tweet_id.trim() };
    const res = await fetch('https://api.twitter.com/2/tweets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyObj),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { data?: { id?: string }; detail?: string };
    if (!res.ok) throw new Error(j.detail || `X API failed (${res.status}).`);
    return { output: { tweet_id: j.data?.id ?? null } };
  }

  // LINKEDIN
  if (slug === 'linkedin_create_post') {
    const token = await resolveSecret(cfg.access_token);
    const author = interpolateTemplate(cfg.author_urn || '', ctx).trim();
    const text = interpolateTemplate(cfg.text || '', ctx);
    const link = interpolateTemplate(cfg.article_url || '', ctx).trim();
    if (!token || !author || !text) throw new Error('LinkedIn token, Author URN, and text required.');
    const payload: Record<string, unknown> = {
      author,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: { text },
          shareMediaCategory: link ? 'ARTICLE' : 'NONE',
          ...(link ? { media: [{ status: 'READY', originalUrl: link }] } : {}),
        },
      },
      visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
    };
    const res = await fetch('https://api.linkedin.com/v2/ugcPosts', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Restli-Protocol-Version': '2.0.0' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(25_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(j.message || `LinkedIn API failed (${res.status}).`);
    return { output: { linkedin_post_id: j.id ?? null } };
  }

  // PINTEREST
  if (slug === 'pinterest_pin_creator') {
    const token = await resolveSecret(cfg.access_token);
    const boardId = interpolateTemplate(cfg.board_id || '', ctx).trim();
    const imageUrl = interpolateTemplate(cfg.image_url || '', ctx).trim();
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
  if (slug === 'pinterest_create_board') {
    const token = await resolveSecret(cfg.access_token);
    const res = await fetch('https://api.pinterest.com/v5/boards', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: interpolateTemplate(cfg.name || '', ctx), description: interpolateTemplate(cfg.description || '', ctx), privacy: cfg.privacy || 'PUBLIC' }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(j.message || `Pinterest board failed (${res.status}).`);
    return { output: { board_id: j.id ?? null } };
  }

  // TIKTOK
  if (slug === 'tiktok_publish_video') {
    const token = await resolveSecret(cfg.access_token);
    const videoUrl = interpolateTemplate(cfg.video_url || '', ctx).trim();
    const res = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({
        post_info: { title: interpolateTemplate(cfg.title || '', ctx).slice(0, 2200), privacy_level: cfg.privacy_level || 'SELF_ONLY' },
        source_info: { source: 'PULL_FROM_URL', video_url: videoUrl },
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const j = (await res.json().catch(() => ({}))) as { data?: { publish_id?: string }; error?: { message?: string } };
    if (!res.ok || (j.error && j.error.message)) throw new Error(j.error?.message || `TikTok API failed (${res.status}).`);
    return { output: { publish_id: j.data?.publish_id ?? null } };
  }

  // THREADS
  if (slug === 'threads_create_post') {
    const uid = interpolateTemplate(cfg.threads_user_id || '', ctx).trim();
    const token = await resolveSecret(cfg.access_token);
    const params = new URLSearchParams({ access_token: token, media_type: cfg.media_type || 'TEXT', text: interpolateTemplate(cfg.text || '', ctx) });
    if (cfg.media_type === 'IMAGE') params.set('image_url', interpolateTemplate(cfg.media_url || '', ctx).trim());
    if (cfg.media_type === 'VIDEO') params.set('video_url', interpolateTemplate(cfg.media_url || '', ctx).trim());
    const cr = await fetch(`https://graph.threads.net/v1.0/${encodeURIComponent(uid)}/threads`, { method: 'POST', body: params, signal: AbortSignal.timeout(25_000) });
    const cj = (await cr.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!cr.ok || !cj.id) throw new Error(cj.error?.message || `Threads container failed (${cr.status}).`);
    const pr = await fetch(`https://graph.threads.net/v1.0/${encodeURIComponent(uid)}/threads_publish`, { method: 'POST', body: new URLSearchParams({ creation_id: cj.id, access_token: token }), signal: AbortSignal.timeout(25_000) });
    const pj = (await pr.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!pr.ok || pj.error) throw new Error(pj.error?.message || `Threads publish failed (${pr.status}).`);
    return { output: { threads_post_id: pj.id ?? cj.id } };
  }

  // REDDIT
  if (slug === 'reddit_submit_post') {
    const token = await resolveSecret(cfg.access_token);
    const sr = interpolateTemplate(cfg.subreddit || '', ctx).replace(/^r\//, '').trim();
    const kind = cfg.kind === 'link' ? 'link' : 'self';
    const form = new URLSearchParams({ sr, kind, title: interpolateTemplate(cfg.title || '', ctx), api_type: 'json' });
    if (kind === 'link') form.set('url', interpolateTemplate(cfg.text_or_url || '', ctx).trim());
    else form.set('text', interpolateTemplate(cfg.text_or_url || '', ctx));
    const res = await fetch('https://oauth.reddit.com/api/submit', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'Sparkflow/4.0' },
      body: form,
      signal: AbortSignal.timeout(25_000),
    });
    const j = (await res.json().catch(() => ({}))) as { json?: { data?: { url?: string }; errors?: unknown[] } };
    if (!res.ok || (j.json?.errors && j.json.errors.length > 0)) throw new Error(`Reddit post failed (${res.status}): ${JSON.stringify(j.json?.errors ?? j)}`);
    return { output: { reddit_url: j.json?.data?.url ?? '' } };
  }

  // BLUESKY
  if (slug === 'bluesky_create_post') {
    const handle = interpolateTemplate(cfg.handle || '', ctx).trim();
    const appPassword = await resolveSecret(cfg.app_password);
    const sessRes = await fetch('https://bsky.social/xrpc/com.atproto.server.createSession', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: handle, password: appPassword }),
      signal: AbortSignal.timeout(20_000),
    });
    const sess = (await sessRes.json().catch(() => ({}))) as { accessJwt?: string; did?: string; message?: string };
    if (!sessRes.ok || !sess.accessJwt || !sess.did) throw new Error(sess.message || `Bluesky auth failed (${sessRes.status}).`);
    const postRes = await fetch('https://bsky.social/xrpc/com.atproto.repo.createRecord', {
      method: 'POST',
      headers: { Authorization: `Bearer ${sess.accessJwt}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repo: sess.did,
        collection: 'app.bsky.feed.post',
        record: { $type: 'app.bsky.feed.post', text: interpolateTemplate(cfg.text || '', ctx).slice(0, 300), createdAt: new Date().toISOString() },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const pj = (await postRes.json().catch(() => ({}))) as { uri?: string; message?: string };
    if (!postRes.ok) throw new Error(pj.message || `Bluesky post failed (${postRes.status}).`);
    return { output: { uri: pj.uri ?? '' } };
  }

  // WHATSAPP / DISCORD / SLACK
  if (slug === 'whatsapp_send_message') {
    const phoneId = interpolateTemplate(cfg.phone_number_id || '', ctx).trim();
    const token = await resolveSecret(cfg.access_token);
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: interpolateTemplate(cfg.to_number || '', ctx).replace(/[^0-9]/g, ''),
        type: 'text',
        text: { body: interpolateTemplate(cfg.message || '', ctx) },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { messages?: { id?: string }[]; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `WhatsApp API failed (${res.status}).`);
    return { output: { wa_message_id: j.messages?.[0]?.id ?? null } };
  }

  if (slug === 'discord_webhook') {
    const url = await resolveSecret(cfg.webhook_url);
    await assertSafeExternalUrl(url);
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: interpolateTemplate(cfg.username || 'Sparkflow', ctx), content: interpolateTemplate(cfg.content || '', ctx).slice(0, 2000) }), signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`Discord webhook failed (${res.status}).`);
    return { output: { ok: true } };
  }

  if (slug === 'slack_webhook') {
    const url = await resolveSecret(cfg.webhook_url);
    await assertSafeExternalUrl(url);
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: interpolateTemplate(cfg.text || '', ctx) }), signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`Slack webhook failed (${res.status}).`);
    return { output: { ok: true } };
  }

  // PERSONAL GMAIL / EMAIL
  if (slug === 'email_gmail_send') {
    const toEmail = interpolateTemplate(cfg.to_email || '', ctx).trim();
    const subject = interpolateTemplate(cfg.subject || 'Sparkflow Message', ctx);
    const body = interpolateTemplate(cfg.body || '', ctx);
    if (cfg.delivery_method === 'relay') {
      await sendViaGmailAppsScriptRelay({ relayUrl: interpolateTemplate(cfg.relay_url || '', ctx), toEmail, subject, body });
    } else {
      await sendViaGmailAppPassword({
        gmailUser: interpolateTemplate(cfg.gmail_user || '', ctx),
        appPassword: await resolveSecret(cfg.app_password),
        toEmail, subject, body,
      });
    }
    return { output: { email_sent: true, to_email: toEmail } };
  }

  if (slug === 'email_send') {
    const toEmail = interpolateTemplate(cfg.to_email || '', ctx).trim();
    const subject = interpolateTemplate(cfg.subject || 'Sparkflow Notification', ctx);
    const body = interpolateTemplate(cfg.body || '', ctx);
    if (cfg.provider === 'system') {
      const profile = await fsGetDoc<Profile>(`profiles/${state.userId}`).catch(() => null);
      const via = await sendEmailFromSettings({ acct: profile?.alert_settings, toEmail, subject, body });
      return { output: { email_sent: true, via } };
    }
    await sendEmailViaRest({
      provider: cfg.provider === 'brevo' ? 'brevo' : 'resend',
      apiKey: await resolveSecret(cfg.api_key),
      fromEmail: interpolateTemplate(cfg.from_email || '', ctx).trim(),
      toEmail, subject, body,
    });
    return { output: { email_sent: true } };
  }

  // AI / BLOGGER / WORDPRESS / SHEETS / NOTION / AIRTABLE
  if (slug === 'ai_openai_compatible') {
    const endpoint = interpolateTemplate(cfg.endpoint || 'https://api.openai.com/v1/chat/completions', ctx).trim();
    await assertSafeExternalUrl(endpoint);
    const model = interpolateTemplate(cfg.model || 'gpt-4o-mini', ctx).trim();
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await resolveSecret(cfg.api_key)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          ...(cfg.system_prompt ? [{ role: 'system', content: interpolateTemplate(cfg.system_prompt, ctx) }] : []),
          { role: 'user', content: interpolateTemplate(cfg.user_prompt || '', ctx) },
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });
    const j = (await res.json().catch(() => ({}))) as { choices?: { message?: { content?: string } }[]; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `AI API error (${res.status}).`);
    return { output: { text: j.choices?.[0]?.message?.content ?? '', model } };
  }

  if (slug === 'blogger_create_post') {
    const blogId = interpolateTemplate(cfg.blog_id || '', ctx).trim();
    const token = await resolveSecret(cfg.access_token);
    const labels = interpolateTemplate(cfg.labels || '', ctx).split(',').map((s) => s.trim()).filter(Boolean);
    const isDraft = cfg.is_draft === 'true';
    const res = await fetch(`https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(blogId)}/posts?isDraft=${isDraft}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: interpolateTemplate(cfg.title || '', ctx), content: interpolateTemplate(cfg.content || '', ctx), labels }),
      signal: AbortSignal.timeout(25_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; url?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Blogger post failed (${res.status}).`);
    return { output: { post_id: j.id ?? '', post_url: j.url ?? '' } };
  }

  if (slug === 'wordpress_create_post') {
    const siteUrl = interpolateTemplate(cfg.site_url || '', ctx).replace(/\/$/, '');
    await assertSafeExternalUrl(siteUrl);
    const auth = btoa(await resolveSecret(cfg.auth_basic));
    const res = await fetch(`${siteUrl}/wp-json/wp/v2/posts`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: interpolateTemplate(cfg.title || '', ctx), content: interpolateTemplate(cfg.content || '', ctx), status: cfg.status || 'draft' }),
      signal: AbortSignal.timeout(25_000),
    });
    const j = (await res.json().catch(() => ({}))) as { link?: string; message?: string };
    if (!res.ok) throw new Error(j.message || `WordPress post failed (${res.status}).`);
    return { output: { post_url: j.link ?? '' } };
  }

  if (slug === 'google_sheets_append') {
    const url = interpolateTemplate(cfg.webapp_url || '', ctx).trim();
    await assertSafeExternalUrl(url);
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: interpolateTemplate(cfg.row_json || '{}', ctx), signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`Google Sheets webhook failed (${res.status}).`);
    return { output: { ok: true } };
  }

  if (slug === 'notion_create_page') {
    const res = await fetch('https://api.notion.com/v1/pages', {
      method: 'POST',
      headers: { Authorization: `Bearer ${await resolveSecret(cfg.api_key)}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parent: { database_id: interpolateTemplate(cfg.database_id || '', ctx).trim() },
        properties: { [interpolateTemplate(cfg.title_property || 'Name', ctx).trim()]: { title: [{ text: { content: interpolateTemplate(cfg.title || '', ctx) } }] } },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(j.message || `Notion API failed (${res.status}).`);
    return { output: { page_id: j.id ?? null } };
  }

  if (slug === 'airtable_create_record') {
    const baseId = interpolateTemplate(cfg.base_id || '', ctx).trim();
    const tableName = encodeURIComponent(interpolateTemplate(cfg.table_name || '', ctx).trim());
    const res = await fetch(`https://api.airtable.com/v0/${encodeURIComponent(baseId)}/${tableName}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await resolveSecret(cfg.api_key)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: JSON.parse(interpolateTemplate(cfg.fields_json || '{}', ctx)) }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Airtable failed (${res.status}).`);
    return { output: { record_id: j.id ?? null } };
  }

  // DYNAMIC JSON-IMPORTED CUSTOM MODULE
  const customDef = state.moduleMap.get(slug);
  if (customDef?.endpoint_template) {
    let targetUrl = customDef.endpoint_template;
    const bodyData: Record<string, string> = {};
    const templateVars: Record<string, unknown> = { ...ctx };
    for (const field of customDef.config_schema ?? []) {
      const raw = cfg[field.key] ?? field.default_value ?? '';
      const value = field.type === 'password_encrypted' && isEncrypted(raw) ? await decrypt(raw) : interpolateTemplate(raw, ctx);
      templateVars[field.key] = value;
      if (targetUrl.includes(`{${field.key}}`)) targetUrl = targetUrl.replaceAll(`{${field.key}}`, encodeURIComponent(value));
      else bodyData[field.key] = value;
    }
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (customDef.headers_template) {
      for (const [k, v] of Object.entries(customDef.headers_template)) headers[k] = interpolateTemplate(v, templateVars);
    }
    const safeTarget = await assertSafeExternalUrl(targetUrl);
    const method = customDef.http_method || 'POST';
    const renderedBody = customDef.body_template ? interpolateTemplate(customDef.body_template, templateVars) : JSON.stringify({ ...bodyData, payload: ctx });
    const customRes = await fetch(safeTarget.toString(), { method, headers, body: method === 'GET' ? undefined : renderedBody, signal: AbortSignal.timeout(30_000) });
    const text = await customRes.text();
    if (!customRes.ok) throw new Error(`Module "${customDef.name}" failed (${customRes.status}): ${text.slice(0, 200)}`);
    try { return { output: JSON.parse(text) as Record<string, unknown> }; }
    catch { return { output: { response_text: text.slice(0, 1000), status: customRes.status } }; }
  }

  return { output: { skipped: true, reason: `No handler found for module "${slug}"` } };
}

async function executeStepList(steps: WorkflowStep[], state: ExecState, branchLabel?: string): Promise<void> {
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (step.disabled) {
      state.trace.push({ step_id: step.id, module_slug: step.module_slug, label: step.label, branch_label: branchLabel, status: 'skipped', duration_ms: 0 });
      continue;
    }
    const stepStart = Date.now();
    try {
      const res = await executeSingleStep(step, state, branchLabel, steps.slice(i + 1));
      state.stepsMap[step.id] = res.output;
      state.flat = { ...state.flat, ...res.output };
      state.trace.push({ step_id: step.id, module_slug: step.module_slug, label: step.label, branch_label: branchLabel, status: 'success', duration_ms: Date.now() - stepStart, output: res.output });
      if (res.stopBranch || res.consumedSiblings) break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      state.trace.push({ step_id: step.id, module_slug: step.module_slug, label: step.label, branch_label: branchLabel, status: 'failed', duration_ms: Date.now() - stepStart, error: msg });
      const wrapped = new Error(msg) as Error & { stepLabel?: string };
      wrapped.stepLabel = branchLabel ? `${branchLabel} -> ${step.label}` : step.label;
      throw wrapped;
    }
  }
}

export async function executeWorkflow(params: { workflow: Workflow; payload: Record<string, unknown>; isDryRun?: boolean }): Promise<ExecutionOutcome> {
  const startedAt = Date.now();
  const [settings, moduleRows] = await Promise.all([
    getSystemSettings(),
    fsQuery<ModuleDefinition>('module_definitions', { where: [{ field: 'is_active', op: 'EQUAL', value: true }] }),
  ]);
  const state: ExecState = {
    userId: params.workflow.user_id,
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
    return { ok: true, bytesTransferred: state.totalBytesTransferred, fbVideoId: state.fbVideoId, durationMs: Date.now() - startedAt, stepOutputs: state.stepsMap, trace: state.trace };
  } catch (err) {
    const typed = err as Error & { stepLabel?: string };
    return { ok: false, bytesTransferred: state.totalBytesTransferred, fbVideoId: state.fbVideoId, durationMs: Date.now() - startedAt, failedStepLabel: typed.stepLabel || 'Execution Engine', errorMessage: typed.message || 'Unexpected execution failure.', stepOutputs: state.stepsMap, trace: state.trace };
  }
}
```

### 9. `src/lib/firebase/bootstrap.ts` (UPDATED)
*Auto-seeds all 53 modules (`seeded_modules_v4`) + backfills `app_key`/`app_name` metadata + General Settings defaults*

```ts
import { fsGetDoc, fsSetDoc, fsUpdateDoc } from './firestore-rest';
import { CORE_MODULE_CATALOG } from '../module-catalog';
import type { SystemSettings } from '../types';

export const DEFAULT_SETTINGS: SystemSettings = {
  site_name: 'Sparkflow',
  site_tagline: 'Codeless Workflow Automation Platform',
  favicon_url: '',
  logo_url: '',
  accent_color: 'indigo',
  default_theme: 'dark',
  support_email: '',
  footer_text: 'Powered by Sparkflow',
  maintenance_mode: false,
  allow_public_signups: true,
  max_registered_users: null,
  invite_code_required: false,
  invite_code: '',
  allowed_email_domains: '',
  max_file_size_mb: 100,
  default_workflow_limit: null,
  default_auto_pause_on_failure: true,
  email_provider: 'none',
  gmail_user: '',
  gmail_app_password: '',
  gmail_relay_url: '',
  email_api_key: '',
  email_from: '',
  seeded_modules_v1: true,
  seeded_modules_v3: true,
  seeded_modules_v4: true,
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

  if (!existing.seeded_modules_v4) {
    await Promise.all(
      CORE_MODULE_CATALOG.map(async (m) => {
        const mod = await fsGetDoc(`module_definitions/${m.slug}`);
        if (!mod) {
          await fsSetDoc(`module_definitions/${m.slug}`, {
            ...m,
            created_at: now,
            updated_at: now,
          });
        } else {
          // Backfill app grouping metadata without overwriting user edits
          await fsUpdateDoc(`module_definitions/${m.slug}`, {
            app_key: m.app_key,
            app_name: m.app_name,
            app_color: m.app_color,
            app_icon: m.app_icon,
            category: m.category,
            updated_at: now,
          }).catch(() => {});
        }
      })
    );
    await fsUpdateDoc('system_settings/global', {
      seeded_modules_v1: true,
      seeded_modules_v3: true,
      seeded_modules_v4: true,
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

### 10. `src/lib/auth.ts` (UPDATED)
*Blocks suspended users (`is_blocked: true`) from authenticated routes and APIs*

```ts
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME } from './firebase/config';
import { fsGetDoc } from './firebase/firestore-rest';
import { verifyFirebaseIdToken } from './firebase/server-auth';
import type { Profile } from './types';

export const getRequestUser = cache(
  async (): Promise<{ userId: string; email: string; profile: Profile } | null> => {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const decoded = await verifyFirebaseIdToken(token);
    if (!decoded) return null;

    const profile = await fsGetDoc<Profile>(`profiles/${decoded.uid}`);
    if (!profile || profile.is_blocked) return null;

    return { userId: decoded.uid, email: decoded.email, profile };
  }
);

export const getSessionProfile = cache(
  async (): Promise<{ userId: string; profile: Profile } | null> => {
    const user = await getRequestUser();
    if (!user) return null;
    return { userId: user.userId, profile: user.profile };
  }
);

export async function requireUser() {
  const session = await getSessionProfile();
  if (!session) redirect('/login');
  return session;
}

export async function requireAdmin() {
  const session = await requireUser();
  if (session.profile.role !== 'admin') redirect('/dashboard');
  return session;
}
```

### 11. `src/components/ModulePickerModal.tsx` (UPDATED)
*2-step App -> Action drill-down picker with rounded-square tiles; never hides already-used modules*

```tsx
'use client';
import { useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, Search, X } from 'lucide-react';
import { getModuleIcon } from '@/lib/icons';
import type { ModuleCategory, ModuleDefinition } from '@/lib/types';

const CATEGORY_TABS: { key: 'all' | ModuleCategory; label: string }[] = [
  { key: 'all', label: 'All Apps' },
  { key: 'trigger', label: 'Triggers' },
  { key: 'social', label: 'Social Media' },
  { key: 'video', label: 'YouTube / Video' },
  { key: 'telegram', label: 'Telegram' },
  { key: 'http', label: 'HTTP & Files' },
  { key: 'flow', label: 'Router & Flow' },
  { key: 'email', label: 'Gmail / Email' },
  { key: 'ai', label: 'AI' },
  { key: 'utility', label: 'Apps' },
];

interface AppGroup {
  appKey: string;
  appName: string;
  appColor: string;
  appIcon: string;
  categories: Set<ModuleCategory>;
  actions: ModuleDefinition[];
}

function deriveAppMeta(mod: ModuleDefinition) {
  const key = (mod.app_key || mod.category || mod.slug.split('_')[0] || 'custom').toLowerCase();
  const name = mod.app_name || (key === 'telegram' ? 'Telegram' : key === 'facebook' ? 'Facebook' : key === 'youtube' ? 'YouTube' : key === 'instagram' ? 'Instagram' : mod.name.split(' ')[0] || 'Custom');
  return {
    appKey: key,
    appName: name,
    appColor: mod.app_color || mod.color || '#6366f1',
    appIcon: mod.app_icon || mod.icon || 'Blocks',
  };
}

export function ModulePickerModal({
  modules,
  title = 'Select Module',
  usageCounts = {},
  preferTriggersFirst = false,
  onSelect,
  onClose,
}: {
  modules: ModuleDefinition[];
  title?: string;
  usageCounts?: Record<string, number>;
  preferTriggersFirst?: boolean;
  onSelect: (mod: ModuleDefinition) => void;
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'all' | ModuleCategory>(preferTriggersFirst ? 'all' : 'all');
  const [selectedAppKey, setSelectedAppKey] = useState<string | null>(null);

  // Build app groups from ALL active modules (never hide already-used modules!)
  const appGroups = useMemo<AppGroup[]>(() => {
    const map = new Map<string, AppGroup>();
    for (const mod of modules) {
      const meta = deriveAppMeta(mod);
      if (!map.has(meta.appKey)) {
        map.set(meta.appKey, {
          appKey: meta.appKey,
          appName: meta.appName,
          appColor: meta.appColor,
          appIcon: meta.appIcon,
          categories: new Set([mod.category]),
          actions: [],
        });
      }
      const grp = map.get(meta.appKey)!;
      grp.categories.add(mod.category);
      grp.actions.push(mod);
    }
    const list = Array.from(map.values());
    list.sort((a, b) => {
      if (preferTriggersFirst) {
        const aTrig = a.categories.has('trigger') ? 0 : 1;
        const bTrig = b.categories.has('trigger') ? 0 : 1;
        if (aTrig !== bTrig) return aTrig - bTrig;
      }
      const minA = Math.min(...a.actions.map((x) => x.sort_order ?? 100));
      const minB = Math.min(...b.actions.map((x) => x.sort_order ?? 100));
      return minA - minB;
    });
    return list;
  }, [modules, preferTriggersFirst]);

  const activeGroup = useMemo(
    () => (selectedAppKey ? appGroups.find((g) => g.appKey === selectedAppKey) ?? null : null),
    [appGroups, selectedAppKey]
  );

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appGroups.filter((g) => {
      if (category !== 'all' && !g.categories.has(category)) return false;
      if (!q) return true;
      return (
        g.appName.toLowerCase().includes(q) ||
        g.appKey.toLowerCase().includes(q) ||
        g.actions.some(
          (a) =>
            a.name.toLowerCase().includes(q) ||
            a.description.toLowerCase().includes(q) ||
            a.slug.toLowerCase().includes(q)
        )
      );
    });
  }, [appGroups, search, category]);

  const filteredActions = useMemo(() => {
    if (!activeGroup) return [];
    const q = search.trim().toLowerCase();
    if (!q) return activeGroup.actions;
    return activeGroup.actions.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q)
    );
  }, [activeGroup, search]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-[2px]">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            {activeGroup && (
              <button
                type="button"
                onClick={() => { setSelectedAppKey(null); setSearch(''); }}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                title="Back to All Apps"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            {activeGroup && (() => {
              const Icon = getModuleIcon(activeGroup.appIcon);
              return (
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                  style={{ backgroundColor: activeGroup.appColor }}
                >
                  <Icon className="h-4 w-4" />
                </div>
              );
            })()}
            <div className="min-w-0">
              <h2 className="truncate text-sm font-bold">
                {activeGroup ? `${activeGroup.appName} — Select Action` : title}
              </h2>
              <p className="truncate text-[11px] text-slate-400">
                {activeGroup
                  ? `Choose which ${activeGroup.appName} module to add (all modules reusable anytime).`
                  : 'Select an app first, then choose its exact action (Telegram -> Send Photo / Send Message, YouTube -> Long / Shorts).'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Category Tabs */}
        <div className="space-y-2.5 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeGroup
                  ? `Search ${activeGroup.appName} actions...`
                  : 'Search Telegram, Facebook, YouTube, Instagram, Gmail, Router, X...'
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          {!activeGroup && (
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setCategory(tab.key)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                    category === tab.key
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Body: Step 1 = Rounded-Square App Grid | Step 2 = Action List for Selected App */}
        <div className="flex-1 overflow-y-auto p-4">
          {!activeGroup ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {filteredGroups.map((grp) => {
                const Icon = getModuleIcon(grp.appIcon);
                const totalUsed = grp.actions.reduce((s, a) => s + (usageCounts[a.slug] || 0), 0);
                return (
                  <button
                    key={grp.appKey}
                    type="button"
                    onClick={() => {
                      // Always drill into action picker if >=2 actions, or even 1 action so user sees exact action clearly
                      if (grp.actions.length === 1) {
                        onSelect(grp.actions[0]);
                      } else {
                        setSelectedAppKey(grp.appKey);
                        setSearch('');
                      }
                    }}
                    className="group relative flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-center transition hover:scale-[1.02] hover:border-indigo-500 hover:bg-indigo-50/50 dark:border-slate-800 dark:bg-slate-950/60 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/30"
                  >
                    {totalUsed > 0 && (
                      <span className="absolute right-2 top-2 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                        {totalUsed}x
                      </span>
                    )}
                    <div
                      className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-md transition group-hover:scale-105"
                      style={{ backgroundColor: grp.appColor }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <p className="mt-2.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                      {grp.appName}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-0.5 text-[10px] text-slate-400">
                      {grp.actions.length} {grp.actions.length === 1 ? 'module' : 'actions'}
                      {grp.actions.length > 1 && <ChevronRight className="h-3 w-3" />}
                    </p>
                  </button>
                );
              })}
              {filteredGroups.length === 0 && (
                <p className="col-span-full py-10 text-center text-xs text-slate-400">
                  No apps match &ldquo;{search}&rdquo;. Add custom modules via Admin → Module Manager (JSON).
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredActions.map((mod) => {
                const Icon = getModuleIcon(mod.icon);
                const used = usageCounts[mod.slug] || 0;
                return (
                  <button
                    key={mod.slug}
                    type="button"
                    onClick={() => onSelect(mod)}
                    className="group flex w-full items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50/50 p-3 text-left transition hover:border-indigo-500 hover:bg-indigo-50/40 dark:border-slate-800 dark:bg-slate-950/50 dark:hover:border-indigo-500 dark:hover:bg-indigo-950/20"
                  >
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                      style={{ backgroundColor: mod.color || activeGroup.appColor }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-bold text-slate-800 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-300">
                          {mod.name}
                        </p>
                        <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[9px] font-medium capitalize text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          {mod.category}
                        </span>
                        {used > 0 && (
                          <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                            Already used {used}x (can add again)
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                        {mod.description}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-indigo-500" />
                  </button>
                );
              })}
              {filteredActions.length === 0 && (
                <p className="py-10 text-center text-xs text-slate-400">
                  No actions match &ldquo;{search}&rdquo;.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
```

### 12. `src/components/WorkflowBuilder.tsx` (UPDATED)
*Rounded-square Make/n8n nodes, inline Run Existing / Wait New bar (no popup), full GREEN border on success, full RED border on error, inline output/error viewer & 24/7 webhook catching*

```tsx
'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDown,
  ArrowUp,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Files,
  GitBranch,
  Loader2,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Save,
  Trash2,
  X,
  XCircle,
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
  WebhookCaptureMode,
  WebhookCaptureRecord,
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

const META_KEYS = new Set(['raw_body', 'webhook_type', 'method', 'received_at']);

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
  { label: 'Use Account Default (/alerts)', value: 'none', description: 'Follow /alerts default or silent' },
  { label: 'Telegram Alert Only', value: 'telegram' },
  { label: 'Email Alert Only (Gmail/SMTP)', value: 'email' },
  { label: 'Both (Telegram + Email)', value: 'both' },
];

const CAPTURE_MODE_LABEL: Record<string, { label: string; cls: string }> = {
  live: { label: 'Live 24/7 Caught', cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
  test_listen: { label: 'Test Listen Caught', cls: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300' },
  paused: { label: 'Caught While Paused', cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300' },
  manual_test: { label: 'Manual Test Data', cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-300' },
  cloned: { label: 'Cloned Reference', cls: 'bg-slate-500/15 text-slate-500 dark:text-slate-300' },
};

function createStepFromModule(mod: ModuleDefinition): WorkflowStep {
  const config: Record<string, string> = {};
  for (const field of mod.config_schema ?? []) {
    if (field.default_value !== undefined) config[field.key] = field.default_value;
  }
  const step: WorkflowStep = { id: uid('step'), module_slug: mod.slug, label: mod.name, config };
  if (mod.slug === 'flow_router' || mod.slug === 'flow_switch') {
    step.branches = [
      { id: uid('br'), label: 'Route 1', mode: 'always', conditions: [], steps: [] },
      { id: uid('br'), label: 'Route 2', mode: 'always', conditions: [], steps: [] },
    ];
  }
  if (mod.slug === 'flow_split_iterator') step.children = [];
  return step;
}

type PickerTarget =
  | { kind: 'root'; insertIndex: number }
  | { kind: 'branch'; routerPath: string; branchId: string; insertIndex: number }
  | { kind: 'children'; stepId: string; insertIndex: number };

function updateStepInTree(steps: WorkflowStep[], targetId: string, updater: (s: WorkflowStep) => WorkflowStep): WorkflowStep[] {
  return steps.map((s) => {
    if (s.id === targetId) return updater(s);
    let next = s;
    if (s.branches) next = { ...next, branches: s.branches.map((br) => ({ ...br, steps: updateStepInTree(br.steps ?? [], targetId, updater) })) };
    if (next.children) next = { ...next, children: updateStepInTree(next.children, targetId, updater) };
    return next;
  });
}

function removeStepInTree(steps: WorkflowStep[], targetId: string): WorkflowStep[] {
  return steps
    .filter((s) => s.id !== targetId)
    .map((s) => ({
      ...s,
      branches: s.branches?.map((br) => ({ ...br, steps: removeStepInTree(br.steps ?? [], targetId) })),
      children: s.children ? removeStepInTree(s.children, targetId) : undefined,
    }));
}

function insertIntoBranch(steps: WorkflowStep[], routerId: string, branchId: string, insertIndex: number, newStep: WorkflowStep): WorkflowStep[] {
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

function insertIntoChildren(steps: WorkflowStep[], parentId: string, insertIndex: number, newStep: WorkflowStep): WorkflowStep[] {
  return updateStepInTree(steps, parentId, (parent) => {
    const copy = [...(parent.children ?? [])];
    copy.splice(insertIndex, 0, newStep);
    return { ...parent, children: copy };
  });
}

function countModuleUsage(steps: WorkflowStep[], counts: Record<string, number> = {}): Record<string, number> {
  for (const s of steps) {
    counts[s.module_slug] = (counts[s.module_slug] || 0) + 1;
    if (s.branches) for (const br of s.branches) countModuleUsage(br.steps ?? [], counts);
    if (s.children) countModuleUsage(s.children, counts);
  }
  return counts;
}

function fieldVisible(field: ModuleFieldSchema, config: Record<string, string>): boolean {
  if (!field.show_if) return true;
  const current = config[field.show_if.key] ?? '';
  return Array.isArray(field.show_if.equals) ? field.show_if.equals.includes(current) : current === field.show_if.equals;
}

function formatShortTime(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString();
}

export function WorkflowBuilder({ modules, initialWorkflow }: { modules: ModuleDefinition[]; initialWorkflow?: Workflow | null }) {
  const router = useRouter();
  const moduleMap = useMemo(() => new Map(modules.map((m) => [m.slug, m])), [modules]);

  const [origin, setOrigin] = useState('');
  const [workflowId, setWorkflowId] = useState<string | null>(initialWorkflow?.id ?? null);
  const [webhookId, setWebhookId] = useState<string | null>(initialWorkflow?.webhook_id ?? null);
  const [name, setName] = useState(initialWorkflow?.name ?? '');
  const [isActive, setIsActive] = useState(initialWorkflow?.is_active ?? false);
  const [pausedReason, setPausedReason] = useState<string | null>(initialWorkflow?.paused_reason ?? null);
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

  // Persistent 24/7 caught webhook state
  const [listening, setListening] = useState(initialWorkflow?.is_listening_test ?? false);
  const [testPayload, setTestPayload] = useState<Record<string, unknown> | null>(initialWorkflow?.last_test_payload ?? null);
  const [lastReceivedAt, setLastReceivedAt] = useState<string | null>(initialWorkflow?.last_test_received_at ?? null);
  const [captureMode, setCaptureMode] = useState<WebhookCaptureMode | null>(initialWorkflow?.last_capture_mode ?? null);
  const [capturedCount, setCapturedCount] = useState<number>(Number(initialWorkflow?.captured_count || (initialWorkflow?.last_test_payload ? 1 : 0)));
  const [recentCaptures, setRecentCaptures] = useState<WebhookCaptureRecord[]>(initialWorkflow?.recent_webhook_payloads ?? []);
  const [selectedCaptureId, setSelectedCaptureId] = useState<string>('latest');
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [stepOutputs, setStepOutputs] = useState<Record<string, Record<string, unknown>>>(initialWorkflow?.last_step_outputs ?? {});

  // INLINE execution state (NO POPUP! Green/Red borders directly around each rounded-square module!)
  const [testing, setTesting] = useState(false);
  const [stepStatusMap, setStepStatusMap] = useState<Record<string, StepTraceEntry>>({});
  const [showInlineDataChoice, setShowInlineDataChoice] = useState(false);
  const [showInlineJsonEditor, setShowInlineJsonEditor] = useState(false);
  const [testJsonText, setTestJsonText] = useState(
    JSON.stringify(initialWorkflow?.last_test_payload ?? { title: 'Demo Post', description: 'Test payload', video_url: 'https://example.com/sample.mp4' }, null, 2)
  );
  const [showOutputForStep, setShowOutputForStep] = useState<Record<string, boolean>>({});

  const lastSeenTsRef = useRef<string | null>(initialWorkflow?.last_test_received_at ?? null);
  const wasListeningRef = useRef<boolean>(initialWorkflow?.is_listening_test ?? false);

  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);
  // Track collapsed vs expanded (default expanded for newly added nodes; square node badge always visible!)
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});
  const [revealMap, setRevealMap] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'info' | 'ok' | 'err'; text: string } | null>(null);

  const [showCloneModal, setShowCloneModal] = useState(false);
  const [cloneName, setCloneName] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const usageCounts = useMemo(() => countModuleUsage(steps), [steps]);

  useEffect(() => { setOrigin(window.location.origin); }, []);

  // ALWAYS-ON Firestore listener (catches 24/7 Live, Paused & Test catches in real time!)
  useEffect(() => {
    if (!workflowId) return;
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
              last_test_received_at?: string | null;
              last_capture_mode?: WebhookCaptureMode | null;
              captured_count?: number;
              recent_webhook_payloads?: WebhookCaptureRecord[];
              last_step_outputs?: Record<string, Record<string, unknown>> | null;
              is_listening_test?: boolean;
            };
            if (typeof data.is_listening_test === 'boolean') setListening(data.is_listening_test);
            if (typeof data.captured_count === 'number') setCapturedCount(data.captured_count);
            if (Array.isArray(data.recent_webhook_payloads)) setRecentCaptures(data.recent_webhook_payloads);
            if (data.last_step_outputs && typeof data.last_step_outputs === 'object') setStepOutputs(data.last_step_outputs);

            if (data.last_test_payload) {
              const incomingTs = data.last_test_received_at ?? null;
              const isNew = Boolean(incomingTs && incomingTs !== lastSeenTsRef.current);
              setTestPayload(data.last_test_payload);
              setLastReceivedAt(incomingTs);
              setCaptureMode(data.last_capture_mode ?? null);
              if (isNew) {
                lastSeenTsRef.current = incomingTs;
                setSelectedCaptureId('latest');
                setTestJsonText(JSON.stringify(data.last_test_payload, null, 2));
                setNotice({
                  kind: 'ok',
                  text:
                    data.last_capture_mode === 'test_listen'
                      ? 'Naya webhook data catch ho gaya! Ab kisi bhi module mein Pick Data dabakar connect karein.'
                      : 'Live webhook data caught! Card ke andar preview ready hai.',
                });
                if (wasListeningRef.current && data.is_listening_test === false) setListening(false);
              }
            } else if (data.last_test_payload === null && data.captured_count === 0) {
              setTestPayload(null); setLastReceivedAt(null); setCaptureMode(null); lastSeenTsRef.current = null;
            }
            wasListeningRef.current = Boolean(data.is_listening_test);
          },
          () => {}
        );
      } catch { /* ignore */ }
    })();

    return () => { active = false; unsub?.(); };
  }, [workflowId]);

  const webhookUrl = webhookId && origin ? `${origin}/api/webhook/${webhookId}` : webhookId ? `/api/webhook/${webhookId}` : '';

  const activeCaughtPayload = useMemo(() => {
    if (selectedCaptureId !== 'latest') {
      const m = recentCaptures.find((r) => r.id === selectedCaptureId);
      if (m) return m.payload;
    }
    return testPayload;
  }, [selectedCaptureId, recentCaptures, testPayload]);

  const caughtFieldsPreview = useMemo(() => {
    if (!activeCaughtPayload) return [];
    const all = flattenPayloadKeys(activeCaughtPayload);
    const userFields = all.filter((f) => !META_KEYS.has(f.path.split('.')[0]));
    return userFields.length > 0 ? userFields : all;
  }, [activeCaughtPayload]);

  const captureDropdownOptions = useMemo(() => {
    if (recentCaptures.length === 0) return [];
    return [
      { label: `Latest (${formatShortTime(lastReceivedAt) || 'current'})`, value: 'latest', description: `${captureMode || 'caught'} · ${caughtFieldsPreview.length} fields` },
      ...recentCaptures.map((r, i) => ({ label: `#${i + 1} · ${formatShortTime(r.received_at)}`, value: r.id, description: `${r.method} (${r.mode}) · ${r.keys.slice(0, 4).join(', ')}` })),
    ];
  }, [recentCaptures, lastReceivedAt, captureMode, caughtFieldsPreview.length]);

  function getVariableGroupsBefore(targetStepId: string, rootList: WorkflowStep[] = steps): VariableGroup[] {
    const groups: VariableGroup[] = [];
    let found = false;
    const visit = (list: WorkflowStep[]) => {
      for (const s of list) {
        if (s.id === targetStepId) { found = true; return; }
        const def = moduleMap.get(s.module_slug);
        const isTrig = s.module_slug === 'webhook_trigger' || s.module_slug === 'schedule_trigger' || s.module_slug === 'manual_trigger';
        const liveOut = stepOutputs[s.id] || (isTrig ? activeCaughtPayload : null);
        const itemMap = new Map<string, { token: string; label: string; preview?: string; type?: string }>();
        if (liveOut) {
          const fl = flattenPayloadKeys(liveOut);
          for (const fk of [...fl.filter((x) => !META_KEYS.has(x.path.split('.')[0])), ...fl.filter((x) => META_KEYS.has(x.path.split('.')[0]))]) {
            itemMap.set(fk.path, { token: `{{${fk.path}}}`, label: fk.path, preview: fk.preview, type: fk.valueType });
          }
        }
        for (const ofield of def?.output_fields ?? []) {
          if (!itemMap.has(ofield.key)) itemMap.set(ofield.key, { token: `{{${ofield.key}}}`, label: ofield.key, preview: ofield.label, type: ofield.type });
        }
        if (itemMap.size > 0) {
          groups.push({
            stepId: s.id,
            title: s.config?.webhook_name || s.config?.trigger_name || s.label || def?.name || s.module_slug,
            icon: def?.icon || 'Blocks',
            color: def?.color || '#6366f1',
            items: Array.from(itemMap.values()),
          });
        }
        if (s.branches) {
          for (const br of s.branches) {
            if (JSON.stringify(br.steps ?? []).includes(`"${targetStepId}"`)) { visit(br.steps ?? []); if (found) return; }
          }
        }
        if (s.children && JSON.stringify(s.children).includes(`"${targetStepId}"`)) {
          groups.push({ stepId: `${s.id}_item`, title: `${s.label} (Loop Item)`, icon: 'Layers', color: '#ca8a04', items: [{ token: '{{item}}', label: 'item', type: 'any' }, { token: '{{item_index}}', label: 'item_index', type: 'number' }] });
          visit(s.children); if (found) return;
        }
      }
    };
    visit(rootList);
    return groups;
  }

  function handleSelectModule(mod: ModuleDefinition) {
    if (!pickerTarget) return;
    const newStep = createStepFromModule(mod);
    setExpandedMap((prev) => ({ ...prev, [newStep.id]: true }));
    if (pickerTarget.kind === 'root') {
      setSteps((prev) => { const c = [...prev]; c.splice(pickerTarget.insertIndex, 0, newStep); return c; });
    } else if (pickerTarget.kind === 'branch') {
      setSteps((prev) => insertIntoBranch(prev, pickerTarget.routerPath, pickerTarget.branchId, pickerTarget.insertIndex, newStep));
    } else if (pickerTarget.kind === 'children') {
      setSteps((prev) => insertIntoChildren(prev, pickerTarget.stepId, pickerTarget.insertIndex, newStep));
    }
    setPickerTarget(null);
  }

  function updateStepConfig(stepId: string, key: string, value: string) {
    setSteps((prev) => updateStepInTree(prev, stepId, (s) => ({ ...s, config: { ...s.config, [key]: value } })));
  }

  function moveRootStep(index: number, dir: -1 | 1) {
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= steps.length) return;
    setSteps((prev) => { const c = [...prev]; [c[index], c[nextIdx]] = [c[nextIdx], c[index]]; return c; });
  }

  function addBranch(routerId: string) {
    setSteps((prev) => updateStepInTree(prev, routerId, (s) => ({
      ...s,
      branches: [...(s.branches ?? []), { id: uid('br'), label: `Route ${(s.branches?.length ?? 0) + 1}`, mode: 'all', conditions: [{ field: '{{file_type}}', operator: 'equals', value: 'video' }], steps: [] }],
    })));
  }
  function updateBranch(routerId: string, branchId: string, patch: Partial<RouterBranch>) {
    setSteps((prev) => updateStepInTree(prev, routerId, (s) => ({ ...s, branches: (s.branches ?? []).map((b) => (b.id === branchId ? { ...b, ...patch } : b)) })));
  }
  function deleteBranch(routerId: string, branchId: string) {
    setSteps((prev) => updateStepInTree(prev, routerId, (s) => ({ ...s, branches: (s.branches ?? []).filter((b) => b.id !== branchId) })));
  }

  async function saveWorkflow(opts?: { enableListening?: boolean; clearCaughtData?: boolean; silentRedirect?: boolean }): Promise<Workflow | null> {
    if (!name.trim()) { setNotice({ kind: 'err', text: 'Pehle upar Automation Name likhein.' }); return null; }
    setSaving(true); setNotice(null);
    const body = {
      name: name.trim(), is_active: isActive, steps, alert_config: alertConfig,
      ...(typeof opts?.enableListening === 'boolean' ? { is_listening_test: opts.enableListening } : {}),
      ...(opts?.clearCaughtData ? { clear_caught_data: true } : {}),
    };
    const res = workflowId
      ? await fetch(`/api/workflows/${workflowId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      : await fetch('/api/workflows', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as Workflow & { error?: string };
    setSaving(false);
    if (!res.ok) { setNotice({ kind: 'err', text: data.error || 'Could not save automation.' }); return null; }
    setWorkflowId(data.id); setWebhookId(data.webhook_id); setIsActive(data.is_active);
    if (data.is_active) setPausedReason(null);
    setSteps(data.steps ?? steps);
    if (data.alert_config) setAlertConfig(data.alert_config);
    if (opts?.clearCaughtData) { setTestPayload(null); setLastReceivedAt(null); setCaptureMode(null); setCapturedCount(0); setRecentCaptures([]); setSelectedCaptureId('latest'); lastSeenTsRef.current = null; }
    setNotice({ kind: opts?.enableListening ? 'info' : 'ok', text: opts?.enableListening ? 'Waiting for new webhook data (purana caught data safe hai)...' : opts?.clearCaughtData ? 'Caught data cleared.' : 'Automation saved & encrypted!' });
    if (!initialWorkflow && !opts?.silentRedirect && data.id) router.replace(`/workflows/${data.id}`);
    return data;
  }

  async function startWaitingForNewData() {
    setShowInlineDataChoice(false);
    setShowInlineJsonEditor(false);
    setListening(true);
    wasListeningRef.current = true;
    const saved = await saveWorkflow({ enableListening: true, silentRedirect: true });
    if (!saved) { setListening(false); wasListeningRef.current = false; }
  }

  async function cancelWaitingForNewData() {
    setListening(false); wasListeningRef.current = false;
    if (workflowId) {
      await fetch(`/api/workflows/${workflowId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_listening_test: false }) }).catch(() => {});
    }
    setNotice({ kind: 'info', text: 'Waiting cancelled. Purana caught data safe hai.' });
  }

  // INLINE run — NEVER opens a popup modal! Shows GREEN / RED border directly on every module!
  async function runInlineTest(usePayloadObj?: Record<string, unknown>, rawJsonOverride?: string) {
    setShowInlineDataChoice(false);
    setShowInlineJsonEditor(false);
    const saved = await saveWorkflow({ silentRedirect: true });
    if (!saved) return;

    let payloadObj: Record<string, unknown> = {};
    if (usePayloadObj) {
      payloadObj = usePayloadObj;
      setTestJsonText(JSON.stringify(usePayloadObj, null, 2));
    } else {
      try { payloadObj = JSON.parse((rawJsonOverride ?? testJsonText) || '{}') as Record<string, unknown>; }
      catch { setNotice({ kind: 'err', text: 'Invalid JSON syntax in inline test box.' }); return; }
    }

    setTesting(true);
    setStepStatusMap({});
    setNotice({ kind: 'info', text: 'Running all modules inline on canvas...' });

    const res = await fetch(`/api/workflows/${saved.id}/test`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payload: payloadObj }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean; errorMessage?: string; failedStepLabel?: string; durationMs?: number;
      stepOutputs?: Record<string, Record<string, unknown>>; trace?: StepTraceEntry[];
    };
    setTesting(false);

    const statusObj: Record<string, StepTraceEntry> = {};
    const expandOutputs: Record<string, boolean> = {};
    for (const tr of data.trace ?? []) {
      statusObj[tr.step_id] = tr;
      if (tr.status === 'failed' || tr.status === 'success') {
        expandOutputs[tr.step_id] = true;
      }
    }
    setStepStatusMap(statusObj);
    setShowOutputForStep(expandOutputs);
    if (data.stepOutputs) setStepOutputs(data.stepOutputs);

    setNotice({
      kind: res.ok ? 'ok' : 'err',
      text: res.ok
        ? `Test Run Successful (${data.durationMs ?? 0} ms)! Green border wale sabhi modules pass hue.`
        : `Failed at ${data.failedStepLabel || 'module'}: ${data.errorMessage || 'Error'} (Red border wala module check karein).`,
    });
  }

  function handleRunButtonClick() {
    if (activeCaughtPayload) {
      setShowInlineDataChoice((v) => !v);
    } else {
      setShowInlineJsonEditor((v) => !v);
    }
  }

  async function handleClone() {
    if (!workflowId) return;
    const res = await fetch(`/api/workflows/${workflowId}/clone`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: cloneName.trim() || `${name} (Copy)` }) });
    const data = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
    if (res.ok && data.id) { setShowCloneModal(false); router.push(`/workflows/${data.id}`); }
    else setNotice({ kind: 'err', text: data.error || 'Clone failed.' });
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
              onPick={(token) => updateStepConfig(step.id, field.key, field.type === 'variable_mapper' && !val.includes('{{') && val.length === 0 ? token : `${val}${token}`)}
            />
          )}
        </div>
        {field.type === 'select' ? (
          <CustomSelect value={val} onChange={(v) => updateStepConfig(step.id, field.key, v)} options={field.options ?? []} placeholder={field.placeholder || 'Choose...'} searchable={(field.options?.length ?? 0) > 5} compact />
        ) : field.type === 'multi_select' ? (
          <CustomMultiSelect values={(() => { try { return val ? (JSON.parse(val) as string[]) : []; } catch { return []; } })()} onChange={(arr) => updateStepConfig(step.id, field.key, JSON.stringify(arr))} options={field.options ?? []} />
        ) : field.type === 'toggle' ? (
          <button type="button" onClick={() => updateStepConfig(step.id, field.key, val === 'true' ? 'false' : 'true')} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950">
            <span className={`h-4 w-7 rounded-full p-0.5 transition ${val === 'true' ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}>
              <span className={`block h-3 w-3 rounded-full bg-white transition-transform ${val === 'true' ? 'translate-x-3' : 'translate-x-0'}`} />
            </span>
            <span>{val === 'true' ? 'Enabled' : 'Disabled'}</span>
          </button>
        ) : field.type === 'password_encrypted' ? (
          <div className="relative">
            <input type={revealed ? 'text' : 'password'} value={val} onChange={(e) => updateStepConfig(step.id, field.key, e.target.value)} placeholder={field.placeholder} className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-9 py-1.5 text-xs font-mono outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950" />
            <button type="button" onClick={() => setRevealMap((r) => ({ ...r, [revealKey]: !r[revealKey] }))} className="absolute right-2.5 top-2 text-slate-400">
              {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        ) : field.type === 'textarea' || field.type === 'json' || field.type === 'key_value' ? (
          <textarea rows={field.type === 'json' ? 3 : 2} value={val} onChange={(e) => updateStepConfig(step.id, field.key, e.target.value)} placeholder={field.placeholder} className={`w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 ${field.type === 'json' || field.type === 'key_value' ? 'font-mono' : ''}`} />
        ) : (
          <input type={field.type === 'number' ? 'number' : 'text'} value={val} onChange={(e) => updateStepConfig(step.id, field.key, e.target.value)} placeholder={field.placeholder} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950" />
        )}
      </div>
    );
  }

  // ROUNDED-SQUARE MAKE.COM / N8N MODULE NODE WITH GREEN/RED STATUS RING!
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
    const modeMeta = captureMode ? CAPTURE_MODE_LABEL[captureMode] : null;

    const runEntry = stepStatusMap[step.id];
    const runStatus = testing ? 'running' : runEntry?.status ?? null;
    const outOpen = Boolean(showOutputForStep[step.id]);

    // Prominent GREEN border all around on success, RED border all around on error!
    const borderClass =
      runStatus === 'success'
        ? 'border-2 border-emerald-500 ring-2 ring-emerald-500/30 shadow-lg shadow-emerald-500/15'
        : runStatus === 'failed'
          ? 'border-2 border-rose-500 ring-2 ring-rose-500/35 shadow-lg shadow-rose-500/20'
          : runStatus === 'running'
            ? 'border-2 border-indigo-500 ring-2 ring-indigo-500/30 animate-pulse'
            : runStatus === 'skipped'
              ? 'border border-dashed border-amber-400/70'
              : 'border border-slate-200 dark:border-slate-800';

    return (
      <div key={step.id} className="w-full flex flex-col items-center">
        {/* Make.com / n8n style Rounded-Square Node Tile */}
        <div
          className={`w-full rounded-2xl bg-white transition-all dark:bg-slate-900 ${borderClass} ${
            step.disabled ? 'opacity-60' : ''
          }`}
        >
          {/* Compact Tile Header */}
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <button
              type="button"
              onClick={() => setExpandedMap((prev) => ({ ...prev, [step.id]: !isExpanded }))}
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
            >
              {/* Rounded-Square Icon Badge (Make.com / n8n feel) */}
              <div
                className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white shadow-md"
                style={{ backgroundColor: def?.color || '#6366f1' }}
              >
                <Icon className="h-5 w-5" />
                {runStatus === 'success' && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white ring-2 ring-white dark:ring-slate-900">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </span>
                )}
                {runStatus === 'failed' && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-white ring-2 ring-white dark:ring-slate-900">
                    <XCircle className="h-3.5 w-3.5" />
                  </span>
                )}
                {runStatus === 'running' && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-white ring-2 ring-white dark:ring-slate-900">
                    <Loader2 className="h-3 w-3 animate-spin" />
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    #{index + 1} · {def?.app_name || def?.category || 'Module'}
                  </span>
                  {isTrigger && activeCaughtPayload && (
                    <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {capturedCount > 0 ? `${capturedCount} caught` : 'Ready'}
                    </span>
                  )}
                  {runEntry && !testing && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                        runEntry.status === 'success'
                          ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                          : runEntry.status === 'failed'
                            ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300'
                            : 'bg-slate-500/15 text-slate-400'
                      }`}
                    >
                      {runEntry.status} · {runEntry.duration_ms}ms
                    </span>
                  )}
                </div>
                <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">
                  {step.config?.webhook_name || step.config?.trigger_name || def?.name || step.label}
                </p>
              </div>
              {isExpanded ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
            </button>

            <div className="flex items-center gap-0.5">
              {contextOpts.isRoot && !isTrigger && index > 0 && (
                <>
                  <button type="button" onClick={() => moveRootStep(index, -1)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" title="Move Up"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => moveRootStep(index, 1)} disabled={index === siblings.length - 1} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800" title="Move Down"><ArrowDown className="h-3.5 w-3.5" /></button>
                </>
              )}
              <button type="button" onClick={() => setSteps((prev) => removeStepInTree(prev, step.id))} className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30" title="Delete Module"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          </div>

          {/* INLINE EXECUTION OUTPUT / ERROR BANNER DIRECTLY INSIDE MODULE (NO POPUP!) */}
          {runEntry && !testing && (
            <div
              className={`border-t px-4 py-2.5 text-xs ${
                runEntry.status === 'failed'
                  ? 'border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-200'
                  : runEntry.status === 'success'
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-200'
                    : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">
                  {runEntry.status === 'failed'
                    ? `Error: ${runEntry.error || 'Module failed'}`
                    : runEntry.status === 'success'
                      ? `Executed successfully in ${runEntry.duration_ms}ms`
                      : 'Skipped'}
                </span>
                {runEntry.output && (
                  <button
                    type="button"
                    onClick={() => setShowOutputForStep((p) => ({ ...p, [step.id]: !outOpen }))}
                    className="shrink-0 underline text-[11px] font-medium"
                  >
                    {outOpen ? 'Hide Output' : 'View Output'}
                  </button>
                )}
              </div>
              {outOpen && runEntry.output && (
                <pre className="mt-2 max-h-36 overflow-auto rounded-lg bg-slate-950 p-2.5 text-[10px] text-emerald-300">
                  {JSON.stringify(runEntry.output, null, 2)}
                </pre>
              )}
            </div>
          )}

          {/* Module Body */}
          {isExpanded && (
            <div className="space-y-3 border-t border-slate-100 p-4 dark:border-slate-800">
              {(def?.config_schema ?? []).filter((f) => fieldVisible(f, step.config ?? {})).map((f) => renderField(step, f, varGroups))}

              {/* Webhook Endpoint & 24/7 Caught Data */}
              {(step.module_slug === 'webhook_trigger' || step.module_slug === 'schedule_trigger') && (
                <div className="space-y-3 rounded-xl border border-dashed border-indigo-400/50 bg-indigo-50/50 p-3 dark:bg-indigo-950/20">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">Webhook Endpoint URL</span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${listening ? 'bg-amber-500/20 text-amber-600 animate-pulse' : isActive ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-slate-500/15 text-slate-500'}`}>
                      {listening ? 'Waiting for New Data...' : isActive ? '24/7 Live & Catching' : 'Paused (Still Catching)'}
                    </span>
                  </div>

                  {webhookUrl ? (
                    <div className="flex gap-1.5">
                      <input readOnly value={webhookUrl} className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-mono dark:border-slate-700 dark:bg-slate-950" />
                      <button type="button" onClick={() => { navigator.clipboard.writeText(webhookUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-white dark:bg-slate-100 dark:text-slate-900">
                        {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500">Click <b>Save</b> or <b>Listen for Test Data</b> to generate URL.</p>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => (listening ? void cancelWaitingForNewData() : void startWaitingForNewData())}
                      disabled={saving}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${listening ? 'bg-amber-500 text-white' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}
                    >
                      <Radio className={`h-3 w-3 ${listening ? 'animate-pulse' : ''}`} />
                      {listening ? 'Cancel Waiting' : 'Wait for New Data'}
                    </button>
                    {activeCaughtPayload && (
                      <>
                        <button
                          type="button"
                          disabled={testing}
                          onClick={() => void runInlineTest(activeCaughtPayload)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-500/20 disabled:opacity-50 dark:text-emerald-300"
                        >
                          <Play className="h-3 w-3" />
                          Run Existing Data
                        </button>
                        <button type="button" onClick={() => void saveWorkflow({ clearCaughtData: true, silentRedirect: true })} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-[11px] text-slate-500 hover:text-rose-500 dark:border-slate-700">
                          <RotateCcw className="h-3 w-3" /> Clear
                        </button>
                      </>
                    )}
                  </div>

                  {activeCaughtPayload && (
                    <div className="space-y-2 rounded-lg border border-emerald-500/30 bg-white/80 p-2.5 dark:bg-slate-950/80">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">Caught Data</span>
                          {modeMeta && <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${modeMeta.cls}`}>{modeMeta.label}</span>}
                          {lastReceivedAt && <span className="text-[10px] text-slate-400">{formatShortTime(lastReceivedAt)}</span>}
                        </div>
                        {captureDropdownOptions.length > 1 && (
                          <div className="w-52"><CustomSelect compact value={selectedCaptureId} onChange={setSelectedCaptureId} options={captureDropdownOptions} /></div>
                        )}
                      </div>
                      {caughtFieldsPreview.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {caughtFieldsPreview.slice(0, 18).map((f) => {
                            const isC = copiedField === f.path;
                            return (
                              <button key={f.path} type="button" onClick={() => { navigator.clipboard.writeText(`{{${f.path}}}`); setCopiedField(f.path); setTimeout(() => setCopiedField(null), 1200); }} className="inline-flex items-center gap-1 rounded-md border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-mono text-indigo-700 dark:text-indigo-300">
                                <b>{isC ? 'Copied!' : f.path}</b>
                                {!isC && f.preview && <span className="max-w-[110px] truncate text-slate-400">= {f.preview}</span>}
                              </button>
                            );
                          })}
                        </div>
                      )}
                      <pre className="max-h-36 overflow-auto rounded-lg bg-slate-950 p-2.5 text-[10px] text-emerald-300">{JSON.stringify(activeCaughtPayload, null, 2)}</pre>
                    </div>
                  )}
                </div>
              )}

              {/* ROUTER / SWITCH */}
              {isRouter && (
                <div className="space-y-3 rounded-xl border border-amber-400/40 bg-amber-50/40 p-3 dark:bg-amber-950/10">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300"><GitBranch className="h-3.5 w-3.5" /> Branches ({step.branches?.length ?? 0})</span>
                    <button type="button" onClick={() => addBranch(step.id)} className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-white"><Plus className="h-3 w-3" /> Add Route</button>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {(step.branches ?? []).map((br) => (
                      <div key={br.id} className="space-y-2.5 rounded-xl border border-amber-300/60 bg-white p-3 dark:border-amber-800/50 dark:bg-slate-950/80">
                        <div className="flex items-center gap-1.5">
                          <input value={br.label} onChange={(e) => updateBranch(step.id, br.id, { label: e.target.value })} className="flex-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900" />
                          <button type="button" onClick={() => deleteBranch(step.id, br.id)} className="rounded p-1 text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                        </div>
                        <CustomSelect compact value={br.mode} onChange={(m) => { const mode = m as RouterBranch['mode']; updateBranch(step.id, br.id, { mode, conditions: (mode === 'all' || mode === 'any') && br.conditions.length === 0 ? [{ field: '{{file_type}}', operator: 'equals', value: 'video' }] : br.conditions }); }} options={BRANCH_MODES} />
                        {(br.mode === 'all' || br.mode === 'any') && (
                          <div className="space-y-1.5">
                            {br.conditions.map((cond: BranchCondition, cIdx: number) => (
                              <div key={cIdx} className="space-y-1 rounded border border-slate-200 p-2 dark:border-slate-800">
                                <div className="flex items-center gap-1">
                                  <input value={cond.field} onChange={(e) => { const n = [...br.conditions]; n[cIdx] = { ...cond, field: e.target.value }; updateBranch(step.id, br.id, { conditions: n }); }} placeholder="{{file_type}}" className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-mono dark:border-slate-700 dark:bg-slate-900" />
                                  <VariablePickerPopover groups={varGroups} onPick={(tok) => { const n = [...br.conditions]; n[cIdx] = { ...cond, field: tok }; updateBranch(step.id, br.id, { conditions: n }); }} />
                                </div>
                                <div className="flex gap-1">
                                  <CustomSelect compact className="flex-1" value={cond.operator} onChange={(op) => { const n = [...br.conditions]; n[cIdx] = { ...cond, operator: op as ConditionOperator }; updateBranch(step.id, br.id, { conditions: n }); }} options={CONDITION_OPS} />
                                  {cond.operator !== 'exists' && cond.operator !== 'not_exists' && (
                                    <input value={cond.value} onChange={(e) => { const n = [...br.conditions]; n[cIdx] = { ...cond, value: e.target.value }; updateBranch(step.id, br.id, { conditions: n }); }} placeholder="value" className="w-24 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-900" />
                                  )}
                                  <button type="button" onClick={() => updateBranch(step.id, br.id, { conditions: br.conditions.filter((_, i) => i !== cIdx) })} className="px-1 text-rose-500"><X className="h-3 w-3" /></button>
                                </div>
                              </div>
                            ))}
                            <button type="button" onClick={() => updateBranch(step.id, br.id, { conditions: [...br.conditions, { field: '{{file_extension}}', operator: 'equals', value: '.mp4' }] })} className="text-[10px] font-medium text-indigo-600 hover:underline dark:text-indigo-400">+ Add Filter Rule</button>
                          </div>
                        )}
                        <div className="space-y-2 border-t border-slate-200 pt-2 dark:border-slate-800">
                          {(br.steps ?? []).map((bStep, bIdx) => renderStepNode(bStep, bIdx, br.steps, { isRoot: false, branchInfo: { routerId: step.id, branchId: br.id } }))}
                          <button type="button" onClick={() => setPickerTarget({ kind: 'branch', routerPath: step.id, branchId: br.id, insertIndex: br.steps?.length ?? 0 })} className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-amber-400/70 py-2 text-[11px] font-semibold text-amber-700 hover:bg-amber-50 dark:text-amber-300"><Plus className="h-3 w-3" /> Add Module to {br.label}</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SPLIT LOOP */}
              {isSplit && (
                <div className="space-y-2 rounded-xl border border-yellow-400/40 bg-yellow-50/40 p-3 dark:bg-yellow-950/10">
                  <p className="text-[11px] font-semibold text-yellow-700 dark:text-yellow-300">Loop Steps (runs for every {'{{item}}'})</p>
                  {(step.children ?? []).map((cStep, cIdx) => renderStepNode(cStep, cIdx, step.children ?? [], { isRoot: false, parentSplitId: step.id }))}
                  <button type="button" onClick={() => setPickerTarget({ kind: 'children', stepId: step.id, insertIndex: step.children?.length ?? 0 })} className="flex w-full items-center justify-center gap-1 rounded-xl border border-dashed border-yellow-500/60 py-2 text-[11px] font-semibold text-yellow-700"><Plus className="h-3 w-3" /> Add Step Inside Loop</button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4 pb-12">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-[10px] font-semibold uppercase tracking-wide text-slate-400">Automation Name *</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Video Auto-Post (FB + YouTube + Telegram)" className="w-full bg-transparent text-base font-bold outline-none placeholder:text-slate-400" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setIsActive((v) => !v)} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${isActive ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-slate-500/15 text-slate-500'}`}>
            <span className={`h-2 w-2 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            {isActive ? 'Live' : 'Paused'}
          </button>
          <button type="button" onClick={() => setShowAlertsPanel((v) => !v)} className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${showAlertsPanel || alertConfig.channel !== 'none' ? 'border-amber-500/50 bg-amber-500/10 text-amber-600' : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}>
            <BellRing className="h-3.5 w-3.5" /> Alerts
          </button>
          <button type="button" disabled={steps.length === 0 || testing} onClick={handleRunButtonClick} className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-500/20 disabled:opacity-40 dark:text-indigo-300">
            {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            {testing ? 'Running…' : 'Run / Test'}
          </button>
          {workflowId && (
            <>
              <button type="button" title="Clone" onClick={() => { setCloneName(`${name} (Copy)`); setShowCloneModal(true); }} className="rounded-lg border border-slate-200 p-1.5 text-slate-500 dark:border-slate-700"><Files className="h-3.5 w-3.5" /></button>
              <button type="button" title="Delete" onClick={() => setShowDeleteModal(true)} className="rounded-lg border border-rose-200 p-1.5 text-rose-500 dark:border-rose-900/50"><Trash2 className="h-3.5 w-3.5" /></button>
            </>
          )}
          <button type="button" onClick={() => void saveWorkflow()} disabled={saving} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
            <Save className="h-3.5 w-3.5" /> {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      {/* INLINE Run Choice Bar (NO POPUP!) — Run Existing Data vs Wait for New Data vs Edit JSON */}
      {showInlineDataChoice && activeCaughtPayload && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-indigo-500/40 bg-indigo-50/70 p-3.5 dark:bg-indigo-950/30">
          <div className="text-xs">
            <p className="font-bold text-indigo-700 dark:text-indigo-300">Caught data available ({formatShortTime(lastReceivedAt) || 'latest'})</p>
            <p className="text-[11px] text-slate-500">Test results popup ki jagah seedha har module ke upar Green / Red border ke saath dikhenge.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void runInlineTest(activeCaughtPayload)} className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"><Play className="h-3 w-3" /> Run Existing Data</button>
            <button type="button" onClick={() => void startWaitingForNewData()} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"><Radio className="h-3 w-3" /> Wait for New Data</button>
            <button type="button" onClick={() => { setShowInlineDataChoice(false); setShowInlineJsonEditor(true); }} className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs dark:border-slate-700">Edit JSON</button>
            <button type="button" onClick={() => setShowInlineDataChoice(false)} className="p-1 text-slate-400"><X className="h-4 w-4" /></button>
          </div>
        </div>
      )}

      {/* INLINE JSON Payload Editor (NO POPUP!) */}
      {showInlineJsonEditor && (
        <div className="space-y-2.5 rounded-2xl border border-indigo-500/40 bg-white p-4 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold">Custom Test Payload JSON (Runs inline on canvas)</p>
            <button type="button" onClick={() => setShowInlineJsonEditor(false)}><X className="h-4 w-4 text-slate-400" /></button>
          </div>
          <textarea rows={5} value={testJsonText} onChange={(e) => setTestJsonText(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-xs text-emerald-300 dark:border-slate-700" />
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => void startWaitingForNewData()} className="rounded-lg border border-indigo-400/50 px-3 py-1.5 text-xs text-indigo-600 dark:text-indigo-300">Wait for New Webhook Data</button>
            <button type="button" disabled={testing} onClick={() => void runInlineTest(undefined, testJsonText)} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-semibold text-white"><Play className="h-3.5 w-3.5" /> Run Now</button>
          </div>
        </div>
      )}

      {pausedReason && !isActive && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-700 dark:text-amber-300"><b>Paused:</b> {pausedReason}</div>
      )}

      {notice && (
        <div className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${notice.kind === 'err' ? 'border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300' : notice.kind === 'ok' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300'}`}>
          {notice.text}
        </div>
      )}

      {/* Alerts Override Panel */}
      {showAlertsPanel && (
        <div className="space-y-3 rounded-2xl border border-amber-400/40 bg-white p-4 dark:border-amber-800/50 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-600">Failure Auto-Pause &amp; Alert Channel</h3>
            <button type="button" onClick={() => setShowAlertsPanel(false)}><X className="h-4 w-4 text-slate-400" /></button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium">Alert Channel</label>
              <CustomSelect compact value={alertConfig.channel} onChange={(v) => setAlertConfig((c) => ({ ...c, channel: v as AlertChannel }))} options={ALERT_CHANNELS} />
            </div>
            <div className="flex flex-col justify-center gap-2 pt-3">
              <button type="button" onClick={() => setAlertConfig((c) => ({ ...c, auto_pause_on_failure: !c.auto_pause_on_failure }))} className="flex items-center gap-2 text-xs">
                <span className={`h-4 w-7 rounded-full p-0.5 ${alertConfig.auto_pause_on_failure ? 'bg-rose-500' : 'bg-slate-300 dark:bg-slate-700'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${alertConfig.auto_pause_on_failure ? 'translate-x-3' : 'translate-x-0'}`} /></span>
                Auto-Pause on Failure
              </button>
              <button type="button" onClick={() => setAlertConfig((c) => ({ ...c, use_account_defaults: !c.use_account_defaults }))} className="flex items-center gap-2 text-xs text-slate-500">
                <span className={`h-4 w-7 rounded-full p-0.5 ${alertConfig.use_account_defaults ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${alertConfig.use_account_defaults ? 'translate-x-3' : 'translate-x-0'}`} /></span>
                Use defaults from Alerts menu (/alerts)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BLANK CANVAS (Zero Default Modules) */}
      {steps.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-white/70 px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900/50">
          <button type="button" onClick={() => setPickerTarget({ kind: 'root', insertIndex: 0 })} className="flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-xl transition hover:scale-105 hover:bg-indigo-700">
            <Plus className="h-7 w-7" />
          </button>
          <h2 className="mt-4 text-sm font-bold">Create Automation From Blank Canvas</h2>
          <p className="mt-1 max-w-sm text-xs text-slate-500">Upar <b>Automation Name</b> likhein aur <b>+</b> dabakar pehla app/module select karein (Webhooks, Telegram, YouTube, Facebook, Instagram, Router, etc.).</p>
          <button type="button" onClick={() => setPickerTarget({ kind: 'root', insertIndex: 0 })} className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"><Plus className="h-3.5 w-3.5" /> Select First Module</button>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          {steps.map((step, idx) => (
            <div key={step.id} className="w-full flex flex-col items-center">
              {idx > 0 && (
                <div className="flex flex-col items-center py-1">
                  <div className="h-3 w-0.5 bg-slate-300 dark:bg-slate-700" />
                  <button type="button" onClick={() => setPickerTarget({ kind: 'root', insertIndex: idx })} title="Insert module here" className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-400 transition hover:border-indigo-500 hover:bg-indigo-600 hover:text-white dark:border-slate-700 dark:bg-slate-900">
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <div className="h-3 w-0.5 bg-slate-300 dark:bg-slate-700" />
                </div>
              )}
              {renderStepNode(step, idx, steps, { isRoot: true })}
            </div>
          ))}
          <div className="flex flex-col items-center pt-1">
            <div className="h-5 w-0.5 bg-slate-300 dark:bg-slate-700" />
            <button type="button" onClick={() => setPickerTarget({ kind: 'root', insertIndex: steps.length })} className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-dashed border-indigo-400 bg-white px-5 py-2.5 text-xs font-bold text-indigo-600 shadow-sm transition hover:bg-indigo-600 hover:text-white dark:bg-slate-900 dark:text-indigo-300">
              <Plus className="h-4 w-4" /> Add Next Module
            </button>
          </div>
        </div>
      )}

      {/* 2-Step App -> Action Module Picker (Never hides already-used modules!) */}
      {pickerTarget && (
        <ModulePickerModal
          modules={modules}
          usageCounts={usageCounts}
          preferTriggersFirst={pickerTarget.kind === 'root' && pickerTarget.insertIndex === 0}
          title={pickerTarget.kind === 'root' && pickerTarget.insertIndex === 0 ? 'Select First App / Trigger' : 'Add Module (All Apps Reusable)'}
          onSelect={handleSelectModule}
          onClose={() => setPickerTarget(null)}
        />
      )}

      {showCloneModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
            <h3 className="text-sm font-bold">Clone Automation</h3>
            <input value={cloneName} onChange={(e) => setCloneName(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowCloneModal(false)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button onClick={() => void handleClone()} className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white">Clone</button>
            </div>
          </div>
        </div>
      )}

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

### 13. `src/components/AppShell.tsx` (UPDATED)
*Dynamic site name & logo, dedicated `/alerts` menu, Admin `General Settings` & `All Workflows` menus*

```tsx
'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  Workflow,
  PlusCircle,
  Bell,
  ScrollText,
  KeyRound,
  Blocks,
  Settings,
  ShieldCheck,
  Users,
  SlidersHorizontal,
  Activity,
  Palette,
  Layers,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Zap,
} from 'lucide-react';
import { AuthSessionSync } from './AuthSessionSync';
import { useTheme } from './ThemeProvider';
import type { Profile, PublicAppConfig } from '@/lib/types';

const USER_MENUS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/workflows', label: 'My Automations', icon: Workflow },
  { href: '/workflows/new', label: 'Create Automation', icon: PlusCircle },
  { href: '/alerts', label: 'Alerts (Telegram/Gmail)', icon: Bell },
  { href: '/logs', label: 'Execution Logs', icon: ScrollText },
  { href: '/credentials', label: 'Credentials Vault', icon: KeyRound },
  { href: '/modules', label: 'Module Catalog', icon: Blocks },
  { href: '/settings', label: 'Account Settings', icon: Settings },
];

const ADMIN_MENUS = [
  { href: '/admin', label: 'Admin Overview', icon: ShieldCheck },
  { href: '/admin/general', label: 'General Settings', icon: Palette },
  { href: '/admin/workflows', label: 'All Workflows', icon: Layers },
  { href: '/admin/users', label: 'Users & Reg. Limits', icon: Users },
  { href: '/admin/modules', label: 'Module Manager (JSON)', icon: Blocks },
  { href: '/admin/logs', label: 'Global Logs', icon: Activity },
  { href: '/admin/settings', label: 'System & Security', icon: SlidersHorizontal },
];

export function AppShell({
  profile,
  branding,
  children,
}: {
  profile: Profile;
  branding?: Partial<PublicAppConfig>;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { dark, toggle } = useTheme();
  const [open, setOpen] = useState(false);

  const siteName = branding?.site_name || 'Sparkflow';
  const logoUrl = branding?.logo_url || '';

  async function handleLogout() {
    try {
      const [{ signOut }, { getFirebaseAuth }] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase/client'),
      ]);
      await signOut(getFirebaseAuth()).catch(() => {});
    } catch { /* ignore */ }
    await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
    router.push('/login');
    router.refresh();
  }

  const navLinkClass = (href: string) => {
    const active = pathname === href || (href !== '/admin' && href !== '/dashboard' && pathname.startsWith(`${href}/`));
    return `flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
      active
        ? 'bg-indigo-600 text-white shadow-sm'
        : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
    }`;
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <AuthSessionSync />
      {open && <div className="fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setOpen(false)} />}

      <aside className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 transition-transform lg:static lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          <Link href="/dashboard" className="flex items-center gap-2 font-bold text-sm min-w-0">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt={siteName} className="h-7 w-7 rounded-lg object-cover shrink-0" />
            ) : (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Zap className="h-3.5 w-3.5" />
              </span>
            )}
            <span className="truncate">{siteName}</span>
          </Link>
          <button className="lg:hidden" onClick={() => setOpen(false)}><X className="h-4 w-4" /></button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto p-3">
          <div className="space-y-0.5">
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Workspace</p>
            {USER_MENUS.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setOpen(false)} className={navLinkClass(href)}>
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {label}
              </Link>
            ))}
          </div>

          {profile.role === 'admin' && (
            <div className="space-y-0.5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-amber-500">Admin Control</p>
              {ADMIN_MENUS.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} onClick={() => setOpen(false)} className={navLinkClass(href)}>
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {label}
                </Link>
              ))}
            </div>
          )}
        </nav>

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <div className="mb-2.5 rounded-xl bg-slate-100 p-2.5 dark:bg-slate-800/70">
            <p className="truncate text-xs font-medium">{profile.full_name || profile.email}</p>
            <div className="mt-0.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span className="truncate">{profile.email}</span>
              <span className={`ml-1.5 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${profile.role === 'admin' ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400' : 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400'}`}>
                {profile.role}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button onClick={toggle} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
              {dark ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
              {dark ? 'Light' : 'Dark'}
            </button>
            <button onClick={() => void handleLogout()} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-red-200 px-2.5 py-1.5 text-[11px] font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40">
              <LogOut className="h-3 w-3" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        {branding?.maintenance_mode && profile.role !== 'admin' && (
          <div className="bg-amber-500/20 px-4 py-2 text-center text-xs font-medium text-amber-700 dark:text-amber-300">
            Platform is currently in maintenance mode. Some actions may be paused.
          </div>
        )}
        <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"><Menu className="h-4 w-4" /></button>
          <span className="font-bold text-sm truncate">{siteName}</span>
          <button onClick={toggle} className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800">{dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>
        </header>
        <main className="flex-1 p-4 md:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
```

### 14. `src/components/AlertsClient.tsx` (ADDED)
*Dedicated `/alerts` center (Telegram + Personal Gmail App Password + Relay + Test buttons + Delivery History)*

```tsx
'use client';
import { useEffect, useState } from 'react';
import { Bell, Mail, Save, Send } from 'lucide-react';
import type { AlertChannel, EmailProviderType, ExecutionLog, UserAlertSettings } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var d = JSON.parse(e.postData.contents);
  GmailApp.sendEmail(d.to, d.subject, d.body);
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

export function AlertsClient({ userEmail }: { userEmail: string }) {
  const [channel, setChannel] = useState<AlertChannel>('none');
  const [autoPause, setAutoPause] = useState(true);
  const [botToken, setBotToken] = useState('');
  const [chatId, setChatId] = useState('');
  const [threadId, setThreadId] = useState('');
  const [emailProvider, setEmailProvider] = useState<EmailProviderType>('gmail');
  const [gmailUser, setGmailUser] = useState(userEmail);
  const [gmailPass, setGmailPass] = useState('');
  const [relayUrl, setRelayUrl] = useState('');
  const [emailApiKey, setEmailApiKey] = useState('');
  const [emailFrom, setEmailFrom] = useState('');
  const [emailTo, setEmailTo] = useState(userEmail);
  const [alertLogs, setAlertLogs] = useState<ExecutionLog[]>([]);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { alert_settings?: UserAlertSettings; alert_logs?: ExecutionLog[] } | null) => {
        if (!d) return;
        const a = d.alert_settings;
        if (a) {
          setChannel(a.default_channel ?? 'none');
          setAutoPause(a.auto_pause_default ?? true);
          setBotToken(a.telegram_bot_token || '');
          setChatId(a.telegram_chat_id || '');
          setThreadId(a.telegram_thread_id || '');
          setEmailProvider(a.email_provider || 'gmail');
          if (a.gmail_user) setGmailUser(a.gmail_user);
          setGmailPass(a.gmail_app_password || '');
          setRelayUrl(a.gmail_relay_url || '');
          setEmailApiKey(a.email_api_key || '');
          setEmailFrom(a.email_from || '');
          if (a.email_to) setEmailTo(a.email_to);
        }
        setAlertLogs(d.alert_logs ?? []);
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
        alert_settings: {
          default_channel: channel,
          auto_pause_default: autoPause,
          telegram_bot_token: botToken,
          telegram_chat_id: chatId,
          telegram_thread_id: threadId,
          email_provider: emailProvider,
          gmail_user: gmailUser,
          gmail_app_password: gmailPass,
          gmail_relay_url: relayUrl,
          email_api_key: emailApiKey,
          email_from: emailFrom,
          email_to: emailTo,
        },
      }),
    });
    setSaving(false);
    setMsg(res.ok ? { kind: 'ok', text: 'Alert settings saved & encrypted!' } : { kind: 'err', text: 'Could not save settings.' });
  }

  async function sendTest(target: 'telegram' | 'email') {
    setTesting(target);
    setMsg(null);
    const res = await fetch('/api/alerts/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target }),
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; results?: { telegram?: string; email?: string } };
    setTesting(null);
    const val = target === 'telegram' ? data.results?.telegram : data.results?.email;
    setMsg(res.ok ? { kind: 'ok', text: `Test ${target} alert delivered (${val})!` } : { kind: 'err', text: `Test ${target} failed: ${val || 'Error'}` });
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><Bell className="h-5 w-5 text-amber-500" /> Failure Alerts Center</h1>
        <p className="text-xs text-slate-500">Jab bhi koi automation fail hoga, Telegram ya aapke Personal Gmail (App Password) par instant alert jayega.</p>
      </div>

      {msg && (
        <div className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.kind === 'ok' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' : 'border-rose-500/40 bg-rose-500/10 text-rose-500'}`}>
          {msg.text}
        </div>
      )}

      <form onSubmit={(e) => void save(e)} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium">Default Failure Alert Channel</label>
            <CustomSelect
              value={channel}
              onChange={(v) => setChannel(v as AlertChannel)}
              options={[
                { label: 'Disabled (No Alerts)', value: 'none' },
                { label: 'Telegram Only', value: 'telegram' },
                { label: 'Email Only (Personal Gmail / API)', value: 'email' },
                { label: 'Both (Telegram + Email)', value: 'both' },
              ]}
            />
          </div>
          <div className="flex items-center pt-5">
            <button type="button" onClick={() => setAutoPause((v) => !v)} className="flex items-center gap-2 text-xs font-medium">
              <span className={`h-5 w-9 rounded-full p-0.5 transition ${autoPause ? 'bg-rose-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
                <span className={`block h-4 w-4 rounded-full bg-white transition-transform ${autoPause ? 'translate-x-4' : 'translate-x-0'}`} />
              </span>
              Auto-pause failed automation
            </button>
          </div>
        </div>

        {/* Telegram Section */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-sky-500 flex items-center gap-1.5"><Send className="h-3.5 w-3.5" /> Telegram Failure Alerts</h2>
            <button type="button" disabled={testing === 'telegram'} onClick={() => void sendTest('telegram')} className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-2.5 py-1 text-[11px] font-semibold text-sky-600 dark:text-sky-300">
              {testing === 'telegram' ? 'Sending...' : 'Send Test Telegram'}
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <input type="password" value={botToken} onChange={(e) => setBotToken(e.target.value)} placeholder="Bot Token (Encrypted)" className="rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
            <input value={chatId} onChange={(e) => setChatId(e.target.value)} placeholder="-100... or t.me/c/ link" className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <input value={threadId} onChange={(e) => setThreadId(e.target.value)} placeholder="Topic ID (blank=General)" className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <p className="text-[10px] text-slate-400">Tip: `https://t.me/c/3736021533/1` paste karne par system khud `-1003736021533` banata hai aur `thread_id=1` ignore kar deta hai.</p>
        </div>

        {/* Personal Gmail / Email Section */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-rose-500 flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> Personal Gmail / Email Failure Alerts</h2>
            <button type="button" disabled={testing === 'email'} onClick={() => void sendTest('email')} className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-300">
              {testing === 'email' ? 'Sending...' : 'Send Test Email'}
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium">Email Method</label>
              <CustomSelect
                compact
                value={emailProvider}
                onChange={(v) => setEmailProvider(v as EmailProviderType)}
                options={[
                  { label: 'Personal Gmail (16-char App Password)', value: 'gmail', description: 'Connects smtp.gmail.com:465 via Workers socket' },
                  { label: 'Personal Gmail Apps Script Relay (HTTPS)', value: 'gmail_relay', description: 'Free HTTPS fallback using your Google account' },
                  { label: 'Resend API Key', value: 'resend' },
                  { label: 'Brevo API Key', value: 'brevo' },
                  { label: 'Use Admin Global Email Provider', value: 'system' },
                ]}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium">Receive Alerts At Email</label>
              <input type="email" value={emailTo} onChange={(e) => setEmailTo(e.target.value)} placeholder="yourname@gmail.com" className="w-full rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
            </div>
          </div>

          {emailProvider === 'gmail' && (
            <div className="space-y-2">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium">Your Gmail Address</label>
                  <input type="email" value={gmailUser} onChange={(e) => setGmailUser(e.target.value)} placeholder="you@gmail.com" className="w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium">16-Character Gmail App Password (Encrypted)</label>
                  <input type="password" value={gmailPass} onChange={(e) => setGmailPass(e.target.value)} placeholder="xxxx xxxx xxxx xxxx" className="w-full rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
                </div>
              </div>
              <p className="rounded-lg bg-slate-100 p-2.5 text-[11px] text-slate-600 dark:bg-slate-950 dark:text-slate-400">
                <b>Gmail App Password kaise banayein:</b> Google Account → Security → 2-Step Verification ON karein → <b>App passwords</b> search karke &ldquo;Sparkflow&rdquo; naam se 16-letter password generate karke upar paste karein (regular login password mat dalein). Agar Cloudflare IP par Gmail block dikhaye to upar dropdown se <b>Apps Script Relay</b> chunein.
              </p>
            </div>
          )}

          {emailProvider === 'gmail_relay' && (
            <div className="space-y-2">
              <input value={relayUrl} onChange={(e) => setRelayUrl(e.target.value)} placeholder="https://script.google.com/macros/s/.../exec" className="w-full rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
              <p className="text-[11px] text-slate-500">script.google.com par yeh code paste karke Web App (Anyone) deploy karein aur URL upar dalein:</p>
              <pre className="overflow-auto rounded-lg bg-slate-950 p-2.5 text-[10px] text-emerald-300">{APPS_SCRIPT_SNIPPET}</pre>
            </div>
          )}

          {(emailProvider === 'resend' || emailProvider === 'brevo') && (
            <div className="grid gap-3 sm:grid-cols-2">
              <input type="password" value={emailApiKey} onChange={(e) => setEmailApiKey(e.target.value)} placeholder="API Key (Encrypted)" className="rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
              <input type="email" value={emailFrom} onChange={(e) => setEmailFrom(e.target.value)} placeholder="Verified From Email" className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            </div>
          )}
        </div>

        <button disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
          <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Alert Settings'}
        </button>
      </form>

      {/* Recent Alert Delivery Logs */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <h2 className="text-sm font-bold">Recent Failure Alerts History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
              <tr><th className="px-4 py-2.5">Workflow</th><th className="px-4 py-2.5">Time</th><th className="px-4 py-2.5">Alerts Sent</th><th className="px-4 py-2.5">Error</th></tr>
            </thead>
            <tbody className="divide-y dark:divide-slate-800">
              {alertLogs.map((l) => {
                const ar = (l.metadata?.alert_result ?? {}) as { telegram?: string; email?: string };
                return (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 font-medium">{l.workflow_name}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap text-slate-500">{new Date(l.created_at).toLocaleString()}</td>
                    <td className="px-4 py-2.5 whitespace-nowrap">{[ar.telegram ? `TG: ${ar.telegram}` : '', ar.email ? `Email: ${ar.email}` : ''].filter(Boolean).join(' | ') || '—'}</td>
                    <td className="px-4 py-2.5 max-w-xs truncate text-rose-500">{l.error_message || '—'}</td>
                  </tr>
                );
              })}
              {alertLogs.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-400">No failure alerts triggered yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
```

### 15. `src/components/AdminGeneralClient.tsx` (ADDED)
*Admin General Settings (`/admin/general`): Site Name, Tagline, Favicon URL + Live Preview (Tab, 16px, 32px, 48px), Logo URL, Accent, Theme, Maintenance Mode*

```tsx
'use client';
import { useEffect, useState } from 'react';
import { Globe, Palette, Save } from 'lucide-react';
import { CustomSelect } from './CustomSelect';

export function AdminGeneralClient() {
  const [siteName, setSiteName] = useState('Sparkflow');
  const [siteTagline, setSiteTagline] = useState('Codeless Workflow Automation Platform');
  const [faviconUrl, setFaviconUrl] = useState('');
  const [faviconBroken, setFaviconBroken] = useState(false);
  const [logoUrl, setLogoUrl] = useState('');
  const [logoBroken, setLogoBroken] = useState(false);
  const [accentColor, setAccentColor] = useState('indigo');
  const [defaultTheme, setDefaultTheme] = useState('dark');
  const [supportEmail, setSupportEmail] = useState('');
  const [footerText, setFooterText] = useState('Powered by Sparkflow');
  const [maintenance, setMaintenance] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setSiteName(d.site_name || 'Sparkflow');
        setSiteTagline(d.site_tagline || '');
        setFaviconUrl(d.favicon_url || '');
        setLogoUrl(d.logo_url || '');
        setAccentColor(d.accent_color || 'indigo');
        setDefaultTheme(d.default_theme || 'dark');
        setSupportEmail(d.support_email || '');
        setFooterText(d.footer_text || '');
        setMaintenance(Boolean(d.maintenance_mode));
      })
      .catch(() => {});
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true); setMsg(null);
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        site_name: siteName,
        site_tagline: siteTagline,
        favicon_url: faviconUrl,
        logo_url: logoUrl,
        accent_color: accentColor,
        default_theme: defaultTheme,
        support_email: supportEmail,
        footer_text: footerText,
        maintenance_mode: maintenance,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setMsg({ kind: 'ok', text: 'General settings saved! Refresh page to see updated favicon & branding in browser tab.' });
      // Update live favicon immediately in current browser tab
      if (faviconUrl.trim()) {
        let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
        if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
        link.href = faviconUrl.trim();
      }
      if (siteName.trim()) document.title = siteName.trim();
    } else {
      setMsg({ kind: 'err', text: 'Failed to save (Admin only).' });
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} className="max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2"><Palette className="h-5 w-5 text-amber-500" /> Admin · General Settings &amp; Branding</h1>
        <p className="text-xs text-slate-500">Website naam, favicon URL + live preview, logo, theme aur maintenance mode yahan se control karein.</p>
      </div>

      {msg && (
        <div className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${msg.kind === 'ok' ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300' : 'border-rose-500/40 bg-rose-500/10 text-rose-500'}`}>{msg.text}</div>
      )}

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-medium">Website / Platform Name</label>
            <input value={siteName} onChange={(e) => setSiteName(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div>
            <label className="text-[11px] font-medium">Support Email</label>
            <input type="email" value={supportEmail} onChange={(e) => setSupportEmail(e.target.value)} placeholder="support@yourdomain.com" className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-medium">Website Tagline / SEO Description</label>
          <input value={siteTagline} onChange={(e) => setSiteTagline(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
        </div>

        {/* FAVICON URL + LIVE PREVIEW */}
        <div className="space-y-3 rounded-xl border border-dashed border-indigo-400/50 bg-indigo-50/40 p-4 dark:bg-indigo-950/20">
          <div>
            <label className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">Favicon URL (PNG / ICO / SVG / WebP)</label>
            <input
              type="url"
              value={faviconUrl}
              onChange={(e) => { setFaviconUrl(e.target.value); setFaviconBroken(false); }}
              placeholder="https://example.com/favicon.png"
              className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Live Browser Tab Mockup */}
            <div className="inline-flex items-center gap-2 rounded-t-lg border border-b-0 border-slate-300 bg-white px-3 py-1.5 text-xs shadow-sm dark:border-slate-700 dark:bg-slate-900">
              {faviconUrl && !faviconBroken ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={faviconUrl} alt="favicon tab" onError={() => setFaviconBroken(true)} className="h-4 w-4 rounded-sm object-contain" />
              ) : (
                <Globe className="h-4 w-4 text-slate-400" />
              )}
              <span className="max-w-[140px] truncate font-medium">{siteName || 'Sparkflow'}</span>
            </div>

            {/* 16px / 32px / 48px Sizes Preview */}
            <div className="flex items-center gap-3">
              {[16, 32, 48].map((sz) => (
                <div key={sz} className="flex flex-col items-center gap-1">
                  <div className="flex items-center justify-center rounded-lg border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-950">
                    {faviconUrl && !faviconBroken ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={faviconUrl} alt={`favicon ${sz}`} style={{ width: sz, height: sz }} className="object-contain" />
                    ) : (
                      <div style={{ width: sz, height: sz }} className="rounded bg-slate-200 dark:bg-slate-800" />
                    )}
                  </div>
                  <span className="text-[9px] text-slate-400">{sz}px</span>
                </div>
              ))}
            </div>
          </div>
          {faviconBroken && <p className="text-[11px] text-rose-500">Favicon URL load nahi ho paya — public HTTPS image link check karein.</p>}
        </div>

        {/* LOGO URL + LIVE PREVIEW */}
        <div className="grid gap-4 sm:grid-cols-3 items-end">
          <div className="sm:col-span-2">
            <label className="text-[11px] font-medium">Sidebar &amp; Login Logo URL (optional)</label>
            <input
              type="url"
              value={logoUrl}
              onChange={(e) => { setLogoUrl(e.target.value); setLogoBroken(false); }}
              placeholder="https://example.com/logo.png"
              className="mt-1 w-full rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950">
            {logoUrl && !logoBroken ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="logo preview" onError={() => setLogoBroken(true)} className="h-8 w-8 rounded-lg object-cover" />
            ) : (
              <div className="h-8 w-8 rounded-lg bg-slate-200 dark:bg-slate-800" />
            )}
            <span className="text-[10px] text-slate-400">{logoBroken ? 'Invalid URL' : 'Logo Preview'}</span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium">Accent Color Preset</label>
            <CustomSelect
              compact
              value={accentColor}
              onChange={setAccentColor}
              options={[
                { label: 'Indigo (Default)', value: 'indigo' },
                { label: 'Violet', value: 'violet' },
                { label: 'Emerald', value: 'emerald' },
                { label: 'Sky Blue', value: 'sky' },
                { label: 'Amber', value: 'amber' },
                { label: 'Rose', value: 'rose' },
              ]}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium">Default Theme</label>
            <CustomSelect
              compact
              value={defaultTheme}
              onChange={setDefaultTheme}
              options={[{ label: 'Dark Mode', value: 'dark' }, { label: 'Light Mode', value: 'light' }]}
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-medium">Footer Text</label>
          <input value={footerText} onChange={(e) => setFooterText(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
        </div>

        <button type="button" onClick={() => setMaintenance((v) => !v)} className="flex items-center gap-2 text-xs">
          <span className={`h-5 w-9 rounded-full p-0.5 transition ${maintenance ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'}`}>
            <span className={`block h-4 w-4 rounded-full bg-white transition-transform ${maintenance ? 'translate-x-4' : 'translate-x-0'}`} />
          </span>
          Maintenance Mode (shows maintenance banner to regular users)
        </button>

        <button disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50">
          <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save General Settings'}
        </button>
      </div>
    </form>
  );
}
```

### 16. `src/components/AdminUsersClient.tsx` (UPDATED)
*Registration Limit counter (`X / Max Users`), Search, Role filter, Block/Unblock, Workflow Limit & Delete*

```tsx
'use client';
import { useMemo, useState } from 'react';
import { Ban, Save, Search, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import type { Profile } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

export function AdminUsersClient({
  initialUsers,
  initialMaxUsers,
  initialAllowSignups,
}: {
  initialUsers: Profile[];
  initialMaxUsers: number | null;
  initialAllowSignups: boolean;
}) {
  const [users, setUsers] = useState<Profile[]>(initialUsers);
  const [maxUsers, setMaxUsers] = useState(initialMaxUsers === null ? '' : String(initialMaxUsers));
  const [allowSignups, setAllowSignups] = useState(initialAllowSignups);
  const [savingCap, setSavingCap] = useState(false);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [drafts, setDrafts] = useState<Record<string, { role: string; max: string }>>(() => {
    const map: Record<string, { role: string; max: string }> = {};
    for (const u of initialUsers) {
      map[u.id] = { role: u.role, max: u.max_workflows === null || u.max_workflows === undefined ? '' : String(u.max_workflows) };
    }
    return map;
  });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === 'blocked' && !u.is_blocked) return false;
      if ((roleFilter === 'admin' || roleFilter === 'user') && u.role !== roleFilter) return false;
      if (!q) return true;
      return u.email.toLowerCase().includes(q) || (u.full_name || '').toLowerCase().includes(q);
    });
  }, [users, search, roleFilter]);

  async function saveRegCap() {
    setSavingCap(true); setMsg(null);
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allow_public_signups: allowSignups, max_registered_users: maxUsers.trim() === '' ? null : Number(maxUsers) }),
    });
    setSavingCap(false);
    setMsg(res.ok ? 'Registration limit updated!' : 'Failed to update registration limit.');
  }

  async function saveUser(userId: string) {
    const d = drafts[userId];
    if (!d) return;
    setSavingId(userId); setMsg(null);
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, role: d.role, max_workflows: d.max.trim() === '' ? null : Number(d.max) }),
    });
    setSavingId(null);
    if (res.ok) {
      const updated = (await res.json()) as Profile;
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      setMsg(`Saved ${updated.email}`);
    } else setMsg('Update failed.');
  }

  async function toggleBlock(u: Profile) {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: u.id, is_blocked: !u.is_blocked }),
    });
    const data = (await res.json().catch(() => ({}))) as Profile & { error?: string };
    if (res.ok) setUsers((prev) => prev.map((x) => (x.id === u.id ? data : x)));
    else setMsg(data.error || 'Failed to update block status.');
  }

  async function removeUser(u: Profile) {
    if (!confirm(`Delete profile ${u.email}?`)) return;
    const res = await fetch(`/api/admin/users?id=${encodeURIComponent(u.id)}`, { method: 'DELETE' });
    if (res.ok) setUsers((prev) => prev.filter((x) => x.id !== u.id));
    else setMsg('Cannot delete this user.');
  }

  return (
    <div className="space-y-4">
      {/* Registration Limit Control Card */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-amber-400/40 bg-amber-50/40 p-4 dark:bg-amber-950/10">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
            <ShieldCheck className="h-4 w-4" />
            User Registration Limit ({users.length} / {maxUsers.trim() ? maxUsers : 'Unlimited'})
          </div>
          <button type="button" onClick={() => setAllowSignups((v) => !v)} className="flex items-center gap-2 text-xs">
            <span className={`h-4 w-7 rounded-full p-0.5 ${allowSignups ? 'bg-emerald-500' : 'bg-slate-400'}`}>
              <span className={`block h-3 w-3 rounded-full bg-white transition-transform ${allowSignups ? 'translate-x-3' : 'translate-x-0'}`} />
            </span>
            {allowSignups ? 'Public Signups OPEN' : 'Public Signups CLOSED'}
          </button>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div>
            <label className="block text-[10px] font-medium text-slate-500">Max Total Registered Users (e.g. 1 = owner only)</label>
            <input type="number" min={1} value={maxUsers} onChange={(e) => setMaxUsers(e.target.value)} placeholder="Unlimited" className="mt-1 w-44 rounded-lg border bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <button type="button" disabled={savingCap} onClick={() => void saveRegCap()} className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50">
            {savingCap ? 'Saving...' : 'Save Limit'}
          </button>
        </div>
      </div>

      {msg && <p className="text-xs font-medium text-emerald-500">{msg}</p>}

      {/* Search & Filter */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users by email or name..." className="w-full rounded-lg border bg-white pl-8 pr-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <CustomSelect
          compact className="w-40" value={roleFilter} onChange={setRoleFilter}
          options={[{ label: 'All Users', value: 'all' }, { label: 'Admins', value: 'admin' }, { label: 'Regular Users', value: 'user' }, { label: 'Blocked', value: 'blocked' }]}
        />
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
            <tr>
              <th className="px-4 py-2.5">User</th>
              <th className="px-4 py-2.5">Role</th>
              <th className="px-4 py-2.5">Max Workflows</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {filtered.map((u) => {
              const d = drafts[u.id] ?? { role: u.role, max: '' };
              return (
                <tr key={u.id}>
                  <td className="px-4 py-2.5">
                    <p className="font-medium">{u.full_name || '—'}</p>
                    <p className="text-[11px] text-slate-400">{u.email}</p>
                  </td>
                  <td className="px-4 py-2.5 w-28">
                    <CustomSelect compact value={d.role} onChange={(v) => setDrafts((p) => ({ ...p, [u.id]: { ...d, role: v } }))} options={[{ label: 'User', value: 'user' }, { label: 'Admin', value: 'admin' }]} />
                  </td>
                  <td className="px-4 py-2.5">
                    <input type="number" min={1} value={d.max} placeholder="Unlimited" onChange={(e) => setDrafts((p) => ({ ...p, [u.id]: { ...d, max: e.target.value } }))} className="w-24 rounded-lg border px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950" />
                  </td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${u.is_blocked ? 'bg-rose-500/15 text-rose-500' : 'bg-emerald-500/15 text-emerald-500'}`}>
                      {u.is_blocked ? 'Blocked' : 'Active'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                    <button type="button" disabled={savingId === u.id} onClick={() => void saveUser(u.id)} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 text-[10px] font-medium text-white">
                      <Save className="h-3 w-3" /> Save
                    </button>
                    <button type="button" title={u.is_blocked ? 'Unblock' : 'Block'} onClick={() => void toggleBlock(u)} className="rounded-lg border p-1 text-amber-500 dark:border-slate-700">
                      {u.is_blocked ? <UserCheck className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                    </button>
                    <button type="button" title="Delete Profile" onClick={() => void removeUser(u)} className="rounded-lg border p-1 text-rose-500 dark:border-slate-700">
                      <Trash2 className="h-3.5 w-3.5" />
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

### 17. `src/components/AdminWorkflowsClient.tsx` (ADDED)
*Admin All Workflows manager (filter, Pause/Activate, Delete)*

```tsx
'use client';
import { useEffect, useState } from 'react';
import { Pause, Play, Trash2 } from 'lucide-react';
import { CustomSelect } from './CustomSelect';

interface AdminWfRow {
  id: string; name: string; owner_email: string; is_active: boolean;
  paused_reason: string | null; steps_count: number; success_runs: number; failed_runs: number;
}

export function AdminWorkflowsClient() {
  const [rows, setRows] = useState<AdminWfRow[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await fetch('/api/admin/workflows');
    if (res.ok) setRows(await res.json());
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function toggle(r: AdminWfRow) {
    await fetch('/api/admin/workflows', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: r.id, is_active: !r.is_active }) });
    void load();
  }
  async function remove(r: AdminWfRow) {
    if (!confirm(`Delete workflow "${r.name}"?`)) return;
    await fetch(`/api/admin/workflows?id=${encodeURIComponent(r.id)}`, { method: 'DELETE' });
    void load();
  }

  const visible = rows.filter((r) => filter === 'all' || (filter === 'active' ? r.is_active : filter === 'paused' ? !r.is_active : r.failed_runs > 0));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">Admin · All Workflows ({rows.length})</h1>
        <CustomSelect compact className="w-40" value={filter} onChange={setFilter} options={[{ label: 'All Workflows', value: 'all' }, { label: 'Live Only', value: 'active' }, { label: 'Paused Only', value: 'paused' }, { label: 'With Failures', value: 'failed' }]} />
      </div>
      {loading ? <p className="text-xs text-slate-400">Loading...</p> : (
        <div className="overflow-x-auto rounded-2xl border bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
              <tr><th className="px-4 py-2.5">Workflow</th><th className="px-4 py-2.5">Owner</th><th className="px-4 py-2.5">Steps</th><th className="px-4 py-2.5">Runs</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5 text-right">Actions</th></tr>
            </thead>
            <tbody className="divide-y dark:divide-slate-800">
              {visible.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-2.5 font-medium">{r.name}</td>
                  <td className="px-4 py-2.5 text-slate-400">{r.owner_email}</td>
                  <td className="px-4 py-2.5">{r.steps_count}</td>
                  <td className="px-4 py-2.5">{r.success_runs} ok / {r.failed_runs} fail</td>
                  <td className="px-4 py-2.5"><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${r.is_active ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'}`}>{r.is_active ? 'Live' : 'Paused'}</span></td>
                  <td className="px-4 py-2.5 text-right space-x-1 whitespace-nowrap">
                    <button onClick={() => void toggle(r)} className="rounded border p-1 dark:border-slate-700">{r.is_active ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 text-emerald-500" />}</button>
                    <button onClick={() => void remove(r)} className="rounded border p-1 text-rose-500 dark:border-slate-700"><Trash2 className="h-3.5 w-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
```

### 18. `src/components/AdminLogsClient.tsx` (ADDED)
*Admin Global Logs with status filter, search & Clear 30d+/All cleanup*

```tsx
'use client';
import { useCallback, useEffect, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import type { ExecutionLog } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

export function AdminLogsClient({ initialLogs }: { initialLogs: ExecutionLog[] }) {
  const [logs, setLogs] = useState<ExecutionLog[]>(initialLogs);
  const [status, setStatus] = useState('all');
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch(`/api/admin/logs?status=${status}`);
    if (res.ok) setLogs(await res.json());
  }, [status]);

  useEffect(() => { void load(); }, [load]);

  async function clearLogs(days: number) {
    if (!confirm(days === 0 ? 'Delete ALL execution logs?' : `Delete logs older than ${days} days?`)) return;
    const res = await fetch(`/api/admin/logs?days=${days}`, { method: 'DELETE' });
    const d = (await res.json().catch(() => ({}))) as { deleted?: number };
    setMsg(`Deleted ${d.deleted ?? 0} logs.`);
    void load();
  }

  const visible = logs.filter((l) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return l.workflow_name.toLowerCase().includes(s) || (l.error_message || '').toLowerCase().includes(s);
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search workflow or error..." className="w-full rounded-lg border bg-white pl-8 pr-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
        </div>
        <CustomSelect compact className="w-36" value={status} onChange={setStatus} options={[{ label: 'All Status', value: 'all' }, { label: 'Success', value: 'success' }, { label: 'Failed', value: 'failed' }, { label: 'Skipped', value: 'skipped' }]} />
        <button onClick={() => void clearLogs(30)} className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700"><Trash2 className="h-3.5 w-3.5" /> Clean 30d+</button>
        <button onClick={() => void clearLogs(0)} className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 px-2.5 py-1.5 text-xs text-rose-500">Clear All</button>
      </div>
      {msg && <p className="text-xs text-emerald-500">{msg}</p>}
      <div className="overflow-x-auto rounded-2xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
            <tr><th className="px-4 py-2.5">Workflow</th><th className="px-4 py-2.5">Time</th><th className="px-4 py-2.5">Size</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Details / Error</th></tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {visible.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2.5 font-medium">{l.workflow_name}</td>
                <td className="px-4 py-2.5 whitespace-nowrap text-slate-400">{new Date(l.created_at).toLocaleString()}</td>
                <td className="px-4 py-2.5">{((l.file_size_bytes || 0) / 1048576).toFixed(2)} MB</td>
                <td className="px-4 py-2.5 capitalize">{l.status}</td>
                <td className="px-4 py-2.5 max-w-xs truncate text-rose-500">{l.error_message || l.fb_video_id || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

### 19. `src/components/AdminSettingsClient.tsx` (UPDATED)
*Max Registered Users cap, Invite Code, Allowed Email Domains, Auto-pause default & Global Gmail/Resend/Brevo provider*

```tsx
'use client';
import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { CustomSelect } from './CustomSelect';

export function AdminSettingsClient() {
  const [allowSignups, setAllowSignups] = useState(true);
  const [maxUsers, setMaxUsers] = useState('');
  const [currentUserCount, setCurrentUserCount] = useState(0);
  const [inviteReq, setInviteReq] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [allowedDomains, setAllowedDomains] = useState('');
  const [maxFileMb, setMaxFileMb] = useState(100);
  const [defaultLimit, setDefaultLimit] = useState('');
  const [autoPause, setAutoPause] = useState(true);
  const [emailProvider, setEmailProvider] = useState('none');
  const [gmailUser, setGmailUser] = useState('');
  const [gmailPass, setGmailPass] = useState('');
  const [relayUrl, setRelayUrl] = useState('');
  const [emailApiKey, setEmailApiKey] = useState('');
  const [emailFrom, setEmailFrom] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/admin/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setAllowSignups(Boolean(d.allow_public_signups));
        setMaxUsers(d.max_registered_users ?? '');
        setCurrentUserCount(Number(d.current_user_count || 0));
        setInviteReq(Boolean(d.invite_code_required));
        setInviteCode(d.invite_code || '');
        setAllowedDomains(d.allowed_email_domains || '');
        setMaxFileMb(Number(d.max_file_size_mb ?? 100));
        setDefaultLimit(d.default_workflow_limit ?? '');
        setAutoPause(d.default_auto_pause_on_failure !== false);
        setEmailProvider(d.email_provider ?? 'none');
        setGmailUser(d.gmail_user || '');
        setGmailPass(d.gmail_app_password || '');
        setRelayUrl(d.gmail_relay_url || '');
        setEmailApiKey(d.email_api_key || '');
        setEmailFrom(d.email_from || '');
      })
      .catch(() => {});
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        allow_public_signups: allowSignups,
        max_registered_users: maxUsers === '' ? null : Number(maxUsers),
        invite_code_required: inviteReq,
        invite_code: inviteCode,
        allowed_email_domains: allowedDomains,
        max_file_size_mb: maxFileMb,
        default_workflow_limit: defaultLimit === '' ? null : Number(defaultLimit),
        default_auto_pause_on_failure: autoPause,
        email_provider: emailProvider,
        gmail_user: gmailUser,
        gmail_app_password: gmailPass,
        gmail_relay_url: relayUrl,
        email_api_key: emailApiKey,
        email_from: emailFrom,
      }),
    });
    setMsg(res.ok ? 'System & security settings saved!' : 'Failed (Admin only).');
  }

  return (
    <form onSubmit={(e) => void save(e)} className="max-w-2xl space-y-5 rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h1 className="text-lg font-bold">System, Registration &amp; Email Settings</h1>
        <p className="text-xs text-slate-500">Current registered users: <b>{currentUserCount}</b> / <b>{maxUsers || 'Unlimited'}</b></p>
      </div>

      {/* Registration Control */}
      <div className="space-y-3 border-t pt-4 dark:border-slate-800">
        <h2 className="text-xs font-bold uppercase tracking-wider text-amber-500">User Registration Controls</h2>
        <div className="flex flex-wrap gap-6">
          <button type="button" onClick={() => setAllowSignups((v) => !v)} className="flex items-center gap-2 text-xs">
            <span className={`h-4 w-7 rounded-full p-0.5 ${allowSignups ? 'bg-emerald-500' : 'bg-slate-400'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${allowSignups ? 'translate-x-3' : 'translate-x-0'}`} /></span>
            Allow public signups
          </button>
          <button type="button" onClick={() => setInviteReq((v) => !v)} className="flex items-center gap-2 text-xs">
            <span className={`h-4 w-7 rounded-full p-0.5 ${inviteReq ? 'bg-indigo-600' : 'bg-slate-400'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${inviteReq ? 'translate-x-3' : 'translate-x-0'}`} /></span>
            Require invite code
          </button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-medium">Max Total Registered Users (blank = Unlimited)</label>
            <input type="number" min={1} value={maxUsers} onChange={(e) => setMaxUsers(e.target.value)} placeholder="e.g. 1 (owner only) or 10" className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <div>
            <label className="text-[11px] font-medium">Default Workflows Limit per User</label>
            <input type="number" min={1} value={defaultLimit} onChange={(e) => setDefaultLimit(e.target.value)} placeholder="Unlimited" className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
          {inviteReq && (
            <div>
              <label className="text-[11px] font-medium">Invite Code Secret</label>
              <input value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} placeholder="SPARK2026" className="mt-1 w-full rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
            </div>
          )}
          <div>
            <label className="text-[11px] font-medium">Allowed Email Domains (optional)</label>
            <input value={allowedDomains} onChange={(e) => setAllowedDomains(e.target.value)} placeholder="gmail.com, mycompany.com" className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
        </div>
      </div>

      {/* Execution Limits */}
      <div className="space-y-3 border-t pt-4 dark:border-slate-800">
        <h2 className="text-xs font-bold uppercase tracking-wider text-sky-500">Execution Limits</h2>
        <div className="grid gap-3 sm:grid-cols-2 items-center">
          <div>
            <label className="text-[11px] font-medium">Max Download File Size (MB)</label>
            <input type="number" value={maxFileMb} onChange={(e) => setMaxFileMb(Number(e.target.value))} className="mt-1 w-full rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
          <button type="button" onClick={() => setAutoPause((v) => !v)} className="flex items-center gap-2 text-xs pt-4">
            <span className={`h-4 w-7 rounded-full p-0.5 ${autoPause ? 'bg-rose-500' : 'bg-slate-400'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${autoPause ? 'translate-x-3' : 'translate-x-0'}`} /></span>
            Default auto-pause on failure
          </button>
        </div>
      </div>

      {/* Global Email Alert Provider */}
      <div className="space-y-3 border-t pt-4 dark:border-slate-800">
        <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-500">Global Email Alert Provider</h2>
        <CustomSelect
          compact value={emailProvider} onChange={setEmailProvider}
          options={[
            { label: 'Disabled', value: 'none' },
            { label: 'Personal Gmail (App Password, SMTPS 465)', value: 'gmail' },
            { label: 'Gmail Apps Script Relay (HTTPS)', value: 'gmail_relay' },
            { label: 'Resend API', value: 'resend' },
            { label: 'Brevo API', value: 'brevo' },
          ]}
        />
        {emailProvider === 'gmail' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <input type="email" value={gmailUser} onChange={(e) => setGmailUser(e.target.value)} placeholder="you@gmail.com" className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <input type="password" value={gmailPass} onChange={(e) => setGmailPass(e.target.value)} placeholder="16-char Gmail App Password" className="rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
          </div>
        )}
        {emailProvider === 'gmail_relay' && (
          <input value={relayUrl} onChange={(e) => setRelayUrl(e.target.value)} placeholder="https://script.google.com/macros/s/.../exec" className="w-full rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
        )}
        {(emailProvider === 'resend' || emailProvider === 'brevo') && (
          <div className="grid gap-3 sm:grid-cols-2">
            <input type="password" value={emailApiKey} onChange={(e) => setEmailApiKey(e.target.value)} placeholder="API Key (Encrypted)" className="rounded-lg border px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" />
            <input type="email" value={emailFrom} onChange={(e) => setEmailFrom(e.target.value)} placeholder="alerts@yourdomain.com" className="rounded-lg border px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950" />
          </div>
        )}
      </div>

      <div className="flex items-center gap-3">
        <button className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-600"><Save className="h-3.5 w-3.5" /> Save Settings</button>
        {msg && <p className="text-xs text-emerald-500">{msg}</p>}
      </div>
    </form>
  );
}
```

### 20. `src/components/AdminModulesClient.tsx` (UPDATED)
*App Group field, `select` dropdown options editor, core-delete guard & JSON auto-creator*

```tsx
'use client';
import { useState } from 'react';
import { Plus, Edit3, Trash2, Save, X, Code, Download } from 'lucide-react';
import { getModuleIcon, ICON_NAMES } from '@/lib/icons';
import type { FieldType, ModuleCategory, ModuleDefinition, ModuleFieldSchema } from '@/lib/types';
import { CustomSelect } from './CustomSelect';

const EXAMPLE_JSON = JSON.stringify({
  slug: 'telegram_custom_alert',
  name: 'Custom Telegram Alert',
  app_key: 'telegram',
  app_name: 'Telegram',
  description: 'Send alert to Telegram using custom JSON module.',
  category: 'telegram',
  icon: 'Bell',
  color: '#0088cc',
  endpoint_template: 'https://api.telegram.org/bot{bot_token}/sendMessage',
  http_method: 'POST',
  body_template: '{"chat_id":"{{chat_id}}","text":"{{message}}","parse_mode":"HTML"}',
  config_schema: [
    { key: 'bot_token', label: 'Bot Token', type: 'password_encrypted', required: true },
    { key: 'chat_id', label: 'Chat ID', type: 'text', required: true, default_value: '' },
    { key: 'message', label: 'Message', type: 'textarea', required: true, default_value: '{{title}}' },
  ],
  output_fields: [{ key: 'ok', label: 'ok', type: 'boolean' }],
}, null, 2);

const EMPTY_MODULE: Partial<ModuleDefinition> = {
  slug: '', name: '', app_key: '', app_name: '', description: '', category: 'utility',
  icon: 'Blocks', color: '#6366f1', endpoint_template: '', http_method: 'POST', body_template: '',
  config_schema: [], is_active: true, sort_order: 100,
};

const CATEGORY_OPTIONS: { label: string; value: ModuleCategory }[] = [
  { label: 'Trigger', value: 'trigger' }, { label: 'Social Media', value: 'social' },
  { label: 'YouTube / Video', value: 'video' }, { label: 'Telegram', value: 'telegram' },
  { label: 'HTTP & Files', value: 'http' }, { label: 'Flow / Router', value: 'flow' },
  { label: 'Email / Gmail', value: 'email' }, { label: 'AI', value: 'ai' }, { label: 'Utility', value: 'utility' },
];

const FIELD_TYPE_OPTIONS: { label: string; value: FieldType }[] = [
  { label: 'Text', value: 'text' }, { label: 'Textarea', value: 'textarea' }, { label: 'Number', value: 'number' },
  { label: 'Secret (Encrypted)', value: 'password_encrypted' }, { label: 'URL', value: 'url' },
  { label: 'Variable Mapper', value: 'variable_mapper' }, { label: 'Custom Dropdown', value: 'select' },
  { label: 'Multi-Select', value: 'multi_select' }, { label: 'Toggle', value: 'toggle' },
  { label: 'Key:Value', value: 'key_value' }, { label: 'JSON', value: 'json' },
];

export function AdminModulesClient({ initialModules }: { initialModules: ModuleDefinition[] }) {
  const [modules, setModules] = useState<ModuleDefinition[]>(initialModules);
  const [editing, setEditing] = useState<Partial<ModuleDefinition> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [jsonCode, setJsonCode] = useState(EXAMPLE_JSON);
  const [overwrite, setOverwrite] = useState(true);
  const [jsonResult, setJsonResult] = useState<string | null>(null);
  const [runningJson, setRunningJson] = useState(false);

  async function refresh() {
    const res = await fetch('/api/admin/modules');
    if (res.ok) setModules(await res.json());
  }

  async function toggleActive(mod: ModuleDefinition) {
    await fetch(`/api/admin/modules/${mod.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ is_active: !mod.is_active }) });
    void refresh();
  }

  async function remove(mod: ModuleDefinition) {
    const msg = mod.is_system ? `"${mod.name}" is a CORE module. Force delete?` : `Delete "${mod.name}"?`;
    if (!confirm(msg)) return;
    await fetch(`/api/admin/modules/${mod.id}${mod.is_system ? '?force=true' : ''}`, { method: 'DELETE' });
    void refresh();
  }

  async function runJsonImport() {
    setRunningJson(true); setJsonResult(null);
    const res = await fetch('/api/admin/modules/import', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ json: jsonCode, overwrite }) });
    const data = (await res.json().catch(() => ({}))) as { created?: string[]; updated?: string[]; errors?: string[]; error?: string };
    setRunningJson(false);
    if (!res.ok) { setJsonResult(`Error: ${data.error || 'Import failed'}`); return; }
    setJsonResult([data.created?.length ? `Created: ${data.created.join(', ')}` : '', data.updated?.length ? `Updated: ${data.updated.join(', ')}` : '', data.errors?.length ? `Errors: ${data.errors.join(' | ')}` : ''].filter(Boolean).join('\n') || 'Done.');
    void refresh();
  }

  async function save() {
    if (!editing) return;
    setSaving(true); setError(null);
    const isUpdate = Boolean(editing.id);
    const res = await fetch(isUpdate ? `/api/admin/modules/${editing.id}` : '/api/admin/modules', { method: isUpdate ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(editing) });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setSaving(false);
    if (!res.ok) { setError(data.error || 'Save failed'); return; }
    setEditing(null); void refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Admin · Module Manager ({modules.length})</h1>
          <p className="text-xs text-slate-500">App-grouped modules (Telegram, YouTube, Facebook, Instagram, etc.) + JSON Code auto-creator.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => { setJsonResult(null); setShowJson(true); }} className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-300"><Code className="h-3.5 w-3.5" /> Create via JSON</button>
          <button onClick={() => setEditing({ ...EMPTY_MODULE, config_schema: [] })} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white"><Plus className="h-3.5 w-3.5" /> Add Module</button>
        </div>
      </div>

      {showJson && (
        <div className="space-y-3 rounded-2xl border border-indigo-400/40 bg-white p-4 dark:bg-slate-900">
          <div className="flex items-center justify-between"><h2 className="text-sm font-bold">Run JSON Code → Auto Create Module</h2><button onClick={() => setShowJson(false)}><X className="h-4 w-4" /></button></div>
          <textarea rows={12} value={jsonCode} onChange={(e) => setJsonCode(e.target.value)} className="w-full rounded-xl border bg-slate-950 p-3 font-mono text-xs text-emerald-300 dark:border-slate-700" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={() => setOverwrite((v) => !v)} className="inline-flex items-center gap-2 text-xs">
              <span className={`h-4 w-7 rounded-full p-0.5 ${overwrite ? 'bg-indigo-600' : 'bg-slate-400'}`}><span className={`block h-3 w-3 rounded-full bg-white transition-transform ${overwrite ? 'translate-x-3' : 'translate-x-0'}`} /></span>
              Overwrite existing slug
            </button>
            <div className="flex gap-2">
              <button type="button" onClick={() => setJsonCode(EXAMPLE_JSON)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">Example</button>
              <button type="button" disabled={runningJson} onClick={() => void runJsonImport()} className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white">{runningJson ? 'Running...' : 'Run JSON & Create'}</button>
            </div>
          </div>
          {jsonResult && <pre className="whitespace-pre-wrap rounded-lg bg-slate-100 p-2.5 text-xs dark:bg-slate-950 dark:text-emerald-300">{jsonResult}</pre>}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border bg-white dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 uppercase text-slate-500 dark:bg-slate-800/50">
            <tr><th className="px-4 py-2.5">Module</th><th className="px-4 py-2.5">App Group</th><th className="px-4 py-2.5">Category</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y dark:divide-slate-800">
            {modules.map((m) => {
              const Icon = getModuleIcon(m.icon);
              return (
                <tr key={m.id}>
                  <td className="px-4 py-2.5 font-medium"><div className="flex items-center gap-2"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white" style={{ backgroundColor: m.color || '#6366f1' }}><Icon className="h-3.5 w-3.5" /></span><span className="truncate">{m.name}</span></div></td>
                  <td className="px-4 py-2.5 text-slate-500">{m.app_name || '—'}</td>
                  <td className="px-4 py-2.5 capitalize">{m.category}</td>
                  <td className="px-4 py-2.5"><button onClick={() => void toggleActive(m)} className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${m.is_active ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/15 text-slate-400'}`}>{m.is_active ? 'Active' : 'Disabled'}</button></td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                    <button onClick={() => { setJsonCode(JSON.stringify(m, null, 2)); setShowJson(true); }} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><Download className="h-3.5 w-3.5" /></button>
                    <button onClick={() => setEditing(JSON.parse(JSON.stringify(m)))} className="rounded p-1 hover:bg-slate-100 dark:hover:bg-slate-800"><Edit3 className="h-3.5 w-3.5" /></button>
                    <button onClick={() => void remove(m)} className="rounded p-1 text-rose-500"><Trash2 className="h-3.5 w-3.5" /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border bg-white p-5 space-y-3 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between"><h2 className="text-base font-bold">{editing.id ? 'Edit Module' : 'Create Module'}</h2><button onClick={() => setEditing(null)}><X className="h-4 w-4" /></button></div>
            {error && <p className="rounded bg-rose-500/15 p-2 text-xs text-rose-500">{error}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={editing.name || ''} onChange={(e) => setEditing({ ...editing, name: e.target.value, slug: editing.id ? editing.slug : e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '_') })} placeholder="Module Name" className="rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
              <input disabled={Boolean(editing.id)} value={editing.slug || ''} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} placeholder="slug_key" className="rounded-lg border px-2.5 py-1.5 text-xs font-mono disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950" />
              <input value={editing.app_name || ''} onChange={(e) => setEditing({ ...editing, app_name: e.target.value, app_key: e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '_') })} placeholder="App Group Name (e.g. Telegram)" className="rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
              <CustomSelect compact value={editing.category || 'utility'} onChange={(v) => setEditing({ ...editing, category: v as ModuleCategory })} options={CATEGORY_OPTIONS} />
              <CustomSelect compact searchable value={editing.icon || 'Blocks'} onChange={(v) => setEditing({ ...editing, icon: v })} options={ICON_NAMES} />
              <div className="flex items-center gap-2"><input type="color" value={editing.color || '#6366f1'} onChange={(e) => setEditing({ ...editing, color: e.target.value })} className="h-8 w-12 rounded border" /><input value={editing.endpoint_template || ''} onChange={(e) => setEditing({ ...editing, endpoint_template: e.target.value })} placeholder="Endpoint URL template" className="flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-mono dark:border-slate-700 dark:bg-slate-950" /></div>
            </div>
            <input value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} placeholder="Description" className="w-full rounded-lg border px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950" />
            <div className="space-y-2 border-t pt-3 dark:border-slate-800">
              <div className="flex items-center justify-between"><span className="text-xs font-semibold">Input Value Boxes</span><button type="button" onClick={() => setEditing({ ...editing, config_schema: [...(editing.config_schema ?? []), { key: `field_${(editing.config_schema?.length ?? 0) + 1}`, label: 'Field', type: 'text' }] })} className="rounded bg-indigo-600 px-2 py-1 text-[11px] text-white">+ Box</button></div>
              {(editing.config_schema ?? []).map((f: ModuleFieldSchema, i: number) => (
                <div key={i} className="space-y-1 rounded-lg border p-2 dark:border-slate-700">
                  <div className="grid gap-1.5 sm:grid-cols-12">
                    <input value={f.key} onChange={(e) => { const list = [...(editing.config_schema ?? [])]; list[i] = { ...f, key: e.target.value.replace(/[^a-z0-9_]/gi, '') }; setEditing({ ...editing, config_schema: list }); }} placeholder="key" className="sm:col-span-3 rounded border px-2 py-1 text-[11px] font-mono dark:border-slate-700 dark:bg-slate-950" />
                    <input value={f.label} onChange={(e) => { const list = [...(editing.config_schema ?? [])]; list[i] = { ...f, label: e.target.value }; setEditing({ ...editing, config_schema: list }); }} placeholder="Label" className="sm:col-span-4 rounded border px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-950" />
                    <div className="sm:col-span-4"><CustomSelect compact searchable value={f.type} onChange={(v) => { const list = [...(editing.config_schema ?? [])]; list[i] = { ...f, type: v as FieldType }; setEditing({ ...editing, config_schema: list }); }} options={FIELD_TYPE_OPTIONS} /></div>
                    <button type="button" onClick={() => setEditing({ ...editing, config_schema: (editing.config_schema ?? []).filter((_, idx) => idx !== i) })} className="sm:col-span-1 text-rose-500"><Trash2 className="h-3.5 w-3.5 mx-auto" /></button>
                  </div>
                  {(f.type === 'select' || f.type === 'multi_select') && (
                    <input
                      value={(f.options ?? []).map((o) => (typeof o === 'string' ? o : o.value)).join(', ')}
                      onChange={(e) => { const list = [...(editing.config_schema ?? [])]; list[i] = { ...f, options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) }; setEditing({ ...editing, config_schema: list }); }}
                      placeholder="Dropdown options (comma separated)"
                      className="w-full rounded border px-2 py-1 text-[11px] dark:border-slate-700 dark:bg-slate-950"
                    />
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t dark:border-slate-800">
              <button onClick={() => setEditing(null)} className="rounded-lg border px-3 py-1.5 text-xs dark:border-slate-700">Cancel</button>
              <button disabled={saving} onClick={() => void save()} className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white"><Save className="h-3.5 w-3.5" /> Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```

### 21. `src/app/layout.tsx` (UPDATED)
*Dynamic `generateMetadata()` loading live Favicon URL & Platform Name + `<ChunkErrorHandler />`*

```tsx
import './globals.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ChunkErrorHandler } from '@/components/ChunkErrorHandler';
import { ThemeProvider } from '@/components/ThemeProvider';
import { getSystemSettings } from '@/lib/firebase/bootstrap';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  try {
    const sys = await getSystemSettings();
    const fav = sys.favicon_url?.trim();
    return {
      title: sys.site_name || 'Sparkflow — Codeless Workflow Automation',
      description: sys.site_tagline || 'Make.com & n8n-style codeless automation on Firebase & Cloudflare Workers.',
      ...(fav ? { icons: { icon: fav, shortcut: fav, apple: fav } } : {}),
    };
  } catch {
    return {
      title: 'Sparkflow — Codeless Workflow Automation',
      description: 'Make.com & n8n-style codeless automation on Firebase & Cloudflare Workers.',
    };
  }
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <ChunkErrorHandler />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
```

### 22. `src/app/login/page.tsx` (UPDATED)
*Dynamic Logo/Name, Registration Limit Reached banner & Invite Code field*

```tsx
'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Zap } from 'lucide-react';
import type { PublicAppConfig } from '@/lib/types';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [cfg, setCfg] = useState<Partial<PublicAppConfig>>({ site_name: 'Sparkflow', allow_public_signups: true });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    let unsub: (() => void) | undefined;

    fetch('/api/auth/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Partial<PublicAppConfig> | null) => { if (active && d) setCfg(d); })
      .catch(() => {});

    void (async () => {
      try {
        const { getFirebaseAuth } = await import('@/lib/firebase/client');
        if (!active) return;
        const auth = getFirebaseAuth();
        unsub = auth.onAuthStateChanged(async (user) => {
          if (!user || !active) return;
          try {
            const idToken = await user.getIdToken(true);
            const res = await fetch('/api/auth/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }) });
            if (res.ok && active) { router.replace('/dashboard'); router.refresh(); }
          } catch { /* ignore */ }
        });
      } catch { /* ignore */ }
    })();

    return () => { active = false; unsub?.(); };
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true); setError(null);
    try {
      const [{ createUserWithEmailAndPassword, deleteUser, signInWithEmailAndPassword, signOut, updateProfile }, { getFirebaseAuth }] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase/client'),
      ]);
      const auth = getFirebaseAuth();
      if (mode === 'login') {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const idToken = await cred.user.getIdToken(true);
        const res = await fetch('/api/auth/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }) });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) { await signOut(auth).catch(() => {}); throw new Error(data.error || 'Could not establish session.'); }
      } else {
        if (!cfg.allow_public_signups) throw new Error(cfg.signup_limit_reached ? 'Maximum registered users limit reached.' : 'Public signups are disabled.');
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (fullName.trim()) await updateProfile(cred.user, { displayName: fullName.trim() }).catch(() => {});
        const idToken = await cred.user.getIdToken(true);
        const res = await fetch('/api/auth/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken, fullName: fullName.trim(), inviteCode: inviteCode.trim() }) });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          if (res.status === 403) await deleteUser(cred.user).catch(() => {});
          await signOut(auth).catch(() => {});
          throw new Error(data.error || 'Signup blocked by server.');
        }
      }
      router.push('/dashboard'); router.refresh();
    } catch (err) {
      setError((err instanceof Error ? err.message : 'Authentication failed.').replace('Firebase: ', ''));
    } finally { setLoading(false); }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-5 flex items-center gap-2 font-bold text-lg">
          {cfg.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cfg.logo_url} alt={cfg.site_name || 'Sparkflow'} className="h-8 w-8 rounded-lg object-cover" />
          ) : (
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white"><Zap className="h-4 w-4" /></span>
          )}
          {cfg.site_name || 'Sparkflow'}
        </div>

        <h1 className="text-lg font-semibold">{mode === 'login' ? 'Sign in to your workspace' : 'Create your account'}</h1>
        {cfg.site_tagline && <p className="mt-0.5 text-xs text-slate-400">{cfg.site_tagline}</p>}

        {cfg.signup_limit_reached && (
          <p className="mt-3 rounded-lg bg-amber-500/10 p-2.5 text-xs text-amber-600 dark:text-amber-300">
            New registrations are closed because the admin user limit has been reached.
          </p>
        )}

        <form onSubmit={(e) => void onSubmit(e)} className="mt-5 space-y-3.5">
          {mode === 'signup' && (
            <>
              <input required placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
              {cfg.invite_code_required && (
                <input required placeholder="Invite Code" value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm font-mono dark:border-slate-700 dark:bg-slate-950" />
              )}
            </>
          )}
          <input required type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          <input required type="password" minLength={6} placeholder="Password (min 6 chars)" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
          {error && <p className="rounded bg-rose-500/10 p-2.5 text-xs text-rose-500">{error}</p>}
          <button disabled={loading} className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50">
            {loading ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Sign Up'}
          </button>
        </form>

        {(cfg.allow_public_signups || mode === 'signup') && (
          <button onClick={() => { setError(null); setMode(mode === 'login' ? 'signup' : 'login'); }} className="mt-4 w-full text-center text-xs text-indigo-600 hover:underline dark:text-indigo-400">
            {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
          </button>
        )}
      </div>
    </div>
  );
}
```

### 23. `src/app/api/auth/session/route.ts` (UPDATED)
*Server-side enforcement of `max_registered_users`, `allow_public_signups`, `invite_code`, `allowed_email_domains` & `is_blocked`*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { safeCompare } from '@/lib/crypto';
import { SESSION_COOKIE_NAME } from '@/lib/firebase/config';
import { ensureSeedData, getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsCount, fsGetDoc, fsSetDoc } from '@/lib/firebase/firestore-rest';
import { verifyFirebaseIdToken } from '@/lib/firebase/server-auth';
import type { Profile } from '@/lib/types';

export const dynamic = 'force-dynamic';

function getSafeErrorHint(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('Missing Firebase server credentials') || raw.includes('Missing FIREBASE_CLIENT_EMAIL')) {
    return 'Cloudflare Worker Runtime Secret missing. Add FIREBASE_SERVICE_ACCOUNT_JSON.';
  }
  if (raw.includes('not valid JSON')) return 'FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.';
  if (raw.includes('project_id')) return 'Service Account JSON project_id does not match sparkflow-6df30.';
  if (raw.includes('database (default) does not exist') || raw.includes('NOT_FOUND')) {
    return 'Firestore (default) database is not created yet in Firebase Console.';
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) return 'Service Account lacks Firestore permission.';
  return raw.slice(0, 220);
}

export async function POST(req: NextRequest) {
  let body: { idToken?: string; fullName?: string; inviteCode?: string } = {};
  try {
    body = (await req.json()) as { idToken?: string; fullName?: string; inviteCode?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!body.idToken) return NextResponse.json({ error: 'Missing idToken.' }, { status: 400 });
  const decoded = await verifyFirebaseIdToken(body.idToken);
  if (!decoded) return NextResponse.json({ error: 'Invalid or expired Firebase ID token.' }, { status: 401 });

  try {
    await ensureSeedData();
    let profile: Profile | null = await fsGetDoc<Profile>(`profiles/${decoded.uid}`);

    if (profile?.is_blocked) {
      return NextResponse.json(
        { error: 'Your account has been blocked by the administrator.' },
        { status: 403 }
      );
    }

    if (!profile) {
      const [settings, userCount] = await Promise.all([
        getSystemSettings(),
        fsCount('profiles').catch(() => 0),
      ]);

      if (!settings.allow_public_signups) {
        return NextResponse.json(
          { error: 'Public signups are currently disabled by the administrator.' },
          { status: 403 }
        );
      }

      const cap = settings.max_registered_users;
      if (cap !== null && cap !== undefined && cap > 0 && userCount >= cap) {
        return NextResponse.json(
          { error: `Maximum registered users limit (${cap}) reached. New registrations are closed.` },
          { status: 403 }
        );
      }

      if (settings.invite_code_required && settings.invite_code?.trim()) {
        const provided = (body.inviteCode || '').trim();
        if (!provided || !safeCompare(provided, settings.invite_code.trim())) {
          return NextResponse.json(
            { error: 'Valid invite code is required to create an account.' },
            { status: 403 }
          );
        }
      }

      const email = (decoded.email || '').toLowerCase();
      if (settings.allowed_email_domains?.trim()) {
        const allowed = settings.allowed_email_domains
          .split(',')
          .map((d) => d.trim().toLowerCase().replace(/^@/, ''))
          .filter(Boolean);
        const domain = email.split('@')[1] || '';
        if (allowed.length > 0 && !allowed.includes(domain)) {
          return NextResponse.json(
            { error: `Only emails from ${allowed.join(', ')} are allowed to register.` },
            { status: 403 }
          );
        }
      }

      const newProfile: Omit<Profile, 'id'> = {
        email,
        full_name: body.fullName?.trim() || decoded.name || email.split('@')[0] || 'User',
        role: userCount === 0 ? 'admin' : 'user', // First registered user auto-admin safety
        max_workflows: settings.default_workflow_limit ?? null,
        is_blocked: false,
        created_at: new Date().toISOString(),
      };
      profile = await fsSetDoc<Profile>(`profiles/${decoded.uid}`, newProfile);
    }

    const isHttps = req.headers.get('x-forwarded-proto') === 'https' || req.url.startsWith('https://');
    const remainingSec = Math.max(60, Math.min(3600, decoded.exp - Math.floor(Date.now() / 1000)));
    const res = NextResponse.json({ ok: true, profile });
    res.cookies.set(SESSION_COOKIE_NAME, body.idToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps,
      path: '/',
      maxAge: remainingSec,
    });
    return res;
  } catch (err) {
    console.error('[auth/session] error:', err);
    return NextResponse.json({ error: getSafeErrorHint(err) }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
```

### 24. `src/app/api/alerts/test/route.ts` (ADDED)
*Authenticated test alert endpoint for Telegram & Personal Gmail / Email*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { sendEmailFromSettings, sendTelegramAlertMessage } from '@/lib/alerts';
import { decrypt, isEncrypted } from '@/lib/crypto';
import { getSystemSettings } from '@/lib/firebase/bootstrap';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { target } = (await req.json().catch(() => ({}))) as { target?: 'telegram' | 'email' | 'both' };
  const mode = target || 'both';
  const acct = user.profile.alert_settings;
  const sys = await getSystemSettings().catch(() => null);
  const siteName = sys?.site_name || 'Sparkflow';
  const testText = [
    `${siteName} Test Alert`,
    `Status: Alert system connected successfully!`,
    `Account: ${user.email}`,
    `Time (IST): ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`,
  ].join('\n');

  const results: { telegram?: string; email?: string } = {};

  if (mode === 'telegram' || mode === 'both') {
    try {
      if (!acct?.telegram_bot_token || !isEncrypted(acct.telegram_bot_token) || !acct?.telegram_chat_id) {
        throw new Error('Save Telegram Bot Token & Chat ID first.');
      }
      await sendTelegramAlertMessage({
        botToken: await decrypt(acct.telegram_bot_token),
        rawChatId: acct.telegram_chat_id,
        rawThreadId: acct.telegram_thread_id,
        text: testText,
      });
      results.telegram = 'sent';
    } catch (err) {
      results.telegram = `error: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  if (mode === 'email' || mode === 'both') {
    try {
      const toEmail = (acct?.email_to || acct?.gmail_user || user.email).trim();
      const via = await sendEmailFromSettings({
        acct,
        toEmail,
        subject: `[${siteName}] Test Alert Successful`,
        body: testText,
        siteName,
      });
      results.email = via;
    } catch (err) {
      results.email = `error: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  const allOk = Object.values(results).every((v) => !v.startsWith('error:'));
  return NextResponse.json({ ok: allOk, results }, { status: allOk ? 200 : 500 });
}
```

### 25. `src/app/api/admin/workflows/route.ts` (ADDED)
*Admin GET/PATCH/DELETE across all users' workflows*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsDeleteDoc, fsGetDoc, fsQuery, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { Profile, Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const [wfs, profiles] = await Promise.all([
    fsQuery<Workflow>('workflows', { orderBy: [{ field: 'created_at', direction: 'DESCENDING' }], limit: 200 }),
    fsQuery<Profile>('profiles', { select: ['email', 'full_name'], limit: 200 }),
  ]);
  const emailMap = new Map(profiles.map((p) => [p.id, p.email]));
  return NextResponse.json(
    wfs.map((w) => ({
      id: w.id, name: w.name, user_id: w.user_id, owner_email: emailMap.get(w.user_id) || w.user_id.slice(0, 8),
      is_active: w.is_active, paused_reason: w.paused_reason ?? null,
      steps_count: w.steps?.length || 0, success_runs: w.success_runs || 0, failed_runs: w.failed_runs || 0,
      last_run_at: w.last_run_at ?? null, created_at: w.created_at,
    }))
  );
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const { id, is_active } = (await req.json()) as { id?: string; is_active?: boolean };
  if (!id || typeof is_active !== 'boolean') return NextResponse.json({ error: 'id and is_active required' }, { status: 400 });
  const ex = await fsGetDoc(`workflows/${id}`);
  if (!ex) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  await fsUpdateDoc(`workflows/${id}`, { is_active, paused_reason: is_active ? null : 'Paused by Admin', updated_at: new Date().toISOString() });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  await Promise.all([fsDeleteDoc(`workflows/${id}`), fsDeleteDoc(`workflow_test_listeners/${id}`)]);
  return NextResponse.json({ ok: true });
}
```

### 26. `src/app/api/admin/logs/route.ts` (ADDED)
*Admin GET filtered logs & DELETE old/all logs*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsDeleteDoc, fsQuery } from '@/lib/firebase/firestore-rest';
import type { ExecutionLog } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const status = req.nextUrl.searchParams.get('status') || 'all';
  const rows = await fsQuery<ExecutionLog>('execution_logs', {
    ...(status !== 'all' ? { where: [{ field: 'status', op: 'EQUAL', value: status }] } : {}),
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 200,
  });
  return NextResponse.json(rows);
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const days = Number(req.nextUrl.searchParams.get('days') ?? '30');
  const cutoffMs = days > 0 ? Date.now() - days * 86400 * 1000 : Date.now() + 86400 * 1000;
  const rows = await fsQuery<ExecutionLog>('execution_logs', { limit: 400 });
  const toDelete = rows.filter((r) => {
    const ts = r.created_at ? new Date(r.created_at).getTime() : 0;
    return days === 0 || (ts > 0 && ts < cutoffMs);
  });
  await Promise.all(toDelete.map((r) => fsDeleteDoc(`execution_logs/${r.id}`)));
  return NextResponse.json({ ok: true, deleted: toDelete.length });
}
```
