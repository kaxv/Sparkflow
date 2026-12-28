import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { encrypt, isEncrypted, MASK_TOKEN } from '@/lib/crypto';
import { fsQuery, fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { AlertChannel, EmailProviderType, ExecutionLog, Profile, UserAlertSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

function maskUserAlert(cfg?: UserAlertSettings): UserAlertSettings {
  return {
    default_channel: cfg?.default_channel ?? 'none',
    auto_pause_default: cfg?.auto_pause_default ?? true,
    telegram_bot_token: cfg?.telegram_bot_token ? MASK_TOKEN : '',
    telegram_chat_id: cfg?.telegram_chat_id ?? '',
    telegram_thread_id: cfg?.telegram_thread_id ?? '',
    email_provider: cfg?.email_provider ?? 'gmail',
    gmail_user: cfg?.gmail_user ?? '',
    gmail_app_password: cfg?.gmail_app_password ? MASK_TOKEN : '',
    gmail_relay_url: cfg?.gmail_relay_url ?? '',
    email_api_key: cfg?.email_api_key ? MASK_TOKEN : '',
    email_from: cfg?.email_from ?? '',
    email_to: cfg?.email_to ?? '',
  };
}

async function encryptOptionalSecret(incoming: string | undefined, oldEncrypted: string | undefined): Promise<string> {
  if (incoming === undefined) return oldEncrypted && isEncrypted(oldEncrypted) ? oldEncrypted : '';
  const trimmed = incoming.trim();
  if (!trimmed) return '';
  if (trimmed === MASK_TOKEN) return oldEncrypted && isEncrypted(oldEncrypted) ? oldEncrypted : '';
  if (isEncrypted(trimmed)) return oldEncrypted === trimmed ? trimmed : '';
  return encrypt(trimmed);
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const recentFailures = await fsQuery<ExecutionLog>('execution_logs', {
    where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 50,
  }).catch(() => [] as ExecutionLog[]);

  const alertLogs = recentFailures
    .filter((l) => l.status === 'failed' || Boolean(l.metadata?.alert_result))
    .slice(0, 15);

  return NextResponse.json({
    profile: {
      id: user.profile.id,
      email: user.profile.email,
      full_name: user.profile.full_name,
      role: user.profile.role,
      max_workflows: user.profile.max_workflows,
    },
    alert_settings: maskUserAlert(user.profile.alert_settings),
    alert_logs: alertLogs,
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json()) as {
    full_name?: string;
    alert_settings?: Partial<UserAlertSettings>;
  };

  const patch: Record<string, unknown> = {};
  if (typeof body.full_name === 'string' && body.full_name.trim()) {
    patch.full_name = body.full_name.trim();
  }

  if (body.alert_settings) {
    const oldCfg = user.profile.alert_settings;
    const encTg = await encryptOptionalSecret(body.alert_settings.telegram_bot_token, oldCfg?.telegram_bot_token);
    const encGmailPass = await encryptOptionalSecret(body.alert_settings.gmail_app_password, oldCfg?.gmail_app_password);
    const encEmailKey = await encryptOptionalSecret(body.alert_settings.email_api_key, oldCfg?.email_api_key);

    const validChannels: AlertChannel[] = ['none', 'telegram', 'email', 'both'];
    const validProviders: EmailProviderType[] = ['none', 'gmail', 'gmail_relay', 'resend', 'brevo', 'system'];
    const ch = body.alert_settings.default_channel ?? oldCfg?.default_channel ?? 'none';
    const prov = body.alert_settings.email_provider ?? oldCfg?.email_provider ?? 'gmail';

    patch.alert_settings = {
      default_channel: validChannels.includes(ch) ? ch : 'none',
      auto_pause_default: body.alert_settings.auto_pause_default ?? oldCfg?.auto_pause_default ?? true,
      telegram_bot_token: encTg,
      telegram_chat_id: (body.alert_settings.telegram_chat_id ?? oldCfg?.telegram_chat_id ?? '').trim(),
      telegram_thread_id: (body.alert_settings.telegram_thread_id ?? oldCfg?.telegram_thread_id ?? '').trim(),
      email_provider: validProviders.includes(prov) ? prov : 'gmail',
      gmail_user: (body.alert_settings.gmail_user ?? oldCfg?.gmail_user ?? '').trim(),
      gmail_app_password: encGmailPass,
      gmail_relay_url: (body.alert_settings.gmail_relay_url ?? oldCfg?.gmail_relay_url ?? '').trim(),
      email_api_key: encEmailKey,
      email_from: (body.alert_settings.email_from ?? oldCfg?.email_from ?? '').trim(),
      email_to: (body.alert_settings.email_to ?? oldCfg?.email_to ?? '').trim(),
    };
  }

  const updated = await fsUpdateDoc<Profile>(`profiles/${user.userId}`, patch);
  return NextResponse.json({ ok: true, alert_settings: maskUserAlert(updated.alert_settings) });
}
