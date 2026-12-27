import { NextResponse } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { ensureSeedData } from '@/lib/firebase/bootstrap';
import { fsCount, fsGetDoc, fsQuery } from '@/lib/firebase/firestore-rest';

export const dynamic = 'force-dynamic';

async function check(fn: () => Promise<unknown>) {
  const start = Date.now();
  try {
    const val = await fn();
    return { ok: true, ms: Date.now() - start, summary: val };
  } catch (err) {
    return {
      ok: false,
      ms: Date.now() - start,
      error: err instanceof Error ? err.message.slice(0, 400) : String(err).slice(0, 400),
    };
  }
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) {
    return NextResponse.json({ ok: false, error: 'Sign in first, then open /api/debug/health.' }, { status: 401 });
  }

  const envFlags = {
    SA_JSON: Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim()),
    EMAIL: Boolean(process.env.FIREBASE_CLIENT_EMAIL?.trim()),
    KEY: Boolean(process.env.FIREBASE_PRIVATE_KEY?.trim()),
    ENC: Boolean(process.env.ENCRYPTION_KEY?.trim()),
  };

  const results = {
    seed: await check(async () => {
      await ensureSeedData();
      return 'seeded';
    }),
    system_settings: await check(async () => {
      const doc = await fsGetDoc('system_settings/global');
      return Boolean(doc);
    }),
    modules_query: await check(async () => {
      const rows = await fsQuery('module_definitions', {
        where: [{ field: 'is_active', op: 'EQUAL', value: true }],
        orderBy: [{ field: 'sort_order', direction: 'ASCENDING' }],
      });
      return rows.length;
    }),
    workflows_query: await check(async () => {
      const rows = await fsQuery('workflows', {
        where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
        orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
        limit: 6,
      });
      return rows.length;
    }),
    workflows_count: await check(async () =>
      fsCount('workflows', [{ field: 'user_id', op: 'EQUAL', value: user.userId }])
    ),
    logs_query: await check(async () => {
      const rows = await fsQuery('execution_logs', {
        where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
        orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
        limit: 25,
      });
      return rows.length;
    }),
  };

  return NextResponse.json({
    ok: Object.values(results).every((r) => r.ok),
    role: user.profile.role,
    envFlags,
    results,
  });
}
