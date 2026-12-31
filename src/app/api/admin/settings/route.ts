import { NextResponse, type NextRequest } from 'next/server';
import {
  DEFAULT_SYSTEM_SETTINGS,
  asRecord,
  readConfigDoc,
  requireAdminApi,
  sanitizeForFirestore,
  writeAuditEntry,
} from '@/lib/admin-firestore';
import { maskKeyValue, maskSensitiveData } from '@/lib/admin-mask';
import { fsSetDoc } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

function buildSafeSettingsResponse(doc: Record<string, unknown>) {
  const emailKey = String(doc.email_api_key || '');
  const rzpSecret = String(doc.razorpay_key_secret || '');
  const rzpWebhook = String(doc.razorpay_webhook_secret || '');
  const safe: Record<string, unknown> = { ...doc };
  delete safe.email_api_key;
  delete safe.razorpay_key_secret;
  delete safe.razorpay_webhook_secret;

  return {
    ...safe,
    has_email_api_key: Boolean(emailKey),
    email_api_key_masked: emailKey ? maskKeyValue(emailKey) : '',
    has_razorpay_secret: Boolean(rzpSecret),
    razorpay_key_secret_masked: rzpSecret ? maskKeyValue(rzpSecret) : '',
    has_razorpay_webhook_secret: Boolean(rzpWebhook),
    razorpay_webhook_secret_masked: rzpWebhook ? maskKeyValue(rzpWebhook) : '',
  };
}

async function maybeEncrypt(raw: string): Promise<string> {
  try {
    const cryptoMod = await import('@/lib/crypto');
    return await (cryptoMod as unknown as { encrypt: (s: string) => Promise<string> | string }).encrypt(raw);
  } catch {
    return raw;
  }
}

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const settings = await readConfigDoc('system_settings', 'global', DEFAULT_SYSTEM_SETTINGS);
  return NextResponse.json({ settings: buildSafeSettingsResponse(settings) });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  const existing = await readConfigDoc('system_settings', 'global', DEFAULT_SYSTEM_SETTINGS);

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  const plainKeys = [
    'site_name', 'site_tagline', 'logo_url', 'favicon_url', 'support_email',
    'allow_public_signups', 'max_file_size_mb', 'default_workflow_limit',
    'maintenance_mode', 'maintenance_message', 'global_cron_paused',
    'active_incident', 'active_incident_note', 'email_provider', 'email_from',
    'razorpay_enabled', 'razorpay_key_id', 'registration_cap',
  ];
  for (const key of plainKeys) {
    if (body[key] !== undefined) patch[key] = body[key];
  }

  for (const secretKey of ['email_api_key', 'razorpay_key_secret', 'razorpay_webhook_secret']) {
    if (typeof body[secretKey] === 'string') {
      const trimmed = body[secretKey].trim();
      if (trimmed && !trimmed.includes('••••')) {
        patch[secretKey] = await maybeEncrypt(trimmed);
      }
    }
    if (body[`clear_${secretKey}`] === true) {
      patch[secretKey] = '';
    }
  }

  const updated = sanitizeForFirestore({ ...existing, ...patch, id: 'global' }) as Record<string, unknown>;
  await fsSetDoc('system_settings/global', updated);
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(
    String(actor.email || ''),
    auth.user.userId,
    'settings.updated',
    'system_settings/global',
    null,
    maskSensitiveData(patch)
  );
  return NextResponse.json({ ok: true, settings: buildSafeSettingsResponse(updated) });
}
