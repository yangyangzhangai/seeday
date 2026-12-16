// DOC-DEPS: LLM.md -> src/features/auth/README.md
import { afterEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ exchange: vi.fn().mockResolvedValue({ error: null }) }));
vi.mock('../api/supabase', () => ({ supabase: { auth: { exchangeCodeForSession: mocks.exchange } } }));

import { handleOAuthCallbackUrl } from './mobileAuthBridge';

afterEach(() => {
  mocks.exchange.mockClear();
  vi.unstubAllEnvs();
});

it('exchanges a code only at the configured native callback', async () => {
  vi.stubEnv('VITE_IOS_OAUTH_REDIRECT_URL', 'com.seeday.app://auth/callback');
  await handleOAuthCallbackUrl('https://example.invalid/auth/callback?code=synthetic-code');
  await handleOAuthCallbackUrl('com.seeday.app://auth/other?code=synthetic-code');
  expect(mocks.exchange).not.toHaveBeenCalled();
  await handleOAuthCallbackUrl('com.seeday.app://auth/callback?code=synthetic-code');
  expect(mocks.exchange).toHaveBeenCalledWith('synthetic-code');
});

it('does not exchange a URL with only fragment session fields', async () => {
  vi.stubEnv('VITE_IOS_OAUTH_REDIRECT_URL', 'com.seeday.app://auth/callback');
  await handleOAuthCallbackUrl('com.seeday.app://auth/callback#access_token=synthetic');
  expect(mocks.exchange).not.toHaveBeenCalled();
});
