import { decrypt, isEncrypted } from './crypto';
import { sendEmailViaRest } from './alerts';
import { detectFileInfo, type DetectedFileType } from './file-detect';
import { getSystemSettings } from './firebase/bootstrap';
import { fsQuery } from './firebase/firestore-rest';
import {
  evaluateBranch,
  evaluateCondition,
  interpolateTemplate,
  parseKeyValueConfig,
  resolveVariable,
} from './template';
import { assertSafeExternalUrl } from './url-guard';
import type {
  ConditionOperator,
  ModuleDefinition,
  StepTraceEntry,
  Workflow,
  WorkflowStep,
} from './types';

const DIRECT_UPLOAD_THRESHOLD = 15 * 1024 * 1024; // 15 MB
const MAX_BUFFERED_RAM_BYTES = 45 * 1024 * 1024;  // 45 MB Worker RAM cap
const RESUMABLE_CHUNK_BYTES = 4 * 1024 * 1024;    // 4 MB chunked FB uploads

interface FileState {
  sourceUrl: string;
  requestMethod: 'GET' | 'POST';
  requestHeaders: Record<string, string>;
  contentLength: number;
  sizeBytes: number;
  fileName: string;
  extension: string;
  mimeType: string;
  fileType: DetectedFileType;
  fileLabel: string;
  cachedBlob: Blob | null;
}

interface ExecState {
  payload: Record<string, unknown>;
  stepsMap: Record<string, Record<string, unknown>>;
  flat: Record<string, unknown>;
  file: FileState | null;
  totalBytesTransferred: number;
  fbVideoId: string | null;
  trace: StepTraceEntry[];
  maxBytes: number;
  moduleMap: Map<string, ModuleDefinition>;
  isDryRun: boolean;
}

export interface ExecutionOutcome {
  ok: boolean;
  bytesTransferred: number;
  fbVideoId: string | null;
  durationMs: number;
  failedStepLabel?: string;
  errorMessage?: string;
  stepOutputs: Record<string, Record<string, unknown>>;
  trace: StepTraceEntry[];
}

function buildContext(state: ExecState): Record<string, unknown> {
  return {
    ...state.flat,
    payload: state.payload,
    steps: state.stepsMap,
  };
}

function cloneStateForBranch(state: ExecState): ExecState {
  return {
    payload: state.payload,
    stepsMap: { ...state.stepsMap },
    flat: { ...state.flat },
    file: state.file ? { ...state.file } : null,
    totalBytesTransferred: 0,
    fbVideoId: null,
    trace: state.trace,
    maxBytes: state.maxBytes,
    moduleMap: state.moduleMap,
    isDryRun: state.isDryRun,
  };
}

async function resolveSecret(raw: string | undefined): Promise<string> {
  if (!raw) return '';
  return isEncrypted(raw) ? decrypt(raw) : raw;
}

async function safeFetchWithRedirects(
  urlStr: string,
  init: RequestInit = {},
  maxRedirects = 3
): Promise<Response> {
  let current = urlStr;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const safeUrl = await assertSafeExternalUrl(current);
    const res = await fetch(safeUrl.toString(), {
      ...init,
      redirect: 'manual',
      signal: init.signal ?? AbortSignal.timeout(45_000),
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) throw new Error('Redirect response missing Location header.');
      current = new URL(location, safeUrl).toString();
      continue;
    }
    return res;
  }
  throw new Error('Too many redirects while fetching external URL.');
}

async function readStreamBounded(
  body: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<{ blobParts: Uint8Array[]; sizeBytes: number; head: Uint8Array }> {
  const reader = body.getReader();
  const blobParts: Uint8Array[] = [];
  let total = 0;
  let head = new Uint8Array(0);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      if (head.length < 32) {
        const needed = 32 - head.length;
        const slice = value.subarray(0, needed);
        const merged = new Uint8Array(head.length + slice.length);
        merged.set(head, 0);
        merged.set(slice, head.length);
        head = merged;
      }
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(
          `Download aborted: exceeded ${(maxBytes / 1048576).toFixed(0)} MB Cloudflare Worker memory cap.`
        );
      }
      blobParts.push(value);
    }
    if (total === 0) throw new Error('Downloaded file was empty (0 bytes).');
    return { blobParts, sizeBytes: total, head };
  } finally {
    reader.releaseLock();
  }
}

async function peekMagicBytes(body: ReadableStream<Uint8Array>): Promise<{
  head: Uint8Array;
  cancel: () => Promise<void>;
}> {
  const reader = body.getReader();
  let head = new Uint8Array(0);
  try {
    while (head.length < 32) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const take = Math.min(32 - head.length, value.byteLength);
      const merged = new Uint8Array(head.length + take);
      merged.set(head, 0);
      merged.set(value.subarray(0, take), head.length);
      head = merged;
    }
  } catch {
    // ignore
  }
  return {
    head,
    cancel: async () => {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    },
  };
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

async function getReusableBlob(file: FileState, maxBytes: number): Promise<Blob> {
  if (file.cachedBlob) return file.cachedBlob;
  const res = await safeFetchWithRedirects(file.sourceUrl, {
    method: file.requestMethod,
    headers: file.requestHeaders,
  });
  if (!res.ok || !res.body) {
    await res.body?.cancel().catch(() => {});
    throw new Error(`Re-download failed (${res.status}).`);
  }
  const effectiveCap = Math.min(maxBytes, MAX_BUFFERED_RAM_BYTES);
  const { blobParts } = await readStreamBounded(res.body, effectiveCap);
  const blob = new Blob(blobParts as BlobPart[], { type: file.mimeType });
  if (blob.size <= DIRECT_UPLOAD_THRESHOLD) {
    file.cachedBlob = blob;
  }
  return blob;
}

