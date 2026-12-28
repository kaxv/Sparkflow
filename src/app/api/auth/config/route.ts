import { NextResponse } from 'next/server';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsCount } from '@/lib/firebase/firestore-rest';
import type { PublicAppConfig } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [settings, userCount] = await Promise.all([
      getSystemSettings(),
      fsCount('profiles').catch(() => 0),
    ]);
    const cap = settings.max_registered_users;
    const limitReached = cap !== null && cap !== undefined && cap > 0 && userCount >= cap;

    const payload: PublicAppConfig = {
      site_name: settings.site_name || 'Sparkflow',
      site_tagline: settings.site_tagline || 'Codeless Workflow Automation',
      favicon_url: settings.favicon_url || '',
      logo_url: settings.logo_url || '',
      accent_color: settings.accent_color || 'indigo',
      default_theme: settings.default_theme === 'light' ? 'light' : 'dark',
      support_email: settings.support_email || '',
      footer_text: settings.footer_text || 'Powered by Sparkflow',
      maintenance_mode: Boolean(settings.maintenance_mode),
      allow_public_signups: Boolean(settings.allow_public_signups) && !limitReached,
      signup_limit_reached: limitReached,
      invite_code_required: Boolean(settings.invite_code_required && settings.invite_code),
    };
    return NextResponse.json(payload);
  } catch {
    return NextResponse.json({
      site_name: 'Sparkflow',
      site_tagline: 'Codeless Workflow Automation',
      favicon_url: '',
      logo_url: '',
      accent_color: 'indigo',
      default_theme: 'dark',
      support_email: '',
      footer_text: 'Powered by Sparkflow',
      maintenance_mode: false,
      allow_public_signups: true,
      signup_limit_reached: false,
      invite_code_required: false,
    });
  }
}
