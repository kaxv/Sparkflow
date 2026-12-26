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