async function uploadResumableToFacebook(
  endpoint: string,
  accessToken: string,
  title: string,
  caption: string,
  file: FileState
): Promise<{ videoId: string | null; sizeBytes: number }> {
  const res = await safeFetchWithRedirects(file.sourceUrl, {
    method: file.requestMethod,
    headers: file.requestHeaders,
  });
  if (!res.ok || !res.body) {
    await res.body?.cancel().catch(() => {});
    throw new Error(`Video stream fetch failed (${res.status}).`);
  }
  const contentLength = file.contentLength || Number(res.headers.get('content-length') || 0);
  if (contentLength <= 0) {
    await res.body.cancel().catch(() => {});
    throw new Error('Content-Length missing for >15 MB resumable Facebook upload.');
  }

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
    await res.body.cancel().catch(() => {});
    throw new Error(startJson.error?.message || `Facebook resumable start failed (${startRes.status}).`);
  }

  const sessionId = startJson.upload_session_id;
  let currentStart = Number(startJson.start_offset ?? 0);
  let currentEnd = Number(startJson.end_offset ?? contentLength);
  let sentBytes = 0;

  const chunkReader = new StreamChunkReader(res.body);
  try {
    while (currentStart < contentLength) {
      const requested = Math.max(0, currentEnd - currentStart);
      if (requested === 0) break;
      const chunk = await chunkReader.readExactUpTo(Math.min(requested, RESUMABLE_CHUNK_BYTES));
      if (chunk.byteLength === 0) {
        throw new Error(`Video stream ended early at ${sentBytes}/${contentLength} bytes.`);
      }
      const trForm = new FormData();
      trForm.append('access_token', accessToken);
      trForm.append('upload_phase', 'transfer');
      trForm.append('upload_session_id', sessionId);
      trForm.append('start_offset', String(currentStart));
      trForm.append(
        'video_file_chunk',
        new Blob([chunk as BlobPart], { type: 'application/octet-stream' }),
        `chunk${file.extension}`
      );
      const trRes = await fetch(endpoint, {
        method: 'POST',
        body: trForm,
        signal: AbortSignal.timeout(90_000),
      });
      const trJson = (await trRes.json().catch(() => ({}))) as {
        start_offset?: string;
        end_offset?: string;
        error?: { message?: string };
      };
      if (!trRes.ok || trJson.error) {
        throw new Error(trJson.error?.message || `Facebook transfer failed (${trRes.status}).`);
      }
      const expectedNext = currentStart + chunk.byteLength;
      const nextStart = Number(trJson.start_offset ?? expectedNext);
      const nextEnd = Number(trJson.end_offset ?? contentLength);
      if (nextStart !== expectedNext) {
        throw new Error(`Resumable offset mismatch (${expectedNext} vs ${nextStart}).`);
      }
      sentBytes += chunk.byteLength;
      currentStart = nextStart;
      currentEnd = nextEnd;
    }
  } finally {
    await chunkReader.close();
  }

  const finForm = new FormData();
  finForm.append('access_token', accessToken);
  finForm.append('upload_phase', 'finish');
  finForm.append('upload_session_id', sessionId);
  if (title) finForm.append('title', title);
  if (caption) finForm.append('description', caption);
  const finRes = await fetch(endpoint, {
    method: 'POST',
    body: finForm,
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

async function sendTelegramAction(params: {
  slug: string;
  config: Record<string, string>;
  state: ExecState;
  ctx: Record<string, unknown>;
}): Promise<Record<string, unknown>> {
  const { slug, config, state, ctx } = params;
  const botToken = await resolveSecret(config.bot_token);
  if (!botToken) throw new Error('Telegram Bot Token is required.');
  const chatId = interpolateTemplate(config.chat_id || '', ctx).trim();
  if (!chatId) throw new Error('Telegram Chat ID is required.');
  const threadId = interpolateTemplate(config.thread_id || '', ctx).trim();
  const parseMode = config.parse_mode ?? '';
  const silent = config.disable_notification === 'true';

  if (slug === 'telegram_send_message') {
    const text = interpolateTemplate(config.text || '', ctx);
    const body: Record<string, unknown> = {
      chat_id: chatId,
      text: text || '(empty message)',
      disable_notification: silent,
      disable_web_page_preview: config.disable_web_page_preview === 'true',
    };
    if (parseMode) body.parse_mode = parseMode;
    if (threadId && /^\d+$/.test(threadId)) body.message_thread_id = Number(threadId);
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string; result?: { message_id?: number } };
    if (!res.ok || !j.ok) throw new Error(j.description || `Telegram sendMessage failed (${res.status})`);
    return { message_id: j.result?.message_id ?? null, telegram_method: 'sendMessage', ok: true };
  }

  // Decide Telegram media method (smart auto-detect supported!)
  let method: 'sendVideo' | 'sendPhoto' | 'sendAudio' | 'sendDocument' | 'sendMessage' = 'sendDocument';
  let fieldKey = 'document';
  if (slug === 'telegram_send_video') { method = 'sendVideo'; fieldKey = 'video'; }
  else if (slug === 'telegram_send_photo') { method = 'sendPhoto'; fieldKey = 'photo'; }
  else if (slug === 'telegram_send_audio') { method = 'sendAudio'; fieldKey = 'audio'; }
  else if (slug === 'telegram_send_document') { method = 'sendDocument'; fieldKey = 'document'; }
  else if (slug === 'telegram_auto_send') {
    const fType = state.file?.fileType;
    if (fType === 'video') { method = 'sendVideo'; fieldKey = 'video'; }
    else if (fType === 'audio') { method = 'sendAudio'; fieldKey = 'audio'; }
    else if (fType === 'image') { method = 'sendPhoto'; fieldKey = 'photo'; }
    else if (fType) { method = 'sendDocument'; fieldKey = 'document'; }
    else if (!interpolateTemplate(config.media_url || '', ctx).trim()) {
      method = 'sendMessage';
    }
  }

  const caption = interpolateTemplate(config.caption || '', ctx);
  if (method === 'sendMessage') {
    const body: Record<string, unknown> = { chat_id: chatId, text: caption || 'Sparkflow trigger received.', disable_notification: silent };
    if (parseMode) body.parse_mode = parseMode;
    if (threadId && /^\d+$/.test(threadId)) body.message_thread_id = Number(threadId);
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string; result?: { message_id?: number } };
    if (!res.ok || !j.ok) throw new Error(j.description || `Telegram sendMessage failed (${res.status})`);
    return { message_id: j.result?.message_id ?? null, telegram_method: 'sendMessage', ok: true };
  }

  const fallbackUrl = interpolateTemplate(config.media_url || '', ctx).trim();
  const form = new FormData();
  form.append('chat_id', chatId);
  if (threadId && /^\d+$/.test(threadId)) form.append('message_thread_id', threadId);
  if (caption) form.append('caption', caption.slice(0, 1024));
  if (parseMode) form.append('parse_mode', parseMode);
  if (silent) form.append('disable_notification', 'true');
  if (method === 'sendAudio') {
    const title = interpolateTemplate(config.title || '', ctx).trim();
    const performer = interpolateTemplate(config.performer || '', ctx).trim();
    if (title) form.append('title', title);
    if (performer) form.append('performer', performer);
  }

  if (state.file && !fallbackUrl) {
    if (state.file.cachedBlob && state.file.cachedBlob.size <= 45 * 1024 * 1024) {
      form.append(fieldKey, state.file.cachedBlob, state.file.fileName);
    } else if (state.file.sourceUrl) {
      form.append(fieldKey, state.file.sourceUrl);
    }
  } else if (fallbackUrl) {
    form.append(fieldKey, fallbackUrl);
  } else {
    throw new Error(`Telegram ${method}: no downloaded file or Media URL provided.`);
  }

  const res = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: 'POST',
    body: form,
    signal: AbortSignal.timeout(60_000),
  });
  const j = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    description?: string;
    result?: { message_id?: number; video?: { file_id?: string }; document?: { file_id?: string } };
  };
  if (!res.ok || !j.ok) throw new Error(j.description || `Telegram ${method} failed (${res.status})`);
  return {
    message_id: j.result?.message_id ?? null,
    file_id: j.result?.video?.file_id || j.result?.document?.file_id || null,
    telegram_method: method,
    ok: true,
  };
}

