# Sparkflow — Updated & Added Files (2026-12-26_19-20-IST)

Migration from **Vercel (`Codless-automation`)** → **Cloudflare Workers (`Sparkflow`)**.

## Summary of Changed Files

| # | Status | Exact File Path | Change Summary |
|---|--------|-----------------|----------------|
| 1 | **ADDED** | `wrangler.jsonc` | Cloudflare Workers config (`nodejs_compat`, `.open-next/worker.js`, `ASSETS` binding) |
| 2 | **ADDED** | `open-next.config.ts` | OpenNext Cloudflare adapter configuration |
| 3 | **ADDED** | `.dev.vars.example` | Local Wrangler preview secret template |
| 4 | **UPDATED** | `.gitignore` | Added `.open-next/`, `.wrangler/`, `.dev.vars`, `cloudflare-env.d.ts` |
| 5 | **UPDATED** | `.env.example` | Updated URL example to `workers.dev` and documented `.env.production.local` |
| 6 | **UPDATED** | `package.json` | Renamed to `sparkflow`; added `build:cf`, `preview`, `deploy`, `upload`, `cf-typegen` scripts and `@opennextjs/cloudflare` + `wrangler` devDependencies |
| 7 | **UPDATED** | `next.config.ts` | Added `images: { unoptimized: true }` for Cloudflare Workers compatibility |
| 8 | **UPDATED** | `README.md` | Replaced Vercel instructions with Cloudflare Workers Wrangler deployment & secrets guide |
| 9 | **UPDATED** | `supabase/schema.sql` | Rebranded `site_name` to `Sparkflow`, lowered default `max_file_size_mb` to `100`, updated module descriptions |
| 10 | **UPDATED** | `src/lib/crypto.ts` | Replaced `node:crypto` + `Buffer` with Web Crypto API (`crypto.subtle` AES-256-GCM, async `encrypt`/`decrypt`, same `enc:v1:` format) |
| 11 | **UPDATED** | `src/lib/url-guard.ts` | Replaced `node:dns/promises` + `node:net` with pure JS IPv4/IPv6 SSRF guard + Cloudflare DNS-over-HTTPS (`cloudflare-dns.com`) |
| 12 | **UPDATED** | `src/lib/workflow-secrets.ts` | Made `encryptWorkflowSteps` async to await Web Crypto `encrypt()` |
| 13 | **UPDATED** | `src/app/api/webhook/[id]/route.ts` | Removed `node:fs`/`os.tmpdir()`/`maxDuration`; added Web `ReadableStream` + Meta Graph Video Resumable Upload API (4 MB chunks for >15 MB files) |
| 14 | **UPDATED** | `src/app/api/workflows/route.ts` | Added `await` on `encryptWorkflowSteps(...)` |
| 15 | **UPDATED** | `src/app/api/workflows/[id]/route.ts` | Added `await` on `encryptWorkflowSteps(...)` |
| 16 | **UPDATED** | `src/app/api/credentials/route.ts` | Added `await` on `encrypt(...)` |
| 17 | **UPDATED** | `src/app/layout.tsx` | Rebranded title/metadata to `Sparkflow` & Cloudflare Workers |
| 18 | **UPDATED** | `src/app/login/page.tsx` | Rebranded UI header to `Sparkflow` |
| 19 | **UPDATED** | `src/components/AppShell.tsx` | Rebranded sidebar & mobile header to `Sparkflow` |
| 20 | **UPDATED** | `src/components/ThemeProvider.tsx` | Updated localStorage key to `sf-theme` |
| 21 | **UPDATED** | `src/app/api/admin/settings/route.ts` | Rebranded default `site_name` to `Sparkflow` & default `max_file_size_mb` to `100` |
| 22 | **UPDATED** | `src/app/(app)/admin/settings/page.tsx` | Rebranded to `Sparkflow`, default `100` MB, added Cloudflare Worker RAM/chunking note |

---

## Full Code of Every Added / Updated File

### 1. `wrangler.jsonc` (ADDED)
*Cloudflare Workers config (`nodejs_compat`, `.open-next/worker.js`, `ASSETS` binding)*

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "sparkflow",
  "main": ".open-next/worker.js",
  "compatibility_date": "2025-04-01",
  "compatibility_flags": ["nodejs_compat"],
  "assets": {
    "directory": ".open-next/assets",
    "binding": "ASSETS"
  },
  "observability": {
    "enabled": true
  }
}
```

### 2. `open-next.config.ts` (ADDED)
*OpenNext Cloudflare adapter configuration*

```ts
import { defineCloudflareConfig } from '@opennextjs/cloudflare';

export default defineCloudflareConfig();
```

### 3. `.dev.vars.example` (ADDED)
*Local Wrangler preview secret template*

```text
# Copy to .dev.vars for local Cloudflare Wrangler preview (`npm run preview`)
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
ENCRYPTION_KEY=REPLACE_WITH_64_HEX_CHARACTER_KEY
NEXT_PUBLIC_APP_URL=http://localhost:8787
```

### 4. `.gitignore` (UPDATED)
*Added `.open-next/`, `.wrangler/`, `.dev.vars`, `cloudflare-env.d.ts`*

```text
# dependencies
/node_modules
/.pnp
.pnp.js

# testing
/coverage

# next.js & cloudflare opennext
/.next/
/.open-next/
/.wrangler/
/out/
/build
cloudflare-env.d.ts

# misc
.DS_Store
*.pem
*.tsbuildinfo
next-env.d.ts

