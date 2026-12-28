import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { encrypt, isEncrypted, MASK_TOKEN } from '@/lib/crypto';
import { fsUpdateDoc } from '@/lib/firebase/firestore-rest';
import type { AlertChannel, Profile, UserAlertSettings } from '@/lib/types';

export const dynamic = 'force-dynamic';

function maskUserAlert(cfg?: UserAlertSettings): UserAlertSettings {
  return {
    default_channel: cfg?.default_channel ?? 'none',
    telegram_bot_token: cfg?.telegram_bot_token ? MASK_TOKEN : '',
    telegram_chat_id: cfg?.telegram_chat_id ?? '',
    telegram_thread_id: cfg?.telegram_thread_id ?? '',
    email_to: cfg?.email_to ?? '',
  };
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({
    profile: {
      id: user.profile.id,
      email: user.profile.email,
      full_name: user.profile.full_name,
      role: user.profile.role,
      max_workflows: user.profile.max_workflows,
    },
    alert_settings: maskUserAlert(user.profile.alert_settings),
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
    const rawTok = (body.alert_settings.telegram_bot_token ?? '').trim();
    let encTok = '';
    if (!rawTok || rawTok === MASK_TOKEN) {
      encTok = oldCfg?.telegram_bot_token && isEncrypted(oldCfg.telegram_bot_token)
        ? oldCfg.telegram_bot_token
        : '';
    } else if (isEncrypted(rawTok)) {
      encTok = oldCfg?.telegram_bot_token === rawTok ? rawTok : '';
    } else {
      encTok = await encrypt(rawTok);
    }

    const validChannels: AlertChannel[] = ['none', 'telegram', 'email', 'both'];
    const ch = body.alert_settings.default_channel ?? 'none';

    patch.alert_settings = {
      default_channel: validChannels.includes(ch) ? ch : 'none',
      telegram_bot_token: encTok,
      telegram_chat_id: (body.alert_settings.telegram_chat_id ?? '').trim(),
      telegram_thread_id: (body.alert_settings.telegram_thread_id ?? '').trim(),
      email_to: (body.alert_settings.email_to ?? '').trim(),
    };
  }

  const updated = await fsUpdateDoc<Profile>(`profiles/${user.userId}`, patch);
  return NextResponse.json({
    ok: true,
    alert_settings: maskUserAlert(updated.alert_settings),
  });
}
