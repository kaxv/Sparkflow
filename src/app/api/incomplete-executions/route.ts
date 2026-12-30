import { NextResponse, type NextRequest } from 'next/server';
import { getRequestUser } from '@/lib/auth';
import { executeWorkflow } from '@/lib/execution-engine';
import {
  fsBatchCommit,
  fsCreateDoc,
  fsDeleteDoc,
  fsGetDoc,
  fsQuery,
} from '@/lib/firebase/firestore-rest';
import type { Workflow } from '@/lib/types';

export const dynamic = 'force-dynamic';

export interface IncompleteExecutionRow {
  id: string;
  user_id: string;
  workflow_id: string | null;
  workflow_name: string;
  failed_module: string;
  error_message: string;
  retry_count: number;
  status: 'Pending' | 'Resolving';
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const rows = await fsQuery<IncompleteExecutionRow>('incomplete_executions', {
    where: [{ field: 'user_id', op: 'EQUAL', value: user.userId }],
    orderBy: [{ field: 'created_at', direction: 'DESCENDING' }],
    limit: 200,
  }).catch(() => [] as IncompleteExecutionRow[]);

  return NextResponse.json(rows);
}

/**
 * Retry a failed/incomplete execution with optional edited JSON payload.
 * On success, deletes the record from `incomplete_executions` and logs it to `execution_logs`.
 */
export async function POST(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    id?: string;
    payload?: Record<string, unknown>;
  };

  if (!body.id) {
    return NextResponse.json({ error: 'Incomplete execution id is required.' }, { status: 400 });
  }

  const record = await fsGetDoc<IncompleteExecutionRow>(`incomplete_executions/${body.id}`);
  if (!record || record.user_id !== user.userId) {
    return NextResponse.json({ error: 'Record not found.' }, { status: 404 });
  }

  if (!record.workflow_id) {
    return NextResponse.json(
      { error: 'Linked workflow_id is missing; cannot retry automatically.' },
      { status: 400 }
    );
  }

  const wf = await fsGetDoc<Workflow>(`workflows/${record.workflow_id}`);
  if (!wf || wf.user_id !== user.userId) {
    return NextResponse.json({ error: 'Linked scenario no longer exists.' }, { status: 404 });
  }

  const retryPayload =
    body.payload && typeof body.payload === 'object' ? body.payload : record.payload ?? {};

  const outcome = await executeWorkflow({
    workflow: wf,
    payload: retryPayload,
    isDryRun: false,
  });

  const now = new Date().toISOString();

  await fsCreateDoc('execution_logs', {
    workflow_id: wf.id,
    user_id: user.userId,
    workflow_name: `${wf.name} [RETRY]`,
    status: outcome.ok ? 'success' : 'failed',
    file_size_bytes: outcome.bytesTransferred,
    error_message: outcome.ok
      ? null
      : `[${outcome.failedStepLabel}] ${outcome.errorMessage}`.slice(0, 1000),
    fb_video_id: outcome.fbVideoId,
    duration_ms: outcome.durationMs,
    metadata: {
      mode: 'incomplete_retry',
      incomplete_id: record.id,
      steps_run: outcome.trace.length,
      trace: outcome.trace.slice(0, 25),
    },
    created_at: now,
  });

  if (outcome.ok) {
    await fsDeleteDoc(`incomplete_executions/${record.id}`);
    return NextResponse.json({ ok: true, resolved: true, id: record.id });
  }

  // Update failure info & retry count in place
  await fsCreateDoc('incomplete_executions', {
    ...record,
    retry_count: Number(record.retry_count || 0) + 1,
    failed_module: outcome.failedStepLabel || record.failed_module,
    error_message: outcome.errorMessage || record.error_message,
    payload: retryPayload,
    status: 'Pending',
    updated_at: now,
  }, record.id).catch(() => {});

  return NextResponse.json(
    { ok: false, resolved: false, error: outcome.errorMessage || 'Retry failed.' },
    { status: 500 }
  );
}

export async function DELETE(req: NextRequest) {
  const user = await getRequestUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = req.nextUrl.searchParams.get('id');
  const idsParam = req.nextUrl.searchParams.get('ids');

  if (id) {
    const existing = await fsGetDoc<IncompleteExecutionRow>(`incomplete_executions/${id}`);
    if (!existing || existing.user_id !== user.userId) {
      return NextResponse.json({ error: 'Record not found.' }, { status: 404 });
    }
    await fsDeleteDoc(`incomplete_executions/${id}`);
    return NextResponse.json({ ok: true, deleted: 1 });
  }

  if (idsParam) {
    const ids = idsParam.split(',').map((s) => s.trim()).filter(Boolean);
    const verified: string[] = [];
    for (const itemId of ids) {
      const existing = await fsGetDoc<IncompleteExecutionRow>(`incomplete_executions/${itemId}`);
      if (existing && existing.user_id === user.userId) verified.push(itemId);
    }
    if (verified.length > 0) {
      await fsBatchCommit(
        verified.map((vid) => ({ type: 'delete' as const, path: `incomplete_executions/${vid}` }))
      );
    }
    return NextResponse.json({ ok: true, deleted: verified.length });
  }

  return NextResponse.json({ error: 'Missing id or ids parameter.' }, { status: 400 });
}
