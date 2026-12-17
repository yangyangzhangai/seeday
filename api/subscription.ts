// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> api/README.md
import { randomUUID } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createPrivateKey, createSign } from 'node:crypto';
import { applyCors, handlePreflight, jsonError, requireMethod } from '../src/server/http.js';
import { requireSupabaseRequestAuth } from '../src/server/supabase-request-auth.js';
import { loadStripePrice, createStripeCheckoutSession, verifyStripeMembershipBySession } from '../src/server/stripe-subscription.js';
import { sanitizeAuthMetadataForJwt } from '../src/lib/authMetadataSanitizer.js';

type RequestAuth = NonNullable<Awaited<ReturnType<typeof requireSupabaseRequestAuth>>>;
type RequestAdminClient = NonNullable<RequestAuth['adminClient']>;

type SubscriptionAction = 'activate' | 'restore' | 'stripe_prices' | 'stripe_checkout' | 'stripe_finalize' | 'activate_trial';
type SubscriptionSource = 'iap' | 'stripe';
type PlanType = 'monthly' | 'annual';
type MembershipPlan = 'free' | 'plus';

interface SubscriptionRequestBody {
  action?: SubscriptionAction;
  source?: SubscriptionSource;
  planType?: PlanType;
  transactionId?: string;
  originalTransactionId?: string;
  productId?: string;
  sessionId?: string;
  returnPath?: string;
}

interface AppleTransactionPayload {
  appAccountToken?: string;
  productId?: string;
  expiresDate?: number | string;
  revocationDate?: number | string;
  bundleId?: string;
  transactionId?: string;
  originalTransactionId?: string;
}

interface VerifiedMembership {
  plan: MembershipPlan;
  expiresAt: string | null;
  productId: string | null;
  transactionId: string | null;
  originalTransactionId: string | null;
  sessionUserId?: string | null;
  environment: 'production' | 'sandbox' | 'unknown';
}

const APPLE_PROD_API_BASE = 'https://api.storekit.apple.com';
const APPLE_SANDBOX_API_BASE = 'https://api.storekit-sandbox.apple.com';
function getEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env: ${name}`);
  return value;
}

function normalizeString(value: unknown, maxLength = 200): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLength);
}

function normalizeAction(value: unknown): SubscriptionAction | null {
  if (
    value === 'activate'
    || value === 'restore'
    || value === 'stripe_prices'
    || value === 'stripe_checkout'
    || value === 'stripe_finalize'
    || value === 'activate_trial'
  ) {
    return value;
  }
  return null;
}

function normalizeSource(value: unknown): SubscriptionSource | null {
  if (value === 'iap' || value === 'stripe') return value;
  return null;
}

function normalizePlanType(value: unknown): PlanType | null {
  if (value === 'monthly' || value === 'annual') return value;
  return null;
}

function toIso(value: number | string | undefined): string | null {
  if (value === undefined) return null;
  const rawMs = typeof value === 'string' ? Number(value) : value;
  if (!Number.isFinite(rawMs)) return null;
  const date = new Date(rawMs);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function isActiveSubscription(payload: AppleTransactionPayload): boolean {
  if (payload.revocationDate !== undefined) return false;
  const expiresAt = toIso(payload.expiresDate);
  if (!expiresAt) return false;
  return new Date(expiresAt).getTime() > Date.now();
}

function productIdByPlan(planType: PlanType): string {
  const monthly = process.env.APPLE_IAP_PRODUCT_MONTHLY || 'seeday.pro.monthly';
  const annual = process.env.APPLE_IAP_PRODUCT_ANNUAL || 'seeday.pro.annual';
  return planType === 'annual' ? annual : monthly;
}

function parseProductIdAliases(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function productIdsByPlan(planType: PlanType): string[] {
  const monthlyPrimary = process.env.APPLE_IAP_PRODUCT_MONTHLY || 'seeday.pro.monthly';
  const monthlyIntro = process.env.APPLE_IAP_PRODUCT_MONTHLY_INTRO || 'seeday.pro.monthly.intro';
  const annualPrimary = process.env.APPLE_IAP_PRODUCT_ANNUAL || 'seeday.pro.annual';
  const monthlyBuiltInAliases = [
    'seeday.pro.monthly',
    'seeday.pro.monthly.intro',
  ];
  const annualBuiltInAliases = [
    'seeday.pro.annual',
  ];
  const monthlyAliases = parseProductIdAliases(process.env.APPLE_IAP_PRODUCT_MONTHLY_ALIASES);
  const annualAliases = parseProductIdAliases(process.env.APPLE_IAP_PRODUCT_ANNUAL_ALIASES);

  const list = planType === 'annual'
    ? [annualPrimary, ...annualBuiltInAliases, ...annualAliases]
    : [monthlyPrimary, monthlyIntro, ...monthlyBuiltInAliases, ...monthlyAliases];
  return Array.from(new Set(list.filter(Boolean)));
}

function bundleIdsForVerification(): string[] {
  const primary = (process.env.APPLE_IAP_BUNDLE_ID || 'com.seeday.app').trim();
  const aliases = parseProductIdAliases(process.env.APPLE_IAP_BUNDLE_ID_ALIASES);
  const builtInAliases = ['com.seeday.app'];
  return Array.from(new Set([primary, ...builtInAliases, ...aliases].filter(Boolean)));
}

function stripePriceIdByPlan(planType: PlanType): string {
  const monthly = process.env.STRIPE_PRICE_MONTHLY;
  const annual = process.env.STRIPE_PRICE_ANNUAL;
  const resolved = planType === 'annual' ? annual : monthly;
  if (!resolved) {
    throw new Error(`Missing env: ${planType === 'annual' ? 'STRIPE_PRICE_ANNUAL' : 'STRIPE_PRICE_MONTHLY'}`);
  }
  return resolved;
}

function resolveRequestOrigin(req: VercelRequest): string {
  const proto = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0].trim();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
  if (!host) {
    throw new Error('Missing request host');
  }
  return `${proto}://${host}`;
}