# local env & wrangler secrets (NEVER commit secrets!)
.env
.env.local
.env.development.local
.env.test.local
.env.production.local
.dev.vars
.dev.vars.*
!.dev.vars.example
```

### 5. `.env.example` (UPDATED)
*Updated URL example to `workers.dev` and documented `.env.production.local`*

```text
# Copy to .env.local for Next.js dev (and .env.production.local before `npm run deploy` so NEXT_PUBLIC_* inline at build time)
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
# 64 hex chars (32 bytes): node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
ENCRYPTION_KEY=REPLACE_WITH_64_HEX_CHARACTER_KEY
NEXT_PUBLIC_APP_URL=https://sparkflow.YOUR-SUBDOMAIN.workers.dev
```

### 6. `package.json` (UPDATED)
*Renamed to `sparkflow`; added `build:cf`, `preview`, `deploy`, `upload`, `cf-typegen` scripts and `@opennextjs/cloudflare` + `wrangler` devDependencies*

```json
{
  "name": "sparkflow",
  "version": "1.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "build:cf": "opennextjs-cloudflare build",
    "preview": "opennextjs-cloudflare build && opennextjs-cloudflare preview",
    "deploy": "opennextjs-cloudflare build && opennextjs-cloudflare deploy",
    "upload": "opennextjs-cloudflare build && opennextjs-cloudflare upload",
    "cf-typegen": "wrangler types --env-interface CloudflareEnv cloudflare-env.d.ts"
  },
  "dependencies": {
    "@supabase/ssr": "^0.5.2",
    "@supabase/supabase-js": "^2.47.10",
    "lucide-react": "^0.469.0",
    "next": "^15.1.3",
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@opennextjs/cloudflare": "^1.0.0",
    "@types/node": "^22.10.2",
    "@types/react": "^19.0.0",
    "@types/react-dom": "^19.0.0",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.49",
    "tailwindcss": "^3.4.17",
    "typescript": "^5.7.2",
    "wrangler": "^4.0.0"
  }
}
```

### 7. `next.config.ts` (UPDATED)
*Added `images: { unoptimized: true }` for Cloudflare Workers compatibility*

```ts
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
```

### 8. `README.md` (UPDATED)
*Replaced Vercel instructions with Cloudflare Workers Wrangler deployment & secrets guide*

````markdown
# Sparkflow (Cloudflare Workers Edition)

Full-stack, secure workflow automation web application (similar to Make.com) built with **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, **Supabase (Auth + PostgreSQL + Realtime)**, and **Cloudflare Workers** (`@opennextjs/cloudflare`).

## Hosting: Cloudflare Workers (Not Vercel)
- Uses **`@opennextjs/cloudflare`** + **`wrangler`** with `nodejs_compat`.
- **Zero `/tmp` disk writes**: `src/app/api/webhook/[id]/route.ts` streams incoming media directly with Web `ReadableStream`.
  - Files <= 15 MB (or unknown `Content-Length`, capped at 45 MB): buffered safely into a Web `Blob` and uploaded via `FormData` to Meta Graph API v21.0.
  - Files > 15 MB with `Content-Length` header: streamed directly in **4 MB chunks** via Meta's **Resumable Video Upload API** (`upload_phase=start` / `transfer` / `finish`) so Worker memory stays low (within the 128 MB isolate RAM limit).
- **Web Crypto AES-256-GCM**: `src/lib/crypto.ts` uses native `globalThis.crypto.subtle` (same `enc:v1:` format, zero `node:crypto` dependency).
- **Cloudflare-safe SSRF Guard**: `src/lib/url-guard.ts` blocks private/loopback IPv4/IPv6 literals and resolves hostnames via Cloudflare DoH (`https://cloudflare-dns.com/dns-query`) instead of `node:dns/promises`.

## Quick Setup & Deploy to Cloudflare Workers

1. **Install dependencies (Node.js 20+):**
   ```bash
   npm install
   ```
   *(If npm asks to update OpenNext/Wrangler versions, run `npm install -D @opennextjs/cloudflare wrangler`.)*

2. **Supabase Setup:**
   - Create a Supabase project and run `supabase/schema.sql` in **SQL Editor**.
   - Ensure Email/Password Auth provider is enabled.

3. **Local Testing Environment (`.dev.vars` & `.env.local`):**
   - Copy `.env.example` to `.env.local` (for `next dev`) and `.dev.vars.example` to `.dev.vars` (for `wrangler` / `npm run preview`).
   - Generate a 64-hex `ENCRYPTION_KEY`:
     ```bash
     node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
     ```
   - Never commit `.env.local` or `.dev.vars` to Git!

4. **Set Production Secrets on Cloudflare Workers:**
   ```bash
   npx wrangler login
   npx wrangler secret put NEXT_PUBLIC_SUPABASE_URL
   npx wrangler secret put NEXT_PUBLIC_SUPABASE_ANON_KEY
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
   npx wrangler secret put ENCRYPTION_KEY
   npx wrangler secret put NEXT_PUBLIC_APP_URL
   ```
   *Note:* `NEXT_PUBLIC_*` values are also inlined at build time by Next.js, so export them in your shell or `.env.production.local` before running `npm run deploy` (and never commit `.env.production.local`).

5. **Build & Deploy to Cloudflare Workers:**
   ```bash
   npm run deploy
   ```
   Or preview locally with Workerd first:
   ```bash
   npm run preview
   ```

6. **Promote First Admin:**
   Sign up on `/login`, then run in Supabase SQL Editor:
   ```sql
   update public.profiles set role = 'admin', max_workflows = null where email = 'YOUR_EMAIL@gmail.com';
   ```

## Cloudflare Plan Notes
- Free Workers tier has strict CPU-time limits per request (typically ~10 ms CPU; network I/O wait does not count as CPU time). For heavy traffic or large resumable uploads (>100 MB), the Workers Paid plan is generally recommended.
````

### 9. `supabase/schema.sql` (UPDATED)
*Rebranded `site_name` to `Sparkflow`, lowered default `max_file_size_mb` to `100`, updated module descriptions*

