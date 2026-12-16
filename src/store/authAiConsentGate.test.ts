// DOC-DEPS: LLM.md -> src/features/profile/README.md -> src/store/README.md
import { beforeEach, expect, it, vi } from 'vitest';
import { AI_CONSENT_VERSION, shouldPromptAiConsent } from '../lib/aiConsent';
import { buildAiConsentState } from './authAiConsentHelpers';
import { clearPendingAccountStateWrite, createDefaultUserAccountState, getPendingAccountStateWrite,
  savePendingAccountStateWrite, resolveEffectiveAccountState } from './authAccountStateHelpers';

const db = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock('../api/supabase', () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: db.read }) }), upsert: db.write }) },
}));
vi.mock('../lib/diagnostics', () => ({ formatUserFacingDiagnostic: vi.fn(), logDiagnostic: vi.fn() }));
import { ensureCloudUserAccountState, flushPendingAccountStateWriteToCloud } from './authAccountStateCloudStore';

const initial = createDefaultUserAccountState({});
const denied = buildAiConsentState(initial, 'declined');
beforeEach(() => {
  vi.resetAllMocks();
  const store = new Map<string, string>();
  vi.stubGlobal('window', { localStorage: {
    setItem: (key: string, value: string) => store.set(key, value),
    getItem: (key: string) => store.get(key), removeItem: (key: string) => store.delete(key),
  } });
});

it('waits for the current account on cold start and never prompts denied or withdrawn users', () => {
  expect(shouldPromptAiConsent('a', null, initial)).toBe(false);
  expect(shouldPromptAiConsent('b', 'a', initial)).toBe(false);
  expect(shouldPromptAiConsent('a', 'a', initial)).toBe(true);
  for (const status of ['declined', 'withdrawn'] as const) {
    const state = buildAiConsentState(initial, status);
    expect(shouldPromptAiConsent('a', 'a', state)).toBe(false);
    expect(shouldPromptAiConsent('a', 'a', { ...state, aiConsentVersion: 'older' })).toBe(false);
  }
});

it('requires a new decision if the terms of a grant have changed', () => {
  const grant = buildAiConsentState(initial, 'granted');
  expect(shouldPromptAiConsent('a', 'a', grant)).toBe(false);
  expect(shouldPromptAiConsent('a', 'a', { ...grant, aiConsentVersion: 'older' })).toBe(true);
});

it('does not overwrite an existing consent record on a failed cloud read', async () => {
  db.read.mockResolvedValue({ error: new Error('offline') });
  await expect(ensureCloudUserAccountState('a', initial)).rejects.toThrow('offline');
  expect(db.write).not.toHaveBeenCalled();
});

it('preserves a concurrent decision during first-time account creation', async () => {
  db.read.mockResolvedValueOnce({ data: null }).mockResolvedValueOnce({ data: { ai_consent_status: 'declined' } });
  db.write.mockResolvedValue({ error: null });
  expect((await ensureCloudUserAccountState('a', initial)).aiConsentStatus).toBe('declined');
  expect(db.write).toHaveBeenCalledWith(expect.not.objectContaining({ ai_consent_status: expect.anything() }),
    { onConflict: 'user_id', ignoreDuplicates: true });
});

it('a stale save cannot erase an offline decline, even across cold start', async () => {
  savePendingAccountStateWrite('a', denied);
  clearPendingAccountStateWrite('a', initial);
  const pendingState = getPendingAccountStateWrite('a');
  const state = resolveEffectiveAccountState({ pendingState, cloudState: buildAiConsentState(initial, 'granted') });
  expect(state?.aiConsentStatus).toBe('declined');
  expect(getPendingAccountStateWrite('b')).toBeNull();
  db.write.mockResolvedValue({ error: null });
  await flushPendingAccountStateWriteToCloud('a');
  expect(db.write).toHaveBeenCalledWith(expect.objectContaining({
    ai_consent_status: 'declined', ai_consent_version: AI_CONSENT_VERSION,
  }), expect.anything());
  expect(getPendingAccountStateWrite('a')).toBeNull();
});

it('never replays an old positive grant from a pending onboarding snapshot', async () => {
  savePendingAccountStateWrite('a', buildAiConsentState(initial, 'granted'));
  db.write.mockResolvedValue({ error: null });
  await flushPendingAccountStateWriteToCloud('a');
  expect(db.write.mock.calls[0][0]).not.toHaveProperty('ai_consent_status');
});
