// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> docs/MEMBERSHIP_SPEC.md
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { getSupabaseSession } from '../../../lib/supabase-utils';
import { callSubscriptionAPI, isApiClientError } from '../../../api/client';
import { formatUserFacingDiagnostic, logDiagnostic } from '../../../lib/diagnostics';
import type { PaymentActionResult, PaymentPlan, PaymentPlanType } from '../types';

const IAP_PLANS: PaymentPlan[] = [
  { id: 'monthly', priceLabel: '$7.99', description: 'Intro monthly', isIntro: true },
  { id: 'annual', priceLabel: '$99.99', description: 'Annual plan' },
];

const IAP_PRODUCT_IDS: Record<PaymentPlanType, string> = {
  monthly: import.meta.env.VITE_IAP_PRODUCT_MONTHLY || 'seeday.pro.monthly',
  annual: import.meta.env.VITE_IAP_PRODUCT_ANNUAL || 'seeday.pro.annual',
};

interface IapTransactionLike {
  transactionId: string;
  originalTransactionId?: string;
  productId?: string;
}

interface IapBridge {
  purchaseProduct?: (params: { productId: string; appAccountToken: string }) => Promise<IapTransactionLike | null | undefined>;
  restorePurchases?: (options: { appAccountToken: string; sync: boolean; productIds: string[] }) => Promise<
    IapTransactionLike
    | { transactions?: IapTransactionLike[] }
    | null
    | undefined
  >;
}

interface CapacitorRuntimeLike {
  Plugins?: Record<string, unknown>;
  nativePromise?: (pluginId: string, methodName: string, options?: Record<string, unknown>) => Promise<unknown>;
}

const NATIVE_PLUGIN_IDS = ['SeedayIAP', 'SeedayIAPPlugin', 'IAP'] as const;

function readCapacitorRuntime(): CapacitorRuntimeLike | null {
  const globalAny = window as unknown as { Capacitor?: CapacitorRuntimeLike };
  return globalAny.Capacitor ?? null;
}

function isPluginMissingError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  const normalized = message.toLowerCase();
  return (
    normalized.includes('not implemented') ||
    normalized.includes('is not implemented') ||
    normalized.includes('does not have an implementation') ||
    normalized.includes('plugin is not implemented') ||
    normalized.includes('no such plugin') ||
    normalized.includes('unable to find plugin')
  );
}

async function callNativeBridge(
  methodName: 'purchaseProduct' | 'restorePurchases',
  options?: Record<string, unknown>,
): Promise<unknown> {
  const startedAt = Date.now();
  logDiagnostic('info', 'iap.native_bridge.start', {
    methodName,
    productId: options?.productId,
    pluginIds: NATIVE_PLUGIN_IDS,
  });
  const capacitor = readCapacitorRuntime();
  const nativePromise = capacitor?.nativePromise;
  if (typeof nativePromise !== 'function') {
    logDiagnostic('warn', 'iap.native_bridge.missing_native_promise', {
      methodName,
      elapsedMs: Date.now() - startedAt,
    });
    return null;
  }

  let lastError: unknown = null;
  for (const pluginId of NATIVE_PLUGIN_IDS) {
    try {
      const result = await nativePromise(pluginId, methodName, options ?? {});
      logDiagnostic('info', 'iap.native_bridge.success', {
        methodName,
        pluginId,
        elapsedMs: Date.now() - startedAt,
        hasResult: Boolean(result),
      });
      return result;
    } catch (error) {
      lastError = error;
      if (!isPluginMissingError(error)) {
        logDiagnostic('error', 'iap.native_bridge.failed', {
          methodName,
          pluginId,
          elapsedMs: Date.now() - startedAt,
          error,
          userFacing: formatUserFacingDiagnostic(`IAP native bridge ${methodName}`, error, {
            path: `SeedayIAP.${methodName}`,
            elapsedMs: Date.now() - startedAt,
          }),
        });
        throw error;
      }
      logDiagnostic('warn', 'iap.native_bridge.plugin_missing', {
        methodName,
        pluginId,
        elapsedMs: Date.now() - startedAt,
        error,
      });
    }
  }

  if (lastError) throw lastError;
  return null;
}

function getBridge(): IapBridge | null {
  const capacitor = readCapacitorRuntime();
  const plugins = capacitor?.Plugins;
  if (!plugins) return null;

  const pluginBridge = (
    plugins.SeedayIAP ||
    plugins.SeedayIAPPlugin ||
    plugins.IAP ||
    null
  ) as IapBridge | null;

  if (pluginBridge?.purchaseProduct || pluginBridge?.restorePurchases) {
    return pluginBridge;
  }

  // Fallback: call Capacitor native bridge directly even when plugin JS proxy
  // was not injected into window.Capacitor.Plugins due registration timing.
  return {
    purchaseProduct: async (params) => {
      const raw = await callNativeBridge('purchaseProduct', params as unknown as Record<string, unknown>);
      return raw as IapTransactionLike | null | undefined;
    },
    restorePurchases: async (options) => {
      const raw = await callNativeBridge('restorePurchases', options);
      return raw as
        | IapTransactionLike
        | { transactions?: IapTransactionLike[] }
        | null
        | undefined;
    },
  };
}

