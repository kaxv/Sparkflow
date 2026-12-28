import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { sendEmailFromSettings, sendTelegramAlertMessage } from '@/lib/alerts';
import { decrypt, isEncrypted } from '@/lib/crypto';
import { getSystemSettings } from '@/lib/firebase/bootstrap';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { target } = (await req.json().catch(() => ({}))) as { target?: 'telegram' | 'email' | 'both' };
  const mode = target || 'both';
  const acct = user.profile.alert_settings;
  const sys = await getSystemSettings().catch(() => null);
  const siteName = sys?.site_name || 'Sparkflow';
  const testText = [
    `${siteName} Test Alert`,
    `Status: Alert system connected successfully!`,
    `Account: ${user.email}`,
    `Time (IST): ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}`,
  ].join('\n');

  const results: { telegram?: string; email?: string } = {};

  if (mode === 'telegram' || mode === 'both') {
    try {
      if (!acct?.telegram_bot_token || !isEncrypted(acct.telegram_bot_token) || !acct?.telegram_chat_id) {
        throw new Error('Save Telegram Bot Token & Chat ID first.');
      }
      await sendTelegramAlertMessage({
        botToken: await decrypt(acct.telegram_bot_token),
        rawChatId: acct.telegram_chat_id,
        rawThreadId: acct.telegram_thread_id,
        text: testText,
      });
      results.telegram = 'sent';
    } catch (err) {
      results.telegram = `error: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  if (mode === 'email' || mode === 'both') {
    try {
      const toEmail = (acct?.email_to || acct?.gmail_user || user.email).trim();
      const via = await sendEmailFromSettings({
        acct,
        toEmail,
        subject: `[${siteName}] Test Alert Successful`,
        body: testText,
        siteName,
      });
      results.email = via;
    } catch (err) {
      results.email = `error: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  const allOk = Object.values(results).every((v) => !v.startsWith('error:'));
  return NextResponse.json({ ok: allOk, results }, { status: allOk ? 200 : 500 });
}
