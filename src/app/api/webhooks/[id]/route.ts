import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsDeleteDoc, fsGetDoc, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { ManagedWebhook } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const hook = await fsGetDoc<ManagedWebhook>(`webhooks/${id}`);
  if (!hook || hook.user_id !== user.userId) {
    return NextResponse.json({ error: 'Webhook not found' }, { status: 404 });
  }
  return NextResponse.json(hook);
}

export async function PATCH(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await fsGetDoc<ManagedWebhook>(`webhooks/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Webhook not found' }, { status: 404 });
  }

  const body = (await req.json().catch(() => ({}))) as Partial<ManagedWebhook> & {
    save_current_payload?: boolean;
    clear_queue?: boolean;
    clear_saved_payload?: boolean;
  };

  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { updated_at: now };

  if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim().slice(0, 100);
  if (typeof body.webhook_type === 'string') patch.webhook_type = body.webhook_type;
  if (typeof body.is_detecting === 'boolean') patch.is_detecting = body.is_detecting;
  if (typeof body.ip_allowlist === 'string') patch.ip_allowlist = body.ip_allowlist.trim();
  if (typeof body.json_passthrough === 'boolean') patch.json_passthrough = body.json_passthrough;
  if (typeof body.auth_header_name === 'string') patch.auth_header_name = body.auth_header_name.trim();
  if (typeof body.auth_header_value === 'string') patch.auth_header_value = body.auth_header_value.trim();
  if ('linked_workflow_id' in body) patch.linked_workflow_id = body.linked_workflow_id ?? null;
  if ('linked_workflow_name' in body) patch.linked_workflow_name = body.linked_workflow_name ?? null;
  if (typeof body.saved_pinned === 'boolean') patch.saved_pinned = body.saved_pinned;

  if (body.save_current_payload) {
    const candidate = body.saved_payload ?? existing.last_payload;
    if (candidate) {
      patch.saved_payload = candidate;
      patch.saved_at = now;
      patch.saved_pinned = true;
    }
  } else if (body.saved_payload !== undefined) {
    patch.saved_payload = body.saved_payload;
    patch.saved_at = body.saved_payload ? now : null;
  }

  if (body.clear_saved_payload) {
    patch.saved_payload = null;
    patch.saved_at = null;
    patch.saved_pinned = false;
  }

  if (body.clear_queue) {
    patch.queue = [];
    patch.last_payload = null;
    patch.last_received_at = null;
    patch.captured_count = 0;
  }

  const updated = await fsUpdateDoc<ManagedWebhook>(`webhooks/${id}`, patch);
  return NextResponse.json(updated);
}

export async function DELETE(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const existing = await fsGetDoc<ManagedWebhook>(`webhooks/${id}`);
  if (!existing || existing.user_id !== user.userId) {
    return NextResponse.json({ error: 'Webhook not found' }, { status: 404 });
  }
  await fsDeleteDoc(`webhooks/${id}`);
  return NextResponse.json({ ok: true });
}