```sql
create extension if not exists "pgcrypto";

-- 1. PROFILES (role + optional per-user workflow limit; NULL = UNLIMITED)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'user' check (role in ('user', 'admin')),
  max_workflows integer, -- NULL means unlimited automations
  created_at timestamptz not null default now()
);

-- 2. GLOBAL SYSTEM SETTINGS (Admin controlled)
create table if not exists public.system_settings (
  id integer primary key default 1 check (id = 1),
  site_name text not null default 'Sparkflow',
  allow_public_signups boolean not null default true,
  max_file_size_mb integer not null default 100,
  default_workflow_limit integer, -- NULL = unlimited
  updated_at timestamptz not null default now()
);

insert into public.system_settings (id) values (1) on conflict (id) do nothing;

-- 3. HELPER FUNCTION: Check Admin without RLS recursion
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- 4. PREVENT USERS FROM SELF-PROMOTING TO ADMIN
create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.max_workflows := old.max_workflows;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_privileges on public.profiles;
create trigger trg_protect_profile_privileges
before update on public.profiles
for each row execute function public.protect_profile_privileges();

-- 5. AUTO-CREATE PROFILE ON SIGNUP (Honors Admin signup toggle)
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_allow boolean;
  v_limit integer;
begin
  select allow_public_signups, default_workflow_limit into v_allow, v_limit
  from public.system_settings where id = 1;

  if coalesce(v_allow, true) = false then
    raise exception 'Public signups are currently disabled by the administrator.';
  end if;

  insert into public.profiles (id, email, full_name, role, max_workflows)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    'user',
    v_limit
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 6. DYNAMIC MODULE DEFINITIONS (Admin Panel controls Add/Edit/Delete/Toggle)
create table if not exists public.module_definitions (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  category text not null check (category in ('trigger', 'downloader', 'action', 'processor')),
  icon text not null default 'Blocks',
  color text not null default '#6366f1',
  endpoint_template text,
  http_method text not null default 'POST' check (http_method in ('POST', 'PUT', 'PATCH', 'GET')),
  config_schema jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  is_system boolean not null default false,
  sort_order integer not null default 100,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. REUSABLE ENCRYPTED CREDENTIALS VAULT
create table if not exists public.credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  provider text not null,
  encrypted_value text not null,
  masked_hint text not null default '••••',
  created_at timestamptz not null default now()
);

-- 8. WORKFLOWS (Unlimited per user by default)
create table if not exists public.workflows (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  webhook_id text unique not null,
  webhook_secret text,
  is_active boolean not null default true,
  is_listening_test boolean not null default false,
  last_test_payload jsonb,
  last_test_received_at timestamptz,
  steps jsonb not null default '[]'::jsonb,
  total_runs bigint not null default 0,
  success_runs bigint not null default 0,
  failed_runs bigint not null default 0,
  total_bytes_transferred bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_workflows_user_created on public.workflows (user_id, created_at desc);
create index if not exists idx_workflows_webhook_id on public.workflows (webhook_id);

-- 9. EXECUTION LOGS (Realtime enabled)
create table if not exists public.execution_logs (
  id uuid primary key default gen_random_uuid(),
  workflow_id uuid references public.workflows(id) on delete set null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  workflow_name text not null,
  status text not null check (status in ('success', 'failed', 'skipped')),
  file_size_bytes bigint not null default 0,
  error_message text,
  fb_video_id text,
  duration_ms integer,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_logs_user_created on public.execution_logs (user_id, created_at desc);
create index if not exists idx_logs_workflow_created on public.execution_logs (workflow_id, created_at desc);

-- 10. ATOMIC STATS INCREMENT RPC (service_role only)
create or replace function public.increment_workflow_stats(
  p_workflow_id uuid,
  p_is_success boolean,
  p_bytes bigint
) returns void
language sql security definer set search_path = public
as $$
  update public.workflows
  set
    total_runs = total_runs + 1,
    success_runs = success_runs + case when p_is_success then 1 else 0 end,
    failed_runs = failed_runs + case when not p_is_success then 1 else 0 end,
    total_bytes_transferred = total_bytes_transferred + case when p_is_success then coalesce(p_bytes, 0) else 0 end,
    updated_at = now()
  where id = p_workflow_id;
$$;

revoke execute on function public.increment_workflow_stats(uuid, boolean, bigint) from anon, authenticated;
grant execute on function public.increment_workflow_stats(uuid, boolean, bigint) to service_role;

-- 11. ENABLE RLS
alter table public.profiles enable row level security;
alter table public.system_settings enable row level security;
alter table public.module_definitions enable row level security;
alter table public.credentials enable row level security;
alter table public.workflows enable row level security;
alter table public.execution_logs enable row level security;

-- Profiles policies
create policy "Users view own profile or admin views all"
  on public.profiles for select using (auth.uid() = id or public.is_admin());
create policy "Users update own profile"
  on public.profiles for update using (auth.uid() = id or public.is_admin());

-- System settings policies
create policy "Authenticated users read settings"
  on public.system_settings for select using (auth.uid() is not null);
create policy "Admins update settings"
  on public.system_settings for update using (public.is_admin());

-- Module definitions policies
create policy "Authenticated users view active modules or admin views all"
  on public.module_definitions for select using (is_active = true or public.is_admin());
create policy "Admins insert modules"
  on public.module_definitions for insert with check (public.is_admin());
create policy "Admins update modules"
  on public.module_definitions for update using (public.is_admin());
create policy "Admins delete modules"
  on public.module_definitions for delete using (public.is_admin());

-- Credentials policies
create policy "Users manage own credentials"
  on public.credentials for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Workflows policies
create policy "Users view own workflows or admin views all"
  on public.workflows for select using (auth.uid() = user_id or public.is_admin());
create policy "Users insert own workflows"
  on public.workflows for insert with check (auth.uid() = user_id);
create policy "Users update own workflows"
  on public.workflows for update using (auth.uid() = user_id);
create policy "Users delete own workflows"
  on public.workflows for delete using (auth.uid() = user_id or public.is_admin());

-- Execution logs policies
create policy "Users view own logs or admin views all"
  on public.execution_logs for select using (auth.uid() = user_id or public.is_admin());

-- 12. SEED DEFAULT 3 CORE MODULES
insert into public.module_definitions
  (slug, name, description, category, icon, color, endpoint_template, http_method, config_schema, is_active, is_system, sort_order)
values
(
  'webhook_trigger',
  'Webhook Trigger',
  'Generates a unique POST endpoint URL to receive JSON payloads and trigger your workflow.',
  'trigger',
  'Webhook',
  '#8b5cf6',
  null,
  'POST',
  '[
    {"key":"webhook_name","label":"Webhook Name","type":"text","required":true,"placeholder":"e.g., Daily Video Automation"}
  ]'::jsonb,
  true, true, 1
),
(
  'http_downloader',
  'HTTP File Downloader',
  'Streams the incoming media URL directly via Cloudflare Workers Web Streams (chunked for large files, zero /tmp writes).',
  'downloader',
  'Download',
  '#0ea5e9',
  null,
  'GET',
  '[
    {"key":"url_field","label":"Video/File URL Field (from Webhook JSON)","type":"variable_mapper","required":true,"placeholder":"video_url or data.file_url"},
    {"key":"content_type","label":"Fallback MIME Type","type":"select","required":false,"options":["video/mp4","video/quicktime","video/webm"]}
  ]'::jsonb,
  true, true, 2
),
(
  'facebook_video_uploader',
  'Facebook Pages Video Uploader',
  'Streams video to Facebook Pages via Graph API v21.0 (direct FormData <= 15 MB, resumable 4 MB chunks > 15 MB).',
  'action',
  'Video',
  '#2563eb',
  'https://graph-video.facebook.com/v21.0/{page_id}/videos',
  'POST',
  '[
    {"key":"page_id","label":"Facebook Page ID","type":"text","required":true,"placeholder":"123456789012345"},
    {"key":"page_access_token","label":"Page Access Token (AES-256-GCM Encrypted)","type":"password_encrypted","required":true,"placeholder":"EAAG..."},
    {"key":"caption","label":"Post Caption / Description","type":"textarea","required":false,"placeholder":"{{title}}\n\n{{description}}"}
  ]'::jsonb,
  true, true, 3
)
on conflict (slug) do nothing;

-- 13. ENABLE SUPABASE REALTIME
alter publication supabase_realtime add table public.execution_logs;
alter publication supabase_realtime add table public.workflows;

-- 14. FIRST ADMIN PROMOTION (Run separately after signing up):
-- update public.profiles set role = 'admin', max_workflows = null where email = 'YOUR_ADMIN_EMAIL@gmail.com';
```

### 10. `src/lib/crypto.ts` (UPDATED)
*Replaced `node:crypto` + `Buffer` with Web Crypto API (`crypto.subtle` AES-256-GCM, async `encrypt`/`decrypt`, same `enc:v1:` format)*