async function executeSingleStep(
  step: WorkflowStep,
  state: ExecState,
  branchLabel?: string,
  remainingSiblings: WorkflowStep[] = []
): Promise<{ output: Record<string, unknown>; stopBranch?: boolean; consumedSiblings?: boolean }> {
  const ctx = buildContext(state);
  const cfg = step.config ?? {};
  const slug = step.module_slug;

  // TRIGGERS (output normalized payload)
  if (slug === 'webhook_trigger' || slug === 'schedule_trigger' || slug === 'manual_trigger') {
    return { output: { ...state.payload } };
  }

  // HTTP FILE DOWNLOADER (AUTO-EXTENSION & TYPE DETECTION)
  if (slug === 'http_downloader') {
    const rawMapping = cfg.url_field || '';
    const resolvedUrl = (
      rawMapping.includes('{{')
        ? interpolateTemplate(rawMapping, ctx)
        : String(resolveVariable(rawMapping, ctx) ?? rawMapping)
    ).trim();

    if (!resolvedUrl) {
      throw new Error(`HTTP File Downloader: missing URL for "${rawMapping}".`);
    }

    const method = cfg.method === 'POST' ? 'POST' : 'GET';
    const headersMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(parseKeyValueConfig(cfg.headers))) {
      headersMap[k] = interpolateTemplate(v, ctx);
    }
    if (cfg.auth_type === 'bearer' && cfg.auth_token) {
      headersMap.Authorization = `Bearer ${await resolveSecret(cfg.auth_token)}`;
    } else if (cfg.auth_type === 'api_key' && cfg.auth_token) {
      headersMap[cfg.auth_header_name || 'X-API-Key'] = await resolveSecret(cfg.auth_token);
    }

    const res = await safeFetchWithRedirects(resolvedUrl, { method, headers: headersMap });
    if (!res.ok || !res.body) {
      await res.body?.cancel().catch(() => {});
      throw new Error(`HTTP download failed (${res.status} ${res.statusText}).`);
    }

    const contentLength = Number(res.headers.get('content-length') || 0);
    if (contentLength > state.maxBytes) {
      await res.body.cancel().catch(() => {});
      throw new Error(
        `File size (${(contentLength / 1048576).toFixed(1)} MB) exceeds admin limit (${(state.maxBytes / 1048576).toFixed(0)} MB).`
      );
    }

    let cachedBlob: Blob | null = null;
    let sizeBytes = contentLength;
    let magicBytes: Uint8Array = new Uint8Array(0);

    // Cache small/medium files (<= 15 MB) in RAM so Router branches share exact bytes without re-downloading
    if (contentLength > 0 && contentLength <= DIRECT_UPLOAD_THRESHOLD) {
      const dl = await readStreamBounded(res.body, Math.min(state.maxBytes, MAX_BUFFERED_RAM_BYTES));
      sizeBytes = dl.sizeBytes;
      magicBytes = dl.head;
      cachedBlob = new Blob(dl.blobParts as BlobPart[]);
    } else if (contentLength === 0) {
      const dl = await readStreamBounded(res.body, Math.min(state.maxBytes, MAX_BUFFERED_RAM_BYTES));
      sizeBytes = dl.sizeBytes;
      magicBytes = dl.head;
      cachedBlob = new Blob(dl.blobParts as BlobPart[]);
    } else {
      // > 15 MB: peek magic bytes and let downstream modules stream directly in chunks
      const peek = await peekMagicBytes(res.body);
      magicBytes = peek.head;
      await peek.cancel();
    }

    const customName = interpolateTemplate(cfg.custom_filename || '', ctx).trim();
    const detected = detectFileInfo({
      url: res.url || resolvedUrl,
      contentTypeHeader: res.headers.get('content-type'),
      contentDispositionHeader: res.headers.get('content-disposition'),
      magicBytes,
      customFileName: customName || null,
      fallbackMime: cfg.content_type || null,
    });

    if (cachedBlob) {
      cachedBlob = new Blob([cachedBlob], { type: detected.mimeType });
    }

    state.file = {
      sourceUrl: resolvedUrl,
      requestMethod: method,
      requestHeaders: headersMap,
      contentLength: contentLength || sizeBytes,
      sizeBytes,
      fileName: detected.fileName,
      extension: detected.extension,
      mimeType: detected.mimeType,
      fileType: detected.fileType,
      fileLabel: detected.fileLabel,
      cachedBlob,
    };
    state.totalBytesTransferred += sizeBytes;

    return {
      output: {
        file_name: detected.fileName,
        file_extension: detected.extension,
        file_type: detected.fileType,
        file_label: detected.fileLabel,
        mime_type: detected.mimeType,
        file_size_bytes: sizeBytes,
        file_size_mb: Number((sizeBytes / 1048576).toFixed(2)),
        source_url: resolvedUrl,
      },
    };
  }

  // HTTP REQUEST (MAKE / N8N STYLE)
  if (slug === 'http_request') {
    const rawUrl = interpolateTemplate(cfg.url || '', ctx).trim();
    if (!rawUrl) throw new Error('HTTP Request: URL is required.');
    const targetUrl = new URL(rawUrl);
    for (const [k, v] of Object.entries(parseKeyValueConfig(cfg.query_params))) {
      targetUrl.searchParams.set(k, interpolateTemplate(v, ctx));
    }

    const method = (cfg.method || 'GET').toUpperCase();
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(parseKeyValueConfig(cfg.headers))) {
      headers[k] = interpolateTemplate(v, ctx);
    }
    if (cfg.auth_type === 'bearer' && cfg.auth_secret) {
      headers.Authorization = `Bearer ${await resolveSecret(cfg.auth_secret)}`;
    } else if (cfg.auth_type === 'api_key' && cfg.auth_secret) {
      headers[cfg.auth_header_name || 'X-API-Key'] = await resolveSecret(cfg.auth_secret);
    } else if (cfg.auth_type === 'basic' && cfg.auth_secret) {
      headers.Authorization = `Basic ${btoa(await resolveSecret(cfg.auth_secret))}`;
    }

    let body: string | undefined;
    if (['POST', 'PUT', 'PATCH'].includes(method) && cfg.body) {
      const rendered = interpolateTemplate(cfg.body, ctx);
      if (cfg.body_type === 'form') {
        headers['Content-Type'] = headers['Content-Type'] || 'application/x-www-form-urlencoded';
        body = new URLSearchParams(parseKeyValueConfig(rendered)).toString();
      } else if (cfg.body_type === 'raw') {
        headers['Content-Type'] = headers['Content-Type'] || 'text/plain';
        body = rendered;
      } else {
        headers['Content-Type'] = headers['Content-Type'] || 'application/json';
        body = rendered;
      }
    }

    const res = await safeFetchWithRedirects(targetUrl.toString(), { method, headers, body });
    const text = await res.text();
    let parsedJson: unknown = null;
    try {
      parsedJson = JSON.parse(text);
    } catch {
      parsedJson = null;
    }

    if (!res.ok && cfg.fail_on_error !== 'false') {
      throw new Error(`HTTP Request failed (${res.status} ${res.statusText}): ${text.slice(0, 200)}`);
    }

    return {
      output: {
        status: res.status,
        ok: res.ok,
        json: parsedJson,
        body: text.slice(0, 3000),
      },
    };
  }

  // FLOW CONTROL: FILTER
  if (slug === 'flow_filter') {
    const passed = evaluateCondition(
      {
        field: cfg.field || '',
        operator: (cfg.operator || 'equals') as ConditionOperator,
        value: cfg.value || '',
      },
      ctx
    );
    return { output: { passed }, stopBranch: !passed };
  }

  // FLOW CONTROL: SET VARIABLE / TRANSFORM
  if (slug === 'flow_set_variable') {
    const keyName = (cfg.key_name || 'value').trim();
    let val: unknown = interpolateTemplate(cfg.value_template || '', ctx);
    const t = cfg.transform || 'none';
    if (t === 'trim') val = String(val).trim();
    else if (t === 'uppercase') val = String(val).toUpperCase();
    else if (t === 'lowercase') val = String(val).toLowerCase();
    else if (t === 'slugify')
      val = String(val).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    else if (t === 'length') val = String(val).length;
    else if (t === 'json_stringify') val = JSON.stringify(val);
    else if (t === 'json_parse') {
      try { val = JSON.parse(String(val)); } catch { /* keep string */ }
    }

    const out: Record<string, unknown> = { [keyName]: val, value: val };
    if (cfg.extra_json?.trim()) {
      try {
        const extra = JSON.parse(interpolateTemplate(cfg.extra_json, ctx)) as Record<string, unknown>;
        Object.assign(out, extra);
      } catch {
        // ignore invalid optional JSON
      }
    }
    return { output: out };
  }

  // FLOW CONTROL: AGGREGATOR
  if (slug === 'flow_aggregator') {
    const raw = resolveVariable(cfg.source_field || '', ctx);
    const arr = Array.isArray(raw) ? raw : raw !== undefined ? [raw] : [];
    const sep = (cfg.separator || '\n').replace(/\\n/g, '\n');
    const joined = arr.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join(sep);
    const outKey = (cfg.output_key || 'combined_text').trim();
    return { output: { [outKey]: joined, combined_text: joined, count: arr.length } };
  }

  // FLOW CONTROL: DELAY (bounded 0-10s for Cloudflare Workers)
  if (slug === 'flow_delay') {
    const secs = Math.min(10, Math.max(0, Number(cfg.seconds || 1)));
    await new Promise((r) => setTimeout(r, secs * 1000));
    return { output: { slept_ms: Math.round(secs * 1000) } };
  }

  // FLOW CONTROL: ROUTER & SWITCH (Multi-Branch Parallel / Sequential!)
  if (slug === 'flow_router' || slug === 'flow_switch') {
    const branches = step.branches ?? [];
    if (branches.length === 0) {
      return { output: { matched_branches: 0, branch_results: [] } };
    }

    const conditional = branches.filter((b) => b.mode !== 'fallback');
    const fallbacks = branches.filter((b) => b.mode === 'fallback');

    let matched = conditional.filter((br) => {
      if (slug === 'flow_switch' && cfg.switch_field) {
        const switchVal = String(
          cfg.switch_field.includes('{{')
            ? interpolateTemplate(cfg.switch_field, ctx)
            : resolveVariable(cfg.switch_field, ctx) ?? ''
        );
        return evaluateBranch(br, { ...ctx, switch_value: switchVal });
      }
      return evaluateBranch(br, ctx);
    });
    if (matched.length === 0 && fallbacks.length > 0) {
      matched = fallbacks;
    }

    const runBranch = async (br: typeof branches[number]) => {
      const brState = cloneStateForBranch(state);
      await executeStepList(br.steps ?? [], brState, br.label);
      return { branch: br.label, bytes: brState.totalBytesTransferred, fbVideoId: brState.fbVideoId };
    };

    const branchResults: { branch: string; ok: boolean; error?: string }[] = [];
    if (cfg.execution_mode === 'sequential') {
      for (const br of matched) {
        const r = await runBranch(br);
        if (r.fbVideoId) state.fbVideoId = r.fbVideoId;
        branchResults.push({ branch: r.branch, ok: true });
      }
    } else {
      const settled = await Promise.allSettled(matched.map((br) => runBranch(br)));
      const errors: string[] = [];
      settled.forEach((res, idx) => {
        const label = matched[idx].label;
        if (res.status === 'fulfilled') {
          if (res.value.fbVideoId) state.fbVideoId = res.value.fbVideoId;
          branchResults.push({ branch: label, ok: true });
        } else {
          const msg = res.reason instanceof Error ? res.reason.message : String(res.reason);
          branchResults.push({ branch: label, ok: false, error: msg });
          errors.push(`[${label}] ${msg}`);
        }
      });
      if (errors.length > 0) {
        throw new Error(`Router branch failure: ${errors.join(' | ')}`);
      }
    }

    return {
      output: { matched_branches: matched.length, branch_results: branchResults },
    };
  }

  // FLOW CONTROL: SPLIT / ITERATOR
  if (slug === 'flow_split_iterator') {
    const rawVal = resolveVariable(cfg.array_field || '', ctx);
    let items: unknown[] = [];
    if (Array.isArray(rawVal)) {
      items = rawVal;
    } else if (typeof rawVal === 'string' && rawVal.trim()) {
      const delim = (cfg.delimiter || ',').replace(/\\n/g, '\n');
      items = rawVal.split(delim).map((s) => s.trim()).filter(Boolean);
    } else if (rawVal !== undefined && rawVal !== null) {
      items = [rawVal];
    }

    const maxItems = Math.min(25, Math.max(1, Number(cfg.max_items || 10)));
    const slice = items.slice(0, maxItems);
    const loopSteps = step.children?.length ? step.children : remainingSiblings;

    for (let i = 0; i < slice.length; i++) {
      const itemState = cloneStateForBranch(state);
      const itemVal = slice[i];
      itemState.flat = {
        ...itemState.flat,
        item: itemVal,
        item_index: i,
        total_items: slice.length,
        ...(itemVal && typeof itemVal === 'object' ? (itemVal as Record<string, unknown>) : {}),
      };
      await executeStepList(loopSteps, itemState, `${branchLabel ? branchLabel + ' / ' : ''}Item ${i + 1}`);
      if (itemState.fbVideoId) state.fbVideoId = itemState.fbVideoId;
      state.totalBytesTransferred += itemState.totalBytesTransferred;
    }

    return {
      output: { total_items: slice.length, item: slice[0] ?? null, item_index: 0 },
      consumedSiblings: !step.children?.length && remainingSiblings.length > 0,
    };
  }

  // TELEGRAM SUITE
  if (slug.startsWith('telegram_')) {
    const out = await sendTelegramAction({ slug, config: cfg, state, ctx });
    return { output: out };
  }

  // FACEBOOK VIDEO UPLOADER
  if (slug === 'facebook_video_uploader') {
    if (!state.file) {
      throw new Error('No downloaded file found. Add "HTTP Download File" before Facebook Video Uploader.');
    }
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    if (!/^[0-9]+$/.test(pageId)) throw new Error('Facebook Page ID must contain digits only.');
    const accessToken = await resolveSecret(cfg.page_access_token);
    if (!accessToken) throw new Error('Facebook Page Access Token is missing.');
    const title = interpolateTemplate(cfg.title || '', ctx).trim();
    const caption = interpolateTemplate(cfg.caption || '', ctx);

    const def = state.moduleMap.get('facebook_video_uploader');
    const endpoint = (
      def?.endpoint_template || 'https://graph-video.facebook.com/v21.0/{page_id}/videos'
    ).replace('{page_id}', encodeURIComponent(pageId));

    if (state.file.contentLength > DIRECT_UPLOAD_THRESHOLD && !state.file.cachedBlob) {
      const uploaded = await uploadResumableToFacebook(endpoint, accessToken, title, caption, state.file);
      state.fbVideoId = uploaded.videoId;
      return { output: { fb_video_id: uploaded.videoId, size_bytes: uploaded.sizeBytes } };
    }

    const blob = await getReusableBlob(state.file, state.maxBytes);
    const form = new FormData();
    form.append('access_token', accessToken);
    if (title) form.append('title', title);
    if (caption) form.append('description', caption);
    form.append('source', blob, state.file.fileName);

    const fbRes = await fetch(endpoint, { method: 'POST', body: form, signal: AbortSignal.timeout(120_000) });
    const fbJson = (await fbRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!fbRes.ok || fbJson.error) {
      throw new Error(fbJson.error?.message || `Facebook API error (${fbRes.status}).`);
    }
    state.fbVideoId = fbJson.id ?? null;
    return { output: { fb_video_id: fbJson.id ?? null, size_bytes: blob.size } };
  }

  // FACEBOOK POST / PHOTO
  if (slug === 'facebook_post_creator') {
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    const accessToken = await resolveSecret(cfg.page_access_token);
    if (!pageId || !accessToken) throw new Error('Facebook Page ID and Access Token are required.');
    const edge = cfg.post_type === 'photos' ? 'photos' : 'feed';
    const message = interpolateTemplate(cfg.message || '', ctx);
    const linkOrPhoto = interpolateTemplate(cfg.link_or_photo_url || '', ctx).trim();
    const params = new URLSearchParams({ access_token: accessToken });
    if (edge === 'photos') {
      params.set('caption', message);
      if (linkOrPhoto) params.set('url', linkOrPhoto);
    } else {
      params.set('message', message);
      if (linkOrPhoto) params.set('link', linkOrPhoto);
    }
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/${edge}`, {
      method: 'POST',
      body: params,
      signal: AbortSignal.timeout(30_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; post_id?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Facebook post failed (${res.status}).`);
    return { output: { post_id: j.post_id || j.id || null } };
  }

  // INSTAGRAM REELS / IMAGE PUBLISHER
  if (slug === 'instagram_media_publisher') {
    const igId = interpolateTemplate(cfg.ig_user_id || '', ctx).trim();
    const token = await resolveSecret(cfg.access_token);
    const mediaUrl = interpolateTemplate(cfg.media_url || '', ctx).trim();
    const caption = interpolateTemplate(cfg.caption || '', ctx);
    if (!igId || !token || !mediaUrl) throw new Error('Instagram ID, Token, and Media URL are required.');

    const createParams = new URLSearchParams({ access_token: token, caption });
    if (cfg.media_type === 'IMAGE') {
      createParams.set('image_url', mediaUrl);
    } else {
      createParams.set('media_type', 'REELS');
      createParams.set('video_url', mediaUrl);
    }
    const createRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
      method: 'POST',
      body: createParams,
      signal: AbortSignal.timeout(30_000),
    });
    const createJson = (await createRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!createRes.ok || createJson.error || !createJson.id) {
      throw new Error(createJson.error?.message || `Instagram container failed (${createRes.status}).`);
    }
    const pubParams = new URLSearchParams({ access_token: token, creation_id: createJson.id });
    const pubRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`, {
      method: 'POST',
      body: pubParams,
      signal: AbortSignal.timeout(30_000),
    });
    const pubJson = (await pubRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!pubRes.ok || pubJson.error) {
      throw new Error(pubJson.error?.message || `Instagram publish failed (${pubRes.status}).`);
    }
    return { output: { ig_media_id: pubJson.id ?? createJson.id } };
  }

  // PINTEREST PIN
  if (slug === 'pinterest_pin_creator') {
    const token = await resolveSecret(cfg.access_token);
    const boardId = interpolateTemplate(cfg.board_id || '', ctx).trim();
    const imageUrl = interpolateTemplate(cfg.image_url || '', ctx).trim();
    if (!token || !boardId || !imageUrl) throw new Error('Pinterest token, Board ID, and Image URL required.');
    const res = await fetch('https://api.pinterest.com/v5/pins', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        board_id: boardId,
        title: interpolateTemplate(cfg.title || '', ctx).slice(0, 100),
        description: interpolateTemplate(cfg.description || '', ctx).slice(0, 500),
        link: interpolateTemplate(cfg.link || '', ctx).trim() || undefined,
        media_source: { source_type: 'image_url', url: imageUrl },
      }),
      signal: AbortSignal.timeout(25_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(j.message || `Pinterest API error (${res.status}).`);
    return { output: { pin_id: j.id ?? null } };
  }

  // DISCORD WEBHOOK
  if (slug === 'discord_webhook') {
    const url = await resolveSecret(cfg.webhook_url);
    if (!url) throw new Error('Discord Webhook URL is required.');
    await assertSafeExternalUrl(url);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: interpolateTemplate(cfg.username || 'Sparkflow', ctx),
        content: interpolateTemplate(cfg.content || '', ctx).slice(0, 2000),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Discord webhook failed (${res.status}).`);
    return { output: { ok: true } };
  }

  // SLACK WEBHOOK
  if (slug === 'slack_webhook') {
    const url = await resolveSecret(cfg.webhook_url);
    if (!url) throw new Error('Slack Webhook URL is required.');
    await assertSafeExternalUrl(url);
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: interpolateTemplate(cfg.text || '', ctx) }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Slack webhook failed (${res.status}).`);
    return { output: { ok: true } };
  }

  // EMAIL SEND (RESEND / BREVO / GLOBAL ADMIN)
  if (slug === 'email_send') {
    const toEmail = interpolateTemplate(cfg.to_email || '', ctx).trim();
    const subject = interpolateTemplate(cfg.subject || 'Sparkflow Notification', ctx);
    const body = interpolateTemplate(cfg.body || '', ctx);
    if (!toEmail) throw new Error('Email: recipient To Email is required.');

    let provider: 'resend' | 'brevo' = cfg.provider === 'brevo' ? 'brevo' : 'resend';
    let apiKey = await resolveSecret(cfg.api_key);
    let fromEmail = interpolateTemplate(cfg.from_email || '', ctx).trim();

    if (cfg.provider === 'system') {
      const sys = await getSystemSettings();
      if (!sys.email_provider || sys.email_provider === 'none' || !sys.email_api_key || !sys.email_from) {
        throw new Error('Admin Global Email Provider is not configured in /admin/settings.');
      }
      provider = sys.email_provider;
      apiKey = await decrypt(sys.email_api_key);
      fromEmail = sys.email_from;
    }

    if (!apiKey || !fromEmail) throw new Error('Email API Key and From Email are required.');
    await sendEmailViaRest({ provider, apiKey, fromEmail, toEmail, subject, body });
    return { output: { email_sent: true, to_email: toEmail } };
  }

  // AI OPENAI-COMPATIBLE
  if (slug === 'ai_openai_compatible') {
    const endpoint = interpolateTemplate(cfg.endpoint || 'https://api.openai.com/v1/chat/completions', ctx).trim();
    const apiKey = await resolveSecret(cfg.api_key);
    const model = interpolateTemplate(cfg.model || 'gpt-4o-mini', ctx).trim();
    const prompt = interpolateTemplate(cfg.user_prompt || '', ctx);
    if (!apiKey || !prompt) throw new Error('AI node: API Key and User Prompt are required.');
    await assertSafeExternalUrl(endpoint);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          ...(cfg.system_prompt ? [{ role: 'system', content: interpolateTemplate(cfg.system_prompt, ctx) }] : []),
          { role: 'user', content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });
    const j = (await res.json().catch(() => ({}))) as {
      choices?: { message?: { content?: string } }[];
      error?: { message?: string };
    };
    if (!res.ok || j.error) throw new Error(j.error?.message || `AI API error (${res.status}).`);
    const text = j.choices?.[0]?.message?.content ?? '';
    return { output: { text, model } };
  }

  // GOOGLE SHEETS APPS SCRIPT WEBHOOK
  if (slug === 'google_sheets_append') {
    const webappUrl = interpolateTemplate(cfg.webapp_url || '', ctx).trim();
    if (!webappUrl) throw new Error('Google Sheets Web App URL is required.');
    await assertSafeExternalUrl(webappUrl);
    const rendered = interpolateTemplate(cfg.row_json || '{}', ctx);
    const res = await fetch(webappUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: rendered,
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`Google Sheets webhook failed (${res.status}).`);
    return { output: { ok: true } };
  }

  // NOTION CREATE PAGE
  if (slug === 'notion_create_page') {
    const apiKey = await resolveSecret(cfg.api_key);
    const databaseId = interpolateTemplate(cfg.database_id || '', ctx).trim();
    const titleProp = interpolateTemplate(cfg.title_property || 'Name', ctx).trim();
    const title = interpolateTemplate(cfg.title || '', ctx);
    if (!apiKey || !databaseId) throw new Error('Notion API Key and Database ID are required.');
    const res = await fetch('https://api.notion.com/v1/pages', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        parent: { database_id: databaseId },
        properties: { [titleProp]: { title: [{ text: { content: title } }] } },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(j.message || `Notion API failed (${res.status}).`);
    return { output: { page_id: j.id ?? null } };
  }

  // DYNAMIC ADMIN / JSON-IMPORTED CUSTOM MODULE
  const customDef = state.moduleMap.get(slug);
  if (customDef?.endpoint_template) {
    let targetUrl = customDef.endpoint_template;
    const bodyData: Record<string, string> = {};
    const templateVars: Record<string, unknown> = { ...ctx };

    for (const field of customDef.config_schema ?? []) {
      const raw = cfg[field.key] ?? field.default_value ?? '';
      const value =
        field.type === 'password_encrypted' && isEncrypted(raw)
          ? await decrypt(raw)
          : interpolateTemplate(raw, ctx);
      templateVars[field.key] = value;

      if (targetUrl.includes(`{${field.key}}`)) {
        targetUrl = targetUrl.replaceAll(`{${field.key}}`, encodeURIComponent(value));
      } else {
        bodyData[field.key] = value;
      }
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (customDef.headers_template) {
      for (const [k, v] of Object.entries(customDef.headers_template)) {
        headers[k] = interpolateTemplate(v, templateVars);
      }
    }

    const safeTarget = await assertSafeExternalUrl(targetUrl);
    const method = customDef.http_method || 'POST';
    const renderedBody = customDef.body_template
      ? interpolateTemplate(customDef.body_template, templateVars)
      : JSON.stringify({ ...bodyData, payload: ctx });

    const customRes = await fetch(safeTarget.toString(), {
      method,
      headers,
      body: method === 'GET' ? undefined : renderedBody,
      signal: AbortSignal.timeout(30_000),
    });

    const text = await customRes.text();
    if (!customRes.ok) {
      throw new Error(`Module "${customDef.name}" failed (${customRes.status}): ${text.slice(0, 200)}`);
    }
    try {
      const parsed = JSON.parse(text) as Record<string, unknown>;
      return { output: typeof parsed === 'object' && parsed ? parsed : { value: parsed } };
    } catch {
      return { output: { response_text: text.slice(0, 1000), status: customRes.status } };
    }
  }

  return { output: { skipped: true, reason: `No handler found for module "${slug}"` } };
}

async function executeStepList(
  steps: WorkflowStep[],
  state: ExecState,
  branchLabel?: string
): Promise<void> {
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (step.disabled) {
      state.trace.push({
        step_id: step.id,
        module_slug: step.module_slug,
        label: step.label,
        branch_label: branchLabel,
        status: 'skipped',
        duration_ms: 0,
      });
      continue;
    }

    const stepStart = Date.now();
    try {
      const remaining = steps.slice(i + 1);
      const res = await executeSingleStep(step, state, branchLabel, remaining);
      state.stepsMap[step.id] = res.output;
      state.flat = { ...state.flat, ...res.output };

      state.trace.push({
        step_id: step.id,
        module_slug: step.module_slug,
        label: step.label,
        branch_label: branchLabel,
        status: 'success',
        duration_ms: Date.now() - stepStart,
        output: res.output,
      });

      if (res.stopBranch || res.consumedSiblings) break;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      state.trace.push({
        step_id: step.id,
        module_slug: step.module_slug,
        label: step.label,
        branch_label: branchLabel,
        status: 'failed',
        duration_ms: Date.now() - stepStart,
        error: msg,
      });
      const wrapped = new Error(msg) as Error & { stepLabel?: string };
      wrapped.stepLabel = branchLabel ? `${branchLabel} → ${step.label}` : step.label;
      throw wrapped;
    }
  }
}

export async function executeWorkflow(params: {
  workflow: Workflow;
  payload: Record<string, unknown>;
  isDryRun?: boolean;
}): Promise<ExecutionOutcome> {
  const startedAt = Date.now();
  const [settings, moduleRows] = await Promise.all([
    getSystemSettings(),
    fsQuery<ModuleDefinition>('module_definitions', {
      where: [{ field: 'is_active', op: 'EQUAL', value: true }],
    }),
  ]);

  const state: ExecState = {
    payload: params.payload,
    stepsMap: {},
    flat: { ...params.payload },
    file: null,
    totalBytesTransferred: 0,
    fbVideoId: null,
    trace: [],
    maxBytes: (settings.max_file_size_mb ?? 100) * 1024 * 1024,
    moduleMap: new Map(moduleRows.map((m) => [m.slug, m])),
    isDryRun: Boolean(params.isDryRun),
  };

  try {
    await executeStepList(params.workflow.steps ?? [], state);
    return {
      ok: true,
      bytesTransferred: state.totalBytesTransferred,
      fbVideoId: state.fbVideoId,
      durationMs: Date.now() - startedAt,
      stepOutputs: state.stepsMap,
      trace: state.trace,
    };
  } catch (err) {
    const typed = err as Error & { stepLabel?: string };
    return {
      ok: false,
      bytesTransferred: state.totalBytesTransferred,
      fbVideoId: state.fbVideoId,
      durationMs: Date.now() - startedAt,
      failedStepLabel: typed.stepLabel || 'Execution Engine',
      errorMessage: typed.message || 'Unexpected execution failure.',
      stepOutputs: state.stepsMap,
      trace: state.trace,
    };
  }
}
