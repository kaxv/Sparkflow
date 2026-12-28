import { decrypt, isEncrypted } from './crypto';
import { getSystemSettings } from './firebase/bootstrap';
import { fsGetDoc } from './firebase/firestore-rest';
import { sendViaGmailAppPassword, sendViaGmailAppsScriptRelay } from './smtp-gmail';
import { normalizeTelegramTarget } from './telegram-utils';
import type { AlertChannel, Profile, UserAlertSettings, Workflow } from './types';

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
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
        html: params.body.includes('<')
          ? params.body
          : `<pre style="font-family:sans-serif;white-space:pre-wrap;">${escapeHtml(params.body)}</pre>`,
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

export async function sendEmailFromSettings(params: {
  acct?: UserAlertSettings;
  toEmail: string;
  subject: string;
  body: string;
  siteName?: string;
}): Promise<string> {
  const { acct, toEmail, subject, body, siteName } = params;
  const userProvider = acct?.email_provider;

  // 1) User's personal Gmail App Password
  if (userProvider === 'gmail' && acct?.gmail_user && acct?.gmail_app_password && isEncrypted(acct.gmail_app_password)) {
    const appPass = await decrypt(acct.gmail_app_password);
    await sendViaGmailAppPassword({
      gmailUser: acct.gmail_user,
      appPassword: appPass,
      toEmail,
      subject,
      body,
      fromName: `${siteName || 'Sparkflow'} Alerts`,
    });
    return 'sent_gmail_smtp';
  }

  // 2) User's Google Apps Script Gmail Relay URL
  if (userProvider === 'gmail_relay' && acct?.gmail_relay_url) {
    await sendViaGmailAppsScriptRelay({
      relayUrl: acct.gmail_relay_url,
      toEmail,
      subject,
      body,
    });
    return 'sent_gmail_relay';
  }

  // 3) User's Resend / Brevo API key
  if (
    (userProvider === 'resend' || userProvider === 'brevo') &&
    acct?.email_api_key &&
    isEncrypted(acct.email_api_key) &&
    acct?.email_from
  ) {
    await sendEmailViaRest({
      provider: userProvider,
      apiKey: await decrypt(acct.email_api_key),
      fromEmail: acct.email_from,
      toEmail,
      subject,
      body,
    });
    return `sent_${userProvider}`;
  }

  // 4) Fallback to Admin Global Email Provider
  const sys = await getSystemSettings();
  if (sys.email_provider === 'gmail' && sys.gmail_user && sys.gmail_app_password && isEncrypted(sys.gmail_app_password)) {
    await sendViaGmailAppPassword({
      gmailUser: sys.gmail_user,
      appPassword: await decrypt(sys.gmail_app_password),
      toEmail,
      subject,
      body,
      fromName: `${sys.site_name || 'Sparkflow'} Alerts`,
    });
    return 'sent_system_gmail';
  }
  if (sys.email_provider === 'gmail_relay' && sys.gmail_relay_url) {
    await sendViaGmailAppsScriptRelay({
      relayUrl: sys.gmail_relay_url,
      toEmail,
      subject,
      body,
    });
    return 'sent_system_gmail_relay';
  }
  if (
    (sys.email_provider === 'resend' || sys.email_provider === 'brevo') &&
    sys.email_api_key &&
    isEncrypted(sys.email_api_key) &&
    sys.email_from
  ) {
    await sendEmailViaRest({
      provider: sys.email_provider,
      apiKey: await decrypt(sys.email_api_key),
      fromEmail: sys.email_from,
      toEmail,
      subject,
      body,
    });
    return `sent_system_${sys.email_provider}`;
  }

  throw new Error('No email alert provider configured (add Personal Gmail App Password in Alerts page or Admin System Settings).');
}

export async function sendTelegramAlertMessage(params: {
  botToken: string;
  rawChatId: string;
  rawThreadId?: string;
  text: string;
}): Promise<void> {
  const target = normalizeTelegramTarget(params.rawChatId, params.rawThreadId);
  if (!target.chatId) {
    throw new Error('Telegram Chat ID is required.');
  }
  const body: Record<string, unknown> = {
    chat_id: target.chatId,
    text: params.text,
    disable_web_page_preview: true,
  };
  if (target.threadId) {
    body.message_thread_id = target.threadId;
  }
  const tgRes = await fetch(`https://api.telegram.org/bot${params.botToken}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12_000),
  });
  const j = (await tgRes.json().catch(() => ({}))) as { ok?: boolean; description?: string };
  if (!tgRes.ok || !j.ok) {
    throw new Error(j.description || `Telegram alert failed (${tgRes.status}).`);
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
  const [profile, sys] = await Promise.all([
    fsGetDoc<Profile>(`profiles/${workflow.user_id}`).catch(() => null),
    getSystemSettings().catch(() => null),
  ]);
  const acct = profile?.alert_settings;
  const siteName = sys?.site_name || 'Sparkflow';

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
    `${siteName} Automation Failed`,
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
      const rawChatId = (wfCfg?.telegram_chat_id || (useDefaults ? acct?.telegram_chat_id : '') || '').trim();
      const rawThreadId = (wfCfg?.telegram_thread_id || (useDefaults ? acct?.telegram_thread_id : '') || '').trim();

      if (encBot && rawChatId) {
        const botToken = await decrypt(encBot);
        await sendTelegramAlertMessage({
          botToken,
          rawChatId,
          rawThreadId,
          text: plainMessage,
        });
        outcome.telegram = 'sent';
      } else {
        outcome.telegram = 'missing_bot_token_or_chat_id';
      }
    } catch (err) {
      outcome.telegram = err instanceof Error ? err.message.slice(0, 140) : 'error';
    }
  }

  if (channel === 'email' || channel === 'both') {
    try {
      const toEmail = (
        wfCfg?.email_to ||
        (useDefaults ? acct?.email_to || acct?.gmail_user : '') ||
        profile?.email ||
        ''
      ).trim();

      if (!toEmail) {
        outcome.email = 'missing_recipient_email';
      } else {
        outcome.email = await sendEmailFromSettings({
          acct: useDefaults ? acct : undefined,
          toEmail,
          subject: `[${siteName}] Failed: ${workflow.name}`,
          body: plainMessage,
          siteName,
        });
      }
    } catch (err) {
      outcome.email = err instanceof Error ? err.message.slice(0, 140) : 'error';
    }
  }

  return outcome;
}
