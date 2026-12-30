import { getSystemSettings } from './firebase/bootstrap';
import type { Profile, SystemSettings } from './types';

export interface EffectiveQuota {
  isUnlimited: boolean;
  planId: string | null;
  planName: string;
  billingCycle: string;
  planExpiresAt: string | null;
  opsUsed: number;
  opsLimit: number | null;
  bonusOps: number;
  totalPool: number | null;
  remainingCredits: number | null;
  maxWorkflows: number | null;
}

export interface ServerRazorpayConfig {
  enabled: boolean;
  mode: 'test' | 'live';
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  currency: 'INR';
  creditPackOps: number;
  creditPackPriceInr: number;
}

export function computeEffectiveQuota(
  profile: Profile,
  settings?: Partial<SystemSettings> | null
): EffectiveQuota {
  const isUnlimited = profile.role === 'admin' || (profile as { is_unlimited?: boolean }).is_unlimited === true;
  const opsUsed = Math.max(0, Number((profile as { operations_used?: number }).operations_used || 0));
  const bonusOps = Math.max(0, Number(profile.bonus_operations || 0));
  const opsLimit = isUnlimited
    ? null
    : Math.max(0, Number((profile as { operations_limit?: number }).operations_limit ?? 1000));
  const totalPool = isUnlimited ? null : (opsLimit ?? 0) + bonusOps;
  const remainingCredits = isUnlimited ? null : Math.max(0, (totalPool ?? 0) - opsUsed);

  return {
    isUnlimited,
    planId: (profile as { plan_id?: string | null }).plan_id ?? null,
    planName: isUnlimited
      ? 'Admin Unlimited'
      : (profile as { plan_name?: string }).plan_name || 'Free',
    billingCycle: (profile as { billing_cycle?: string }).billing_cycle ?? 'none',
    planExpiresAt: (profile as { plan_expires_at?: string | null }).plan_expires_at ?? null,
    opsUsed,
    opsLimit,
    bonusOps,
    totalPool,
    remainingCredits,
    maxWorkflows: isUnlimited
      ? null
      : (profile.max_workflows ?? settings?.default_workflow_limit ?? 2),
  };
}

export async function getRazorpayConfigServer(): Promise<ServerRazorpayConfig> {
  const sys = (await getSystemSettings().catch(() => ({}))) as Partial<SystemSettings> & {
    razorpay_enabled?: boolean;
    razorpay_mode?: 'test' | 'live';
    razorpay_key_id?: string;
    razorpay_key_secret?: string;
    razorpay_webhook_secret?: string;
    credit_pack_ops?: number;
    credit_pack_price_inr?: number;
  };

  return {
    enabled: Boolean(sys.razorpay_enabled && sys.razorpay_key_id),
    mode: sys.razorpay_mode === 'live' ? 'live' : 'test',
    keyId: String(sys.razorpay_key_id || '').trim(),
    keySecret: String(sys.razorpay_key_secret || '').trim(),
    webhookSecret: String(sys.razorpay_webhook_secret || '').trim(),
    currency: 'INR',
    creditPackOps: Math.max(100, Number(sys.credit_pack_ops ?? 10000)),
    creditPackPriceInr: Math.max(1, Number(sys.credit_pack_price_inr ?? 399)),
  };
}