function toActionResult(error: unknown): PaymentActionResult {
  const rawMessage = error instanceof Error ? error.message : String(error ?? 'subscription_failed');
  const normalized = rawMessage.toLowerCase();

  if (isApiClientError(error) && error.code === 'unauthorized') {
    return {
      success: false,
      code: 'auth_required',
      message: 'Unauthorized: please sign in again and retry.',
    };
  }

  if (normalized.includes('currently subscribed') || normalized.includes('already subscribed')) {
    return {
      success: false,
      code: 'already_subscribed',
      message: rawMessage,
    };
  }

  if (normalized.includes('user cancelled')) {
    return {
      success: false,
      code: 'user_cancelled',
      message: rawMessage,
    };
  }

  if (normalized.includes('pending parental approval')) {
    return {
      success: false,
      code: 'purchase_pending',
      message: rawMessage,
    };
  }

  if (normalized.includes('timeout')) {
    return {
      success: false,
      code: 'iap_client_not_ready',
      message: rawMessage,
    };
  }

  return {
    success: false,
    code: 'subscription_failed',
    message: rawMessage,
  };
}

function normalizeTransaction(raw: IapTransactionLike | null | undefined, fallbackProductId: string): IapTransactionLike | null {
  if (!raw || typeof raw.transactionId !== 'string' || !raw.transactionId.trim()) {
    return null;
  }
  return {
    transactionId: raw.transactionId.trim(),
    originalTransactionId: typeof raw.originalTransactionId === 'string' ? raw.originalTransactionId.trim() : undefined,
    productId: typeof raw.productId === 'string' && raw.productId.trim() ? raw.productId.trim() : fallbackProductId,
  };
}

const MONTHLY_PRODUCT_ID_ALIASES = new Set([
  IAP_PRODUCT_IDS.monthly,
  'seeday.pro.monthly',
  'seeday.pro.monthly.intro',
]);

const ANNUAL_PRODUCT_ID_ALIASES = new Set([
  IAP_PRODUCT_IDS.annual,
  'seeday.pro.annual',
]);

function detectPlanTypeByProductId(productId: string | undefined, fallback: PaymentPlanType): PaymentPlanType {
  if (!productId) return fallback;
  if (ANNUAL_PRODUCT_ID_ALIASES.has(productId)) return 'annual';
  if (MONTHLY_PRODUCT_ID_ALIASES.has(productId)) return 'monthly';
  if (productId.includes('.annual')) return 'annual';
  if (productId.includes('.monthly')) return 'monthly';
  return fallback;
}

function isSupportedProductId(productId: string | undefined): boolean {
  if (!productId) return false;
  return MONTHLY_PRODUCT_ID_ALIASES.has(productId) || ANNUAL_PRODUCT_ID_ALIASES.has(productId);
}

const StoreKit = registerPlugin<{
  productPrices(options: { productIds: string[] }): Promise<{ prices: Record<string, string> }>;
  unfinishedPurchases(options: { appAccountToken: string }): Promise<{ transactions: IapTransactionLike[] }>;
  finishPurchase(options: { appAccountToken: string; transactionId: string }): Promise<void>;
  addListener(event: 'iapTransactionUpdated', callback: () => void): Promise<PluginListenerHandle>;
}>('SeedayIAP');

export async function getNativePrices(): Promise<Partial<Record<PaymentPlanType, string>>> {
  const { prices } = await StoreKit.productPrices({ productIds: Object.values(IAP_PRODUCT_IDS) });
  return { monthly: prices[IAP_PRODUCT_IDS.monthly], annual: prices[IAP_PRODUCT_IDS.annual] };
}

export function listenForPendingPurchases(callback: () => void): Promise<PluginListenerHandle> {
  return StoreKit.addListener('iapTransactionUpdated', callback);
}

async function runBridgePurchase(plan: PaymentPlanType, appAccountToken: string): Promise<IapTransactionLike | null> {
  const bridge = getBridge();
  if (!bridge?.purchaseProduct) return null;
  const productId = IAP_PRODUCT_IDS[plan];
  const raw = await bridge.purchaseProduct({ productId, appAccountToken });
  return normalizeTransaction(raw, productId);
}

