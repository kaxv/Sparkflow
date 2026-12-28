import { NextResponse } from 'next/server';
import { getSystemSettings } from '@/lib/firebase/bootstrap';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getSystemSettings();
    return NextResponse.json({
      allow_public_signups: Boolean(settings.allow_public_signups),
      site_name: settings.site_name || 'Sparkflow',
    });
  } catch {
    return NextResponse.json({ allow_public_signups: true, site_name: 'Sparkflow' });
  }
}
