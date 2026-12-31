import { NextResponse, type NextRequest } from 'next/server';
import {
  asRecord,
  deleteAdminDoc,
  listRealDocs,
  makeId,
  requireAdminApi,
  sortByDateDesc,
  writeAdminDoc,
  writeAuditEntry,
} from '@/lib/admin-firestore';
import { maskKeyValue } from '@/lib/admin-mask';

export const dynamic = 'force-dynamic';

const COLLECTION = 'admin_oauth_providers';

function sanitizeOAuthResponse(doc: Record<string, unknown>) {
  const secretRaw = String(doc.client_secret_enc || doc.clientSecret || '');
  const webhookRaw = String(doc.webhook_secret_enc || doc.webhookSigningSecret || '');
  const rest: Record<string, unknown> = { ...doc };
  delete rest.client_secret_enc;
  delete rest.webhook_secret_enc;
  delete rest.clientSecret;
  delete rest.webhookSigningSecret;
  return {
    ...rest,
    clientSecretMasked: doc.clientSecretMasked || (secretRaw ? maskKeyValue(secretRaw) : ''),
    webhookSigningSecretMasked: doc.webhookSigningSecretMasked || (webhookRaw ? maskKeyValue(webhookRaw) : ''),
    hasClientSecret: Boolean(secretRaw || doc.clientSecretMasked),
    hasWebhookSecret: Boolean(webhookRaw || doc.webhookSigningSecretMasked),
  };
}

export async function GET() {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { docs, collectionStatus } = await listRealDocs(COLLECTION, { limit: 200, autoInit: true });
  return NextResponse.json({
    items: sortByDateDesc(docs).map(sanitizeOAuthResponse),
    collectionStatus,
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  if (!String(body.provider || '').trim()) return NextResponse.json({ error: 'provider is required' }, { status: 400 });

  const id = makeId('oauth');
  const rawSecret = String(body.clientSecret || '').trim();
  const rawWebhook = String(body.webhookSigningSecret || '').trim();

  const payload: Record<string, unknown> = {
    provider: String(body.provider).trim(),
    clientId: String(body.clientId || '').trim(),
    redirectUri: String(body.redirectUri || '').trim(),
    scopes: Array.isArray(body.scopes)
      ? body.scopes
      : String(body.scopes || '').split(',').map((s) => s.trim()).filter(Boolean),
    status: String(body.status || 'Connected'),
    expiresAt: String(body.expiresAt || ''),
    clientSecretMasked: rawSecret ? maskKeyValue(rawSecret) : '',
    webhookSigningSecretMasked: rawWebhook ? maskKeyValue(rawWebhook) : '',
    lastTested: String(body.lastTested || ''),
  };
  if (rawSecret) {
    try {
      const cryptoMod = await import('@/lib/crypto');
      payload.client_secret_enc = await (cryptoMod as unknown as { encrypt: (s: string) => Promise<string> | string }).encrypt(rawSecret);
    } catch {
      payload.client_secret_enc = rawSecret;
    }
  }
  if (rawWebhook) {
    try {
      const cryptoMod = await import('@/lib/crypto');
      payload.webhook_secret_enc = await (cryptoMod as unknown as { encrypt: (s: string) => Promise<string> | string }).encrypt(rawWebhook);
    } catch {
      payload.webhook_secret_enc = rawWebhook;
    }
  }

  const created = await writeAdminDoc(COLLECTION, id, payload, { mergeExisting: false });
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'oauth.created', `${COLLECTION}/${id}`, null, sanitizeOAuthResponse(created));
  return NextResponse.json({ ok: true, item: sanitizeOAuthResponse(created) });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const body = asRecord(await req.json().catch(() => ({})));
  const id = String(body.id || '').trim();
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

  const patch: Record<string, unknown> = {};
  if (body.provider !== undefined) patch.provider = String(body.provider).trim();
  if (body.clientId !== undefined) patch.clientId = String(body.clientId).trim();
  if (body.redirectUri !== undefined) patch.redirectUri = String(body.redirectUri).trim();
  if (body.status !== undefined) patch.status = String(body.status);
  if (body.expiresAt !== undefined) patch.expiresAt = String(body.expiresAt);
  if (body.scopes !== undefined) {
    patch.scopes = Array.isArray(body.scopes)
      ? body.scopes
      : String(body.scopes).split(',').map((s) => s.trim()).filter(Boolean);
  }
  const rawSecret = String(body.clientSecret || '').trim();
  if (rawSecret && !rawSecret.includes('••••')) {
    patch.clientSecretMasked = maskKeyValue(rawSecret);
    try {
      const cryptoMod = await import('@/lib/crypto');
      patch.client_secret_enc = await (cryptoMod as unknown as { encrypt: (s: string) => Promise<string> | string }).encrypt(rawSecret);
    } catch {
      patch.client_secret_enc = rawSecret;
    }
  }
  const rawWebhook = String(body.webhookSigningSecret || '').trim();
  if (rawWebhook && !rawWebhook.includes('••••')) {
    patch.webhookSigningSecretMasked = maskKeyValue(rawWebhook);
    try {
      const cryptoMod = await import('@/lib/crypto');
      patch.webhook_secret_enc = await (cryptoMod as unknown as { encrypt: (s: string) => Promise<string> | string }).encrypt(rawWebhook);
    } catch {
      patch.webhook_secret_enc = rawWebhook;
    }
  }

  const updated = await writeAdminDoc(COLLECTION, id, patch, { mergeExisting: true });
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'oauth.updated', `${COLLECTION}/${id}`, null, sanitizeOAuthResponse(updated));
  return NextResponse.json({ ok: true, item: sanitizeOAuthResponse(updated) });
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const body = asRecord(await req.json().catch(() => ({})));
  const id = (url.searchParams.get('id') || String(body.id || '')).trim();
  if (!id) return NextResponse.json({ error: 'id is required' }, { status: 400 });

  await deleteAdminDoc(COLLECTION, id);
  const actor = asRecord(auth.user.profile);
  await writeAuditEntry(String(actor.email || ''), auth.user.userId, 'oauth.deleted', `${COLLECTION}/${id}`, { id }, null);
  return NextResponse.json({ ok: true, id });
}
