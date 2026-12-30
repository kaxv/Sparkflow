import { decrypt, isEncrypted } from './crypto';
import { sendEmailFromSettings, sendEmailViaRest } from './alerts';
import { detectFileInfo, type DetectedFileType } from './file-detect';
import { getSystemSettings } from './firebase/bootstrap';
import { fsGetDoc, fsQuery } from './firebase/firestore-rest';
import { sendViaGmailAppPassword, sendViaGmailAppsScriptRelay } from './smtp-gmail';
import { normalizeTelegramTarget } from './telegram-utils';
import {
  evaluateBranch,
  evaluateCondition,
  interpolateTemplate,
  parseKeyValueConfig,
  resolveVariable,
} from './template';
import { assertSafeExternalUrl } from './url-guard';
import { executeExtraModule } from './extra-handlers';
import type {
  ConditionOperator,
  ModuleDefinition,
  Profile,
  StepTraceEntry,
  Workflow,
  WorkflowStep,
} from './types';

const DIRECT_UPLOAD_THRESHOLD = 15 * 1024 * 1024;
const MAX_BUFFERED_RAM_BYTES = 45 * 1024 * 1024;
const RESUMABLE_CHUNK_BYTES = 4 * 1024 * 1024;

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
  workflowId: string;
  userId: string;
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
  return { ...state.flat, payload: state.payload, steps: state.stepsMap };
}

function cloneStateForBranch(state: ExecState): ExecState {
  return {
    workflowId: state.workflowId,
    userId: state.userId,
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

async function safeFetchWithRedirects(urlStr: string, init: RequestInit = {}, maxRedirects = 3): Promise<Response> {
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

async function readStreamBounded(body: ReadableStream<Uint8Array>, maxBytes: number): Promise<{ blobParts: Uint8Array[]; sizeBytes: number; head: Uint8Array }> {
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
        const take = Math.min(32 - head.length, value.byteLength);
        const merged = new Uint8Array(head.length + take);
        merged.set(head, 0);
        merged.set(value.subarray(0, take), head.length);
        head = merged;
      }
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error(`Download aborted: exceeded ${(maxBytes / 1048576).toFixed(0)} MB Worker memory cap.`);
      }
      blobParts.push(value);
    }
    if (total === 0) throw new Error('Downloaded file was empty (0 bytes).');
    return { blobParts, sizeBytes: total, head };
  } finally {
    reader.releaseLock();
  }
}

async function peekMagicBytes(body: ReadableStream<Uint8Array>): Promise<{ head: Uint8Array; cancel: () => Promise<void> }> {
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
  constructor(body: ReadableStream<Uint8Array>) { this.reader = body.getReader(); }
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
      if (done) { this.done = true; break; }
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
    for (const p of pieces) { merged.set(p, offset); offset += p.byteLength; }
    return merged;
  }
  async close(): Promise<void> {
    try { if (!this.done) await this.reader.cancel().catch(() => {}); }
    finally { this.reader.releaseLock(); }
  }
}

async function getReusableBlob(file: FileState, maxBytes: number): Promise<Blob> {
  if (file.cachedBlob) return file.cachedBlob;
  const res = await safeFetchWithRedirects(file.sourceUrl, { method: file.requestMethod, headers: file.requestHeaders });
  if (!res.ok || !res.body) { await res.body?.cancel().catch(() => {}); throw new Error(`Re-download failed (${res.status}).`); }
  const { blobParts } = await readStreamBounded(res.body, Math.min(maxBytes, MAX_BUFFERED_RAM_BYTES));
  const blob = new Blob(blobParts as BlobPart[], { type: file.mimeType });
  if (blob.size <= DIRECT_UPLOAD_THRESHOLD) file.cachedBlob = blob;
  return blob;
}

async function uploadResumableToFacebook(endpoint: string, accessToken: string, title: string, caption: string, file: FileState) {
  const res = await safeFetchWithRedirects(file.sourceUrl, { method: file.requestMethod, headers: file.requestHeaders });
  if (!res.ok || !res.body) { await res.body?.cancel().catch(() => {}); throw new Error(`Video stream fetch failed (${res.status}).`); }
  const contentLength = file.contentLength || Number(res.headers.get('content-length') || 0);
  if (contentLength <= 0) { await res.body.cancel().catch(() => {}); throw new Error('Content-Length missing for >15 MB resumable upload.'); }

  const startForm = new FormData();
  startForm.append('access_token', accessToken);
  startForm.append('upload_phase', 'start');
  startForm.append('file_size', String(contentLength));
  const startRes = await fetch(endpoint, { method: 'POST', body: startForm, signal: AbortSignal.timeout(30_000) });
  const startJson = (await startRes.json().catch(() => ({}))) as { upload_session_id?: string; video_id?: string; start_offset?: string; end_offset?: string; error?: { message?: string } };
  if (!startRes.ok || startJson.error || !startJson.upload_session_id) {
    await res.body.cancel().catch(() => {});
    throw new Error(startJson.error?.message || `Facebook resumable start failed (${startRes.status}).`);
  }

  let currentStart = Number(startJson.start_offset ?? 0);
  let currentEnd = Number(startJson.end_offset ?? contentLength);
  let sentBytes = 0;
  const chunkReader = new StreamChunkReader(res.body);
  try {
    while (currentStart < contentLength) {
      const chunk = await chunkReader.readExactUpTo(Math.min(Math.max(0, currentEnd - currentStart), RESUMABLE_CHUNK_BYTES));
      if (chunk.byteLength === 0) break;
      const trForm = new FormData();
      trForm.append('access_token', accessToken);
      trForm.append('upload_phase', 'transfer');
      trForm.append('upload_session_id', startJson.upload_session_id);
      trForm.append('start_offset', String(currentStart));
      trForm.append('video_file_chunk', new Blob([chunk as BlobPart], { type: 'application/octet-stream' }), `chunk${file.extension}`);
      const trRes = await fetch(endpoint, { method: 'POST', body: trForm, signal: AbortSignal.timeout(90_000) });
      const trJson = (await trRes.json().catch(() => ({}))) as { start_offset?: string; end_offset?: string; error?: { message?: string } };
      if (!trRes.ok || trJson.error) throw new Error(trJson.error?.message || `Facebook transfer failed (${trRes.status}).`);
      sentBytes += chunk.byteLength;
      currentStart = Number(trJson.start_offset ?? currentStart + chunk.byteLength);
      currentEnd = Number(trJson.end_offset ?? contentLength);
    }
  } finally {
    await chunkReader.close();
  }

  const finForm = new FormData();
  finForm.append('access_token', accessToken);
  finForm.append('upload_phase', 'finish');
  finForm.append('upload_session_id', startJson.upload_session_id);
  if (title) finForm.append('title', title);
  if (caption) finForm.append('description', caption);
  const finRes = await fetch(endpoint, { method: 'POST', body: finForm, signal: AbortSignal.timeout(45_000) });
  const finJson = (await finRes.json().catch(() => ({}))) as { success?: boolean; error?: { message?: string } };
  if (!finRes.ok || finJson.error || finJson.success === false) throw new Error(finJson.error?.message || `Facebook finish failed (${finRes.status}).`);
  return { videoId: startJson.video_id ?? null, sizeBytes: sentBytes };
}

