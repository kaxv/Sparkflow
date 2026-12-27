import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import type { ModuleDefinition } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  await ensureSeedData();
  const data = await fsQuery<ModuleDefinition>('module_definitions', {
    where: [{ field: 'is_active', op: 'EQUAL', value: true }],
    orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
  });
  return NextResponse.json(data);
}
