// DOC-DEPS: LLM.md -> src/api/README.md
import { beforeEach, expect, it, vi } from 'vitest';
import type { AccountScopeSnapshot } from '../store/storageScope';

const mocks = vi.hoisted(() => ({
  authState: vi.fn(),
  session: vi.fn(),
  scopeRevision: vi.fn(),
  fetch: vi.fn(),
}));

vi.mock('../store/useAuthStore', () => ({ useAuthStore: { getState: mocks.authState } }));
vi.mock('../store/storageScope', () => ({
  getStorageScopeRevision: mocks.scopeRevision,
  isAccountScopeCurrent: (origin: AccountScopeSnapshot, userId?: string) =>
    origin.userId === userId && origin.revision === mocks.scopeRevision(),
}));
vi.mock('../lib/supabase-utils', () => ({ getSupabaseSession: mocks.session }));
vi.mock('../lib/diagnostics', async (importOriginal) => ({
  ...await importOriginal<typeof import('../lib/diagnostics')>(),
  createInstrumentedFetch: () => mocks.fetch,
  logDiagnostic: vi.fn(),
}));

import { AI_CONSENT_VERSION } from '../lib/aiConsent';
import { callPlantGenerateAPI, callDeleteAccountAPI, callMagicPenParseAPI, callSubscriptionAPI } from './client';

const consent = { aiConsentStatus: 'granted', aiConsentVersion: AI_CONSENT_VERSION };
const auth = { user: { id: 'sample-account' }, accountState: consent };
const session = { user: auth.user, access_token: 'sample-token' };
const deletionOrigin = { userId: auth.user.id, revision: 1 };
const request = { rawText: 'sample input', todayDateStr: '2026-12-10', currentHour: 10 };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.authState.mockReturnValue(auth);
  mocks.session.mockResolvedValue(session);
  mocks.scopeRevision.mockReturnValue(1);
});

it('sends an AI request with the originating account and current consent', async () => {
  mocks.fetch.mockResolvedValue(Response.json({ success: true }));
  await expect(callMagicPenParseAPI(request)).resolves.toMatchObject({ success: true });
  expect(mocks.fetch).toHaveBeenCalledWith(expect.stringMatching(/\/magic-pen-parse$/), expect.objectContaining({
    headers: expect.objectContaining({ Authorization: 'Bearer sample-token' }),
    body: JSON.stringify(request),
  }));
});

it('stops an AI request when the session lookup returns a different account', async () => {
  mocks.session.mockResolvedValue({ ...session, user: { id: 'other-account' } });
  await expect(callMagicPenParseAPI(request)).rejects.toMatchObject({ code: 'unauthorized' });
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it('stops an AI request when the active account changes while the session loads', async () => {
  const pending = callMagicPenParseAPI(request);
  mocks.authState.mockReturnValue({ ...auth, user: { id: 'other-account' } });
  await expect(pending).rejects.toMatchObject({ code: 'unauthorized' });
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it('stops an older request after the scope changes even when the current user ID matches', async () => {
  const pending = callMagicPenParseAPI(request);
  mocks.scopeRevision.mockReturnValue(3);
  await expect(pending).rejects.toMatchObject({ code: 'unauthorized' });
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it('checks consent again after the session lookup', async () => {
  const pending = callMagicPenParseAPI(request);
  mocks.authState.mockReturnValue({ ...auth, accountState: { ...consent, aiConsentStatus: 'withdrawn' } });
  await expect(pending).rejects.toMatchObject({ code: 'ai_consent_required' });
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it('sends a deletion request with the initiating account and its authenticated token', async () => {
  mocks.fetch.mockResolvedValue(Response.json({ ok: true }));
  await callDeleteAccountAPI(deletionOrigin);
  expect(mocks.fetch).toHaveBeenCalledWith(expect.stringMatching(/\/delete-account$/), expect.objectContaining({
    headers: expect.objectContaining({ Authorization: 'Bearer sample-token' }),
    body: JSON.stringify({ expectedUserId: auth.user.id }),
  }));
});

it('stops a deletion request when the session lookup returns another account', async () => {
  mocks.session.mockResolvedValue({ ...session, user: { id: 'other-account' } });
  await expect(callDeleteAccountAPI(deletionOrigin)).rejects.toMatchObject({ code: 'unauthorized' });
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it('stops a deletion request when the scope changes during the session lookup', async () => {
  const pending = callDeleteAccountAPI(deletionOrigin);
  mocks.scopeRevision.mockReturnValue(2);
  await expect(pending).rejects.toMatchObject({ code: 'unauthorized' });
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it.each([
  [409, 'iap_account_mismatch', 'iap_account_mismatch'],
  [409, 'another_conflict', 'unknown'],
  [503, 'iap_ownership_unavailable', 'server_error'],
])('maps subscription response %i with %s to %s', async (status, error, code) => {
  mocks.fetch.mockResolvedValue(Response.json({ error }, { status }));
  await expect(callSubscriptionAPI({ action: 'restore', source: 'iap' }, auth.user.id))
    .rejects.toMatchObject({ status, code });
});

it('discards AI output if consent changes before the response arrives', async () => {
  mocks.fetch.mockImplementation(async () => {
    mocks.authState.mockReturnValue({ ...auth, accountState: { ...consent, aiConsentStatus: 'withdrawn' } });
    return Response.json({ success: true });
  });
  await expect(callMagicPenParseAPI(request)).rejects.toMatchObject({ code: 'ai_consent_required' });
});

it('keeps non-AI plant generation available while consent is withdrawn locally', async () => {
  mocks.fetch.mockResolvedValue(Response.json({ status: 'generated' }));
  const pending = callPlantGenerateAPI({ date: '2026-12-16', timezone: 'UTC' });
  mocks.authState.mockReturnValue({ ...auth, accountState: { ...consent, aiConsentStatus: 'withdrawn' } });
  await pending;
  expect(JSON.parse(mocks.fetch.mock.calls[0][1].body).allowAi).toBe(false);
});

it('blocks disclosure after a withdrawal and a new grant while getting the token', async () => {
  const pending = callMagicPenParseAPI(request);
  mocks.authState.mockReturnValue({ ...auth, accountState: { ...consent, aiConsentUpdatedAt: 'new-decision' } });
  await expect(pending).rejects.toMatchObject({ code: 'ai_consent_required' });
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it('stops plant generation when the same user signs in again during token lookup', async () => {
  const pending = callPlantGenerateAPI({ date: '2026-12-16', timezone: 'UTC', allowAi: true });
  mocks.scopeRevision.mockReturnValue(2);
  await expect(pending).rejects.toMatchObject({ code: 'unauthorized' });
  expect(mocks.fetch).not.toHaveBeenCalled();
});