function resolveReturnPath(value: unknown): string {
  if (typeof value !== 'string') return '/upgrade';
  const trimmed = value.trim();
  if (!trimmed.startsWith('/')) return '/upgrade';
  return trimmed;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function decodeJwtPayload<T = Record<string, unknown>>(token: string): T | null {
  const parts = token.split('.');
  if (parts.length < 2) return null;
  const payloadPart = parts[1];
  const normalized = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  try {
    const decoded = Buffer.from(padded, 'base64').toString('utf8');
    return JSON.parse(decoded) as T;
  } catch {
    return null;
  }
}

export function buildAppleApiToken(bundleId: string): string {
  const issuerId = getEnv('APPLE_IAP_ISSUER_ID').trim();
  const keyId = getEnv('APPLE_IAP_KEY_ID').trim();
  const privateKeyRaw = getEnv('APPLE_IAP_PRIVATE_KEY').trim().replace(/\\n/g, '\n');

  const nowSec = Math.floor(Date.now() / 1000);
  const header = {
    alg: 'ES256',
    kid: keyId,
    typ: 'JWT',
  };
  const payload = {
    iss: issuerId,
    iat: nowSec,
    exp: nowSec + 300,
    aud: 'appstoreconnect-v1',
    bid: bundleId,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const unsigned = `${encodedHeader}.${encodedPayload}`;

  const key = createPrivateKey(privateKeyRaw);
  const signer = createSign('SHA256');
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign({ key, dsaEncoding: 'ieee-p1363' });
  return `${unsigned}.${base64UrlEncode(signature)}`;
}

async function fetchAppleTransaction(
  apiBase: string,
  bearerToken: string,
  transactionId: string,
): Promise<{ payload: AppleTransactionPayload | null; status: number }> {
  const response = await fetch(`${apiBase}/inApps/v1/transactions/${encodeURIComponent(transactionId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${bearerToken}`,
      Accept: 'application/json',
    },
  });

  if (response.status === 401 || response.status === 404) {
    return { payload: null, status: response.status };
  }

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Apple verify failed: HTTP ${response.status} ${text.slice(0, 120)}`);
  }

  const data = (await response.json()) as { signedTransactionInfo?: string };
  if (!data.signedTransactionInfo) {
    throw new Error('Apple verify failed: missing signedTransactionInfo');
  }

  return {
    payload: decodeJwtPayload<AppleTransactionPayload>(data.signedTransactionInfo),
    status: response.status,
  };
}

export async function fetchAppleTransactionAcrossEnvironments(
  bundleId: string,
  transactionId: string,
): Promise<{ payload: AppleTransactionPayload; environment: 'production' | 'sandbox' } | null> {
  const endpoints = [
    { apiBase: APPLE_PROD_API_BASE, environment: 'production' as const },
    { apiBase: APPLE_SANDBOX_API_BASE, environment: 'sandbox' as const },
  ];
  const statuses: number[] = [];

  for (const endpoint of endpoints) {
    const token = buildAppleApiToken(bundleId);
    const result = await fetchAppleTransaction(endpoint.apiBase, token, transactionId);
    statuses.push(result.status);
    if (result.payload) {
      return { payload: result.payload, environment: endpoint.environment };
    }
  }

  if (statuses.every((status) => status === 401)) {
    throw new Error('Apple verify failed: HTTP 401 in production and sandbox');
  }
  return null;
}

export async function confirmIapOwner(
  payload: AppleTransactionPayload, userId: string, transactionId: string, env: string,
  claim: (args: { p_environment: string; p_original_id: string; p_user_id: string }) =>
    PromiseLike<{ data: unknown; error: unknown }>,
): Promise<void> {
  if (payload.appAccountToken?.toLowerCase() !== userId.toLowerCase()
    || !payload.originalTransactionId || payload.transactionId !== transactionId) {
    throw new Error('iap_account_mismatch');
  }
  const { data: owned, error } = await claim({
    p_environment: env, p_original_id: payload.originalTransactionId, p_user_id: userId,
  });
  if (error) throw new Error('iap_ownership_unavailable');
  if (owned !== true) throw new Error('iap_account_mismatch');
}

async function verifyIapMembership(params: {
  userId: string;
  adminClient: RequestAdminClient;
  transactionId: string;
  productId: string;
  planType: PlanType;
  originalTransactionId: string | null;
}): Promise<VerifiedMembership> {

  const allowedBundleIds = bundleIdsForVerification();
  const allowedProductIds = productIdsByPlan(params.planType);
  const expectedProductId = productIdByPlan(params.planType);



  let payload: AppleTransactionPayload | null = null;
  let env: 'production' | 'sandbox' = 'production';
  let lastError: Error | null = null;

  for (const bundleId of allowedBundleIds) {
    try {
      const source = await fetchAppleTransactionAcrossEnvironments(bundleId, params.transactionId);
      if (!source) {
        continue;
      }
      const candidate = source.payload;
      if (!candidate.bundleId || !allowedBundleIds.includes(candidate.bundleId)) {
        throw new Error(`Bundle ID mismatch: ${candidate.bundleId}`);
      }
      payload = candidate;
      env = source.environment;
      break;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }

  if (!payload) {
    throw lastError || new Error('Transaction not found in Apple production/sandbox');
  }
  if (!payload.productId) {
    throw new Error('Apple payload missing productId');
  }
  if (payload.productId !== params.productId || !allowedProductIds.includes(payload.productId)) {
    throw new Error('Purchased product does not match requested plan');
  }

  await confirmIapOwner(payload, params.userId, params.transactionId, env,
    (args) => params.adminClient.rpc('claim_iap_subscription', args));

  const isActive = isActiveSubscription(payload);
  return {
    plan: isActive ? 'plus' : 'free',
    expiresAt: toIso(payload.expiresDate),
    productId: payload.productId || params.productId || expectedProductId,
    transactionId: payload.transactionId || params.transactionId,
    originalTransactionId: payload.originalTransactionId || params.originalTransactionId,
    environment: env,
  };
}

async function persistMembershipMetadata(params: {
  userId: string;
  source: SubscriptionSource;
  membership: VerifiedMembership;
  adminClient: RequestAdminClient;
}): Promise<{ plan: MembershipPlan; expiresAt: string | null }> {
  const fetched = await params.adminClient.auth.admin.getUserById(params.userId);
  if (fetched.error || !fetched.data.user) {
    throw new Error('Failed to fetch auth user before metadata write');
  }

  const currentMeta = (fetched.data.user.user_metadata || {}) as Record<string, unknown>;
  const currentAppMeta = (fetched.data.user.app_metadata || {}) as Record<string, unknown>;
  const existingExpiry = typeof currentAppMeta.membership_expires_at === 'string'
    ? currentAppMeta.membership_expires_at : null;
  if (currentAppMeta.membership_plan === 'plus' && existingExpiry &&
      Date.parse(existingExpiry) > Date.now() &&
      currentAppMeta.membership_transaction_id !== params.membership.transactionId &&
      Date.parse(existingExpiry) > (params.membership.expiresAt ? Date.parse(params.membership.expiresAt) : 0)) {
    return { plan: 'plus', expiresAt: existingExpiry };
  }
  const membershipFields: Record<string, unknown> = {
    membership_plan: params.membership.plan,
    membership_source: params.source,
    membership_expires_at: params.membership.expiresAt,
    membership_updated_at: new Date().toISOString(),
    membership_product_id: params.membership.productId,
    membership_transaction_id: params.membership.transactionId,
    membership_original_transaction_id: params.membership.originalTransactionId,
  };
  const nextMeta: Record<string, unknown> = sanitizeAuthMetadataForJwt({ ...currentMeta, ...membershipFields }).metadata;
  const nextAppMeta: Record<string, unknown> = { ...currentAppMeta, ...membershipFields };

  const updated = await params.adminClient.auth.admin.updateUserById(params.userId, {
    user_metadata: nextMeta,
    app_metadata: nextAppMeta,
  });
  if (updated.error) {
    throw new Error(`Failed to write membership metadata: ${updated.error.message}`);
  }

  return {
    plan: params.membership.plan,
    expiresAt: params.membership.expiresAt,
  };
}

async function persistAccountStateSnapshot(params: {
  userId: string;
  adminClient: RequestAdminClient;
  plan: MembershipPlan;
  planSource: 'trial' | 'stripe' | 'iap' | 'legacy_metadata' | 'default_free';
  planExpiresAt?: string | null;
  trialStartedAt?: string | null;
  trialEndsAt?: string | null;
}): Promise<void> {
  const nowIso = new Date().toISOString();
  const row: Record<string, unknown> = {
    user_id: params.userId,
    plan_snapshot: params.plan,
    plan_source: params.planSource,
    plan_expires_at: params.planExpiresAt ?? null,
    updated_at: nowIso,
  };
  if ('trialStartedAt' in params) row.trial_started_at = params.trialStartedAt ?? null;
  if ('trialEndsAt' in params) row.trial_ends_at = params.trialEndsAt ?? null;
  const { error } = await params.adminClient.from('user_account_state').upsert(row, { onConflict: 'user_id' });
  if (error) {
    throw new Error(`Failed to write user_account_state snapshot: ${error.message}`);
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const requestId = randomUUID();
  applyCors(res, ['POST']);
  res.setHeader('X-Tshine-Request-Id', requestId);
  if (handlePreflight(req, res)) return;
  if (!requireMethod(req, res, 'POST')) return;


  const auth = await requireSupabaseRequestAuth(req, res);
  if (!auth) {
    return;
  }
  if (!auth.adminClient) {
    jsonError(res, 500, 'Missing SUPABASE_SERVICE_ROLE_KEY');
    return;
  }

  const body = (req.body || {}) as SubscriptionRequestBody;
  const action = normalizeAction(body.action);
  const source = normalizeSource(body.source);
  const planType = normalizePlanType(body.planType);


  if (action === 'activate_trial') {
    const fetched = await auth.adminClient.auth.admin.getUserById(auth.user.id);
    if (fetched.error || !fetched.data.user) {
      jsonError(res, 500, 'Failed to fetch user');
      return;
    }
    const appMeta = (fetched.data.user.app_metadata || {}) as Record<string, unknown>;
    if (appMeta.trial_started_at || appMeta.membership_transaction_id) {
      res.status(200).json({ success: false, alreadyUsed: true });
      return;
    }
    const trialStartedAt = new Date().toISOString();
    const updated = await auth.adminClient.auth.admin.updateUserById(auth.user.id, {
      app_metadata: { ...appMeta, trial_started_at: trialStartedAt },
    });
    if (updated.error) {
      jsonError(res, 500, 'Failed to activate trial');
      return;
    }
    const trialEndsAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await persistAccountStateSnapshot({
      userId: auth.user.id,
      adminClient: auth.adminClient,
      plan: 'plus',
      planSource: 'trial',
      planExpiresAt: trialEndsAt,
      trialStartedAt,
      trialEndsAt,
    });
    res.status(200).json({ success: true, alreadyUsed: false });
    return;
  }

  if (!action || !source) {
    jsonError(res, 400, 'Invalid action or source');
    return;
  }
  try {
    let membership: VerifiedMembership;

    if (source === 'stripe' && action === 'stripe_prices') {
      const secret = getEnv('STRIPE_SECRET_KEY');
      const plans = await Promise.allSettled((['monthly', 'annual'] as const).map(async id =>
        loadStripePrice(secret, stripePriceIdByPlan(id), id)));
      res.status(200).json({ plans: plans.flatMap(p => p.status === 'fulfilled' ? [p.value] : []) });
      return;
    }
    if (source === 'stripe' && action === 'stripe_checkout') {
      const plan = planType;
      if (!plan) {
        jsonError(res, 400, 'Missing planType');
        return;
      }

      const stripeSecret = getEnv('STRIPE_SECRET_KEY');
      const priceId = stripePriceIdByPlan(plan);
      await loadStripePrice(stripeSecret, priceId, plan);
      const origin = resolveRequestOrigin(req);
      const returnPath = resolveReturnPath(body.returnPath);
      const successUrl = `${origin}${returnPath}?payment_source=stripe&stripe_session_id={CHECKOUT_SESSION_ID}`;
      const cancelUrl = `${origin}${returnPath}?payment_source=stripe&stripe_cancelled=1`;
      const checkoutUrl = await createStripeCheckoutSession({
        secretKey: stripeSecret,
        priceId,
        successUrl,
        cancelUrl,
        userId: auth.user.id,
        userEmail: auth.user.email,
        planType: plan,
      });

      res.status(200).json({ success: true, checkoutUrl });
      return;
    }

    if (source === 'stripe' && action === 'stripe_finalize') {
      const sessionId = normalizeString(body.sessionId, 120);
      if (!sessionId) {
        jsonError(res, 400, 'Missing sessionId');
        return;
      }

      const stripeSecret = getEnv('STRIPE_SECRET_KEY');
      membership = await verifyStripeMembershipBySession({
        secretKey: stripeSecret,
        sessionId,
      });
      if (membership.sessionUserId && membership.sessionUserId !== auth.user.id) {
        jsonError(res, 403, 'Stripe session does not belong to current user');
        return;
      }

      const persisted = await persistMembershipMetadata({
        userId: auth.user.id,
        source,
        membership,
        adminClient: auth.adminClient,
      });
      await persistAccountStateSnapshot({
        userId: auth.user.id,
        adminClient: auth.adminClient,
        plan: persisted.plan,
        planSource: source,
        planExpiresAt: persisted.expiresAt,
      });

      res.status(200).json({
        success: true,
        plan: persisted.plan,
        isPlus: persisted.plan === 'plus',
        expiresAt: persisted.expiresAt,
        verificationEnvironment: membership.environment,
      });
      return;
    }

    if (source !== 'iap' || (action !== 'restore' && action !== 'activate')) {
      return jsonError(res, 400, 'Unsupported subscription action');
    }
    {
      const transactionId = normalizeString(body.transactionId, 120);
      const productId = normalizeString(body.productId, 200);
      const originalTransactionId = normalizeString(body.originalTransactionId, 120);
      if (!transactionId || !productId || !planType) {
        jsonError(res, 400, 'Missing transactionId, productId, or planType');
        return;
      }

      membership = await verifyIapMembership({
        userId: auth.user.id,
        adminClient: auth.adminClient,
        transactionId,
        productId,
        planType,
        originalTransactionId,
      });
    }

    const persisted = await persistMembershipMetadata({
      userId: auth.user.id,
      source,
      membership,
      adminClient: auth.adminClient,
    });
    await persistAccountStateSnapshot({
      userId: auth.user.id,
      adminClient: auth.adminClient,
      plan: persisted.plan,
      planSource: membership.plan === 'free' ? 'default_free' : source,
      planExpiresAt: persisted.expiresAt,
    });

    res.status(200).json({
      success: true,
      plan: persisted.plan,
      isPlus: persisted.plan === 'plus',
      expiresAt: persisted.expiresAt,
      verificationEnvironment: membership.environment,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Subscription operation failed';
    if (message === 'iap_account_mismatch') return jsonError(res, 409, message);
    if (message === 'iap_ownership_unavailable') return jsonError(res, 503, message);
    console.error('[subscription] verification_failed', { requestId, action, source });
    jsonError(res, 400, 'Subscription operation failed');
  }
}
