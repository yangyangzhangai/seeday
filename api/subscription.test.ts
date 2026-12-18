// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> api/README.md
import { generateKeyPairSync, verify } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as apple from '../src/server/apple-notifications.js';
import { confirmIapOwner, buildAppleApiToken, fetchAppleTransactionAcrossEnvironments } from './subscription.js';

function decodeBase64Url(value: string): Buffer {
  return Buffer.from(value, 'base64url');
}

describe('buildAppleApiToken', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('emits an ES256 JWS signature in IEEE-P1363 format', () => {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    vi.stubEnv('APPLE_IAP_ISSUER_ID', 'issuer-id');
    vi.stubEnv('APPLE_IAP_KEY_ID', 'key-id');
    vi.stubEnv('APPLE_IAP_PRIVATE_KEY', privateKey.export({
      type: 'pkcs8',
      format: 'pem',
    }).toString());

    const token = buildAppleApiToken('com.seeday.app');
    const [header, payload, signature] = token.split('.');
    const signingInput = `${header}.${payload}`;
    const signatureBytes = decodeBase64Url(signature);

    expect(signatureBytes).toHaveLength(64);
    expect(verify(
      'sha256',
      Buffer.from(signingInput),
      { key: publicKey, dsaEncoding: 'ieee-p1363' },
      signatureBytes,
    )).toBe(true);
  });

  it('falls back to sandbox when production returns 401 for a sandbox transaction', async () => {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    vi.stubEnv('APPLE_IAP_ISSUER_ID', 'issuer-id');
    vi.stubEnv('APPLE_IAP_KEY_ID', 'key-id');
    vi.stubEnv('APPLE_IAP_PRIVATE_KEY', privateKey.export({
      type: 'pkcs8',
      format: 'pem',
    }).toString());

    const decode = vi.fn().mockResolvedValue({ transactionId: 'sandbox-transaction' });
    const verifier = vi.spyOn(apple, 'appleVerifier').mockReturnValue({
      verifyAndDecodeTransaction: decode,
    } as unknown as ReturnType<typeof apple.appleVerifier>);
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({
        signedTransactionInfo: 'sandbox-jws',
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await fetchAppleTransactionAcrossEnvironments(
      'com.seeday.app',
      'sandbox-transaction',
    );

    expect(verifier).toHaveBeenCalledWith('sandbox-jws', 'sandbox', 'com.seeday.app');
    expect(decode).toHaveBeenCalledWith('sandbox-jws');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toContain('https://api.storekit.apple.com/');
    expect(String(fetchMock.mock.calls[1][0])).toContain('https://api.storekit-sandbox.apple.com/');
    expect(result?.environment).toBe('sandbox');
    expect(result?.payload.transactionId).toBe('sandbox-transaction');
  });
});

describe('Apple subscription ownership', () => {
  const tx = { appAccountToken: 'abc', originalTransactionId: 'original', transactionId: 'renewal' };
  it('checks the verified account before recording ownership', async () => {
    const claim = vi.fn();
    await expect(confirmIapOwner(tx, 'other', 'renewal', 'sandbox', claim)).rejects.toThrow('iap_account_mismatch');
    expect(claim).not.toHaveBeenCalled();
  });
  it('checks previously verified ownership without claiming legacy tokenless transactions', async () => {
    const claim = vi.fn();
    const findExisting = vi.fn().mockResolvedValueOnce({ data: null, error: null })
      .mockResolvedValueOnce({ data: { user_id: 'abc' }, error: null });
    const legacy = { ...tx, appAccountToken: undefined };
    const checkOwner = () => confirmIapOwner(legacy, 'abc', 'renewal', 'sandbox', claim, findExisting);
    await expect(checkOwner()).rejects.toThrow('iap_account_mismatch');
    await expect(checkOwner()).resolves.toBeUndefined();
    expect(claim).not.toHaveBeenCalled();
  });

  it('requires a matching ledger entry and fails closed on database errors', async () => {
    const claim = vi.fn().mockResolvedValueOnce({ data: true }).mockResolvedValueOnce({ data: false })
      .mockResolvedValueOnce({ error: {} });
    const verifyOwner = () => confirmIapOwner(tx, 'abc', 'renewal', 'sandbox', claim);
    await expect(verifyOwner()).resolves.toBeUndefined();
    expect(claim).toHaveBeenCalledWith({ p_original_id: 'original', p_environment: 'sandbox', p_user_id: 'abc' });
    await expect(verifyOwner()).rejects.toThrow('iap_account_mismatch');
    await expect(verifyOwner()).rejects.toThrow('iap_ownership_unavailable');
  });
});
