import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { fsQuery, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { AlertChannel, EmailProviderType, ExecutionLog, Profile, UserAlertSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const recentLogs = await fsQuery<ExecutionLog>('execution_logs', {
    where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 50,
  }).catch(() => [] as ExecutionLog[]);

  const alertLogs = recentLogs
    .filter((l) => l.status === 'failed' || Boolean(l.metadata?.alert_result))
    .slice(0, 20);

  return NextResponse.json({
    alert_settings: {
      default_channel: user.profile.alert_settings?.default_channel ?? 'none',
      auto_pause_default: user.profile.alert_settings?.auto_pause_default !== false,
      telegram_bot_token: user.profile.alert_settings?.telegram_bot_token ?? '',
      telegram_chat_id: user.profile.alert_settings?.telegram_chat_id ?? '',
      telegram_thread_id: user.profile.alert_settings?.telegram_thread_id ?? '',
      email_provider: user.profile.alert_settings?.email_provider ?? 'gmail',
      gmail_user: user.profile.alert_settings?.gmail_user ?? '',
      gmail_app_password: user.profile.alert_settings?.gmail_app_password ?? '',
      gmail_relay_url: user.profile.alert_settings?.gmail_relay_url ?? '',
      email_api_key: user.profile.alert_settings?.email_api_key ?? '',
      email_from: user.profile.alert_settings?.email_from ?? '',
      email_to: user.profile.alert_settings?.email_to || user.email,
    },
    alert_logs: alertLogs,
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as Partial<UserAlertSettings>;
  const validChannels: AlertChannel[] = ['none', 'telegram', 'email', 'both'];
  const validProviders: EmailProviderType[] = ['none', 'gmail', 'gmail_relay', 'resend', 'brevo', 'system'];

  const nextSettings: UserAlertSettings = {
    default_channel:
      body.default_channel && validChannels.includes(body.default_channel)
        ? body.default_channel
        : 'none',
    auto_pause_default: body.auto_pause_default !== false,
    // Stored directly as requested (unencrypted)
    telegram_bot_token: String(body.telegram_bot_token || '').trim(),
    telegram_chat_id: String(body.telegram_chat_id || '').trim(),
    telegram_thread_id: String(body.telegram_thread_id || '').trim(),
    email_provider:
      body.email_provider && validProviders.includes(body.email_provider)
        ? body.email_provider
        : 'gmail',
    gmail_user: String(body.gmail_user || '').trim(),
    gmail_app_password: String(body.gmail_app_password || '').trim(),
    gmail_relay_url: String(body.gmail_relay_url || '').trim(),
    email_api_key: String(body.email_api_key || '').trim(),
    email_from: String(body.email_from || '').trim(),
    email_to: String(body.email_to || user.email).trim(),
  };

  await fsUpdateDoc<Profile>(`profiles/${user.userId}`, {
    alert_settings: nextSettings,
  });

  return NextResponse.json({ ok: true, alert_settings: nextSettings });
}
