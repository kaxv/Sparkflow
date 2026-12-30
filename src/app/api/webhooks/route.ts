import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { generateWebhookId } from '@/lib/crypto';
import { fsCreateDoc, fsQuery } from '@/lib/firebase/firestore-rest';
import type { ManagedWebhook } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const hooks = await fsQuery<ManagedWebhook>('webhooks', {
    where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 200,
  }).catch(() => [] as ManagedWebhook[]);

  return NextResponse.json(hooks);
}

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    name?: string;
    kind?: 'webhook' | 'mailhook';
    webhook_type?: string;
    linked_workflow_id?: string | null;
    linked_workflow_name?: string | null;
    ip_allowlist?: string;
    json_passthrough?: boolean;
    auth_header_name?: string;
    auth_header_value?: string;
    is_detecting?: boolean;
  };

  if (!body.name?.trim()) {
    return NextResponse.json({ error: 'Webhook name is required.' }, { status: 400 });
  }

  const now = new Date().toISOString();
  const created = await fsCreateDoc<ManagedWebhook>('webhooks', {
    user_id: user.userId,
    name: body.name.trim().slice(0, 100),
    kind: body.kind === 'mailhook' ? 'mailhook' : 'webhook',
    webhook_type: body.webhook_type || 'custom_json',
    endpoint_token: generateWebhookId(),
    linked_workflow_id: body.linked_workflow_id ?? null,
    linked_workflow_name: body.linked_workflow_name ?? null,
    is_detecting: Boolean(body.is_detecting),
    ip_allowlist: (body.ip_allowlist || '').trim(),
    json_passthrough: Boolean(body.json_passthrough),
    auth_header_name: (body.auth_header_name || '').trim(),
    auth_header_value: (body.auth_header_value || '').trim(),
    last_payload: null,
    last_received_at: null,
    saved_payload: null,
    saved_at: null,
    saved_pinned: false,
    queue: [],
    captured_count: 0,
    created_at: now,
    updated_at: now,
  });

  return NextResponse.json(created, { status: 201 });
}
