// DOC-DEPS: src/store/README.md -> docs/SEEDAY_B_CODE_AUDIT.md
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import { upsertCloudUserAccountState } from './authAccountStateCloudStore';
const save = vi.hoisted(() => vi.fn().mockResolvedValue({ error: null }));
vi.mock('../api/supabase', () => ({ supabase: { from: () => ({ upsert: save }) } }));

it('keeps the delete API out of sign-in and rehydration', () => {
  const source = readFileSync('src/store/useAuthStore.ts', 'utf8');
  expect(source).not.toMatch(/pending_deletion_at|callDeleteAccountAPI|checkAndHandlePendingDeletion/);
});

it('does not overwrite a withdrawal or server plan when writing ordinary state', async () => {
  await upsertCloudUserAccountState('test', { aiConsentStatus: 'withdrawn' }, true);
  await upsertCloudUserAccountState('test', { aiConsentStatus: 'granted', planSnapshot: 'plus' });
  expect(save.mock.calls[0][0].ai_consent_status).toBe('withdrawn');
  expect(save.mock.calls[1][0]).not.toHaveProperty('ai_consent_status');
  expect(save.mock.calls[1][0]).not.toHaveProperty('plan_snapshot');
});
