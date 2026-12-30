import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { encrypt, isEncrypted, MASK_TOKEN } from '@/lib/crypto';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsCount, fsCreateDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { SystemSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

function maskSystem(s: SystemSettings): SystemSettings {
  return {
    ...s,
    gmail_app_password: s.gmail_app_password ? MASK_TOKEN : '',
    email_api_key: s.email_api_key ? MASK_TOKEN : '',
    invite_code: s.invite_code ? s.invite_code : '',
  };
}

async function encryptSecret(incoming: string | undefined, oldVal: string | undefined): Promise<string> {
  if (incoming === undefined) return oldVal && isEncrypted(oldVal) ? oldVal : '';
  const raw = incoming.trim();
  if (!raw) return '';
  if (raw === MASK_TOKEN) return oldVal && isEncrypted(oldVal) ? oldVal : '';
  if (isEncrypted(raw)) return oldVal === raw ? raw : '';
  return encrypt(raw);
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const [settings, userCount] = await Promise.all([getSystemSettings(), fsCount('profiles').catch(() => 0)]);
  return NextResponse.json({ ...maskSystem(settings), current_user_count: userCount });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const existing = await getSystemSettings();
  const body = (await req.json()) as Partial<SystemSettings>;
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

  if ('site_name' in body) updates.site_name = String(body.site_name || 'Sparkflow').trim();
  if ('site_tagline' in body) updates.site_tagline = String(body.site_tagline || '').trim();
  if ('favicon_url' in body) updates.favicon_url = String(body.favicon_url || '').trim();
  if ('logo_url' in body) updates.logo_url = String(body.logo_url || '').trim();
  if ('accent_color' in body) updates.accent_color = String(body.accent_color || 'indigo');
  if ('default_theme' in body) updates.default_theme = body.default_theme === 'light' ? 'light' : 'dark';
  if ('support_email' in body) updates.support_email = String(body.support_email || '').trim();
  if ('footer_text' in body) updates.footer_text = String(body.footer_text || '').trim();
  if ('maintenance_mode' in body) updates.maintenance_mode = Boolean(body.maintenance_mode);
  if ('maintenance_message' in body) updates.maintenance_message = String(body.maintenance_message || '').slice(0, 500);
  if ('default_currency' in body) updates.default_currency = body.default_currency === 'USD' ? 'USD' : 'INR';
  if ('default_timezone' in body) updates.default_timezone = String(body.default_timezone || 'Asia/Kolkata').trim();
  if ('signup_mode' in body && ['open', 'invite_only', 'closed'].includes(String(body.signup_mode))) {
    updates.signup_mode = body.signup_mode;
    updates.allow_public_signups = body.signup_mode !== 'closed';
    updates.invite_code_required = body.signup_mode === 'invite_only';
  }
  if ('global_cron_paused' in body) updates.global_cron_paused = Boolean(body.global_cron_paused);
  if ('active_incident' in body) updates.active_incident = Boolean(body.active_incident);
  if ('active_incident_note' in body) updates.active_incident_note = String(body.active_incident_note || '').slice(0, 300);
  if ('auto_pause_threshold' in body) updates.auto_pause_threshold = Math.max(1, Math.min(20, Number(body.auto_pause_threshold || 3)));
  if ('allow_public_signups' in body) updates.allow_public_signups = Boolean(body.allow_public_signups);
  if ('max_registered_users' in body) {
    const v = body.max_registered_users;
    updates.max_registered_users = v === null || v === undefined || String(v).trim() === '' ? null : Math.max(1, Number(v));
  }
  if ('invite_code_required' in body) updates.invite_code_required = Boolean(body.invite_code_required);
  if ('invite_code' in body) updates.invite_code = String(body.invite_code || '').trim();
  if ('allowed_email_domains' in body) updates.allowed_email_domains = String(body.allowed_email_domains || '').trim();
  if ('max_file_size_mb' in body) updates.max_file_size_mb = Math.max(5, Math.min(2000, Number(body.max_file_size_mb || 100)));
  if ('default_workflow_limit' in body) {
    const v = body.default_workflow_limit;
    updates.default_workflow_limit = v === null || v === undefined || String(v).trim() === '' ? null : Math.max(1, Number(v));
  }
  if ('default_auto_pause_on_failure' in body) updates.default_auto_pause_on_failure = Boolean(body.default_auto_pause_on_failure);
  if ('email_provider' in body) {
    updates.email_provider = ['gmail', 'gmail_relay', 'resend', 'brevo'].includes(String(body.email_provider)) ? body.email_provider : 'none';
  }
  if ('gmail_user' in body) updates.gmail_user = String(body.gmail_user || '').trim();
  if ('gmail_relay_url' in body) updates.gmail_relay_url = String(body.gmail_relay_url || '').trim();
  if ('email_from' in body) updates.email_from = String(body.email_from || '').trim();
  if ('gmail_app_password' in body) updates.gmail_app_password = await encryptSecret(body.gmail_app_password, existing.gmail_app_password);
  if ('email_api_key' in body) updates.email_api_key = await encryptSecret(body.email_api_key, existing.email_api_key);

  const updated = await fsUpdateDoc<SystemSettings>('system_settings/global', updates);

  await fsCreateDoc('admin_audit_logs', {
    timestamp: new Date().toISOString(),
    admin_user: user.email,
    admin_role: 'super_admin',
    action_type: 'settings.updated',
    target_resource: 'system_settings/global',
    before: { maintenance_mode: existing.maintenance_mode, global_cron_paused: existing.global_cron_paused, allow_public_signups: existing.allow_public_signups },
    after: { keys_updated: Object.keys(updates).filter((k) => !k.includes('password') && !k.includes('api_key')) },
    ip_address: req.headers.get('cf-connecting-ip') || 'server',
  }).catch(() => {});

  return NextResponse.json(maskSystem(updated));
}
