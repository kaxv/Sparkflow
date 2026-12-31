import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { AlertsClient } from '@/components/AlertsClient';
import type { ExecutionLog, UserAlertSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AlertsPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');

  const recentLogs = await fsQuery<ExecutionLog>('execution_logs', {
    where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 50,
  }).catch(() => [] as ExecutionLog[]);

  const initialLogs = recentLogs
    .filter((l) => l.status === 'failed' || Boolean(l.metadata?.alert_result))
    .slice(0, 20);

  const initialSettings: UserAlertSettings = {
    default_channel: session.profile.alert_settings?.default_channel ?? 'none',
    auto_pause_default: session.profile.alert_settings?.auto_pause_default !== false,
    telegram_bot_token: session.profile.alert_settings?.telegram_bot_token ?? '',
    telegram_chat_id: session.profile.alert_settings?.telegram_chat_id ?? '',
    telegram_thread_id: session.profile.alert_settings?.telegram_thread_id ?? '',
    email_provider: session.profile.alert_settings?.email_provider ?? 'gmail',
    gmail_user: session.profile.alert_settings?.gmail_user ?? '',
    gmail_app_password: session.profile.alert_settings?.gmail_app_password ?? '',
    gmail_relay_url: session.profile.alert_settings?.gmail_relay_url ?? '',
    email_api_key: session.profile.alert_settings?.email_api_key ?? '',
    email_from: session.profile.alert_settings?.email_from ?? '',
    email_to: session.profile.alert_settings?.email_to || session.profile.email,
  };

  return (
    <AlertsClient
      userId={session.userId}
      initialSettings={initialSettings}
      initialLogs={initialLogs}
    />
  );
}
