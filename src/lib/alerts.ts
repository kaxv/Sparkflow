import { decrypt, isEncrypted } from './crypto';
import { getSystemSettings } from './firebase/bootstrap';
import { fsGetDoc } from './firebase/firestore-rest';
import type { AlertChannel, Profile, Workflow } from './types';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function sendEmailViaRest(params: {
  provider: 'resend' | 'brevo';
  apiKey: string;
  fromEmail: string;
  toEmail: string;
  subject: string;
  body: string;
}): Promise<void> {
  if (params.provider === 'resend') {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: params.fromEmail,
        to: [params.toEmail],
        subject: params.subject,
        html: params.body.includes('<') ? params.body : `<pre style="font-family:sans-serif;white-space:pre-wrap;">${escapeHtml(params.body)}</pre>`,
        text: params.body,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      throw new Error(`Resend email failed (${res.status}): ${txt.slice(0, 200)}`);
    }
    return;
  }

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': params.apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      sender: { email: params.fromEmail },
      to: [{ email: params.toEmail }],
      subject: params.subject,
      htmlContent: params.body.includes('<')
        ? params.body
        : `<pre style="font-family:sans-serif;white-space:pre-wrap;">${escapeHtml(params.body)}</pre>`,
      textContent: params.body,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Brevo email failed (${res.status}): ${txt.slice(0, 200)}`);
  }
}

export async function dispatchFailureAlert(params: {
  workflow: Workflow;
  failedStepLabel: string;
  errorMessage: string;
  autoPaused: boolean;
  originUrl?: string;
}): Promise<{ telegram?: string; email?: string }> {
  const { workflow, failedStepLabel, errorMessage, autoPaused, originUrl } = params;
  const wfCfg = workflow.alert_config;
  const profile = await fsGetDoc<Profile>(`profiles/${workflow.user_id}`).catch(() => null);
  const acct = profile?.alert_settings;

  const useDefaults = wfCfg?.use_account_defaults !== false;
  const channel: AlertChannel =
    wfCfg?.channel && wfCfg.channel !== 'none'
      ? wfCfg.channel
      : useDefaults && acct?.default_channel
        ? acct.default_channel
        : 'none';

  if (channel === 'none') return {};

  const outcome: { telegram?: string; email?: string } = {};
  const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const linkLine = originUrl ? `\nLink: ${originUrl}/workflows/${workflow.id}` : '';
  const statusLine = autoPaused ? 'PAUSED (Auto-paused due to failure)' : 'ACTIVE';

  const plainMessage = [
    `Sparkflow Automation Failed`,
    `Automation: ${workflow.name}`,
    `Failed Module: ${failedStepLabel}`,
    `Status: ${statusLine}`,
    `Time (IST): ${timestamp}`,
    `Error: ${errorMessage}`,
    linkLine,
  ]
    .filter(Boolean)
    .join('\n');

  if (channel === 'telegram' || channel === 'both') {
    try {
      const encBot =
        wfCfg?.telegram_bot_token && isEncrypted(wfCfg.telegram_bot_token)
          ? wfCfg.telegram_bot_token
          : useDefaults && acct?.telegram_bot_token && isEncrypted(acct.telegram_bot_token)
            ? acct.telegram_bot_token
            : '';
      const chatId = (wfCfg?.telegram_chat_id || (useDefaults ? acct?.telegram_chat_id : '') || '').trim();
      const threadId = (wfCfg?.telegram_thread_id || (useDefaults ? acct?.telegram_thread_id : '') || '').trim();

      if (encBot && chatId) {
        const botToken = await decrypt(encBot);
        const body: Record<string, unknown> = {
          chat_id: chatId,
          text: plainMessage,
          disable_web_page_preview: true,
        };
        if (threadId && /^\d+$/.test(threadId)) {
          body.message_thread_id = Number(threadId);
        }
        const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(12_000),
        });
        outcome.telegram = tgRes.ok ? 'sent' : `failed_${tgRes.status}`;
      } else {
        outcome.telegram = 'missing_bot_token_or_chat_id';
      }
    } catch (err) {
      outcome.telegram = err instanceof Error ? err.message.slice(0, 120) : 'error';
    }
  }

  if (channel === 'email' || channel === 'both') {
    try {
      const sys = await getSystemSettings();
      const toEmail = (
        wfCfg?.email_to ||
        (useDefaults ? acct?.email_to : '') ||
        profile?.email ||
        ''
      ).trim();

      if (
        sys.email_provider &&
        sys.email_provider !== 'none' &&
        sys.email_api_key &&
        isEncrypted(sys.email_api_key) &&
        sys.email_from &&
        toEmail
      ) {
        const apiKey = await decrypt(sys.email_api_key);
        await sendEmailViaRest({
          provider: sys.email_provider,
          apiKey,
          fromEmail: sys.email_from,
          toEmail,
          subject: `[Sparkflow] Failed: ${workflow.name}`,
          body: plainMessage,
        });
        outcome.email = 'sent';
      } else {
        outcome.email = 'admin_email_provider_not_configured';
      }
    } catch (err) {
      outcome.email = err instanceof Error ? err.message.slice(0, 120) : 'error';
    }
  }

  return outcome;
}