async function runBridgeRestore(appAccountToken: string): Promise<IapTransactionLike[]> {
  const bridge = getBridge();
  if (!bridge?.restorePurchases) return [];
  const restored = await bridge.restorePurchases({
    appAccountToken, sync: true,
    productIds: [...MONTHLY_PRODUCT_ID_ALIASES, ...ANNUAL_PRODUCT_ID_ALIASES],
  });
  if (!restored) return [];
  const transactions = 'transactionId' in restored ? [restored] : restored.transactions;
  if (!Array.isArray(transactions)) return [];
  return transactions.flatMap((item) => {
    const productId = item?.productId;
    if (!productId || !isSupportedProductId(productId)) return [];
    const transaction = normalizeTransaction(item, productId);
    return transaction ? [transaction] : [];
  });
}

export function listPlans(): PaymentPlan[] {
  return IAP_PLANS;
}

export function getPaymentSource(): 'iap' | 'stripe' {
  return 'iap';
}

export function canRestorePurchase(): boolean {
  return true;
}

export function getPendingCheckoutSessionId(): string | null {
  return null;
}

export function clearPendingCheckoutSession(): void {
  // no-op for iap build
}

export async function finalizePendingCheckout(): Promise<PaymentActionResult> {
  return { success: false, code: 'iap_client_not_ready', message: 'iap_client_not_ready' };
}

const activePaymentAccounts = new Set<string>();

async function grantPurchase(
  userId: string,
  transaction: IapTransactionLike,
  action: 'activate' | 'restore',
  onFinished?: () => void,
): Promise<PaymentActionResult> {
  const productId = transaction.productId;
  if (!productId || !isSupportedProductId(productId)) return { success: false, code: 'subscription_failed' };
  const response = await callSubscriptionAPI({
    action,
    source: 'iap',
    planType: detectPlanTypeByProductId(productId, 'monthly'),
    transactionId: transaction.transactionId,
    originalTransactionId: transaction.originalTransactionId,
    productId,
  }, userId);
  const delivered = response.success && response.plan === 'plus';
  if (delivered) {
    await StoreKit.finishPurchase({ appAccountToken: userId, transactionId: transaction.transactionId })
      .then(() => onFinished?.())
      .catch((error: unknown) => logDiagnostic('warn', 'iap.finish_pending', { error }));
  }
  return {
    success: delivered,
    plan: response.plan,
    expiresAt: response.expiresAt,
    code: delivered ? 'ok' : action === 'activate' ? 'activate_failed' : 'restore_failed',
  };
}

async function withPaymentAccount(
  operation: (userId: string) => Promise<PaymentActionResult>,
): Promise<PaymentActionResult> {
  const userId = (await getSupabaseSession())?.user.id;
  if (!userId) return { success: false, code: 'auth_required' };
  if (activePaymentAccounts.has(userId)) return { success: false, code: 'purchase_pending' };
  activePaymentAccounts.add(userId);
  try {
    const result = await operation(userId);
    const currentUser = (await getSupabaseSession())?.user.id;
    return currentUser === userId ? result : { success: false, code: 'auth_required' };
  } catch (error) {
    return toActionResult(error);
  } finally {
    activePaymentAccounts.delete(userId);
  }
}

export function purchase(plan: PaymentPlanType): Promise<PaymentActionResult> {
  return withPaymentAccount(async (userId) => {
    const transaction = await runBridgePurchase(plan, userId);
    if (!transaction) return { success: false, code: 'iap_client_not_ready' };
    return grantPurchase(userId, transaction, 'activate');
  });
}

export function restorePurchase(): Promise<PaymentActionResult> {
  return withPaymentAccount(async (userId) => {
    const candidates = await runBridgeRestore(userId);
    for (const transaction of candidates) {
      try {
        return await grantPurchase(userId, transaction, 'restore');
      } catch (error) {
        if (!isApiClientError(error) || error.code !== 'iap_account_mismatch') throw error;
      }
    }
    return { success: false, code: 'restore_failed' };
  });
}

// StoreKit may briefly repeat a finished transaction. Only retain the last
// native batch, and retry finish without granting the same entitlement twice.
let finishedBatch = new Set<string>();

export function recoverPendingPurchase(): Promise<PaymentActionResult> {
  return withPaymentAccount(async (userId) => {
    const { transactions } = await StoreKit.unfinishedPurchases({ appAccountToken: userId });
    const finished = new Set<string>();
    const seen = new Set<string>();
    let result: PaymentActionResult = { success: false };
    for (const transaction of transactions) {
      const { transactionId, productId } = transaction;
      if (!transactionId || !isSupportedProductId(productId) || seen.has(transactionId)) continue;
      seen.add(transactionId);
      if ((await getSupabaseSession())?.user.id !== userId) return { success: false, code: 'auth_required' };
      const key = userId + ':' + transactionId;
      try {
        if (finishedBatch.has(key)) {
          await StoreKit.finishPurchase({ appAccountToken: userId, transactionId });
          finished.add(key);
          continue;
        }
        const next = await grantPurchase(userId, transaction, 'activate', () => finished.add(key));
        if (!result.success || next.success) result = next;
      } catch (error) {
        if (!result.success) result = toActionResult(error);
      }
    }
    finishedBatch = finished;
    return result;
  });
}
