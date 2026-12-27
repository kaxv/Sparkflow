import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { SystemSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const settings = await getSystemSettings();
  return NextResponse.json(settings);
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  if (user.profile.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const body = await req.json();
  const updated = await fsUpdateDoc<SystemSettings>('system_settings/global', {
    site_name: String(body.site_name || 'Sparkflow'),
    allow_public_signups: Boolean(body.allow_public_signups),
    max_file_size_mb: Math.max(5, Math.min(2000, Number(body.max_file_size_mb || 100))),
    default_workflow_limit:
      body.default_workflow_limit === '' || body.default_workflow_limit === null
        ? null
        : Math.max(1, Number(body.default_workflow_limit)),
    updated_at: new Date().toISOString(),
  });
  return NextResponse.json(updated);
}
