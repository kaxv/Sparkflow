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
