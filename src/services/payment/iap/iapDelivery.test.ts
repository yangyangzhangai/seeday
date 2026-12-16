// DOC-DEPS: LLM.md -> docs/MEMBERSHIP_SPEC.md
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  activate: vi.fn(),
  finish: vi.fn(),
  purchase: vi.fn(),
  restore: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
  registerPlugin: () => ({ finishPurchase: mocks.finish }),
}));
vi.mock('../../../lib/supabase-utils', () => ({ getSupabaseSession: mocks.session }));
vi.mock('../../../api/client', () => ({
  callSubscriptionAPI: mocks.activate,
  isApiClientError: (error: unknown) => error instanceof Error && 'code' in error && 'status' in error,
}));

import { purchase, restorePurchase } from './index';

const first = { transactionId: 'first-candidate', productId: 'seeday.pro.monthly' };
const second = { transactionId: 'second-candidate', productId: 'seeday.pro.annual' };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.session.mockResolvedValue({ user: { id: 'test-account' } });
  mocks.purchase.mockResolvedValue({ transactionId: 'test-transaction', productId: 'seeday.pro.monthly' });
  mocks.restore.mockResolvedValue({ transactions: [first, second] });
  mocks.finish.mockResolvedValue(undefined);
  vi.stubGlobal('window', { Capacitor: { Plugins: { SeedayIAP: {
    purchaseProduct: mocks.purchase,
    restorePurchases: mocks.restore,
  } } } });
});

afterEach(() => vi.unstubAllGlobals());

it('finishes a verified StoreKit transaction only after membership delivery', async () => {
  let complete!: (result: { success: boolean; plan: 'plus' }) => void;
  mocks.activate.mockReturnValue(new Promise((resolve) => { complete = resolve; }));
  const operation = purchase('monthly');
  await vi.waitFor(() => expect(mocks.activate).toHaveBeenCalledOnce());
  expect(mocks.finish).not.toHaveBeenCalled();
  complete({ success: true, plan: 'plus' });
  await expect(operation).resolves.toMatchObject({ success: true });
  expect(mocks.finish).toHaveBeenCalledWith({ appAccountToken: 'test-account', transactionId: 'test-transaction' });
});

it('leaves StoreKit work unfinished when the backend did not activate membership', async () => {
  mocks.activate.mockRejectedValue(new Error('test network failure'));
  await expect(purchase('monthly')).resolves.toMatchObject({ success: false });
  expect(mocks.finish).not.toHaveBeenCalled();
});

it('does not activate a different transaction when the StoreKit prompt is cancelled', async () => {
  mocks.purchase.mockRejectedValue(new Error('User cancelled purchase'));
  await expect(purchase('monthly')).resolves.toMatchObject({ success: false, code: 'user_cancelled' });
  expect(mocks.activate).not.toHaveBeenCalled();
  expect(mocks.finish).not.toHaveBeenCalled();
});

it('restores the next eligible StoreKit candidate after a confirmed ownership conflict', async () => {
  mocks.restore.mockResolvedValue({ transactions: [{ ...first, productId: 'unsupported' }, first, second] });
  mocks.activate.mockRejectedValueOnce(Object.assign(new Error('ownership conflict'), {
    status: 409, code: 'iap_account_mismatch',
  })).mockResolvedValueOnce({ success: true, plan: 'plus' });

  await expect(restorePurchase()).resolves.toMatchObject({ success: true, code: 'ok' });
  expect(mocks.activate).toHaveBeenNthCalledWith(1, expect.objectContaining(first), 'test-account');
  expect(mocks.activate).toHaveBeenNthCalledWith(2, expect.objectContaining(second), 'test-account');
  expect(mocks.finish).toHaveBeenCalledOnce();
  expect(mocks.finish).toHaveBeenCalledWith({
    appAccountToken: 'test-account', transactionId: second.transactionId,
  });
});

it.each([
  [503, 'server_error'],
  [409, 'unknown'],
  [undefined, 'network_error'],
])('stops restore on a %s response with code %s', async (status, code) => {
  mocks.activate.mockRejectedValueOnce(Object.assign(new Error('request failed'), { status, code }));
  await expect(restorePurchase()).resolves.toMatchObject({ success: false });
  expect(mocks.activate).toHaveBeenCalledOnce();
  expect(mocks.finish).not.toHaveBeenCalled();
});

it('supports a bridge that returns a single restore transaction', async () => {
  mocks.restore.mockResolvedValue(first);
  mocks.activate.mockResolvedValue({ success: true, plan: 'plus' });
  await expect(restorePurchase()).resolves.toMatchObject({ success: true });
  expect(mocks.activate).toHaveBeenCalledOnce();
  expect(mocks.activate).toHaveBeenCalledWith(expect.objectContaining(first), 'test-account');
});

it.each([
  ['purchase', () => purchase('monthly'), 'activate_failed'],
  ['restore', restorePurchase, 'restore_failed'],
] as const)('reports %s as a failure when the server retains a free account', async (_action, perform, code) => {
  mocks.activate.mockResolvedValue({ success: true, plan: 'free' });
  await expect(perform()).resolves.toMatchObject({ success: false, plan: 'free', code });
  expect(mocks.finish).not.toHaveBeenCalled();
});
