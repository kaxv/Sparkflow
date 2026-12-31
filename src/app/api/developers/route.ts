import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import {
  fsCreateDoc,
  fsDeleteDoc,
  fsGetDoc,
  fsQuery,
  fsSetDoc,
  fsUpdateDoc,
} from '@/lib/firebase/firestore-rest';
import type { ExecutionLog, Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export interface ApiTokenRow {
  id: string;
  user_id: string;
  label: string;
  token: string; // Stored directly in Firestore (not encrypted)
  scopes: string[];
  expiry: string;
  last_used_at: string | null;
  status: 'Active' | 'Revoked';
  created_at: string;
  updated_at: string;
}

function generateApiToken(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(18));
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `sf_live_${hex}`;
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const oneMinAgoMs = Date.now() - 60_000;
  const [tokens, orgDoc, logs, workflows] = await Promise.all([
    fsQuery<ApiTokenRow>('api_tokens', {
      where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 100,
    }).catch(() => [] as ApiTokenRow[]),
    fsGetDoc<{ webhook_notify_url?: string }>(`org_settings/${user.userId}`).catch(() => null),
    fsQuery<ExecutionLog>('execution_logs', {
      where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
      orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
      limit: 200,
    }).catch(() => [] as ExecutionLog[]),
    fsQuery<Workflow>('workflows', {
      where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
      limit: 200,
    }).catch(() => [] as Workflow[]),
  ]);

  const runsLastMin = logs.filter((l) => {
    const ts = l.created_at ? new Date(l.created_at).getTime() : 0;
    return ts >= oneMinAgoMs;
  }).length;

  const activeScenarios = workflows.filter((w) => w.is_active).length;

  return NextResponse.json({
    tokens,
    webhookNotifyUrl: orgDoc?.webhook_notify_url || '',
    metrics: {
      runsLastMin,
      totalLogsSampled: logs.length,
      activeScenarios,
      totalScenarios: workflows.length,
    },
  });
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    label?: string;
    scopes?: string[];
    expiry?: string;
  };

  const label = String(body.label || '').trim();
  const scopes = Array.isArray(body.scopes)
    ? body.scopes.map((s) => String(s).trim()).filter(Boolean)
    : [];

  if (!label || scopes.length === 0) {
    return NextResponse.json(
      { error: 'Token label and at least one scope are required.' },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const created = await fsCreateDoc<ApiTokenRow>('api_tokens', {
    user_id: user.userId,
    label: label.slice(0, 100),
    token: generateApiToken(),
    scopes,
    expiry: String(body.expiry || 'Never').trim() || 'Never',
    last_used_at: null,
    status: 'Active',
    created_at: now,
    updated_at: now,
  });

  return NextResponse.json(created, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    kind?: 'revoke' | 'webhook_url';
    id?: string;
    webhookNotifyUrl?: string;
  };

  const now = new Date().toISOString();

  if (body.kind === 'webhook_url') {
    const existing =
      (await fsGetDoc<Record<string, unknown>>(`org_settings/${user.userId}`).catch(() => null)) ??
      {};
    await fsSetDoc(`org_settings/${user.userId}`, {
      ...existing,
      owner_id: user.userId,
      webhook_notify_url: String(body.webhookNotifyUrl || '').trim(),
      updated_at: now,
    });
    return NextResponse.json({ ok: true });
  }

  if (!body.id) {
    return NextResponse.json({ error: 'Token id is required.' }, { status: 400 });
  }

  const existing = await fsGetDoc<ApiTokenRow>(`api_tokens/${body.id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Token not found.' }, { status: 404 });
  }

  const updated = await fsUpdateDoc<ApiTokenRow>(`api_tokens/${body.id}`, {
    status: 'Revoked',
    updated_at: now,
  });
  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const existing = await fsGetDoc<ApiTokenRow>(`api_tokens/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Token not found.' }, { status: 404 });
  }

  await fsDeleteDoc(`api_tokens/${id}`);
  return NextResponse.json({ ok: true });
}
