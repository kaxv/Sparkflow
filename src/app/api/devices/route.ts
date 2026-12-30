import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsCreateDoc, fsDeleteDoc, fsGetDoc, fsQuery, fsUpdateDoc } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

export interface DeviceRow {
  id: string;
  user_id: string;
  name: string;
  platform: 'Android' | 'Windows' | 'Linux' | 'macOS';
  status: 'Online' | 'Offline';
  pairing_token: string; // Stored directly as requested
  assigned_scenarios: string[];
  last_heartbeat_at: string | null;
  created_at: string;
  updated_at: string;
}

function generatePairingToken(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `sf_dev_${hex}`;
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rows = await fsQuery<DeviceRow>('devices', {
    where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
    orderBy: [{ field: 'updated_at', direction: 'DESCENDING' }],
    limit: 100,
  }).catch(() => [] as DeviceRow[]);

  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    platform?: DeviceRow['platform'];
    assigned_scenarios?: string[];
  };

  const name = String(body.name || '').trim();
  if (!name) {
    return NextResponse.json({ error: 'Device name is required.' }, { status: 400 });
  }

  const validPlatforms: DeviceRow['platform'][] = ['Android', 'Windows', 'Linux', 'macOS'];
  const platform: DeviceRow['platform'] =
    body.platform && validPlatforms.includes(body.platform) ? body.platform : 'Android';

  const now = new Date().toISOString();
  const created = await fsCreateDoc<DeviceRow>('devices', {
    user_id: user.userId,
    name: name.slice(0, 100),
    platform,
    status: 'Offline',
    pairing_token: generatePairingToken(),
    assigned_scenarios: Array.isArray(body.assigned_scenarios)
      ? body.assigned_scenarios.map((s) => String(s).trim()).filter(Boolean)
      : [],
    last_heartbeat_at: null,
    created_at: now,
    updated_at: now,
  });

  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    name?: string;
    platform?: DeviceRow['platform'];
    assigned_scenarios?: string[];
    action?: 'ping' | 'rotate_token';
  };

  if (!body.id) {
    return NextResponse.json({ error: 'Device id is required.' }, { status: 400 });
  }

  const existing = await fsGetDoc<DeviceRow>(`devices/${body.id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Device not found.' }, { status: 404 });
  }

  const now = new Date().toISOString();
  const updates: Record<string, unknown> = { updated_at: now };

  if (body.action === 'ping') {
    updates.status = 'Online';
    updates.last_heartbeat_at = now;
  } else if (body.action === 'rotate_token') {
    updates.pairing_token = generatePairingToken();
  }

  if (typeof body.name === 'string' && body.name.trim()) {
    updates.name = body.name.trim().slice(0, 100);
  }
  if (body.platform && ['Android', 'Windows', 'Linux', 'macOS'].includes(body.platform)) {
    updates.platform = body.platform;
  }
  if (Array.isArray(body.assigned_scenarios)) {
    updates.assigned_scenarios = body.assigned_scenarios.map((s) => String(s).trim()).filter(Boolean);
  }

  const updated = await fsUpdateDoc<DeviceRow>(`devices/${body.id}`, updates);
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const existing = await fsGetDoc<DeviceRow>(`devices/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Device not found.' }, { status: 404 });
  }

  await fsDeleteDoc(`devices/${id}`);
  return NextResponse.json({ ok: true });
}