```ts
const PREFIX = 'enc:v1:';
const TAG_BYTES = 16;
export const MASK_TOKEN = '••••••••••••';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function importAesKey(usage: 'encrypt' | 'decrypt'): Promise<CryptoKey> {
  const hex = process.env.ENCRYPTION_KEY;
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error('ENCRYPTION_KEY must be set to a 64-character hex string (32 bytes).');
  }
  const keyBytes = hexToBytes(hex);
  return globalThis.crypto.subtle.importKey(
    'raw',
    keyBytes as BufferSource,
    { name: 'AES-GCM' },
    false,
    [usage]
  );
}

export function isEncrypted(value: string | undefined | null): boolean {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

export async function encrypt(plainText: string): Promise<string> {
  const key = await importAesKey('encrypt');
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encryptedBuf = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, tagLength: TAG_BYTES * 8 },
    key,
    encoder.encode(plainText) as BufferSource
  );
  const full = new Uint8Array(encryptedBuf);
  const ciphertext = full.subarray(0, full.length - TAG_BYTES);
  const authTag = full.subarray(full.length - TAG_BYTES);
  return `${PREFIX}${bytesToBase64(iv)}:${bytesToBase64(authTag)}:${bytesToBase64(ciphertext)}`;
}

export async function decrypt(cipherPayload: string): Promise<string> {
  if (!isEncrypted(cipherPayload)) {
    throw new Error('Attempted to decrypt a value missing the enc:v1: envelope.');
  }
  const parts = cipherPayload.slice(PREFIX.length).split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted payload.');
  }
  const [ivB64, tagB64, dataB64] = parts;
  const iv = base64ToBytes(ivB64);
  const tag = base64ToBytes(tagB64);
  const data = base64ToBytes(dataB64);

  const combined = new Uint8Array(data.length + tag.length);
  combined.set(data, 0);
  combined.set(tag, data.length);

  const key = await importAesKey('decrypt');
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource, tagLength: TAG_BYTES * 8 },
    key,
    combined as BufferSource
  );
  return decoder.decode(plainBuf);
}

export function generateWebhookId(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function safeCompare(a: string, b: string): boolean {
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i++) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0);
  }
  return diff === 0;
}
```

### 11. `src/lib/url-guard.ts` (UPDATED)
*Replaced `node:dns/promises` + `node:net` with pure JS IPv4/IPv6 SSRF guard + Cloudflare DNS-over-HTTPS (`cloudflare-dns.com`)*

```ts
const IPV4_REGEX = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function isPrivateIpv4(ip: string): boolean {
  const m = IPV4_REGEX.exec(ip);
  if (!m) return false;
  const octets = m.slice(1).map(Number);
  if (octets.some((n) => n < 0 || n > 255)) return true;
  const [a, b] = octets;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}

function isPrivateIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (IPV4_REGEX.test(ip)) return isPrivateIpv4(ip);
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice('::ffff:'.length);
    if (IPV4_REGEX.test(mapped)) return isPrivateIpv4(mapped);
  }
  return (
    ip === '::1' ||
    ip === '::' ||
    ip.startsWith('fc') ||
    ip.startsWith('fd') ||
    ip.startsWith('fe80:') ||
    ip.startsWith('ff')
  );
}

async function resolveViaDoH(host: string, type: 'A' | 'AAAA'): Promise<string[]> {
  const dohUrl = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`;
  const res = await fetch(dohUrl, {
    headers: { Accept: 'application/dns-json' },
    signal: AbortSignal.timeout(4_000),
  });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => ({}))) as {
    Answer?: { type?: number; data?: string }[];
  };
  const expectedType = type === 'A' ? 1 : 28;
  return (data.Answer ?? [])
    .filter((ans) => ans.type === expectedType && typeof ans.data === 'string')
    .map((ans) => ans.data!);
}

export async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid URL: ${rawUrl}`);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(`Blocked unsupported URL protocol: ${parsed.protocol}`);
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('Blocked internal hostname.');
  }

  // Literal IP check
  if (IPV4_REGEX.test(host) || host.includes(':')) {
    if (isPrivateIp(host)) {
      throw new Error(`Blocked private/loopback IP target: ${host}`);
    }
    return parsed;
  }

  // Hostname resolution check via Cloudflare DNS-over-HTTPS (works natively on Workers)
  const [ipv4s, ipv6s] = await Promise.all([
    resolveViaDoH(host, 'A').catch(() => [] as string[]),
    resolveViaDoH(host, 'AAAA').catch(() => [] as string[]),
  ]);
  for (const ip of [...ipv4s, ...ipv6s]) {
    if (isPrivateIp(ip)) {
      throw new Error(`Blocked domain resolving to private/loopback IP: ${ip}`);
    }
  }

  return parsed;
}
```

### 12. `src/lib/workflow-secrets.ts` (UPDATED)
*Made `encryptWorkflowSteps` async to await Web Crypto `encrypt()`*

```ts
import { encrypt, isEncrypted, MASK_TOKEN } from './crypto';
import type { ModuleDefinition, WorkflowStep } from './types';

export async function encryptWorkflowSteps(
  steps: WorkflowStep[],
  modules: ModuleDefinition[],
  existingSteps: WorkflowStep[] = []
): Promise<WorkflowStep[]> {
  const moduleMap = new Map(modules.map((m) => [m.slug, m]));
  const existingMap = new Map(existingSteps.map((s) => [s.id, s]));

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

      return {
        id: step.id,
        module_slug: step.module_slug,
        label: step.label || def?.name || step.module_slug,
        config: cleanConfig,
      };
    })
  );
}

export function maskWorkflowSteps(
  steps: WorkflowStep[],
  modules: ModuleDefinition[]
): WorkflowStep[] {
  const moduleMap = new Map(modules.map((m) => [m.slug, m]));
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
    return { ...step, config: maskedConfig };
  });
}
```

### 13. `src/app/api/webhook/[id]/route.ts` (UPDATED)
*Removed `node:fs`/`os.tmpdir()`/`maxDuration`; added Web `ReadableStream` + Meta Graph Video Resumable Upload API (4 MB chunks for >15 MB files)*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { decrypt, isEncrypted, safeCompare } from '@/lib/crypto';
import { getByPath, interpolateTemplate } from '@/lib/template';
import { assertSafeExternalUrl } from '@/lib/url-guard';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

const DIRECT_UPLOAD_THRESHOLD = 15 * 1024 * 1024; // 15 MB
const MAX_BUFFERED_RAM_BYTES = 45 * 1024 * 1024;  // 45 MB safety cap for unknown-length streams on 128 MB Workers
const RESUMABLE_CHUNK_BYTES = 4 * 1024 * 1024;    // 4 MB chunks keep Worker isolate RAM low

async function safeFetchWithRedirects(urlStr: string, maxRedirects = 3): Promise<Response> {
  let current = urlStr;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const safeUrl = await assertSafeExternalUrl(current);
    const res = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(45_000),
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) throw new Error('Redirect response missing Location header.');
      current = new URL(location, safeUrl).toString();
      continue;
    }
    return res;
  }
  throw new Error('Too many redirects while downloading media.');
}

function getFileExtension(contentType: string): string {
  if (contentType.includes('webm')) return '.webm';
  if (contentType.includes('quicktime')) return '.mov';
  return '.mp4';
}

