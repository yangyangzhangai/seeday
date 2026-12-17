// DOC-DEPS: api/README.md -> src/server/apple-notifications.ts -> docs/MEMBERSHIP_SPEC.md
import { describe, expect, it, vi } from 'vitest';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import type { SupabaseClient } from '@supabase/supabase-js';
import handler from '../../api/subscription';
import { applyLifecycle, appleVerifier, decodeNotification, entitlementEnd, lifecycleEvent } from './apple-notifications';

const tx = { originalTransactionId: 'initial', transactionId: 'second', productId: 'month',
  purchaseDate: 5, signedDate: 6, expiresDate: 10, appAccountToken: 'ACCOUNT' };
const renewal = { originalTransactionId: 'initial', gracePeriodExpiresDate: 20, autoRenewStatus: 1 };
function verifier(type = 'DID_RENEW') {
  return {
    verifyAndDecodeNotification: vi.fn().mockResolvedValue({
      version: '2.0', notificationType: type, notificationUUID: 'unique', signedDate: 7,
      data: { signedTransactionInfo: 'tx', signedRenewalInfo: 'renewal' },
    }),
    verifyAndDecodeTransaction: vi.fn().mockResolvedValue(tx),
    verifyAndDecodeRenewalInfo: vi.fn().mockResolvedValue(renewal),
  };
}

describe('Apple V2', () => {
  it.each(['REFUND', 'REVOKE', 'EXPIRED', 'GRACE_PERIOD_EXPIRED', 'DID_FAIL_TO_RENEW'])('ends access on %s', type => {
    expect(entitlementEnd(tx, type)).toBeNull();
  });

  it('honors only the signed grace period and allows recovery', () => {
    expect(entitlementEnd(tx, 'DID_FAIL_TO_RENEW', 4, renewal)).toBe(20);
    expect(() => entitlementEnd(tx, 'DID_FAIL_TO_RENEW', 4)).toThrow();
    expect(entitlementEnd(tx, 'DID_RENEW', 1)).toBe(10);
    expect(entitlementEnd(tx, 'REFUND_REVERSED', 1)).toBe(10);
    expect(entitlementEnd({ ...tx, revocationDate: 9 }, 'LOOKUP')).toBeNull();
    expect(entitlementEnd(tx, 'DID_CHANGE_RENEWAL_STATUS', 1, { autoRenewStatus: 0 })).toBe(10);
  });

  it('binds the signed transaction and renewal to the outer event', async () => {
    const v = verifier();
    const event = await decodeNotification('outer', 'sandbox', v, ['month']);
    expect(v.verifyAndDecodeNotification).toHaveBeenCalledWith('outer');
    expect(v.verifyAndDecodeTransaction).toHaveBeenCalledWith('tx');
    expect(v.verifyAndDecodeRenewalInfo).toHaveBeenCalledWith('renewal');
    expect(event).toMatchObject({ uuid: 'unique', environment: 'sandbox', signed: 7, auto_renew: 1, token: 'account' });
    v.verifyAndDecodeRenewalInfo.mockResolvedValue({ originalTransactionId: 'other' });
    await expect(decodeNotification('outer', 'sandbox', v, ['month'])).rejects.toThrow();
    await expect(decodeNotification('outer', 'sandbox', v, ['year'])).rejects.toThrow();
  });

  it.each(['verifyAndDecodeNotification', 'verifyAndDecodeTransaction', 'verifyAndDecodeRenewalInfo'] as const)(
    'stops when %s fails', async method => {
      const v = verifier();
      v[method].mockRejectedValue(new Error('invalid signature'));
      await expect(decodeNotification('outer', 'production', v, ['month'])).rejects.toThrow('invalid signature');
    });

  it('accepts verified TEST without issuing entitlement', async () => {
    const v = verifier('TEST');
    expect(await decodeNotification('outer', 'sandbox', v, [])).toBeNull();
    expect(v.verifyAndDecodeTransaction).not.toHaveBeenCalled();
  });

  it('rejects attacker-provided certificate roots before any lookup', () => {
    const header = Buffer.from(JSON.stringify({ alg: 'ES256', x5c: ['a', 'b', 'Yw=='] })).toString('base64url');
    expect(() => appleVerifier(header + '.body.sig', 'sandbox', 'com.seeday.app')).toThrow();
  });

  it.each(['sandbox', 'production', 'test'])('rejects invalid webhook on %s without invoking user auth', async apple => {
    const res = { status: vi.fn().mockReturnThis(), setHeader: vi.fn(), end: vi.fn() };
    const req = { method: 'POST', query: { apple }, body: { signedPayload: 'fake' } };
    await handler(req as unknown as VercelRequest, res as unknown as VercelResponse);
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it('fails closed on missing owner, ownership conflict or failed atomic writes', async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: { result: 'unbound' } })
      .mockResolvedValueOnce({ data: { result: 'conflict' } }).mockResolvedValueOnce({ error: {} });
    const send = () => applyLifecycle({ rpc } as unknown as SupabaseClient, lifecycleEvent(tx, 'sandbox'));
    await expect(send()).rejects.toThrow('iap_ownership_unavailable');
    await expect(send()).rejects.toThrow('iap_account_mismatch');
    await expect(send()).rejects.toThrow('iap_ownership_unavailable');
  });
});
