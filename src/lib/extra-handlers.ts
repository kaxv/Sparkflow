import { decrypt, isEncrypted } from './crypto';
import { fsGetDoc, fsSetDoc } from './firebase/firestore-rest';
import { normalizeTelegramTarget } from './telegram-utils';
import { getByPath, interpolateTemplate, resolveVariable } from './template';
import { assertSafeExternalUrl } from './url-guard';
import type { WorkflowStep } from './types';

export interface ExtraHandlerResult {
  handled: boolean;
  output?: Record<string, unknown>;
  stopBranch?: boolean;
}

const enc = new TextEncoder();

async function resolveSecret(raw: string | undefined): Promise<string> {
  if (!raw) return '';
  return isEncrypted(raw) ? decrypt(raw) : raw;
}

async function sha256Hex(text: string): Promise<string> {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', enc.encode(text) as BufferSource);
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hmacSha256HexLocal(secret: string, text: string): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(secret) as BufferSource,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, enc.encode(text) as BufferSource);
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function extractXmlTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i');
  const m = re.exec(block);
  return m?.[1] ? decodeXmlEntities(m[1]) : '';
}

function parseRssOrAtom(xml: string, maxItems: number): Record<string, unknown>[] {
  const blocks: string[] = [];
  const itemRe = /<(?:item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/(?:item|entry)>/gi;
  let m: RegExpExecArray | null;
  while ((m = itemRe.exec(xml)) !== null && blocks.length < maxItems) {
    blocks.push(m[1]);
  }
  return blocks.map((b) => {
    let link = extractXmlTag(b, 'link');
    if (!link) {
      const hrefMatch = /<link[^>]+href=["']([^"']+)["']/i.exec(b);
      link = hrefMatch?.[1] || '';
    }
    return {
      title: extractXmlTag(b, 'title'),
      link,
      description: extractXmlTag(b, 'description') || extractXmlTag(b, 'summary'),
      pub_date: extractXmlTag(b, 'pubDate') || extractXmlTag(b, 'updated') || extractXmlTag(b, 'published'),
      id: extractXmlTag(b, 'guid') || extractXmlTag(b, 'id') || link,
    };
  });
}

export async function executeExtraModule(params: {
  step: WorkflowStep;
  workflowId: string;
  ctx: Record<string, unknown>;
}): Promise<ExtraHandlerResult> {
  const { step, workflowId, ctx } = params;
  const slug = step.module_slug;
  const cfg = step.config ?? {};

  // RSS / ATOM PARSER
  if (slug === 'rss_parse_feed') {
    const feedUrl = interpolateTemplate(cfg.feed_url || '', ctx).trim();
    if (!feedUrl) throw new Error('RSS Feed URL is required.');
    await assertSafeExternalUrl(feedUrl);
    const res = await fetch(feedUrl, {
      headers: { Accept: 'application/rss+xml, application/atom+xml, text/xml, */*' },
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new Error(`RSS fetch failed (${res.status}).`);
    const xml = await res.text();
    const maxItems = Math.min(25, Math.max(1, Number(cfg.max_items || 5)));
    const items = parseRssOrAtom(xml, maxItems);
    const first = items[0] ?? {};
    return { handled: true, output: { ...first, items, count: items.length } };
  }

  // JSON PARSER & PATH EXTRACTOR
  if (slug === 'json_parse_extract') {
    const raw = interpolateTemplate(cfg.json_input || '', ctx).trim();
    if (!raw) throw new Error('JSON input is empty.');
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new Error('Invalid JSON syntax in JSON Extractor.');
    }
    const path = (cfg.extract_path || '').trim();
    const extracted = path ? getByPath(parsed, path) : parsed;
    const outKey = (cfg.output_key || 'extracted').trim() || 'extracted';
    return { handled: true, output: { parsed, [outKey]: extracted, extracted } };
  }

  // TEXT TOOLS
  if (slug === 'text_tools') {
    const input = interpolateTemplate(cfg.input_text || '', ctx);
    const op = cfg.operation || 'strip_markdown_hashtags';
    let result = input;
    let items: string[] | undefined;

    if (op === 'strip_markdown_hashtags') {
      result = input
        .replace(/\*+/g, '')
        .replace(/(^|\s)#[a-zA-Z0-9_]+/g, ' ')
        .replace(/[ \t]{2,}/g, ' ')
        .trim();
    } else if (op === 'strip_html') {
      result = input.replace(/<[^>]+>/g, ' ').replace(/\s{2,}/g, ' ').trim();
    } else if (op === 'replace') {
      const find = interpolateTemplate(cfg.find_pattern || '', ctx);
      const rep = interpolateTemplate(cfg.replace_with || '', ctx);
      result = find ? input.split(find).join(rep) : input;
    } else if (op === 'regex_extract') {
      const pat = interpolateTemplate(cfg.find_pattern || '', ctx);
      try {
        const match = new RegExp(pat, 'i').exec(input);
        result = match?.[1] ?? match?.[0] ?? '';
      } catch {
        throw new Error(`Invalid regex pattern: ${pat}`);
      }
    } else if (op === 'truncate') {
      const maxLen = Math.max(1, Number(cfg.max_length || 280));
      result = input.length > maxLen ? `${input.slice(0, maxLen - 1)}…` : input;
    } else if (op === 'split') {
      const sep = (cfg.find_pattern || ',').replace(/\\n/g, '\n');
      items = input.split(sep).map((s) => s.trim()).filter(Boolean);
    }

    const words = input.trim() ? input.trim().split(/\s+/).length : 0;
    return {
      handled: true,
      output: {
        result,
        ...(items ? { items } : {}),
        char_count: result.length,
        word_count: words,
      },
    };
  }

  // SAFE MATH EVALUATOR (NO eval!)
  if (slug === 'math_evaluate') {
    const a = Number(interpolateTemplate(cfg.value_a || '0', ctx));
    const b = Number(interpolateTemplate(cfg.value_b || '0', ctx));
    const decimals = Math.min(8, Math.max(0, Number(cfg.decimals ?? 2)));
    const op = cfg.operation || 'add';
    let rawRes = 0;
    switch (op) {
      case 'add': rawRes = a + b; break;
      case 'subtract': rawRes = a - b; break;
      case 'multiply': rawRes = a * b; break;
      case 'divide':
        if (b === 0) throw new Error('Math divide by zero.');
        rawRes = a / b;
        break;
      case 'modulo': rawRes = b === 0 ? 0 : a % b; break;
      case 'percentage': rawRes = b === 0 ? 0 : (a / b) * 100; break;
      case 'power': rawRes = Math.pow(a, b); break;
      case 'round': rawRes = Math.round(a); break;
      case 'floor': rawRes = Math.floor(a); break;
      case 'ceil': rawRes = Math.ceil(a); break;
      case 'abs': rawRes = Math.abs(a); break;
      case 'min': rawRes = Math.min(a, b); break;
      case 'max': rawRes = Math.max(a, b); break;
      default: rawRes = a;
    }
    const result = Number(rawRes.toFixed(decimals));
    return { handled: true, output: { result } };
  }

  // DATE & TIME FORMATTER
  if (slug === 'date_format_ist') {
    const rawDate = interpolateTemplate(cfg.input_date || '', ctx).trim();
    const base = rawDate ? new Date(rawDate) : new Date();
    if (Number.isNaN(base.getTime())) throw new Error(`Invalid date: ${rawDate}`);
    const offsetHrs = Number(cfg.add_hours || 0);
    const shifted = new Date(base.getTime() + offsetHrs * 3600 * 1000);
    const tz = cfg.timezone || 'Asia/Kolkata';
    const formatted = shifted.toLocaleString('en-IN', { timeZone: tz });
    const dateOnly = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(shifted);
    return {
      handled: true,
      output: {
        formatted,
        iso: shifted.toISOString(),
        unix: Math.floor(shifted.getTime() / 1000),
        date_only: dateOnly,
      },
    };
  }

  // CRYPTO HASH / HMAC / BASE64
  if (slug === 'crypto_encode_hash') {
    const input = interpolateTemplate(cfg.input_text || '', ctx);
    const op = cfg.operation || 'sha256';
    let result = '';
    if (op === 'sha256') {
      result = await sha256Hex(input);
    } else if (op === 'hmac_sha256') {
      const secret = await resolveSecret(cfg.hmac_secret);
      if (!secret) throw new Error('HMAC secret is required.');
      result = await hmacSha256HexLocal(secret, input);
    } else if (op === 'base64_encode') {
      const bytes = enc.encode(input);
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      result = btoa(bin);
    } else if (op === 'base64_decode') {
      const bin = atob(input.trim());
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      result = new TextDecoder().decode(out);
    }
    return { handled: true, output: { result } };
  }

  // QR CODE URL GENERATOR
  if (slug === 'qr_code_generate') {
    const dataText = interpolateTemplate(cfg.data_text || '', ctx).trim();
    if (!dataText) throw new Error('QR data text/URL is required.');
    const sz = Math.min(1000, Math.max(100, Number(cfg.size || 400)));
    const url = `https://api.qrserver.com/v1/create-qr-code/?size=${sz}x${sz}&data=${encodeURIComponent(dataText)}`;
    return { handled: true, output: { qr_image_url: url, image_url: url } };
  }

  // TINYURL SHORTENER
  if (slug === 'url_shorten_tiny') {
    const longUrl = interpolateTemplate(cfg.long_url || '', ctx).trim();
    if (!longUrl) throw new Error('Long URL is required.');
    await assertSafeExternalUrl(longUrl);
    const res = await fetch(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(longUrl)}`, {
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) throw new Error(`TinyURL failed (${res.status}).`);
    const shortUrl = (await res.text()).trim();
    return { handled: true, output: { short_url: shortUrl, link: shortUrl } };
  }

  // FLOW DEDUPLICATION (FIRESTORE)
  if (slug === 'flow_dedup_check') {
    const rawKey = (cfg.unique_key || '').trim();
    const resolved = (
      rawKey.includes('{{') ? interpolateTemplate(rawKey, ctx) : String(resolveVariable(rawKey, ctx) ?? rawKey)
    ).trim();
    if (!resolved) throw new Error('Unique key for deduplication is required.');
    const hash = await sha256Hex(`${workflowId}:${resolved}`);
    const docPath = `workflow_dedup/${hash}`;
    const existing = await fsGetDoc(docPath);
    if (existing) {
      return {
        handled: true,
        output: { is_duplicate: true, dedup_hash: hash },
        stopBranch: cfg.on_duplicate !== 'output_flag',
      };
    }
    await fsSetDoc(docPath, {
      workflow_id: workflowId,
      key_preview: resolved.slice(0, 120),
      created_at: new Date().toISOString(),
    });
    return { handled: true, output: { is_duplicate: false, dedup_hash: hash } };
  }

  // FLOW MERGE OBJECTS
  if (slug === 'flow_merge_objects') {
    const raw = interpolateTemplate(cfg.base_json || '{}', ctx);
    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      throw new Error('Invalid JSON in Merge / Combine Fields.');
    }
    return { handled: true, output: { ...parsed, merged: parsed } };
  }

  // FLOW FALLBACK / DEFAULT VALUE
  if (slug === 'flow_error_fallback') {
    const raw = cfg.check_value || '';
    const checked = (
      raw.includes('{{') ? interpolateTemplate(raw, ctx) : String(resolveVariable(raw, ctx) ?? '')
    ).trim();
    const usedFallback = checked.length === 0;
    const safeVal = usedFallback ? interpolateTemplate(cfg.fallback_value || '', ctx) : checked;
    const outKey = (cfg.output_key || 'safe_value').trim() || 'safe_value';
    return { handled: true, output: { [outKey]: safeVal, safe_value: safeVal, used_fallback: usedFallback } };
  }

  // FLOW STOP
  if (slug === 'flow_stop') {
    return {
      handled: true,
      output: { stopped: true, reason: interpolateTemplate(cfg.reason || 'Stopped cleanly', ctx) },
      stopBranch: true,
    };
  }

  // WEBHOOK SUMMARY OUTPUT
  if (slug === 'webhook_respond') {
    const raw = interpolateTemplate(cfg.response_json || '{}', ctx);
    let parsed: unknown = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = { raw };
    }
    return { handled: true, output: { response: parsed, ...(typeof parsed === 'object' && parsed ? (parsed as Record<string, unknown>) : {}) } };
  }

  // TELEGRAM FORWARD / COPY
  if (slug === 'telegram_forward_message') {
    const botToken = await resolveSecret(cfg.bot_token);
    const fromTarget = normalizeTelegramTarget(interpolateTemplate(cfg.from_chat_id || '', ctx));
    const toTarget = normalizeTelegramTarget(
      interpolateTemplate(cfg.to_chat_id || '', ctx),
      interpolateTemplate(cfg.thread_id || '', ctx)
    );
    const messageId = Number(interpolateTemplate(cfg.message_id || '', ctx));
    if (!botToken || !fromTarget.chatId || !toTarget.chatId || !messageId) {
      throw new Error('Bot Token, From Chat ID, To Chat ID, and Message ID are required.');
    }
    const endpoint = cfg.mode === 'forward' ? 'forwardMessage' : 'copyMessage';
    const body: Record<string, unknown> = {
      chat_id: toTarget.chatId,
      from_chat_id: fromTarget.chatId,
      message_id: messageId,
    };
    if (toTarget.threadId) body.message_thread_id = toTarget.threadId;
    const res = await fetch(`https://api.telegram.org/bot${botToken}/${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string; result?: { message_id?: number } };
    if (!res.ok || !j.ok) throw new Error(j.description || `Telegram ${endpoint} failed (${res.status})`);
    return { handled: true, output: { ok: true, message_id: j.result?.message_id ?? null } };
  }

  // TELEGRAM POLL / QUIZ
  if (slug === 'telegram_send_poll') {
    const botToken = await resolveSecret(cfg.bot_token);
    const target = normalizeTelegramTarget(
      interpolateTemplate(cfg.chat_id || '', ctx),
      interpolateTemplate(cfg.thread_id || '', ctx)
    );
    const question = interpolateTemplate(cfg.question || '', ctx).trim();
    const options = interpolateTemplate(cfg.options_list || '', ctx)
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    if (!botToken || !target.chatId || !question || options.length < 2) {
      throw new Error('Bot Token, Chat ID, question, and at least 2 options are required.');
    }
    const body: Record<string, unknown> = {
      chat_id: target.chatId,
      question: question.slice(0, 300),
      options: options.map((text) => ({ text: text.slice(0, 100) })),
    };
    if (target.threadId) body.message_thread_id = target.threadId;
    if (cfg.is_quiz === 'true') {
      body.type = 'quiz';
      body.correct_option_id = Math.max(0, Math.min(options.length - 1, Number(cfg.correct_option_index || 0)));
    }
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendPoll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string; result?: { message_id?: number } };
    if (!res.ok || !j.ok) throw new Error(j.description || `Telegram sendPoll failed (${res.status})`);
    return { handled: true, output: { ok: true, message_id: j.result?.message_id ?? null } };
  }

  // TELEGRAM PIN MESSAGE
  if (slug === 'telegram_pin_message') {
    const botToken = await resolveSecret(cfg.bot_token);
    const target = normalizeTelegramTarget(interpolateTemplate(cfg.chat_id || '', ctx));
    const messageId = Number(interpolateTemplate(cfg.message_id || '', ctx));
    if (!botToken || !target.chatId || !messageId) throw new Error('Bot Token, Chat ID, and Message ID required.');
    const res = await fetch(`https://api.telegram.org/bot${botToken}/pinChatMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: target.chatId,
        message_id: messageId,
        disable_notification: cfg.disable_notification !== 'false',
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
    if (!res.ok || !j.ok) throw new Error(j.description || `Telegram pin failed (${res.status})`);
    return { handled: true, output: { ok: true, message_id: messageId } };
  }

  // GOOGLE GEMINI AI
  if (slug === 'ai_gemini_generate') {
    const apiKey = await resolveSecret(cfg.api_key);
    const model = interpolateTemplate(cfg.model || 'gemini-2.5-flash', ctx).trim();
    const prompt = interpolateTemplate(cfg.prompt || '', ctx);
    if (!apiKey || !prompt) throw new Error('Gemini API Key and Prompt are required.');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      signal: AbortSignal.timeout(45_000),
    });
    const j = (await res.json().catch(() => ({}))) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      error?: { message?: string };
    };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Gemini API error (${res.status})`);
    const text = j.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
    return { handled: true, output: { text, model } };
  }

  // GROQ AI
  if (slug === 'ai_groq_chat') {
    const apiKey = await resolveSecret(cfg.api_key);
    const model = interpolateTemplate(cfg.model || 'llama-3.3-70b-versatile', ctx).trim();
    const prompt = interpolateTemplate(cfg.user_prompt || '', ctx);
    if (!apiKey || !prompt) throw new Error('Groq API Key and Prompt are required.');
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          ...(cfg.system_prompt ? [{ role: 'system', content: interpolateTemplate(cfg.system_prompt, ctx) }] : []),
          { role: 'user', content: prompt },
        ],
      }),
      signal: AbortSignal.timeout(40_000),
    });
    const j = (await res.json().catch(() => ({}))) as {
      choices?: { message?: { content?: string } }[];
      error?: { message?: string };
    };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Groq API error (${res.status})`);
    return { handled: true, output: { text: j.choices?.[0]?.message?.content ?? '', model } };
  }

  // CLOUDFLARE WORKERS AI
  if (slug === 'ai_cloudflare_workers') {
    const accountId = interpolateTemplate(cfg.account_id || '', ctx).trim();
    const token = await resolveSecret(cfg.api_token);
    const model = interpolateTemplate(cfg.model || '@cf/meta/llama-3.1-8b-instruct', ctx).trim();
    const prompt = interpolateTemplate(cfg.prompt || '', ctx);
    if (!accountId || !token || !prompt) throw new Error('Account ID, API Token, and Prompt are required.');
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
      signal: AbortSignal.timeout(45_000),
    });
    const j = (await res.json().catch(() => ({}))) as {
      result?: { response?: string };
      errors?: { message?: string }[];
    };
    if (!res.ok) throw new Error(j.errors?.[0]?.message || `Cloudflare AI error (${res.status})`);
    return { handled: true, output: { text: j.result?.response ?? '' } };
  }

  // SUPABASE POSTGREST INSERT
  if (slug === 'supabase_insert_row') {
    const projectUrl = interpolateTemplate(cfg.project_url || '', ctx).replace(/\/$/, '');
    const apiKey = await resolveSecret(cfg.api_key);
    const table = interpolateTemplate(cfg.table_name || '', ctx).trim();
    if (!projectUrl || !apiKey || !table) throw new Error('Supabase URL, API Key, and Table Name are required.');
    await assertSafeExternalUrl(projectUrl);
    const rowBody = interpolateTemplate(cfg.row_json || '{}', ctx);
    const res = await fetch(`${projectUrl}/rest/v1/${encodeURIComponent(table)}`, {
      method: 'POST',
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      },
      body: rowBody,
      signal: AbortSignal.timeout(20_000),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`Supabase insert failed (${res.status}): ${text.slice(0, 200)}`);
    let row: unknown = null;
    try { row = JSON.parse(text); } catch { row = text; }
    return { handled: true, output: { ok: true, row } };
  }

  // YOUTUBE VIDEO STATS
  if (slug === 'youtube_get_stats') {
    const apiKey = await resolveSecret(cfg.api_key);
    const videoId = interpolateTemplate(cfg.video_id || '', ctx).trim();
    if (!apiKey || !videoId) throw new Error('YouTube API Key and Video ID are required.');
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=statistics,snippet&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(15_000) }
    );
    const j = (await res.json().catch(() => ({}))) as {
      items?: { snippet?: { title?: string }; statistics?: { viewCount?: string; likeCount?: string; commentCount?: string } }[];
      error?: { message?: string };
    };
    if (!res.ok || j.error) throw new Error(j.error?.message || `YouTube stats failed (${res.status})`);
    const item = j.items?.[0];
    if (!item) throw new Error(`YouTube video not found: ${videoId}`);
    return {
      handled: true,
      output: {
        title: item.snippet?.title ?? '',
        view_count: Number(item.statistics?.viewCount ?? 0),
        like_count: Number(item.statistics?.likeCount ?? 0),
        comment_count: Number(item.statistics?.commentCount ?? 0),
      },
    };
  }

  // FACEBOOK COMMENT / REPLY
  if (slug === 'facebook_comment_reply') {
    const objectId = interpolateTemplate(cfg.object_id || '', ctx).trim();
    const token = await resolveSecret(cfg.page_access_token);
    const message = interpolateTemplate(cfg.message || '', ctx);
    if (!objectId || !token || !message) throw new Error('Object ID, Page Access Token, and Message are required.');
    const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(objectId)}/comments`, {
      method: 'POST',
      body: new URLSearchParams({ access_token: token, message }),
      signal: AbortSignal.timeout(20_000),
    });
    const j = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Facebook comment failed (${res.status})`);
    return { handled: true, output: { comment_id: j.id ?? null } };
  }

  // INSTAGRAM MEDIA METRICS
  if (slug === 'instagram_get_insights') {
    const mediaId = interpolateTemplate(cfg.ig_media_id || '', ctx).trim();
    const token = await resolveSecret(cfg.access_token);
    if (!mediaId || !token) throw new Error('IG Media ID and Access Token are required.');
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(mediaId)}?fields=id,caption,media_type,permalink,like_count,comments_count&access_token=${encodeURIComponent(token)}`,
      { signal: AbortSignal.timeout(15_000) }
    );
    const j = (await res.json().catch(() => ({}))) as Record<string, unknown> & { error?: { message?: string } };
    if (!res.ok || j.error) throw new Error(j.error?.message || `Instagram insights failed (${res.status})`);
    return { handled: true, output: j };
  }

  return { handled: false };
}
