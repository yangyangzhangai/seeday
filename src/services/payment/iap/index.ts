// DOC-DEPS: docs/MEMBERSHIP_SPEC.md -> api/README.md
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { getSupabaseSession } from '../../../lib/supabase-utils';
import { callSubscriptionAPI } from '../../../api/client';
import type { PaymentActionResult, PaymentPlan, PaymentPlanType, SubscriptionPayload } from '../types';

const IAP_PRODUCT_IDS: Record<PaymentPlanType, string> = {
  monthly: import.meta.env.VITE_IAP_PRODUCT_MONTHLY || 'seeday.pro.monthly',
  annual: import.meta.env.VITE_IAP_PRODUCT_ANNUAL || 'seeday.pro.annual',
};
const MONTHLY_PRODUCT_ID_ALIASES = new Set([
  IAP_PRODUCT_IDS.monthly,
  'seeday.pro.monthly',
  'seeday.pro.monthly.intro',
]);

const ANNUAL_PRODUCT_ID_ALIASES = new Set([
  IAP_PRODUCT_IDS.annual,
  'seeday.pro.annual',
]);

type Owner = { appAccountToken: string };
type Transaction = SubscriptionPayload & Owner;
interface StoreBridge {
  listProducts(options: Record<PaymentPlanType, string>): Promise<{ prices: Record<string, string> }>;
  purchaseProduct(options: Owner & { productId: string; plan: PaymentPlanType }): Promise<Transaction>;
  restorePurchases(options: Owner & { sync: boolean }): Promise<{ transactions: Transaction[] } | Transaction>;
  finishTransaction(options: Owner & { transactionId: string }): Promise<void>;
  addListener(event: 'iapTransactionUpdated', listener: (tx: Transaction) => void): Promise<PluginListenerHandle>;
}
const bridge = registerPlugin<StoreBridge>('SeedayIAP');
const deliveries = new Map<string, Promise<PaymentActionResult>>();

export async function listPlans(): Promise<PaymentPlan[]> {
  const { prices } = await bridge.listProducts(IAP_PRODUCT_IDS);
  return (['monthly', 'annual'] as const).flatMap(id => {
    const priceLabel = prices[id];
    return priceLabel ? [{ id, priceLabel, description: '' }] : [];
  });
}

function planFor(productId: string) {
  if (MONTHLY_PRODUCT_ID_ALIASES.has(productId)) return 'monthly';
  if (ANNUAL_PRODUCT_ID_ALIASES.has(productId)) return 'annual';
  return null;
}

async function verify(tx: Transaction, action: 'activate' | 'restore'): Promise<PaymentActionResult> {
  const planType = planFor(tx.productId);
  const session = await getSupabaseSession();
  if (!planType || !session || session.user.id !== tx.appAccountToken) throw new Error('iap_account_mismatch');
  const { transactionId, originalTransactionId, productId, appAccountToken } = tx;
  const response = await callSubscriptionAPI({
    action, source: 'iap', planType, transactionId, originalTransactionId, productId,
  }, appAccountToken);
  if (!response.success) throw new Error('subscription_failed');
  if (response.plan !== 'plus') {
    return { success: false, plan: response.plan, code: action === 'activate' ? 'activate_failed' : 'restore_failed' };
  }
  await bridge.finishTransaction({ transactionId, appAccountToken });
  return { success: true, plan: response.plan, expiresAt: response.expiresAt, code: 'ok' };
}

function deliver(tx: Transaction, action: 'activate' | 'restore') {
  const key = tx.appAccountToken + ':' + tx.transactionId;
  const existing = deliveries.get(key);
  if (existing) return existing;
  const task = verify(tx, action).finally(() => deliveries.delete(key));
  deliveries.set(key, task);
  return task;
}

function paymentError(error: unknown, fallback: string): PaymentActionResult {
  const code = error instanceof Error ? error.message : '';
  if (code === 'User cancelled purchase') return { success: false, code: 'user_cancelled' };
  const known = ['purchase_cancelled', 'purchase_pending', 'iap_account_mismatch', 'products_unavailable'];
  return { success: false, code: known.includes(code) ? code : fallback };
}

export async function purchase(plan: PaymentPlanType): Promise<PaymentActionResult> {
  try {
    const session = await getSupabaseSession();
    if (!session) return { success: false, code: 'auth_required' };
    const tx = await bridge.purchaseProduct({ plan, productId: IAP_PRODUCT_IDS[plan], appAccountToken: session.user.id });
    return await deliver(tx, 'activate');
  } catch (error) {
    return paymentError(error, 'activate_failed');
  }
}

async function recover(appAccountToken: string, sync: boolean): Promise<PaymentActionResult> {
  const restored = await bridge.restorePurchases({ appAccountToken, sync });
  const transactions = 'transactions' in restored ? restored.transactions : [restored];
  let result: PaymentActionResult = { success: false, code: 'restore_failed' };
  for (const tx of transactions) {
    if (!planFor(tx.productId) || (tx.appAccountToken && tx.appAccountToken !== appAccountToken)) continue;
    // The server verifies the signed token or an existing owner binding for historical restorations.
    try {
      const delivered = await deliver({ ...tx, appAccountToken }, 'restore');
      if (!result.success || delivered.success) result = delivered;
    } catch (error) {
      const failure = error as { status?: number; code?: string } | null;
      if (failure?.status === 409 && failure.code === 'iap_account_mismatch') continue;
      return result.success ? result : paymentError(error, 'restore_failed');
    }
  }
  return result;
}

export async function restorePurchase(): Promise<PaymentActionResult> {
  try {
    const session = await getSupabaseSession();
    if (!session) return { success: false, code: 'auth_required' };
    return await recover(session.user.id, true);
  } catch (error) { return paymentError(error, 'restore_failed'); }
}

export function watchPurchases(owner: string, refresh: () => void): () => void {
  if (!canRestorePurchase()) return () => {};
  let disposed = false;
  const retry = () => {
    void recover(owner, false).then(result => { if (!disposed && result.plan) refresh(); }).catch(() => {});
  };
  const handle = bridge.addListener('iapTransactionUpdated', tx => {
    if (disposed || tx.appAccountToken !== owner) return;
    void deliver(tx, 'restore').then(() => { if (!disposed) refresh(); }).catch(() => {});
  }).catch(() => null);
  const resume = () => { if (document.visibilityState === 'visible') retry(); };
  window.addEventListener('online', retry);
  document.addEventListener('visibilitychange', resume);
  retry();
  return () => {
    disposed = true;
    window.removeEventListener('online', retry);
    document.removeEventListener('visibilitychange', resume);
    void handle.then(listener => listener?.remove()).catch(() => {});
  };
}

export function getPaymentSource() { return 'iap' as const; }
export function canRestorePurchase() { return Capacitor.getPlatform() === 'ios'; }
export function getPendingCheckoutSessionId(): string | null { return null; }
export function clearPendingCheckoutSession(): void {}
export async function finalizePendingCheckout(): Promise<PaymentActionResult> {
  return { success: false, code: 'iap_client_not_ready' };
}