async function readStreamBounded(
  body: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<{ blobParts: Uint8Array[]; sizeBytes: number }> {
  const reader = body.getReader();
  const blobParts: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(
          `Buffered download aborted: exceeded ${(maxBytes / 1048576).toFixed(0)} MB Cloudflare Worker memory cap. Provide a Content-Length header to enable chunked resumable streaming.`
        );
      }
      blobParts.push(value);
    }
    if (total === 0) throw new Error('Downloaded file was empty (0 bytes).');
    return { blobParts, sizeBytes: total };
  } finally {
    reader.releaseLock();
  }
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

async function uploadDirectToFacebook(
  endpoint: string,
  accessToken: string,
  caption: string,
  contentType: string,
  body: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<{ videoId: string | null; sizeBytes: number }> {
  const effectiveCap = Math.min(maxBytes, MAX_BUFFERED_RAM_BYTES);
  const { blobParts, sizeBytes } = await readStreamBounded(body, effectiveCap);
  const blob = new Blob(blobParts as BlobPart[], { type: contentType });
  blobParts.length = 0;

  const form = new FormData();
  form.append('access_token', accessToken);
  if (caption) form.append('description', caption);
  form.append('source', blob, `upload${getFileExtension(contentType)}`);

  const fbRes = await fetch(endpoint, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(120_000),
  });
  const fbJson = (await fbRes.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };
  if (!fbRes.ok || fbJson.error) {
    throw new Error(fbJson.error?.message || `Facebook API error (${fbRes.status} ${fbRes.statusText}).`);
  }
  return { videoId: fbJson.id ?? null, sizeBytes };
}

