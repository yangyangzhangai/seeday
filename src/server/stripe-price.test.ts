// DOC-DEPS: api/README.md -> docs/MEMBERSHIP_SPEC.md
import { afterEach, expect, it, vi } from 'vitest';
import { loadStripePrice } from './stripe-subscription';

function mockPrice(currency: string) {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
    active: true, unit_amount: 1500, currency,
    recurring: { interval: 'month', interval_count: 1, usage_type: 'licensed' },
  })));
}
afterEach(() => { vi.unstubAllGlobals(); });

it.each([['eur', 15], ['jpy', 1500], ['isk', 15]] as const)('uses the configured %s price', async (currency, amount) => {
  mockPrice(currency);
  await expect(loadStripePrice('test', 'monthly', 'monthly')).resolves.toEqual({
    id: 'monthly', currency: currency.toUpperCase(), amount,
  });
});

it('rejects monthly products in the annual slot', async () => {
  mockPrice('usd');
  await expect(loadStripePrice('test', 'monthly', 'annual')).rejects.toThrow('products_unavailable');
});
