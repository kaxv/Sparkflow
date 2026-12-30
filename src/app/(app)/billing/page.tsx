import { redirect } from 'next/navigation';
import { getSessionProfile } from '@/lib/auth';
import { computeEffectiveQuota, getRazorpayConfigServer } from '@/lib/billing-server';
import { getSystemSettings } from '@/lib/firebase/bootstrap';
import { fsQuery } from '@/lib/firebase/firestore-rest';
import { BillingClient } from '@/components/BillingClient';
import type { BillingPlan, BillingTransaction } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function BillingPage() {
  const session = await getSessionProfile().catch(() => null);
  if (!session) redirect('/login');

  const [settings, rz, planRows, txRows] = await Promise.all([
    getSystemSettings().catch(() => null),
    getRazorpayConfigServer().catch(() => ({
      enabled: false,
      mode: 'test' as const,
      keyId: '',
      keySecret: '',
      webhookSecret: '',
      currency: 'INR' as const,
      creditPackOps: 10000,
      creditPackPriceInr: 399,
    })),
    fsQuery<BillingPlan>('plans', { limit: 100 }).catch(() => [] as BillingPlan[]),
    fsQuery<BillingTransaction>('transactions', {
      where: [{ field: 'user_id', op: 'EQUAL', value: session.userId }],
      limit: 100,
    }).catch(() => [] as BillingTransaction[]),
  ]);

  const activePlans = planRows
    .filter((p) => p.is_active !== false)
    .sort((a, b) => Number(a.sort_order ?? 100) - Number(b.sort_order ?? 100));

  txRows.sort(
    (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
  );

  return (
    <BillingClient
      userId={session.userId}
      initialQuota={computeEffectiveQuota(session.profile, settings)}
      initialPlans={activePlans}
      initialTransactions={txRows}
      initialRazorpay={{
        enabled: rz.enabled,
        mode: rz.mode,
        keyId: rz.enabled ? rz.keyId : '',
        currency: 'INR',
        creditPackOps: rz.creditPackOps,
        creditPackPriceInr: rz.creditPackPriceInr,
      }}
    />
  );
}
