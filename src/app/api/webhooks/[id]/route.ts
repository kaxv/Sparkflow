import { adminGet, adminUpdate } from '@/lib/firebase/admin';
import type { Webhook } from '@/lib/types';

export const dynamic = 'force-dynamic';
const MAX_BYTES = 256 * 1024;
const reply = (status: number, message: string) => Response.json({ message }, { status });

function parsePayload(text: string, contentType: string): Record<string, unknown> {
  if (contentType.includes('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(text));
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : { value };
  } catch {
    return { value: text };
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  if (!/^[A-Za-z0-9_-]+$/.test(id)) return reply(404, 'Not found');
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) return reply(413, 'Payload too large');
  try {
    const webhook = await adminGet<Webhook>(`webhooks/${id}`);
    if (!webhook) return reply(404, 'Not found');
    const given = request.headers.get('x-webhook-secret') ?? new URL(request.url).searchParams.get('secret');
    if (webhook.secret && given !== webhook.secret) return reply(401, 'Unauthorized');
    const text = await request.text();
    if (new TextEncoder().encode(text).length > MAX_BYTES) return reply(413, 'Payload too large');
    const time = new Date().toISOString();
    await adminUpdate(`webhooks/${id}`, {
      lastPayload: parsePayload(text, request.headers.get('content-type') ?? ''),
      lastReceivedAt: time, updatedAt: time, listening: false,
    });
    return reply(202, 'Received');
  } catch (error) {
    console.error('Webhook ingestion failed:', error instanceof Error ? error.message : 'unknown');
    return reply(500, 'Could not process webhook');
  }
}
