// DOC-DEPS: docs/MEMBERSHIP_SPEC.md -> src/store/README.md
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { listPlans, purchase, restorePurchase, watchPurchases } from './index';

const mocks = vi.hoisted(() => ({
  purchaseProduct: vi.fn(), restorePurchases: vi.fn(), finishTransaction: vi.fn(),
  listProducts: vi.fn(), addListener: vi.fn(), verify: vi.fn(), session: vi.fn(),
}));
vi.mock('@capacitor/core', () => ({ registerPlugin: () => mocks, Capacitor: { getPlatform: () => 'ios' } }));
vi.mock('../../../api/client', () => ({ callSubscriptionAPI: mocks.verify }));
vi.mock('../../../lib/supabase-utils', () => ({ getSupabaseSession: mocks.session }));
const tx = { appAccountToken: 'owner', productId: 'seeday.pro.monthly', transactionId: '42' };
const paid = { success: true, plan: 'plus' };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.session.mockResolvedValue({ user: { id: 'owner' } });
  mocks.purchaseProduct.mockResolvedValue(tx);
  mocks.restorePurchases.mockResolvedValue({ transactions: [tx] });
  mocks.verify.mockResolvedValue(paid);
  mocks.addListener.mockResolvedValue({ remove: vi.fn() });
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('delivery', () => {
  it('leaves the transaction unfinished until recovery succeeds', async () => {
    mocks.verify.mockRejectedValueOnce(new Error('offline'));
    expect((await purchase('monthly')).success).toBe(false);
    expect(mocks.finishTransaction).not.toHaveBeenCalled();
    expect((await restorePurchase()).success).toBe(true);
    expect(mocks.restorePurchases).toHaveBeenCalledWith({ appAccountToken: 'owner', sync: true });
    expect(mocks.finishTransaction).toHaveBeenCalledWith({ transactionId: '42', appAccountToken: 'owner' });
    expect(mocks.finishTransaction.mock.invocationCallOrder[0]).toBeGreaterThan(mocks.verify.mock.invocationCallOrder[1]);
  });

  it('does not claim or finish another account’s purchase', async () => {
    mocks.session.mockResolvedValue({ user: { id: 'different' } });
    expect((await restorePurchase()).success).toBe(false);
    expect(mocks.verify).not.toHaveBeenCalled();
    expect(mocks.finishTransaction).not.toHaveBeenCalled();
  });

  it.each(['purchase_pending', 'purchase_cancelled'])('keeps %s distinct from restoration', async code => {
    mocks.purchaseProduct.mockRejectedValueOnce(new Error(code));
    expect((await purchase('monthly')).code).toBe(code);
    expect(mocks.restorePurchases).not.toHaveBeenCalled();
    expect(mocks.finishTransaction).not.toHaveBeenCalled();
  });

  it('does not show a successful restore for expired purchases', async () => {
    mocks.verify.mockResolvedValueOnce({ success: true, plan: 'free' });
    expect((await restorePurchase()).success).toBe(false);
  });

  it('uses the storefront price and hides missing products', async () => {
    mocks.listProducts.mockResolvedValueOnce({ prices: { monthly: '€ 4,99' } });
    expect(await listPlans()).toEqual([{ id: 'monthly', priceLabel: '€ 4,99', description: '' }]);
  });

  it('deduplicates concurrent delivery and handles later native updates', async () => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', new EventTarget());
    const refresh = vi.fn();
    const stop = watchPurchases('owner', refresh);
    const listener = mocks.addListener.mock.calls[0][1];
    listener(tx);
    await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(mocks.verify).toHaveBeenCalledTimes(1);
    listener({ ...tx, transactionId: '43' });
    await vi.waitFor(() => expect(mocks.finishTransaction).toHaveBeenCalledTimes(2));
    stop();
    listener(tx);
    expect(mocks.verify).toHaveBeenCalledTimes(2);
  });
});
