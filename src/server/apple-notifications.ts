// DOC-DEPS: api/README.md -> docs/MEMBERSHIP_SPEC.md -> scripts/iap_lifecycle.sql
import { createHash } from 'node:crypto';
import { Environment, SignedDataVerifier, VerificationException, VerificationStatus } from '@apple/app-store-server-library';
import type { JWSTransactionDecodedPayload, JWSRenewalInfoDecodedPayload } from '@apple/app-store-server-library';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAuthedSupabaseClient, getSupabaseServiceRoleKey, getSupabaseUrl } from './supabase-request-auth.js';

export type StoreEnv = 'production' | 'sandbox';
type Verifier = Pick<SignedDataVerifier, 'verifyAndDecodeNotification' | 'verifyAndDecodeTransaction' | 'verifyAndDecodeRenewalInfo'>;
type Transaction = JWSTransactionDecodedPayload;
class InvalidEvent extends Error {}
// Apple PKI AppleRootCA-G3.cer, SHA-256 of DER. Never trust an arbitrary x5c root.
const appleG3 = '63343abfb89a6a03ebb57e9b3f5fa7be7c4f5c756f3017b3a8c488c3653e9179';

function pinnedRoot(jws: string) {
  const [header, body, signature, extra] = jws.split('.');
  if (!header || !body || !signature || extra !== undefined || header.length > 32768) throw new InvalidEvent();
  const { alg, x5c } = JSON.parse(Buffer.from(header, 'base64url').toString('utf8')) ?? {};
  if (alg !== 'ES256' || !Array.isArray(x5c) || x5c.length !== 3 || typeof x5c[2] !== 'string') throw new InvalidEvent();
  const der = Buffer.from(x5c[2], 'base64');
  if (createHash('sha256').update(der).digest('hex') !== appleG3) throw new InvalidEvent();
  return der;
}

export function appleVerifier(jws: string, env: StoreEnv, bundle: string) {
  const root = pinnedRoot(jws);
  const production = env === 'production';
  const id = production ? Number(process.env.APPLE_IAP_APP_ID) : undefined;
  if (production && (!id || !Number.isSafeInteger(id) || id < 1)) throw new Error('missing_apple_app_id');
  return new SignedDataVerifier([root], true, production ? Environment.PRODUCTION : Environment.SANDBOX, bundle, id);
}

const supported = new Set(['SUBSCRIBED', 'DID_RENEW', 'DID_CHANGE_RENEWAL_STATUS',
  'DID_CHANGE_RENEWAL_PREF', 'OFFER_REDEEMED', 'RENEWAL_EXTENDED', 'EXPIRED',
  'DID_FAIL_TO_RENEW', 'GRACE_PERIOD_EXPIRED', 'REFUND', 'REFUND_REVERSED', 'REVOKE']);

export function entitlementEnd(tx: Transaction, type: string, status?: number,
  renewal?: JWSRenewalInfoDecodedPayload, subtype?: string) {
  if (tx.revocationDate != null || tx.isUpgraded || ['REFUND', 'REVOKE', 'EXPIRED', 'GRACE_PERIOD_EXPIRED'].includes(type)
      || status === 5 || status === 2) return null;
  if (status === 4 || subtype === 'GRACE_PERIOD') {
    if (!renewal?.gracePeriodExpiresDate) throw new InvalidEvent();
    return renewal.gracePeriodExpiresDate;
  }
  if (type === 'DID_FAIL_TO_RENEW' || status === 3) return null;
  if (!tx.expiresDate) throw new InvalidEvent();
  return tx.expiresDate;
}

export function lifecycleEvent(tx: Transaction, env: StoreEnv, type = 'LOOKUP',
  end = entitlementEnd(tx, type), signed = tx.signedDate, uuid?: string, autoRenew?: number) {
  if (!tx.originalTransactionId || !tx.transactionId || !tx.purchaseDate || !signed || !tx.productId) throw new InvalidEvent();
  return {
    environment: env, original_id: tx.originalTransactionId, transaction_id: tx.transactionId,
    token: tx.appAccountToken?.toLowerCase(), product: tx.productId, purchased: tx.purchaseDate,
    signed, uuid, type, auto_renew: autoRenew, expires: end ? new Date(end).toISOString() : null,
  };
}

export async function decodeNotification(jws: string, env: StoreEnv, verifier: Verifier, products: string[]) {
  const event = await verifier.verifyAndDecodeNotification(jws);
  const { notificationType: type, notificationUUID, signedDate, data } = event;
  if (!type || event.version !== '2.0' || !notificationUUID || !signedDate) throw new InvalidEvent();
  if (!supported.has(type)) return null; // includes Apple's signed TEST
  if (!data?.signedTransactionInfo) throw new InvalidEvent();
  const tx = await verifier.verifyAndDecodeTransaction(data.signedTransactionInfo);
  if (!tx.productId || !products.includes(tx.productId)) throw new InvalidEvent();
  const renewal = data.signedRenewalInfo
    ? await verifier.verifyAndDecodeRenewalInfo(data.signedRenewalInfo) : undefined;
  if (renewal && renewal.originalTransactionId !== tx.originalTransactionId) throw new InvalidEvent();
  const end = entitlementEnd(tx, type, data.status, renewal, event.subtype);
  return lifecycleEvent(tx, env, type, end, signedDate, notificationUUID, renewal?.autoRenewStatus);
}

export async function applyLifecycle(db: SupabaseClient, event: ReturnType<typeof lifecycleEvent>) {
  const sandboxUsers = (process.env.APPLE_IAP_SANDBOX_USERS || '').toLowerCase().split(',').map(id => id.trim()).filter(Boolean);
  const { data, error } = await db.rpc('apply_iap_event', { p_event: event, p_testers: sandboxUsers });
  if (error || !data || data.result === 'unbound') throw new Error('iap_ownership_unavailable');
  if (data.result === 'conflict') throw new Error('iap_account_mismatch');
  if (event.type === 'LOOKUP' && data.result !== 'isolated' && !['plus', 'free'].includes(data.plan)) {
    throw new Error('iap_ownership_unavailable');
  }
  return data as { result: string; plan: 'free' | 'plus'; expiresAt: string | null };
}

function statusFor(error: unknown) {
  if (error instanceof InvalidEvent || error instanceof SyntaxError) return 400;
  if (error instanceof VerificationException && error.status !== VerificationStatus.RETRYABLE_VERIFICATION_FAILURE) return 400;
  if (error instanceof Error && error.message === 'iap_account_mismatch') return 409;
  return 503;
}

export async function receiveApple(req: VercelRequest, res: VercelResponse, products: string[]) {
  res.setHeader('Cache-Control', 'no-store');
  const env = req.query.apple;
  const jws = req.body?.signedPayload;
  if ((env !== 'production' && env !== 'sandbox') || typeof jws !== 'string' || jws.length > 262144) {
    res.status(400).end();
    return;
  }
  try {
    const bundle = process.env.APPLE_IAP_BUNDLE_ID?.trim() || 'com.seeday.app';
    const event = await decodeNotification(jws, env, appleVerifier(jws, env, bundle), products);
    if (event) {
      const key = getSupabaseServiceRoleKey();
      if (!key) throw new Error('missing_service_role');
      await applyLifecycle(createAuthedSupabaseClient(getSupabaseUrl(), key), event);
    }
    res.status(200).end();
  } catch (error) {
    const status = statusFor(error);
    if (status >= 500) console.error('[subscription] apple_notification_unavailable', { env });
    res.status(status).end();
  }
}
