import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { purgePreviousMonthData } from '@/lib/monthly-usage';

export const dynamic = 'force-dynamic';

/**
 * Trigger monthly (or daily via cron-job.org / Cloudflare Cron) to automatically
 * delete previous months' execution logs & old monthly rollups.
 * Auth: either logged-in Admin OR `?secret=CRON_SECRET` header/query.
 */
export async function POST(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const provided =
    req.headers.get('x-cron-secret') || req.nextUrl.searchParams.get('secret') || '';

  let authorized = Boolean(cronSecret && provided && provided === cronSecret);
  if (!authorized) {
    const user = await getRequestUser();
    if (user && user.profile.role === 'admin') authorized = true;
  }

  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const result = await purgePreviousMonthData();
  return NextResponse.json({
    ok: true,
    message: `Previous month data cleaned for active month ${result.monthKey}`,
    ...result,
  });
}

export async function GET(req: NextRequest) {
  return POST(req);
}