async function uploadResumableToFacebook(
  endpoint: string,
  accessToken: string,
  caption: string,
  contentType: string,
  body: ReadableStream<Uint8Array>,
  contentLength: number
): Promise<{ videoId: string | null; sizeBytes: number }> {
  // Phase 1: start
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
    throw new Error(
      startJson.error?.message || `Facebook resumable start failed (${startRes.status}).`
    );
  }

  const sessionId = startJson.upload_session_id;
  let currentStart = Number(startJson.start_offset ?? 0);
  let currentEnd = Number(startJson.end_offset ?? contentLength);
  let sentBytes = 0;

  const chunkReader = new StreamChunkReader(body);
  try {
    // Phase 2: transfer chunks sequentially
    while (currentStart < contentLength) {
      const requested = Math.max(0, currentEnd - currentStart);
      if (requested === 0) break;
      const chunkLen = Math.min(requested, RESUMABLE_CHUNK_BYTES);
      const chunk = await chunkReader.readExactUpTo(chunkLen);
      if (chunk.byteLength === 0) {
        throw new Error(`Source stream ended early at ${sentBytes}/${contentLength} bytes.`);
      }

      const transferForm = new FormData();
      transferForm.append('access_token', accessToken);
      transferForm.append('upload_phase', 'transfer');
      transferForm.append('upload_session_id', sessionId);
      transferForm.append('start_offset', String(currentStart));
      transferForm.append(
        'video_file_chunk',
        new Blob([chunk as BlobPart], { type: 'application/octet-stream' }),
        `chunk${getFileExtension(contentType)}`
      );

      const trRes = await fetch(endpoint, {
        method: 'POST',
        body: transferForm,
        signal: AbortSignal.timeout(90_000),
      });
      const trJson = (await trRes.json().catch(() => ({}))) as {
        start_offset?: string;
        end_offset?: string;
        error?: { message?: string };
      };
      if (!trRes.ok || trJson.error) {
        throw new Error(
          trJson.error?.message || `Facebook resumable transfer failed (${trRes.status}).`
        );
      }

      const expectedNext = currentStart + chunk.byteLength;
      const nextStart = Number(trJson.start_offset ?? expectedNext);
      const nextEnd = Number(trJson.end_offset ?? contentLength);
      if (nextStart !== expectedNext) {
        throw new Error(
          `Resumable offset mismatch (expected ${expectedNext}, got ${nextStart}). Retry webhook.`
        );
      }
      sentBytes += chunk.byteLength;
      currentStart = nextStart;
      currentEnd = nextEnd;
    }
  } finally {
    await chunkReader.close();
  }

  // Phase 3: finish
  const finishForm = new FormData();
  finishForm.append('access_token', accessToken);
  finishForm.append('upload_phase', 'finish');
  finishForm.append('upload_session_id', sessionId);
  if (caption) finishForm.append('description', caption);

  const finRes = await fetch(endpoint, {
    method: 'POST',
    body: finishForm,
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

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const startedAt = Date.now();
  const { id: webhookId } = await context.params;
  const admin = createAdminClient();

  const { data: wfData, error: wfErr } = await admin
    .from('workflows')
    .select('*')
    .eq('webhook_id', webhookId)
    .single();

  if (wfErr || !wfData) {
    return NextResponse.json({ ok: false, error: 'Webhook endpoint not found.' }, { status: 404 });
  }

  const workflow = wfData as Workflow & { webhook_secret?: string | null };

  if (workflow.webhook_secret && isEncrypted(workflow.webhook_secret)) {
    const provided = req.headers.get('x-webhook-secret') || '';
    const expected = await decrypt(workflow.webhook_secret);
    if (!safeCompare(provided, expected)) {
      return NextResponse.json({ ok: false, error: 'Invalid x-webhook-secret header.' }, { status: 401 });
    }
  }

  let payload: Record<string, unknown> = {};
  try {
    const text = await req.text();
    payload = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ ok: false, error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  if (workflow.is_listening_test) {
    await admin
      .from('workflows')
      .update({
        last_test_payload: payload,
        last_test_received_at: new Date().toISOString(),
        is_listening_test: false,
      })
      .eq('id', workflow.id);

    return NextResponse.json({
      ok: true,
      mode: 'test_capture',
      message: 'Test payload captured successfully.',
      received_keys: Object.keys(payload),
    });
  }

  if (!workflow.is_active) {
    await admin.from('execution_logs').insert({
      workflow_id: workflow.id,
      user_id: workflow.user_id,
      workflow_name: workflow.name,
      status: 'skipped',
      file_size_bytes: 0,
      error_message: 'Workflow is paused.',
      duration_ms: Date.now() - startedAt,
    });
    return NextResponse.json({ ok: false, skipped: true, reason: 'Workflow is paused.' }, { status: 200 });
  }

  const [{ data: settings }, { data: moduleRows }] = await Promise.all([
    admin.from('system_settings').select('max_file_size_mb').eq('id', 1).single(),
    admin.from('module_definitions').select('*').eq('is_active', true),
  ]);

  const maxBytes = ((settings?.max_file_size_mb as number | undefined) ?? 100) * 1024 * 1024;
  const moduleMap = new Map<string, ModuleDefinition>(
    ((moduleRows ?? []) as ModuleDefinition[]).map((m) => [m.slug, m])
  );

  let pendingDownload: {
    res: Response;
    contentType: string;
    contentLength: number;
  } | null = null;
  let fileSizeBytes = 0;
  let fbVideoId: string | null = null;
  const stepContext: Record<string, unknown> = { ...payload };

  try {
    const steps = (workflow.steps ?? []) as WorkflowStep[];

    for (const step of steps) {
      if (step.module_slug === 'webhook_trigger') continue;

      if (step.module_slug === 'http_downloader') {
        const rawMapping = step.config?.url_field || '';
        const resolvedUrl = rawMapping.includes('{{')
          ? interpolateTemplate(rawMapping, stepContext)
          : String(getByPath(stepContext, rawMapping) ?? '');

        if (!resolvedUrl) {
          throw new Error(`HTTP File Downloader: missing URL for mapped field "${rawMapping}".`);
        }

        const res = await safeFetchWithRedirects(resolvedUrl.trim());
        if (!res.ok || !res.body) {
          await res.body?.cancel().catch(() => {});
          throw new Error(`HTTP download failed (${res.status} ${res.statusText}).`);
        }

        const contentLength = Number(res.headers.get('content-length') || 0);
        if (contentLength > maxBytes) {
          await res.body.cancel().catch(() => {});
          throw new Error(
            `File size (${(contentLength / 1048576).toFixed(1)} MB) exceeds admin limit (${(maxBytes / 1048576).toFixed(0)} MB).`
          );
        }

        const contentType =
          res.headers.get('content-type')?.split(';')[0]?.trim() ||
          step.config?.content_type ||
          'video/mp4';

        // Close any previous unused stream
        if (pendingDownload?.res.body && !pendingDownload.res.bodyUsed) {
          await pendingDownload.res.body.cancel().catch(() => {});
        }
        pendingDownload = { res, contentType, contentLength };
        stepContext._content_type = contentType;
        stepContext._content_length = contentLength;
        continue;
      }

      if (step.module_slug === 'facebook_video_uploader') {
        if (!pendingDownload || !pendingDownload.res.body) {
          throw new Error(
            'No downloaded video stream found. Add an HTTP File Downloader module before Facebook Uploader.'
          );
        }
        const pageId = interpolateTemplate(step.config?.page_id || '', stepContext).trim();
        if (!/^[0-9]+$/.test(pageId)) {
          throw new Error('Facebook Page ID must contain digits only.');
        }
        const encryptedToken = step.config?.page_access_token || '';
        if (!isEncrypted(encryptedToken)) {
          throw new Error('Facebook Page Access Token is missing or not encrypted.');
        }
        const accessToken = await decrypt(encryptedToken);
        const caption = interpolateTemplate(step.config?.caption || '', stepContext);

        const def = moduleMap.get('facebook_video_uploader');
        const endpoint = (
          def?.endpoint_template || 'https://graph-video.facebook.com/v21.0/{page_id}/videos'
        ).replace('{page_id}', encodeURIComponent(pageId));

        const activeDownload = pendingDownload;
        pendingDownload = null;

        const result =
          activeDownload.contentLength > DIRECT_UPLOAD_THRESHOLD
            ? await uploadResumableToFacebook(
                endpoint,
                accessToken,
                caption,
                activeDownload.contentType,
                activeDownload.res.body!,
                activeDownload.contentLength
              )
            : await uploadDirectToFacebook(
                endpoint,
                accessToken,
                caption,
                activeDownload.contentType,
                activeDownload.res.body!,
                maxBytes
              );

        fbVideoId = result.videoId;
        fileSizeBytes = result.sizeBytes;
        stepContext.fb_video_id = fbVideoId;
        stepContext._file_size_bytes = fileSizeBytes;
        continue;
      }

      const customDef = moduleMap.get(step.module_slug);
      if (customDef?.endpoint_template) {
        let targetUrl = customDef.endpoint_template;
        const bodyData: Record<string, string> = {};

        for (const field of customDef.config_schema) {
          const raw = step.config?.[field.key] ?? '';
          const value =
            field.type === 'password_encrypted' && isEncrypted(raw)
              ? await decrypt(raw)
              : interpolateTemplate(raw, stepContext);

          if (targetUrl.includes(`{${field.key}}`)) {
            targetUrl = targetUrl.replaceAll(`{${field.key}}`, encodeURIComponent(value));
          } else {
            bodyData[field.key] = value;
          }
        }

        const safeTarget = await assertSafeExternalUrl(targetUrl);
        const customRes = await fetch(safeTarget.toString(), {
          method: customDef.http_method || 'POST',
          headers: { 'Content-Type': 'application/json' },
          body:
            customDef.http_method === 'GET'
              ? undefined
              : JSON.stringify({ ...bodyData, payload: stepContext }),
          signal: AbortSignal.timeout(30_000),
        });

        const text = await customRes.text();
        if (!customRes.ok) {
          throw new Error(
            `Module "${customDef.name}" failed (${customRes.status}): ${text.slice(0, 200)}`
          );
        }
        try {
          stepContext[customDef.slug] = JSON.parse(text);
        } catch {
          stepContext[customDef.slug] = text.slice(0, 500);
        }
      }
    }

    const durationMs = Date.now() - startedAt;
    await Promise.all([
      admin.from('execution_logs').insert({
        workflow_id: workflow.id,
        user_id: workflow.user_id,
        workflow_name: workflow.name,
        status: 'success',
        file_size_bytes: fileSizeBytes,
        fb_video_id: fbVideoId,
        duration_ms: durationMs,
        metadata: { triggered_keys: Object.keys(payload), runtime: 'cloudflare-workers' },
      }),
      admin.rpc('increment_workflow_stats', {
        p_workflow_id: workflow.id,
        p_is_success: true,
        p_bytes: fileSizeBytes,
      }),
    ]);

    return NextResponse.json({
      ok: true,
      status: 'success',
      bytes_transferred: fileSizeBytes,
      fb_video_id: fbVideoId,
      duration_ms: durationMs,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected execution failure.';
    const durationMs = Date.now() - startedAt;

    await Promise.all([
      admin.from('execution_logs').insert({
        workflow_id: workflow.id,
        user_id: workflow.user_id,
        workflow_name: workflow.name,
        status: 'failed',
        file_size_bytes: fileSizeBytes,
        error_message: message.slice(0, 1000),
        duration_ms: durationMs,
      }),
      admin.rpc('increment_workflow_stats', {
        p_workflow_id: workflow.id,
        p_is_success: false,
        p_bytes: 0,
      }),
    ]);

    return NextResponse.json({ ok: false, status: 'failed', error: message }, { status: 500 });
  } finally {
    if (pendingDownload?.res.body && !pendingDownload.res.bodyUsed) {
      await pendingDownload.res.body.cancel().catch(() => {});
    }
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    runtime: 'cloudflare-workers',
    message: 'Send a POST request with JSON payload to trigger this webhook.',
  });
}
```

### 14. `src/app/api/workflows/route.ts` (UPDATED)
*Added `await` on `encryptWorkflowSteps(...)`*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { generateWebhookId } from '@/lib/crypto';
import { encryptWorkflowSteps, maskWorkflowSteps } from '@/lib/workflow-secrets';
import type { ModuleDefinition, WorkflowStep } from '@/lib/types';

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const search = req.nextUrl.searchParams.get('q')?.trim() || '';
  const status = req.nextUrl.searchParams.get('status') || 'all';
  const page = Math.max(1, Number(req.nextUrl.searchParams.get('page') || 1));
  const limit = Math.min(50, Math.max(1, Number(req.nextUrl.searchParams.get('limit') || 20)));
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  let query = supabase
    .from('workflows')
    .select('*', { count: 'exact' })
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .range(from, to);

  if (search) query = query.ilike('name', `%${search}%`);
  if (status === 'active') query = query.eq('is_active', true);
  if (status === 'paused') query = query.eq('is_active', false);

  const [{ data: workflows, count, error }, { data: modules }] = await Promise.all([
    query,
    supabase.from('module_definitions').select('*'),
  ]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const masked = (workflows ?? []).map((wf) => ({
    ...wf,
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], (modules ?? []) as ModuleDefinition[]),
  }));

  return NextResponse.json({ items: masked, total: count ?? 0, page, limit });
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: profile } = await supabase
    .from('profiles')
    .select('max_workflows')
    .eq('id', user.id)
    .single();

  if (profile?.max_workflows !== null && profile?.max_workflows !== undefined) {
    const { count } = await supabase
      .from('workflows')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id);
    if ((count ?? 0) >= profile.max_workflows) {
      return NextResponse.json(
        { error: `Workflow limit (${profile.max_workflows}) reached. Contact admin.` },
        { status: 403 }
      );
    }
  }

  const body = (await req.json()) as {
    name?: string;
    is_active?: boolean;
    is_listening_test?: boolean;
    steps?: WorkflowStep[];
  };

  if (!body.name?.trim()) {
    return NextResponse.json({ error: 'Workflow name is required.' }, { status: 400 });
  }

  const { data: modules } = await supabase.from('module_definitions').select('*');
  const encryptedSteps = await encryptWorkflowSteps(
    body.steps ?? [],
    (modules ?? []) as ModuleDefinition[]
  );

  const { data, error } = await supabase
    .from('workflows')
    .insert({
      user_id: user.id,
      name: body.name.trim(),
      webhook_id: generateWebhookId(),
      is_active: body.is_active ?? true,
      is_listening_test: body.is_listening_test ?? false,
      steps: encryptedSteps,
    })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json(
    {
      ...data,
      steps: maskWorkflowSteps((data.steps ?? []) as WorkflowStep[], (modules ?? []) as ModuleDefinition[]),
    },
    { status: 201 }
  );
}
```

### 15. `src/app/api/workflows/[id]/route.ts` (UPDATED)
*Added `await` on `encryptWorkflowSteps(...)`*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { encryptWorkflowSteps, maskWorkflowSteps } from '@/lib/workflow-secrets';
import type { ModuleDefinition, WorkflowStep } from '@/lib/types';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const [{ data: wf, error }, { data: modules }] = await Promise.all([
    supabase.from('workflows').select('*').eq('id', id).eq('user_id', user.id).single(),
    supabase.from('module_definitions').select('*'),
  ]);
  if (error || !wf) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  return NextResponse.json({
    ...wf,
    steps: maskWorkflowSteps((wf.steps ?? []) as WorkflowStep[], (modules ?? []) as ModuleDefinition[]),
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data: existing } = await supabase
    .from('workflows')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single();
  if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

  const body = (await req.json()) as {
    name?: string;
    is_active?: boolean;
    is_listening_test?: boolean;
    steps?: WorkflowStep[];
  };

  const { data: modules } = await supabase.from('module_definitions').select('*');
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim();
  if (typeof body.is_active === 'boolean') updates.is_active = body.is_active;
  if (typeof body.is_listening_test === 'boolean') updates.is_listening_test = body.is_listening_test;
  if (Array.isArray(body.steps)) {
    updates.steps = await encryptWorkflowSteps(
      body.steps,
      (modules ?? []) as ModuleDefinition[],
      (existing.steps ?? []) as WorkflowStep[]
    );
  }

  const { data, error } = await supabase
    .from('workflows')
    .update(updates)
    .eq('id', id)
    .eq('user_id', user.id)
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({
    ...data,
    steps: maskWorkflowSteps((data.steps ?? []) as WorkflowStep[], (modules ?? []) as ModuleDefinition[]),
  });
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { error } = await supabase.from('workflows').delete().eq('id', id).eq('user_id', user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
```

### 16. `src/app/api/credentials/route.ts` (UPDATED)
*Added `await` on `encrypt(...)`*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { encrypt } from '@/lib/crypto';

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data } = await supabase
    .from('credentials')
    .select('id, name, provider, masked_hint, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });
  return NextResponse.json(data ?? []);
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { name, provider, secret } = (await req.json()) as {
    name?: string; provider?: string; secret?: string;
  };
  if (!name?.trim() || !provider?.trim() || !secret?.trim()) {
    return NextResponse.json({ error: 'Name, provider, and secret are required.' }, { status: 400 });
  }
  const maskedHint = secret.length > 8 ? `${secret.slice(0, 4)}••••${secret.slice(-4)}` : '••••';
  const encryptedValue = await encrypt(secret.trim());
  const { data, error } = await supabase
    .from('credentials')
    .insert({
      user_id: user.id,
      name: name.trim(),
      provider: provider.trim(),
      encrypted_value: encryptedValue,
      masked_hint: maskedHint,
    })
    .select('id, name, provider, masked_hint, created_at')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await supabase.from('credentials').delete().eq('id', id).eq('user_id', user.id);
  return NextResponse.json({ ok: true });
}
```

### 17. `src/app/layout.tsx` (UPDATED)
*Rebranded title/metadata to `Sparkflow` & Cloudflare Workers*

```tsx
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';

export const metadata = {
  title: 'Sparkflow — Workflow Automation',
  description: 'Secure webhook automation powered by Cloudflare Workers & Supabase.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
```

### 18. `src/app/login/page.tsx` (UPDATED)
*Rebranded UI header to `Sparkflow`*

```tsx
'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Zap } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    const supabase = createClient();

    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError(error.message);
      else {
        router.push('/dashboard');
        router.refresh();
      }
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });
      if (error) setError(error.message);
      else setInfo('Account created! Check your email if verification is enabled, or sign in now.');
    }
    setLoading(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex items-center gap-2 font-bold text-xl">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Zap className="h-5 w-5" />
          </span>
          Sparkflow
        </div>

        <h1 className="text-xl font-semibold">
          {mode === 'login' ? 'Sign in to your workspace' : 'Create your account'}
        </h1>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          {mode === 'signup' && (
            <input
              required
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-lg border px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          )}
          <input
            required
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-lg border px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            required
            type="password"
            minLength={6}
            placeholder="Password (min 6 chars)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-lg border px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {error && <p className="rounded bg-rose-500/10 p-2.5 text-xs text-rose-500">{error}</p>}
          {info && <p className="rounded bg-emerald-500/10 p-2.5 text-xs text-emerald-500">{info}</p>}
          <button
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? 'Please wait…' : mode === 'login' ? 'Sign In' : 'Sign Up'}
          </button>
        </form>

        <button
          onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}
          className="mt-4 w-full text-center text-xs text-indigo-600 hover:underline dark:text-indigo-400"
        >
          {mode === 'login' ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
        </button>
      </div>
    </div>
  );
}
```

### 19. `src/components/AppShell.tsx` (UPDATED)
*Rebranded sidebar & mobile header to `Sparkflow`*

```tsx
'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard,
  Workflow,
  PlusCircle,
  ScrollText,
  KeyRound,
  Blocks,
  Settings,
  ShieldCheck,
  Users,
  SlidersHorizontal,
  Activity,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Zap,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useTheme } from './ThemeProvider';
import type { Profile } from '@/lib/types';

const USER_MENUS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/workflows', label: 'My Automations', icon: Workflow },
  { href: '/workflows/new', label: 'Create Automation', icon: PlusCircle },
  { href: '/logs', label: 'Execution Logs', icon: ScrollText },
  { href: '/credentials', label: 'Credentials Vault', icon: KeyRound },
  { href: '/modules', label: 'Module Catalog', icon: Blocks },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const ADMIN_MENUS = [
  { href: '/admin', label: 'Admin Overview', icon: ShieldCheck },
  { href: '/admin/modules', label: 'Module Manager', icon: Blocks },
  { href: '/admin/users', label: 'Users & Limits', icon: Users },
  { href: '/admin/logs', label: 'Global Logs', icon: Activity },
  { href: '/admin/settings', label: 'System Settings', icon: SlidersHorizontal },
];

export function AppShell({ profile, children }: { profile: Profile; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { dark, toggle } = useTheme();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  const navLinkClass = (href: string) => {
    const active = pathname === href || (href !== '/admin' && href !== '/dashboard' && pathname.startsWith(`${href}/`));
    return `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
      active
        ? 'bg-indigo-600 text-white shadow-sm'
        : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
    }`;
  };

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 transition-transform lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <Link href="/dashboard" className="flex items-center gap-2 font-bold text-base">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Zap className="h-4 w-4" />
            </span>
            <span className="truncate">Sparkflow</span>
          </Link>
          <button className="lg:hidden" onClick={() => setOpen(false)}>
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto p-4">
          <div className="space-y-1">
            <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Workspace
            </p>
            {USER_MENUS.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setOpen(false)} className={navLinkClass(href)}>
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            ))}
          </div>

          {profile.role === 'admin' && (
            <div className="space-y-1 border-t border-slate-200 pt-4 dark:border-slate-800">
              <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-amber-500">
                Admin Control
              </p>
              {ADMIN_MENUS.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} onClick={() => setOpen(false)} className={navLinkClass(href)}>
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))}
            </div>
          )}
        </nav>

        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="mb-3 rounded-lg bg-slate-100 p-3 dark:bg-slate-800/70">
            <p className="truncate text-sm font-medium">{profile.full_name || profile.email}</p>
            <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate">{profile.email}</span>
              <span className={`ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                profile.role === 'admin'
                  ? 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
                  : 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400'
              }`}>
                {profile.role}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggle}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {dark ? 'Light' : 'Dark'}
            </button>
            <button
              onClick={handleLogout}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </aside>

      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800">
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-bold text-sm">Sparkflow</span>
          <button onClick={toggle} className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800">
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>
        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
```

### 20. `src/components/ThemeProvider.tsx` (UPDATED)
*Updated localStorage key to `sf-theme`*

```tsx
'use client';
import { createContext, useContext, useEffect, useState } from 'react';

const ThemeCtx = createContext<{ dark: boolean; toggle: () => void }>({
  dark: true,
  toggle: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [dark, setDark] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem('sf-theme');
    const isDark = saved ? saved === 'dark' : true;
    setDark(isDark);
    document.documentElement.classList.toggle('dark', isDark);
  }, []);

  const toggle = () => {
    setDark((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle('dark', next);
      localStorage.setItem('sf-theme', next ? 'dark' : 'light');
      return next;
    });
  };

  return <ThemeCtx.Provider value={{ dark, toggle }}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);
```

### 21. `src/app/api/admin/settings/route.ts` (UPDATED)
*Rebranded default `site_name` to `Sparkflow` & default `max_file_size_mb` to `100`*

```ts
import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function PATCH(req: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single();
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const { data, error } = await supabase
    .from('system_settings')
    .update({
      site_name: String(body.site_name || 'Sparkflow'),
      allow_public_signups: Boolean(body.allow_public_signups),
      max_file_size_mb: Math.max(5, Math.min(2000, Number(body.max_file_size_mb || 100))),
      default_workflow_limit:
        body.default_workflow_limit === '' || body.default_workflow_limit === null
          ? null
          : Math.max(1, Number(body.default_workflow_limit)),
      updated_at: new Date().toISOString(),
    })
    .eq('id', 1)
    .select()
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
```

### 22. `src/app/(app)/admin/settings/page.tsx` (UPDATED)
*Rebranded to `Sparkflow`, default `100` MB, added Cloudflare Worker RAM/chunking note*

```tsx
'use client';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function AdminSettingsPage() {
  const [siteName, setSiteName] = useState('Sparkflow');
  const [allowSignups, setAllowSignups] = useState(true);
  const [maxFileMb, setMaxFileMb] = useState(100);
  const [defaultLimit, setDefaultLimit] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const supabase = createClient();
    supabase.from('system_settings').select('*').eq('id', 1).single().then(({ data }) => {
      if (!data) return;
      setSiteName(data.site_name);
      setAllowSignups(data.allow_public_signups);
      setMaxFileMb(data.max_file_size_mb);
      setDefaultLimit(data.default_workflow_limit ?? '');
    });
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
      }),
    });
    setMsg(res.ok ? 'System settings updated.' : 'Failed (Admin only).');
  }

  return (
    <form onSubmit={save} className="max-w-xl space-y-4 rounded-xl border bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <h1 className="text-xl font-bold">Global System Settings</h1>
      <div>
        <label className="text-xs font-medium">Platform Name</label>
        <input value={siteName} onChange={(e) => setSiteName(e.target.value)} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
      </div>
      <div>
        <label className="text-xs font-medium">Max Download File Size (MB)</label>
        <input type="number" value={maxFileMb} onChange={(e) => setMaxFileMb(Number(e.target.value))} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
        <p className="mt-1 text-[11px] text-slate-400">
          Direct uploads without Content-Length cap at 45 MB (Worker RAM guard). Known sizes &gt;15 MB stream in 4 MB resumable chunks.
        </p>
      </div>
      <div>
        <label className="text-xs font-medium">Default Workflow Limit (Blank = Unlimited)</label>
        <input type="number" value={defaultLimit} onChange={(e) => setDefaultLimit(e.target.value)} placeholder="Unlimited" className="mt-1 w-full rounded-lg border px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={allowSignups} onChange={(e) => setAllowSignups(e.target.checked)} />
        Allow new user signups
      </label>
      <button className="rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-white">Save Settings</button>
      {msg && <p className="text-xs text-emerald-500">{msg}</p>}
    </form>
  );
}
```
