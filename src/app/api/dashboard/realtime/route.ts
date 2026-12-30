import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { computeUserMonthlyStats } from '@/lib/monthly-usage';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const stats = await computeUserMonthlyStats(user.userId);
  return NextResponse.json(stats);
}
