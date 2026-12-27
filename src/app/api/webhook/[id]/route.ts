import { NextResponse, type NextRequest } from 'next/server';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import {
  fsCreateDoc,
  fsIncrementWorkflowStats,
  fsQuery,
  fsSetDoc,
  fsUpdateDoc,
} from '@/lib/firebase/firestore-rest';
import { decrypt, isEncrypted, safeCompare } from '@/lib/crypto';
import { getByPath, interpolateTemplate } from '@/lib/template';
import { assertSafeExternalUrl } from '@/lib/url-guard';
import type { ModuleDefinition, Workflow, WorkflowStep } from '@/lib/types';

export const dynamic = 'force-dynamic';

const DIRECT_UPLOAD_THRESHOLD = 15 * 1024 * 1024; // 15 MB
const MAX_BUFFERED_RAM_BYTES = 45 * 1024 * 1024;  // 45 MB safety cap for unknown-length streams on 128 MB Workers
const RESUMABLE_CHUNK_BYTES = 4 * 1024 * 1024;    // 4 MB chunks keep Worker isolate RAM low

async function safeFetchWithRedirects(urlStr: string, maxRedirects = 3): Promise<Response> {
  let current = urlStr;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const safeUrl = await assertSafeExternalUrl(current);
    const res = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(45_000),
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) throw new Error('Redirect response missing Location header.');
      current = new URL(location, safeUrl).toString();
      continue;
    }
    return res;
  }
  throw new Error('Too many redirects while downloading media.');
}

function getFileExtension(contentType: string): string {
  if (contentType.includes('webm')) return '.webm';
  if (contentType.includes('quicktime')) return '.mov';
  return '.mp4';
}

async function readStreamBounded(
  body: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<{ blobParts: Uint8Array[]; sizeBytes: number }> {
  const reader = body.getReader();
  const blobParts: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(
          `Buffered download aborted: exceeded ${(maxBytes / 1048576).toFixed(0)} MB Cloudflare Worker memory cap. Provide a Content-Length header to enable chunked resumable streaming.`
        );
      }
      blobParts.push(value);
    }
    if (total === 0) throw new Error('Downloaded file was empty (0 bytes).');
    return { blobParts, sizeBytes: total };
  } finally {
    reader.releaseLock();
  }
}

class StreamChunkReader {
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private leftover: Uint8Array = new Uint8Array(0);
  private done = false;

  constructor(body: ReadableStream<Uint8Array>) {
    this.reader = body.getReader();
  }

  async readExactUpTo(targetBytes: number): Promise<Uint8Array> {
    const pieces: Uint8Array[] = [];
    let collected = 0;

    if (this.leftover.byteLength > 0) {
      const take = Math.min(targetBytes, this.leftover.byteLength);
      pieces.push(this.leftover.subarray(0, take));
      this.leftover = this.leftover.subarray(take);
      collected += take;
    }

    while (collected < targetBytes && !this.done) {
      const { done, value } = await this.reader.read();
      if (done) {
        this.done = true;
        break;
      }
      if (!value || value.byteLength === 0) continue;
      const needed = targetBytes - collected;
      if (value.byteLength <= needed) {
        pieces.push(value);
        collected += value.byteLength;
      } else {
        pieces.push(value.subarray(0, needed));
        this.leftover = value.subarray(needed);
        collected += needed;
      }
    }

    if (pieces.length === 1) return pieces[0];
    const merged = new Uint8Array(collected);
    let offset = 0;
    for (const p of pieces) {
      merged.set(p, offset);
      offset += p.byteLength;
    }
    return merged;
  }

  async close(): Promise<void> {
    try {
      if (!this.done) await this.reader.cancel().catch(() => {});
    } finally {
      this.reader.releaseLock();
    }
  }
}

async function uploadDirectToFacebook(
  endpoint: string,
  accessToken: string,
  caption: string,
  contentType: string,
  body: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<{ videoId: string | null; sizeBytes: number }> {
  const effectiveCap = Math.min(maxBytes, MAX_BUFFERED_RAM_BYTES);
  const { blobParts, sizeBytes } = await readStreamBounded(body, effectiveCap);
  const blob = new Blob(blobParts as BlobPart[], { type: contentType });
  blobParts.length = 0;

  const form = new FormData();
  form.append('access_token', accessToken);
  if (caption) form.append('description', caption);
  form.append('source', blob, `upload${getFileExtension(contentType)}`);

  const fbRes = await fetch(endpoint, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(120_000),
  });
  const fbJson = (await fbRes.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };
  if (!fbRes.ok || fbJson.error) {
    throw new Error(fbJson.error?.message || `Facebook API error (${fbRes.status} ${fbRes.statusText}).`);
  }
  return { videoId: fbJson.id ?? null, sizeBytes };
}