async function uploadToYouTube(params: {
  slug: string;
  config: Record<string, string>;
  state: ExecState;
  ctx: Record<string, unknown>;
}): Promise<Record<string, unknown>> {
  const { slug, config, state, ctx } = params;
  const accessToken = await resolveSecret(config.access_token);
  if (!accessToken) throw new Error('YouTube OAuth Access Token is required.');

  const isShort = slug === 'youtube_upload_shorts';
  let title = interpolateTemplate(config.title || '', ctx).trim();
  if (!title) throw new Error('YouTube Video Title is required.');
  if (isShort && !/#shorts/i.test(title)) {
    title = `${title} #Shorts`.slice(0, 100);
  }
  let description = interpolateTemplate(config.description || '', ctx);
  if (isShort && !/#shorts/i.test(description)) {
    description = `${description}\n#Shorts`.trim();
  }
  const tags = interpolateTemplate(config.tags || '', ctx)
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  const privacy = config.privacy_status || (isShort ? 'public' : 'private');
  const categoryId = config.category_id || '22';
  const madeForKids = config.made_for_kids === 'true';

  const videoUrl = interpolateTemplate(config.video_url || '', ctx).trim();
  let videoBlob: Blob;
  if (state.file && !videoUrl) {
    videoBlob = await getReusableBlob(state.file, state.maxBytes);
  } else if (videoUrl) {
    const res = await safeFetchWithRedirects(videoUrl);
    if (!res.ok || !res.body) throw new Error(`Failed to fetch YouTube video URL (${res.status}).`);
    const dl = await readStreamBounded(res.body, Math.min(state.maxBytes, MAX_BUFFERED_RAM_BYTES));
    videoBlob = new Blob(dl.blobParts as BlobPart[], { type: 'video/mp4' });
    state.totalBytesTransferred += dl.sizeBytes;
  } else {
    throw new Error('Provide a Video URL or place "Download File" before YouTube Upload.');
  }

  const initRes = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Length': String(videoBlob.size),
      'X-Upload-Content-Type': videoBlob.type || 'video/mp4',
    },
    body: JSON.stringify({
      snippet: { title: title.slice(0, 100), description: description.slice(0, 5000), tags, categoryId },
      status: { privacyStatus: privacy, selfDeclaredMadeForKids: madeForKids },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const uploadLocation = initRes.headers.get('location');
  if (!initRes.ok || !uploadLocation) {
    const errTxt = await initRes.text().catch(() => '');
    throw new Error(`YouTube init failed (${initRes.status}): ${errTxt.slice(0, 220)}`);
  }

  const putRes = await fetch(uploadLocation, {
    method: 'PUT',
    headers: {
      'Content-Type': videoBlob.type || 'video/mp4',
      'Content-Length': String(videoBlob.size),
    },
    body: videoBlob,
    signal: AbortSignal.timeout(120_000),
  });
  const ytJson = (await putRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (!putRes.ok || ytJson.error) {
    throw new Error(ytJson.error?.message || `YouTube upload failed (${putRes.status}).`);
  }
  const vid = ytJson.id || '';
  return isShort
    ? { youtube_video_id: vid, shorts_url: vid ? `https://youtube.com/shorts/${vid}` : '' }
    : { youtube_video_id: vid, youtube_url: vid ? `https://youtu.be/${vid}` : '' };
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

  const rawChat = interpolateTemplate(config.chat_id || '', ctx);
  const rawThread = interpolateTemplate(config.thread_id || '', ctx);
  const target = normalizeTelegramTarget(rawChat, rawThread);
  if (!target.chatId) throw new Error('Telegram Chat ID is required.');

  const parseMode = config.parse_mode ?? '';
  const silent = config.disable_notification === 'true';

  if (slug === 'telegram_edit_message') {
    const messageId = Number(interpolateTemplate(config.message_id || '', ctx));
    const text = interpolateTemplate(config.text || '', ctx);
    const res = await fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: target.chatId, message_id: messageId, text }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
    if (!res.ok || !j.ok) throw new Error(j.description || `Telegram editMessage failed (${res.status})`);
    return { ok: true, message_id: messageId };
  }

  if (slug === 'telegram_delete_message') {
    const messageId = Number(interpolateTemplate(config.message_id || '', ctx));
    const res = await fetch(`https://api.telegram.org/bot${botToken}/deleteMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: target.chatId, message_id: messageId }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
    if (!res.ok || !j.ok) throw new Error(j.description || `Telegram deleteMessage failed (${res.status})`);
    return { ok: true, deleted_message_id: messageId };
  }

  if (slug === 'telegram_send_message') {
    const text = interpolateTemplate(config.text || '', ctx);
    const body: Record<string, unknown> = {
      chat_id: target.chatId,
      text: text || '(empty message)',
      disable_notification: silent,
      disable_web_page_preview: config.disable_web_page_preview === 'true',
    };
    if (parseMode) body.parse_mode = parseMode;
    if (target.threadId) body.message_thread_id = target.threadId;
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string; result?: { message_id?: number } };
    if (!res.ok || !j.ok) throw new Error(j.description || `Telegram sendMessage failed (${res.status})`);
    return { message_id: j.result?.message_id ?? null, telegram_method: 'sendMessage', ok: true, ...(target.note ? { note: target.note } : {}) };
  }

  let method: 'sendVideo' | 'sendPhoto' | 'sendAudio' | 'sendDocument' | 'sendAnimation' | 'sendMessage' = 'sendDocument';
  let fieldKey = 'document';
  if (slug === 'telegram_send_video') { method = 'sendVideo'; fieldKey = 'video'; }
  else if (slug === 'telegram_send_photo') { method = 'sendPhoto'; fieldKey = 'photo'; }
  else if (slug === 'telegram_send_audio') { method = 'sendAudio'; fieldKey = 'audio'; }
  else if (slug === 'telegram_send_document') { method = 'sendDocument'; fieldKey = 'document'; }
  else if (slug === 'telegram_send_animation') { method = 'sendAnimation'; fieldKey = 'animation'; }
  else if (slug === 'telegram_auto_send') {
    const fType = state.file?.fileType;
    if (fType === 'video') { method = 'sendVideo'; fieldKey = 'video'; }
    else if (fType === 'audio') { method = 'sendAudio'; fieldKey = 'audio'; }
    else if (fType === 'image') { method = 'sendPhoto'; fieldKey = 'photo'; }
    else if (fType) { method = 'sendDocument'; fieldKey = 'document'; }
    else if (!interpolateTemplate(config.media_url || '', ctx).trim()) method = 'sendMessage';
  }

  const caption = interpolateTemplate(config.caption || '', ctx);
  if (method === 'sendMessage') {
    const body: Record<string, unknown> = { chat_id: target.chatId, text: caption || 'Sparkflow trigger received.', disable_notification: silent };
    if (parseMode) body.parse_mode = parseMode;
    if (target.threadId) body.message_thread_id = target.threadId;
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
  form.append('chat_id', target.chatId);
  if (target.threadId) form.append('message_thread_id', String(target.threadId));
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
    result?: { message_id?: number; video?: { file_id?: string }; document?: { file_id?: string }; photo?: { file_id?: string }[] };
  };
  if (!res.ok || !j.ok) throw new Error(j.description || `Telegram ${method} failed (${res.status})`);
  const fid =
    j.result?.video?.file_id ||
    j.result?.document?.file_id ||
    (Array.isArray(j.result?.photo) ? j.result?.photo[j.result.photo.length - 1]?.file_id : null) ||
    null;
  return {
    message_id: j.result?.message_id ?? null,
    file_id: fid,
    telegram_method: method,
    ok: true,
    ...(target.note ? { note: target.note } : {}),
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

  const extra = await executeExtraModule({ step, workflowId: state.workflowId, ctx });
  if (extra.handled) {
    return { output: extra.output ?? {}, stopBranch: extra.stopBranch };
  }

  if (slug === 'webhook_trigger' || slug === 'schedule_trigger' || slug === 'manual_trigger') {
    return { output: { ...state.payload } };
  }

  if (slug === 'http_downloader') {
    const rawMapping = cfg.url_field || '';
    const resolvedUrl = (rawMapping.includes('{{') ? interpolateTemplate(rawMapping, ctx) : String(resolveVariable(rawMapping, ctx) ?? rawMapping)).trim();
    if (!resolvedUrl) throw new Error(`HTTP File Downloader: missing URL for "${rawMapping}".`);
    const method = cfg.method === 'POST' ? 'POST' : 'GET';
    const headersMap: Record<string, string> = {};
    for (const [k, v] of Object.entries(parseKeyValueConfig(cfg.headers))) headersMap[k] = interpolateTemplate(v, ctx);
    if (cfg.auth_type === 'bearer' && cfg.auth_token) headersMap.Authorization = `Bearer ${await resolveSecret(cfg.auth_token)}`;
    else if (cfg.auth_type === 'api_key' && cfg.auth_token) headersMap[cfg.auth_header_name || 'X-API-Key'] = await resolveSecret(cfg.auth_token);

    const res = await safeFetchWithRedirects(resolvedUrl, { method, headers: headersMap });
    if (!res.ok || !res.body) { await res.body?.cancel().catch(() => {}); throw new Error(`HTTP download failed (${res.status} ${res.statusText}).`); }
    const contentLength = Number(res.headers.get('content-length') || 0);
    if (contentLength > state.maxBytes) { await res.body.cancel().catch(() => {}); throw new Error(`File size exceeds admin limit (${(state.maxBytes / 1048576).toFixed(0)} MB).`); }

    let cachedBlob: Blob | null = null;
    let sizeBytes = contentLength;
    let magicBytes: Uint8Array = new Uint8Array(0);
    if (contentLength <= DIRECT_UPLOAD_THRESHOLD) {
      const dl = await readStreamBounded(res.body, Math.min(state.maxBytes, MAX_BUFFERED_RAM_BYTES));
      sizeBytes = dl.sizeBytes;
      magicBytes = dl.head;
      cachedBlob = new Blob(dl.blobParts as BlobPart[]);
    } else {
      const peek = await peekMagicBytes(res.body);
      magicBytes = peek.head;
      await peek.cancel();
    }

    const detected = detectFileInfo({
      url: res.url || resolvedUrl,
      contentTypeHeader: res.headers.get('content-type'),
      contentDispositionHeader: res.headers.get('content-disposition'),
      magicBytes,
      customFileName: interpolateTemplate(cfg.custom_filename || '', ctx).trim() || null,
      fallbackMime: cfg.content_type || null,
    });
    if (cachedBlob) cachedBlob = new Blob([cachedBlob], { type: detected.mimeType });
    state.file = {
      sourceUrl: resolvedUrl, requestMethod: method, requestHeaders: headersMap,
      contentLength: contentLength || sizeBytes, sizeBytes,
      fileName: detected.fileName, extension: detected.extension,
      mimeType: detected.mimeType, fileType: detected.fileType,
      fileLabel: detected.fileLabel, cachedBlob,
    };
    state.totalBytesTransferred += sizeBytes;
    return {
      output: {
        file_name: detected.fileName, file_extension: detected.extension,
        file_type: detected.fileType, file_label: detected.fileLabel,
        mime_type: detected.mimeType, file_size_bytes: sizeBytes,
        file_size_mb: Number((sizeBytes / 1048576).toFixed(2)), source_url: resolvedUrl,
      },
    };
  }

  if (slug === 'http_request') {
    const rawUrl = interpolateTemplate(cfg.url || '', ctx).trim();
    if (!rawUrl) throw new Error('HTTP Request: URL is required.');
    const targetUrl = new URL(rawUrl);
    for (const [k, v] of Object.entries(parseKeyValueConfig(cfg.query_params))) targetUrl.searchParams.set(k, interpolateTemplate(v, ctx));
    const method = (cfg.method || 'GET').toUpperCase();
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(parseKeyValueConfig(cfg.headers))) headers[k] = interpolateTemplate(v, ctx);
    if (cfg.auth_type === 'bearer' && cfg.auth_secret) headers.Authorization = `Bearer ${await resolveSecret(cfg.auth_secret)}`;
    else if (cfg.auth_type === 'api_key' && cfg.auth_secret) headers[cfg.auth_header_name || 'X-API-Key'] = await resolveSecret(cfg.auth_secret);
    else if (cfg.auth_type === 'basic' && cfg.auth_secret) headers.Authorization = `Basic ${btoa(await resolveSecret(cfg.auth_secret))}`;

    let body: string | undefined;
    if (['POST', 'PUT', 'PATCH'].includes(method) && cfg.body) {
      const rendered = interpolateTemplate(cfg.body, ctx);
      if (cfg.body_type === 'form') { headers['Content-Type'] = headers['Content-Type'] || 'application/x-www-form-urlencoded'; body = new URLSearchParams(parseKeyValueConfig(rendered)).toString(); }
      else if (cfg.body_type === 'raw') { headers['Content-Type'] = headers['Content-Type'] || 'text/plain'; body = rendered; }
      else { headers['Content-Type'] = headers['Content-Type'] || 'application/json'; body = rendered; }
    }
    const res = await safeFetchWithRedirects(targetUrl.toString(), { method, headers, body });
    const text = await res.text();
    let parsedJson: unknown = null;
    try { parsedJson = JSON.parse(text); } catch { parsedJson = null; }
    if (!res.ok && cfg.fail_on_error !== 'false') throw new Error(`HTTP Request failed (${res.status}): ${text.slice(0, 200)}`);
    return { output: { status: res.status, ok: res.ok, json: parsedJson, body: text.slice(0, 3000) } };
  }

  if (slug === 'flow_filter') {
    const passed = evaluateCondition({ field: cfg.field || '', operator: (cfg.operator || 'equals') as ConditionOperator, value: cfg.value || '' }, ctx);
    return { output: { passed }, stopBranch: !passed };
  }

  if (slug === 'flow_set_variable') {
    const keyName = (cfg.key_name || 'value').trim();
    let val: unknown = interpolateTemplate(cfg.value_template || '', ctx);
    const t = cfg.transform || 'none';
    if (t === 'trim') val = String(val).trim();
    else if (t === 'uppercase') val = String(val).toUpperCase();
    else if (t === 'lowercase') val = String(val).toLowerCase();
    else if (t === 'slugify') val = String(val).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    else if (t === 'length') val = String(val).length;
    else if (t === 'json_stringify') val = JSON.stringify(val);
    else if (t === 'json_parse') { try { val = JSON.parse(String(val)); } catch { /* keep string */ } }
    const out: Record<string, unknown> = { [keyName]: val, value: val };
    if (cfg.extra_json?.trim()) { try { Object.assign(out, JSON.parse(interpolateTemplate(cfg.extra_json, ctx))); } catch { /* ignore */ } }
    return { output: out };
  }

  if (slug === 'flow_aggregator') {
    const raw = resolveVariable(cfg.source_field || '', ctx);
    const arr = Array.isArray(raw) ? raw : raw !== undefined ? [raw] : [];
    const joined = arr.map((x) => (typeof x === 'object' ? JSON.stringify(x) : String(x))).join((cfg.separator || '\n').replace(/\\n/g, '\n'));
    const outKey = (cfg.output_key || 'combined_text').trim();
    return { output: { [outKey]: joined, combined_text: joined, count: arr.length } };
  }

  if (slug === 'flow_delay') {
    const secs = Math.min(10, Math.max(0, Number(cfg.seconds || 1)));
    await new Promise((r) => setTimeout(r, secs * 1000));
    return { output: { slept_ms: Math.round(secs * 1000) } };
  }

  if (slug === 'flow_router' || slug === 'flow_switch') {
    const branches = step.branches ?? [];
    if (branches.length === 0) return { output: { matched_branches: 0, branch_results: [] } };
    const conditional = branches.filter((b) => b.mode !== 'fallback');
    const fallbacks = branches.filter((b) => b.mode === 'fallback');
    let matched = conditional.filter((br) => {
      if (slug === 'flow_switch' && cfg.switch_field) {
        const sw = String(cfg.switch_field.includes('{{') ? interpolateTemplate(cfg.switch_field, ctx) : resolveVariable(cfg.switch_field, ctx) ?? '');
        return evaluateBranch(br, { ...ctx, switch_value: sw });
      }
      return evaluateBranch(br, ctx);
    });
    if (matched.length === 0 && fallbacks.length > 0) matched = fallbacks;

    const runBranch = async (br: typeof branches[number]) => {
      const brState = cloneStateForBranch(state);
      await executeStepList(br.steps ?? [], brState, br.label);
      return { branch: br.label, fbVideoId: brState.fbVideoId };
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
        if (res.status === 'fulfilled') {
          if (res.value.fbVideoId) state.fbVideoId = res.value.fbVideoId;
          branchResults.push({ branch: matched[idx].label, ok: true });
        } else {
          const msg = res.reason instanceof Error ? res.reason.message : String(res.reason);
          branchResults.push({ branch: matched[idx].label, ok: false, error: msg });
          errors.push(`[${matched[idx].label}] ${msg}`);
        }
      });
      if (errors.length > 0) throw new Error(`Router branch failure: ${errors.join(' | ')}`);
    }
    return { output: { matched_branches: matched.length, branch_results: branchResults } };
  }

  if (slug === 'flow_split_iterator') {
    const rawVal = resolveVariable(cfg.array_field || '', ctx);
    let items: unknown[] = [];
    if (Array.isArray(rawVal)) items = rawVal;
    else if (typeof rawVal === 'string' && rawVal.trim()) items = rawVal.split((cfg.delimiter || ',').replace(/\\n/g, '\n')).map((s) => s.trim()).filter(Boolean);
    else if (rawVal !== undefined && rawVal !== null) items = [rawVal];
    const slice = items.slice(0, Math.min(25, Math.max(1, Number(cfg.max_items || 10))));
    const loopSteps = step.children?.length ? step.children : remainingSiblings;
    for (let i = 0; i < slice.length; i++) {
      const itemState = cloneStateForBranch(state);
      const itemVal = slice[i];
      itemState.flat = { ...itemState.flat, item: itemVal, item_index: i, total_items: slice.length, ...(itemVal && typeof itemVal === 'object' ? (itemVal as Record<string, unknown>) : {}) };
      await executeStepList(loopSteps, itemState, `${branchLabel ? branchLabel + ' / ' : ''}Item ${i + 1}`);
      if (itemState.fbVideoId) state.fbVideoId = itemState.fbVideoId;
      state.totalBytesTransferred += itemState.totalBytesTransferred;
    }
    return { output: { total_items: slice.length, item: slice[0] ?? null, item_index: 0 }, consumedSiblings: !step.children?.length && remainingSiblings.length > 0 };
  }

  if (slug.startsWith('telegram_')) return { output: await sendTelegramAction({ slug, config: cfg, state, ctx }) };

  // FACEBOOK
  if (slug === 'facebook_video_uploader') {
    if (!state.file) throw new Error('Add "Download File" before Facebook Video Upload.');
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    if (!/^[0-9]+$/.test(pageId)) throw new Error('Facebook Page ID must contain digits only.');
    const accessToken = await resolveSecret(cfg.page_access_token);
    if (!accessToken) throw new Error('Facebook Page Access Token is missing.');
    const title = interpolateTemplate(cfg.title || '', ctx).trim();
    const caption = interpolateTemplate(cfg.caption || '', ctx);
    const endpoint = `https://graph-video.facebook.com/v21.0/${encodeURIComponent(pageId)}/videos`;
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
    if (!fbRes.ok || fbJson.error) throw new Error(fbJson.error?.message || `Facebook API error (${fbRes.status}).`);
    state.fbVideoId = fbJson.id ?? null;
    return { output: { fb_video_id: fbJson.id ?? null, size_bytes: blob.size } };
  }

  if (slug === 'facebook_reel_uploader') {
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    const token = await resolveSecret(cfg.page_access_token);
    if (!pageId || !token) throw new Error('Facebook Page ID and Token required.');
    const startRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/video_reels`, {
      method: 'POST',
      body: new URLSearchParams({ upload_phase: 'start', access_token: token }),
      signal: AbortSignal.timeout(25_000),
    });
    const startJson = (await startRes.json().catch(() => ({}))) as { video_id?: string; upload_url?: string; error?: { message?: string } };
    if (!startRes.ok || startJson.error || !startJson.video_id) throw new Error(startJson.error?.message || `FB Reel start failed (${startRes.status}).`);
    const videoUrl = interpolateTemplate(cfg.video_url || '', ctx).trim();
    if (videoUrl) {
      const upRes = await fetch(`https://rupload.facebook.com/video-upload/v21.0/${startJson.video_id}`, {
        method: 'POST',
        headers: { Authorization: `OAuth ${token}`, file_url: videoUrl },
        signal: AbortSignal.timeout(90_000),
      });
      if (!upRes.ok) throw new Error(`FB Reel file_url upload failed (${upRes.status}).`);
    } else if (state.file) {
      const blob = await getReusableBlob(state.file, state.maxBytes);
      const upRes = await fetch(`https://rupload.facebook.com/video-upload/v21.0/${startJson.video_id}`, {
        method: 'POST',
        headers: { Authorization: `OAuth ${token}`, offset: '0', file_size: String(blob.size) },
        body: blob,
        signal: AbortSignal.timeout(90_000),
      });
      if (!upRes.ok) throw new Error(`FB Reel binary upload failed (${upRes.status}).`);
    } else {
      throw new Error('Provide Video URL or Download File before Facebook Reel Upload.');
    }
    const finRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/video_reels`, {
      method: 'POST',
      body: new URLSearchParams({
        upload_phase: 'finish',
        access_token: token,
        video_id: startJson.video_id,
        video_state: 'PUBLISHED',
        description: interpolateTemplate(cfg.description || '', ctx),
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const finJson = (await finRes.json().catch(() => ({}))) as { success?: boolean; error?: { message?: string } };
    if (!finRes.ok || finJson.error) throw new Error(finJson.error?.message || `FB Reel finish failed (${finRes.status}).`);
    state.fbVideoId = startJson.video_id;
    return { output: { fb_reel_id: startJson.video_id } };
  }

  if (slug === 'facebook_photo_upload') {
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    const token = await resolveSecret(cfg.page_access_token);
    if (!pageId || !token) throw new Error('Facebook Page ID and Token required.');
    const imageUrl = interpolateTemplate(cfg.image_url || '', ctx).trim();
    const caption = interpolateTemplate(cfg.caption || '', ctx);
    const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/photos`;
    let res: Response;
    if (state.file && !imageUrl) {
      const blob = await getReusableBlob(state.file, state.maxBytes);
      const form = new FormData();
      form.append('access_token', token);
      form.append('caption', caption);
      form.append('source', blob, state.file.fileName);
      res = await fetch(endpoint, { method: 'POST', body: form, signal: AbortSignal.timeout(45_000) });
    } else if (imageUrl) {
      res = await fetch(endpoint, { method: 'POST', body: new URLSearchParams({ access_token: token, caption, url: imageUrl }), signal: AbortSignal.timeout(30_000) });
    } else {
      throw new Error('Provide Image URL or Download File before Facebook Photo Upload.');
    }
    const j = (await res.json().catch(() => ({}))) as { id?: string; post_id?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Facebook photo upload failed (${res.status}).`);
    return { output: { post_id: j.post_id || j.id || null } };
  }

  if (slug === 'facebook_post_creator') {
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    const token = await resolveSecret(cfg.page_access_token);
    if (!pageId || !token) throw new Error('Facebook Page ID and Token required.');
    const edge = cfg.post_type === 'photos' ? 'photos' : 'feed';
    const message = interpolateTemplate(cfg.message || '', ctx);
    const linkOrPhoto = interpolateTemplate(cfg.link_or_photo_url || '', ctx).trim();
    const params = new URLSearchParams({ access_token: token });
    if (edge === 'photos') { params.set('caption', message); if (linkOrPhoto) params.set('url', linkOrPhoto); }
    else { params.set('message', message); if (linkOrPhoto) params.set('link', linkOrPhoto); }
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}/${edge}`, { method: 'POST', body: params, signal: AbortSignal.timeout(30_000) });
    const j = (await res.json().catch(() => ({}))) as { id?: string; post_id?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Facebook post failed (${res.status}).`);
    return { output: { post_id: j.post_id || j.id || null } };
  }

  if (slug === 'facebook_get_page_info') {
    const pageId = interpolateTemplate(cfg.page_id || '', ctx).trim();
    const token = await resolveSecret(cfg.page_access_token);
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(pageId)}?fields=id,name,followers_count,fan_count&access_token=${encodeURIComponent(token)}`, { signal: AbortSignal.timeout(15_000) });
    const j = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Facebook get info failed (${res.status}).`);
    return { output: j };
  }

  // YOUTUBE
  if (slug === 'youtube_upload_long' || slug === 'youtube_upload_shorts') {
    return { output: await uploadToYouTube({ slug, config: cfg, state, ctx }) };
  }
  if (slug === 'youtube_update_video') {
    const token = await resolveSecret(cfg.access_token);
    const videoId = interpolateTemplate(cfg.video_id || '', ctx).trim();
    const res = await fetch('https://www.googleapis.com/youtube/v3/videos?part=snippet,status', {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: videoId,
        snippet: { title: interpolateTemplate(cfg.title || '', ctx), description: interpolateTemplate(cfg.description || '', ctx), categoryId: '22' },
        status: { privacyStatus: cfg.privacy_status || 'public' },
      }),
      signal: AbortSignal.timeout(25_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `YouTube update failed (${res.status}).`);
    return { output: { youtube_video_id: j.id || videoId } };
  }
  if (slug === 'youtube_post_comment') {
    const token = await resolveSecret(cfg.access_token);
    const videoId = interpolateTemplate(cfg.video_id || '', ctx).trim();
    const res = await fetch('https://www.googleapis.com/youtube/v3/commentThreads?part=snippet', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ snippet: { videoId, topLevelComment: { snippet: { textOriginal: interpolateTemplate(cfg.comment_text || '', ctx) } } } }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `YouTube comment failed (${res.status}).`);
    return { output: { comment_id: j.id ?? null } };
  }

  // INSTAGRAM
  if (slug === 'instagram_media_publisher' || slug === 'instagram_publish_photo' || slug === 'instagram_publish_story') {
    const igId = interpolateTemplate(cfg.ig_user_id || '', ctx).trim();
    const token = await resolveSecret(cfg.access_token);
    const mediaUrl = interpolateTemplate(cfg.media_url || '', ctx).trim();
    if (!igId || !token || !mediaUrl) throw new Error('Instagram ID, Token, and Media URL required.');
    const createParams = new URLSearchParams({ access_token: token });
    if (slug === 'instagram_publish_story') {
      createParams.set('media_type', 'STORIES');
      if (cfg.story_kind === 'VIDEO') createParams.set('video_url', mediaUrl);
      else createParams.set('image_url', mediaUrl);
    } else if (slug === 'instagram_publish_photo' || cfg.media_type === 'IMAGE') {
      createParams.set('image_url', mediaUrl);
      if (cfg.caption) createParams.set('caption', interpolateTemplate(cfg.caption, ctx));
    } else {
      createParams.set('media_type', 'REELS');
      createParams.set('video_url', mediaUrl);
      if (cfg.caption) createParams.set('caption', interpolateTemplate(cfg.caption, ctx));
    }
    const cRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, { method: 'POST', body: createParams, signal: AbortSignal.timeout(30_000) });
    const cJson = (await cRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!cRes.ok || cJson.error || !cJson.id) throw new Error(cJson.error?.message || `Instagram container failed (${cRes.status}).`);
    const pRes = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`, { method: 'POST', body: new URLSearchParams({ access_token: token, creation_id: cJson.id }), signal: AbortSignal.timeout(30_000) });
    const pJson = (await pRes.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!pRes.ok || pJson.error) throw new Error(pJson.error?.message || `Instagram publish failed (${pRes.status}).`);
    return { output: { ig_media_id: pJson.id ?? cJson.id } };
  }

  if (slug === 'instagram_publish_carousel') {
    const igId = interpolateTemplate(cfg.ig_user_id || '', ctx).trim();
    const token = await resolveSecret(cfg.access_token);
    const urls = interpolateTemplate(cfg.image_urls || '', ctx).split(/[\n,]+/).map((u) => u.trim()).filter(Boolean).slice(0, 10);
    if (!igId || !token || urls.length < 2) throw new Error('Instagram Carousel requires 2-10 Image URLs.');
    const childIds: string[] = [];
    for (const u of urls) {
      const cr = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
        method: 'POST',
        body: new URLSearchParams({ access_token: token, image_url: u, is_carousel_item: 'true' }),
        signal: AbortSignal.timeout(25_000),
      });
      const cj = (await cr.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
      if (!cr.ok || !cj.id) throw new Error(cj.error?.message || `Carousel item failed (${cr.status}).`);
      childIds.push(cj.id);
    }
    const pr = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media`, {
      method: 'POST',
      body: new URLSearchParams({ access_token: token, media_type: 'CAROUSEL', children: childIds.join(','), caption: interpolateTemplate(cfg.caption || '', ctx) }),
      signal: AbortSignal.timeout(30_000),
    });
    const pj = (await pr.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!pr.ok || !pj.id) throw new Error(pj.error?.message || `Carousel container failed (${pr.status}).`);
    const pub = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igId)}/media_publish`, {
      method: 'POST',
      body: new URLSearchParams({ access_token: token, creation_id: pj.id }),
      signal: AbortSignal.timeout(30_000),
    });
    const pubJson = (await pub.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!pub.ok || pubJson.error) throw new Error(pubJson.error?.message || `Carousel publish failed (${pub.status}).`);
    return { output: { ig_media_id: pubJson.id ?? pj.id } };
  }

  // X (TWITTER)
  if (slug === 'x_create_post') {
    const token = await resolveSecret(cfg.access_token);
    const text = interpolateTemplate(cfg.text || '', ctx).slice(0, 280);
    if (!token || !text) throw new Error('X access token and text required.');
    const bodyObj: Record<string, unknown> = { text };
    if (cfg.reply_to_tweet_id?.trim()) bodyObj.reply = { in_reply_to_tweet_id: cfg.reply_to_tweet_id.trim() };
    const res = await fetch('https://api.twitter.com/2/tweets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyObj),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { data?: { id?: string }; detail?: string };
    if (!res.ok) throw new Error(j.detail || `X API failed (${res.status}).`);
    return { output: { tweet_id: j.data?.id ?? null } };
  }

  // LINKEDIN
  if (slug === 'linkedin_create_post') {
    const token = await resolveSecret(cfg.access_token);
    const author = interpolateTemplate(cfg.author_urn || '', ctx).trim();
    const text = interpolateTemplate(cfg.text || '', ctx);
    const link = interpolateTemplate(cfg.article_url || '', ctx).trim();
    if (!token || !author || !text) throw new Error('LinkedIn token, Author URN, and text required.');
    const payload: Record<string, unknown> = {
      author,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: { text },
          shareMediaCategory: link ? 'ARTICLE' : 'NONE',
          ...(link ? { media: [{ status: 'READY', originalUrl: link }] } : {}),
        },
      },
      visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
    };
    const res = await fetch('https://api.linkedin.com/v2/ugcPosts', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Restli-Protocol-Version': '2.0.0' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(25_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(j.message || `LinkedIn API failed (${res.status}).`);
    return { output: { linkedin_post_id: j.id ?? null } };
  }

  // PINTEREST
  if (slug === 'pinterest_pin_creator') {
    const token = await resolveSecret(cfg.access_token);
    const boardId = interpolateTemplate(cfg.board_id || '', ctx).trim();
    const imageUrl = interpolateTemplate(cfg.image_url || '', ctx).trim();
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
  if (slug === 'pinterest_create_board') {
    const token = await resolveSecret(cfg.access_token);
    const res = await fetch('https://api.pinterest.com/v5/boards', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: interpolateTemplate(cfg.name || '', ctx), description: interpolateTemplate(cfg.description || '', ctx), privacy: cfg.privacy || 'PUBLIC' }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(j.message || `Pinterest board failed (${res.status}).`);
    return { output: { board_id: j.id ?? null } };
  }

  // TIKTOK
  if (slug === 'tiktok_publish_video') {
    const token = await resolveSecret(cfg.access_token);
    const videoUrl = interpolateTemplate(cfg.video_url || '', ctx).trim();
    const res = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify({
        post_info: { title: interpolateTemplate(cfg.title || '', ctx).slice(0, 2200), privacy_level: cfg.privacy_level || 'SELF_ONLY' },
        source_info: { source: 'PULL_FROM_URL', video_url: videoUrl },
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const j = (await res.json().catch(() => ({}))) as { data?: { publish_id?: string }; error?: { message?: string } };
    if (!res.ok || (j.error && j.error.message)) throw new Error(j.error?.message || `TikTok API failed (${res.status}).`);
    return { output: { publish_id: j.data?.publish_id ?? null } };
  }

  // THREADS
  if (slug === 'threads_create_post') {
    const uid = interpolateTemplate(cfg.threads_user_id || '', ctx).trim();
    const token = await resolveSecret(cfg.access_token);
    const params = new URLSearchParams({ access_token: token, media_type: cfg.media_type || 'TEXT', text: interpolateTemplate(cfg.text || '', ctx) });
    if (cfg.media_type === 'IMAGE') params.set('image_url', interpolateTemplate(cfg.media_url || '', ctx).trim());
    if (cfg.media_type === 'VIDEO') params.set('video_url', interpolateTemplate(cfg.media_url || '', ctx).trim());
    const cr = await fetch(`https://graph.threads.net/v1.0/${encodeURIComponent(uid)}/threads`, { method: 'POST', body: params, signal: AbortSignal.timeout(25_000) });
    const cj = (await cr.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!cr.ok || !cj.id) throw new Error(cj.error?.message || `Threads container failed (${cr.status}).`);
    const pr = await fetch(`https://graph.threads.net/v1.0/${encodeURIComponent(uid)}/threads_publish`, { method: 'POST', body: new URLSearchParams({ creation_id: cj.id, access_token: token }), signal: AbortSignal.timeout(25_000) });
    const pj = (await pr.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!pr.ok || pj.error) throw new Error(pj.error?.message || `Threads publish failed (${pr.status}).`);
    return { output: { threads_post_id: pj.id ?? cj.id } };
  }

  // REDDIT
  if (slug === 'reddit_submit_post') {
    const token = await resolveSecret(cfg.access_token);
    const sr = interpolateTemplate(cfg.subreddit || '', ctx).replace(/^r\//, '').trim();
    const kind = cfg.kind === 'link' ? 'link' : 'self';
    const form = new URLSearchParams({ sr, kind, title: interpolateTemplate(cfg.title || '', ctx), api_type: 'json' });
    if (kind === 'link') form.set('url', interpolateTemplate(cfg.text_or_url || '', ctx).trim());
    else form.set('text', interpolateTemplate(cfg.text_or_url || '', ctx));
    const res = await fetch('https://oauth.reddit.com/api/submit', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'User-Agent': 'Sparkflow/4.0' },
      body: form,
      signal: AbortSignal.timeout(25_000),
    });
    const j = (await res.json().catch(() => ({}))) as { json?: { data?: { url?: string }; errors?: unknown[] } };
    if (!res.ok || (j.json?.errors && j.json.errors.length > 0)) throw new Error(`Reddit post failed (${res.status}): ${JSON.stringify(j.json?.errors ?? j)}`);
    return { output: { reddit_url: j.json?.data?.url ?? '' } };
  }

  // BLUESKY
  if (slug === 'bluesky_create_post') {
    const handle = interpolateTemplate(cfg.handle || '', ctx).trim();
    const appPassword = await resolveSecret(cfg.app_password);
    const sessRes = await fetch('https://bsky.social/xrpc/com.atproto.server.createSession', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: handle, password: appPassword }),
      signal: AbortSignal.timeout(20_000),
    });
    const sess = (await sessRes.json().catch(() => ({}))) as { accessJwt?: string; did?: string; message?: string };
    if (!sessRes.ok || !sess.accessJwt || !sess.did) throw new Error(sess.message || `Bluesky auth failed (${sessRes.status}).`);
    const postRes = await fetch('https://bsky.social/xrpc/com.atproto.repo.createRecord', {
      method: 'POST',
      headers: { Authorization: `Bearer ${sess.accessJwt}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        repo: sess.did,
        collection: 'app.bsky.feed.post',
        record: { $type: 'app.bsky.feed.post', text: interpolateTemplate(cfg.text || '', ctx).slice(0, 300), createdAt: new Date().toISOString() },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const pj = (await postRes.json().catch(() => ({}))) as { uri?: string; message?: string };
    if (!postRes.ok) throw new Error(pj.message || `Bluesky post failed (${postRes.status}).`);
    return { output: { uri: pj.uri ?? '' } };
  }

  // WHATSAPP / DISCORD / SLACK
  if (slug === 'whatsapp_send_message') {
    const phoneId = interpolateTemplate(cfg.phone_number_id || '', ctx).trim();
    const token = await resolveSecret(cfg.access_token);
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneId)}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: interpolateTemplate(cfg.to_number || '', ctx).replace(/[^0-9]/g, ''),
        type: 'text',
        text: { body: interpolateTemplate(cfg.message || '', ctx) },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { messages?: { id?: string }[]; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `WhatsApp API failed (${res.status}).`);
    return { output: { wa_message_id: j.messages?.[0]?.id ?? null } };
  }

  if (slug === 'discord_webhook') {
    const url = await resolveSecret(cfg.webhook_url);
    await assertSafeExternalUrl(url);
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: interpolateTemplate(cfg.username || 'Sparkflow', ctx), content: interpolateTemplate(cfg.content || '', ctx).slice(0, 2000) }), signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`Discord webhook failed (${res.status}).`);
    return { output: { ok: true } };
  }

  if (slug === 'slack_webhook') {
    const url = await resolveSecret(cfg.webhook_url);
    await assertSafeExternalUrl(url);
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: interpolateTemplate(cfg.text || '', ctx) }), signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`Slack webhook failed (${res.status}).`);
    return { output: { ok: true } };
  }

  // PERSONAL GMAIL / EMAIL
  if (slug === 'email_gmail_send') {
    const toEmail = interpolateTemplate(cfg.to_email || '', ctx).trim();
    const subject = interpolateTemplate(cfg.subject || 'Sparkflow Message', ctx);
    const body = interpolateTemplate(cfg.body || '', ctx);
    if (cfg.delivery_method === 'relay') {
      await sendViaGmailAppsScriptRelay({ relayUrl: interpolateTemplate(cfg.relay_url || '', ctx), toEmail, subject, body });
    } else {
      await sendViaGmailAppPassword({
        gmailUser: interpolateTemplate(cfg.gmail_user || '', ctx),
        appPassword: await resolveSecret(cfg.app_password),
        toEmail, subject, body,
      });
    }
    return { output: { email_sent: true, to_email: toEmail } };
  }

  if (slug === 'email_send') {
    const toEmail = interpolateTemplate(cfg.to_email || '', ctx).trim();
    const subject = interpolateTemplate(cfg.subject || 'Sparkflow Notification', ctx);
    const body = interpolateTemplate(cfg.body || '', ctx);
    if (cfg.provider === 'system') {
      const profile = await fsGetDoc<Profile>(`profiles/${state.userId}`).catch(() => null);
      const via = await sendEmailFromSettings({ acct: profile?.alert_settings, toEmail, subject, body });
      return { output: { email_sent: true, via } };
    }
    await sendEmailViaRest({
      provider: cfg.provider === 'brevo' ? 'brevo' : 'resend',
      apiKey: await resolveSecret(cfg.api_key),
      fromEmail: interpolateTemplate(cfg.from_email || '', ctx).trim(),
      toEmail, subject, body,
    });
    return { output: { email_sent: true } };
  }

  // AI / BLOGGER / WORDPRESS / SHEETS / NOTION / AIRTABLE
  if (slug === 'ai_openai_compatible') {
    const endpoint = interpolateTemplate(cfg.endpoint || 'https://api.openai.com/v1/chat/completions', ctx).trim();
    await assertSafeExternalUrl(endpoint);
    const model = interpolateTemplate(cfg.model || 'gpt-4o-mini', ctx).trim();
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await resolveSecret(cfg.api_key)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          ...(cfg.system_prompt ? [{ role: 'system', content: interpolateTemplate(cfg.system_prompt, ctx) }] : []),
          { role: 'user', content: interpolateTemplate(cfg.user_prompt || '', ctx) },
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });
    const j = (await res.json().catch(() => ({}))) as { choices?: { message?: { content?: string } }[]; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `AI API error (${res.status}).`);
    return { output: { text: j.choices?.[0]?.message?.content ?? '', model } };
  }

  if (slug === 'blogger_create_post') {
    const blogId = interpolateTemplate(cfg.blog_id || '', ctx).trim();
    const token = await resolveSecret(cfg.access_token);
    const labels = interpolateTemplate(cfg.labels || '', ctx).split(',').map((s) => s.trim()).filter(Boolean);
    const isDraft = cfg.is_draft === 'true';
    const res = await fetch(`https://www.googleapis.com/blogger/v3/blogs/${encodeURIComponent(blogId)}/posts?isDraft=${isDraft}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: interpolateTemplate(cfg.title || '', ctx), content: interpolateTemplate(cfg.content || '', ctx), labels }),
      signal: AbortSignal.timeout(25_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; url?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Blogger post failed (${res.status}).`);
    return { output: { post_id: j.id ?? '', post_url: j.url ?? '' } };
  }

  if (slug === 'wordpress_create_post') {
    const siteUrl = interpolateTemplate(cfg.site_url || '', ctx).replace(/\/$/, '');
    await assertSafeExternalUrl(siteUrl);
    const auth = btoa(await resolveSecret(cfg.auth_basic));
    const res = await fetch(`${siteUrl}/wp-json/wp/v2/posts`, {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: interpolateTemplate(cfg.title || '', ctx), content: interpolateTemplate(cfg.content || '', ctx), status: cfg.status || 'draft' }),
      signal: AbortSignal.timeout(25_000),
    });
    const j = (await res.json().catch(() => ({}))) as { link?: string; message?: string };
    if (!res.ok) throw new Error(j.message || `WordPress post failed (${res.status}).`);
    return { output: { post_url: j.link ?? '' } };
  }

  if (slug === 'google_sheets_append') {
    const url = interpolateTemplate(cfg.webapp_url || '', ctx).trim();
    await assertSafeExternalUrl(url);
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: interpolateTemplate(cfg.row_json || '{}', ctx), signal: AbortSignal.timeout(20_000) });
    if (!res.ok) throw new Error(`Google Sheets webhook failed (${res.status}).`);
    return { output: { ok: true } };
  }

  if (slug === 'notion_create_page') {
    const res = await fetch('https://api.notion.com/v1/pages', {
      method: 'POST',
      headers: { Authorization: `Bearer ${await resolveSecret(cfg.api_key)}`, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parent: { database_id: interpolateTemplate(cfg.database_id || '', ctx).trim() },
        properties: { [interpolateTemplate(cfg.title_property || 'Name', ctx).trim()]: { title: [{ text: { content: interpolateTemplate(cfg.title || '', ctx) } }] } },
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok) throw new Error(j.message || `Notion API failed (${res.status}).`);
    return { output: { page_id: j.id ?? null } };
  }

  if (slug === 'airtable_create_record') {
    const baseId = interpolateTemplate(cfg.base_id || '', ctx).trim();
    const tableName = encodeURIComponent(interpolateTemplate(cfg.table_name || '', ctx).trim());
    const res = await fetch(`https://api.airtable.com/v0/${encodeURIComponent(baseId)}/${tableName}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await resolveSecret(cfg.api_key)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: JSON.parse(interpolateTemplate(cfg.fields_json || '{}', ctx)) }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Airtable failed (${res.status}).`);
    return { output: { record_id: j.id ?? null } };
  }

  // DYNAMIC JSON-IMPORTED CUSTOM MODULE
  const customDef = state.moduleMap.get(slug);
  if (customDef?.endpoint_template) {
    let targetUrl = customDef.endpoint_template;
    const bodyData: Record<string, string> = {};
    const templateVars: Record<string, unknown> = { ...ctx };
    for (const field of customDef.config_schema ?? []) {
      const raw = cfg[field.key] ?? field.default_value ?? '';
      const value = field.type === 'password_encrypted' && isEncrypted(raw) ? await decrypt(raw) : interpolateTemplate(raw, ctx);
      templateVars[field.key] = value;
      if (targetUrl.includes(`{${field.key}}`)) targetUrl = targetUrl.replaceAll(`{${field.key}}`, encodeURIComponent(value));
      else bodyData[field.key] = value;
    }
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (customDef.headers_template) {
      for (const [k, v] of Object.entries(customDef.headers_template)) headers[k] = interpolateTemplate(v, templateVars);
    }
    const safeTarget = await assertSafeExternalUrl(targetUrl);
    const method = customDef.http_method || 'POST';
    const renderedBody = customDef.body_template ? interpolateTemplate(customDef.body_template, templateVars) : JSON.stringify({ ...bodyData, payload: ctx });
    const customRes = await fetch(safeTarget.toString(), { method, headers, body: method === 'GET' ? undefined : renderedBody, signal: AbortSignal.timeout(30_000) });
    const text = await customRes.text();
    if (!customRes.ok) throw new Error(`Module "${customDef.name}" failed (${customRes.status}): ${text.slice(0, 200)}`);
    try { return { output: JSON.parse(text) as Record<string, unknown> }; }
    catch { return { output: { response_text: text.slice(0, 1000), status: customRes.status } }; }
  }

  return { output: { skipped: true, reason: `No handler found for module "${slug}"` } };
}

async function executeStepList(steps: WorkflowStep[], state: ExecState, branchLabel?: string): Promise<void> {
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
        attempts: 0,
      });
      continue;
    }

    const maxRetries = Math.max(0, Math.min(3, Number(step.retry_count || 0)));
    const stepStart = Date.now();
    let attempt = 0;
    let lastError = '';
    let succeeded = false;

    while (attempt <= maxRetries) {
      attempt += 1;
      try {
        const res = await executeSingleStep(step, state, branchLabel, steps.slice(i + 1));
        state.stepsMap[step.id] = res.output;
        state.flat = { ...state.flat, ...res.output };
        state.trace.push({
          step_id: step.id,
          module_slug: step.module_slug,
          label: step.label,
          branch_label: branchLabel,
          status: 'success',
          duration_ms: Date.now() - stepStart,
          attempts: attempt,
          output: res.output,
        });
        succeeded = true;
        if (res.stopBranch || res.consumedSiblings) return;
        break;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
        if (attempt <= maxRetries) {
          await new Promise((r) => setTimeout(r, attempt * 500));
        }
      }
    }

    if (!succeeded) {
      state.trace.push({
        step_id: step.id,
        module_slug: step.module_slug,
        label: step.label,
        branch_label: branchLabel,
        status: 'failed',
        duration_ms: Date.now() - stepStart,
        attempts: attempt,
        error: lastError,
      });

      if (step.continue_on_error) {
        state.flat = { ...state.flat, last_step_error: lastError, failed_step_label: step.label };
        continue;
      }

      const wrapped = new Error(lastError) as Error & { stepLabel?: string };
      wrapped.stepLabel = branchLabel ? `${branchLabel} -> ${step.label}` : step.label;
      throw wrapped;
    }
  }
}

export async function executeWorkflow(params: { workflow: Workflow; payload: Record<string, unknown>; isDryRun?: boolean }): Promise<ExecutionOutcome> {
  const startedAt = Date.now();
  const [settings, moduleRows] = await Promise.all([
    getSystemSettings(),
    fsQuery<ModuleDefinition>('module_definitions', { where: [{ field: 'is_active', op: 'EQUAL', value: true }] }),
  ]);
  const state: ExecState = {
    workflowId: params.workflow.id,
    userId: params.workflow.user_id,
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
    return { ok: true, bytesTransferred: state.totalBytesTransferred, fbVideoId: state.fbVideoId, durationMs: Date.now() - startedAt, stepOutputs: state.stepsMap, trace: state.trace };
  } catch (err) {
    const typed = err as Error & { stepLabel?: string };
    return { ok: false, bytesTransferred: state.totalBytesTransferred, fbVideoId: state.fbVideoId, durationMs: Date.now() - startedAt, failedStepLabel: typed.stepLabel || 'Execution Engine', errorMessage: typed.message || 'Unexpected execution failure.', stepOutputs: state.stepsMap, trace: state.trace };
  }
}