async function uploadResumableToFacebook(
  endpoint: string,
  accessToken: string,
  caption: string,
  contentType: string,
  body: ReadableStream<Uint8Array>,
  contentLength: number
): Promise<{ videoId: string | null; sizeBytes: number }> {
  const startForm = new FormData();
  startForm.append('access_token', accessToken);
  startForm.append('upload_phase', 'start');
  startForm.append('file_size', String(contentLength));

  const startRes = await fetch(endpoint, {
    method: 'POST',
    body: startForm,
    signal: AbortSignal.timeout(30_000),
  });
  const startJson = (await startRes.json().catch(() => ({}))) as {
    upload_session_id?: string;
    video_id?: string;
    start_offset?: string;
    end_offset?: string;
    error?: { message?: string };
  };
  if (!startRes.ok || startJson.error || !startJson.upload_session_id) {
    throw new Error(
      startJson.error?.message || `Facebook resumable start failed (${startRes.status}).`
    );
  }

  const sessionId = startJson.upload_session_id;
  let currentStart = Number(startJson.start_offset ?? 0);
  let currentEnd = Number(startJson.end_offset ?? contentLength);
  let sentBytes = 0;

  const chunkReader = new StreamChunkReader(body);
  try {
    while (currentStart < contentLength) {
      const requested = Math.max(0, currentEnd - currentStart);
      if (requested === 0) break;
      const chunkLen = Math.min(requested, RESUMABLE_CHUNK_BYTES);
      const chunk = await chunkReader.readExactUpTo(chunkLen);
      if (chunk.byteLength === 0) {
        throw new Error(`Source stream ended early at ${sentBytes}/${contentLength} bytes.`);
      }

      const transferForm = new FormData();
      transferForm.append('access_token', accessToken);
      transferForm.append('upload_phase', 'transfer');
      transferForm.append('upload_session_id', sessionId);
      transferForm.append('start_offset', String(currentStart));
      transferForm.append(
        'video_file_chunk',
        new Blob([chunk as BlobPart], { type: 'application/octet-stream' }),
        `chunk${getFileExtension(contentType)}`
      );

      const trRes = await fetch(endpoint, {
        method: 'POST',
        body: transferForm,
        signal: AbortSignal.timeout(90_000),
      });
      const trJson = (await trRes.json().catch(() => ({}))) as {
        start_offset?: string;
        end_offset?: string;
        error?: { message?: string };
      };
      if (!trRes.ok || trJson.error) {
        throw new Error(
          trJson.error?.message || `Facebook resumable transfer failed (${trRes.status}).`
        );
      }

      const expectedNext = currentStart + chunk.byteLength;
      const nextStart = Number(trJson.start_offset ?? expectedNext);
      const nextEnd = Number(trJson.end_offset ?? contentLength);
      if (nextStart !== expectedNext) {
        throw new Error(
          `Resumable offset mismatch (expected ${expectedNext}, got ${nextStart}). Retry webhook.`
        );
      }
      sentBytes += chunk.byteLength;
      currentStart = nextStart;
      currentEnd = nextEnd;
    }
  } finally {
    await chunkReader.close();
  }

  const finishForm = new FormData();
  finishForm.append('access_token', accessToken);
  finishForm.append('upload_phase', 'finish');
  finishForm.append('upload_session_id', sessionId);
  if (caption) finishForm.append('description', caption);

  const finRes = await fetch(endpoint, {
    method: 'POST',
    body: finishForm,
    signal: AbortSignal.timeout(45_000),
  });
  const finJson = (await finRes.json().catch(() => ({}))) as {
    success?: boolean;
    error?: { message?: string };
  };
  if (!finRes.ok || finJson.error || finJson.success === false) {
    throw new Error(finJson.error?.message || `Facebook resumable finish failed (${finRes.status}).`);
  }

  return { videoId: startJson.video_id ?? null, sizeBytes: sentBytes };
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const startedAt = Date.now();
  const { id: webhookId } = await context.params;

  const matches = await fsQuery<Workflow>('workflows', {
    where: [{ field: 'webhook_id', op: 'EQUAL', value: webhookId }],
    limit: 1,
  });

  if (matches.length === 0) {
    return NextResponse.json({ ok: false, error: 'Webhook endpoint not found.' }, { status: 404 });
  }

  const workflow = matches[0];

  if (workflow.webhook_secret && isEncrypted(workflow.webhook_secret)) {
    const provided = req.headers.get('x-webhook-secret') || '';
    const expected = await decrypt(workflow.webhook_secret);
    if (!safeCompare(provided, expected)) {
      return NextResponse.json({ ok: false, error: 'Invalid x-webhook-secret header.' }, { status: 401 });
    }
  }

  let payload: Record<string, unknown> = {};
  try {
    const text = await req.text();
    payload = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return NextResponse.json({ ok: false, error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  if (workflow.is_listening_test) {
    const now = new Date().toISOString();
    await Promise.all([
      fsUpdateDoc(`workflows/${workflow.id}`, {
        last_test_payload: payload,
        last_test_received_at: now,
        is_listening_test: false,
        updated_at: now,
      }),
      fsSetDoc(`workflow_test_listeners/${workflow.id}`, {
        user_id: workflow.user_id,
        last_test_payload: payload,
        last_test_received_at: now,
        is_listening_test: false,
      }),
    ]);

    return NextResponse.json({
      ok: true,
      mode: 'test_capture',
      message: 'Test payload captured successfully.',
      received_keys: Object.keys(payload),
    });
  }

  if (!workflow.is_active) {
    await fsCreateDoc('execution_logs', {
      workflow_id: workflow.id,
      user_id: workflow.user_id,
      workflow_name: workflow.name,
      status: 'skipped',
      file_size_bytes: 0,
      error_message: 'Workflow is paused.',
      fb_video_id: null,
      duration_ms: Date.now() - startedAt,
      metadata: {},
      created_at: new Date().toISOString(),
    });
    return NextResponse.json({ ok: false, skipped: true, reason: 'Workflow is paused.' }, { status: 200 });
  }

  const [settings, moduleRows] = await Promise.all([
    getSystemSettings(),
    fsQuery<ModuleDefinition>('module_definitions', {
      where: [{ field: 'is_active', op: 'EQUAL', value: true }],
    }),
  ]);

  const maxBytes = (settings.max_file_size_mb ?? 100) * 1024 * 1024;
  const moduleMap = new Map<string, ModuleDefinition>(moduleRows.map((m) => [m.slug, m]));

  let pendingDownload: {
    res: Response;
    contentType: string;
    contentLength: number;
  } | null = null;
  let fileSizeBytes = 0;
  let fbVideoId: string | null = null;
  const stepContext: Record<string, unknown> = { ...payload };

  try {
    const steps = (workflow.steps ?? []) as WorkflowStep[];

    for (const step of steps) {
      if (step.module_slug === 'webhook_trigger') continue;

      if (step.module_slug === 'http_downloader') {
        const rawMapping = step.config?.url_field || '';
        const resolvedUrl = rawMapping.includes('{{')
          ? interpolateTemplate(rawMapping, stepContext)
          : String(getByPath(stepContext, rawMapping) ?? '');

        if (!resolvedUrl) {
          throw new Error(`HTTP File Downloader: missing URL for mapped field "${rawMapping}".`);
        }

        const res = await safeFetchWithRedirects(resolvedUrl.trim());
        if (!res.ok || !res.body) {
          await res.body?.cancel().catch(() => {});
          throw new Error(`HTTP download failed (${res.status} ${res.statusText}).`);
        }

        const contentLength = Number(res.headers.get('content-length') || 0);
        if (contentLength > maxBytes) {
          await res.body.cancel().catch(() => {});
          throw new Error(
            `File size (${(contentLength / 1048576).toFixed(1)} MB) exceeds admin limit (${(maxBytes / 1048576).toFixed(0)} MB).`
          );
        }

        const contentType =
          res.headers.get('content-type')?.split(';')[0]?.trim() ||
          step.config?.content_type ||
          'video/mp4';

        if (pendingDownload?.res.body && !pendingDownload.res.bodyUsed) {
          await pendingDownload.res.body.cancel().catch(() => {});
        }
        pendingDownload = { res, contentType, contentLength };
        stepContext._content_type = contentType;
        stepContext._content_length = contentLength;
        continue;
      }

      if (step.module_slug === 'facebook_video_uploader') {
        if (!pendingDownload || !pendingDownload.res.body) {
          throw new Error(
            'No downloaded video stream found. Add an HTTP File Downloader module before Facebook Uploader.'
          );
        }
        const pageId = interpolateTemplate(step.config?.page_id || '', stepContext).trim();
        if (!/^[0-9]+$/.test(pageId)) {
          throw new Error('Facebook Page ID must contain digits only.');
        }
        const encryptedToken = step.config?.page_access_token || '';
        if (!isEncrypted(encryptedToken)) {
          throw new Error('Facebook Page Access Token is missing or not encrypted.');
        }
        const accessToken = await decrypt(encryptedToken);
        const caption = interpolateTemplate(step.config?.caption || '', stepContext);

        const def = moduleMap.get('facebook_video_uploader');
        const endpoint = (
          def?.endpoint_template || 'https://graph-video.facebook.com/v21.0/{page_id}/videos'
        ).replace('{page_id}', encodeURIComponent(pageId));

        const activeDownload = pendingDownload;
        pendingDownload = null;

        const result =
          activeDownload.contentLength > DIRECT_UPLOAD_THRESHOLD
            ? await uploadResumableToFacebook(
                endpoint,
                accessToken,
                caption,
                activeDownload.contentType,
                activeDownload.res.body!,
                activeDownload.contentLength
              )
            : await uploadDirectToFacebook(
                endpoint,
                accessToken,
                caption,
                activeDownload.contentType,
                activeDownload.res.body!,
                maxBytes
              );

        fbVideoId = result.videoId;
        fileSizeBytes = result.sizeBytes;
        stepContext.fb_video_id = fbVideoId;
        stepContext._file_size_bytes = fileSizeBytes;
        continue;
      }

      const customDef = moduleMap.get(step.module_slug);
      if (customDef?.endpoint_template) {
        let targetUrl = customDef.endpoint_template;
        const bodyData: Record<string, string> = {};

        for (const field of customDef.config_schema) {
          const raw = step.config?.[field.key] ?? '';
          const value =
            field.type === 'password_encrypted' && isEncrypted(raw)
              ? await decrypt(raw)
              : interpolateTemplate(raw, stepContext);

          if (targetUrl.includes(`{${field.key}}`)) {
            targetUrl = targetUrl.replaceAll(`{${field.key}}`, encodeURIComponent(value));
          } else {
            bodyData[field.key] = value;
          }
        }

        const safeTarget = await assertSafeExternalUrl(targetUrl);
        const customRes = await fetch(safeTarget.toString(), {
          method: customDef.http_method || 'POST',
          headers: { 'Content-Type': 'application/json' },
          body:
            customDef.http_method === 'GET'
              ? undefined
              : JSON.stringify({ ...bodyData, payload: stepContext }),
          signal: AbortSignal.timeout(30_000),
        });

        const text = await customRes.text();
        if (!customRes.ok) {
          throw new Error(
            `Module "${customDef.name}" failed (${customRes.status}): ${text.slice(0, 200)}`
          );
        }
        try {
          stepContext[customDef.slug] = JSON.parse(text);
        } catch {
          stepContext[customDef.slug] = text.slice(0, 500);
        }
      }
    }

    const durationMs = Date.now() - startedAt;
    await Promise.all([
      fsCreateDoc('execution_logs', {
        workflow_id: workflow.id,
        user_id: workflow.user_id,
        workflow_name: workflow.name,
        status: 'success',
        file_size_bytes: fileSizeBytes,
        error_message: null,
        fb_video_id: fbVideoId,
        duration_ms: durationMs,
        metadata: { triggered_keys: Object.keys(payload), runtime: 'cloudflare-workers-firebase' },
        created_at: new Date().toISOString(),
      }),
      fsIncrementWorkflowStats(workflow.id, true, fileSizeBytes),
    ]);

    return NextResponse.json({
      ok: true,
      status: 'success',
      bytes_transferred: fileSizeBytes,
      fb_video_id: fbVideoId,
      duration_ms: durationMs,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected execution failure.';
    const durationMs = Date.now() - startedAt;

    await Promise.all([
      fsCreateDoc('execution_logs', {
        workflow_id: workflow.id,
        user_id: workflow.user_id,
        workflow_name: workflow.name,
        status: 'failed',
        file_size_bytes: fileSizeBytes,
        error_message: message.slice(0, 1000),
        fb_video_id: null,
        duration_ms: durationMs,
        metadata: {},
        created_at: new Date().toISOString(),
      }),
      fsIncrementWorkflowStats(workflow.id, false, 0),
    ]);

    return NextResponse.json({ ok: false, status: 'failed', error: message }, { status: 500 });
  } finally {
    if (pendingDownload?.res.body && !pendingDownload.res.bodyUsed) {
      await pendingDownload.res.body.cancel().catch(() => {});
    }
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    runtime: 'cloudflare-workers-firebase',
    message: 'Send a POST request with JSON payload to trigger this webhook.',
  });
}
