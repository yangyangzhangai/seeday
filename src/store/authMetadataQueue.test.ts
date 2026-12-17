// DOC-DEPS: src/store/README.md -> docs/SEEDAY_B_CODE_AUDIT.md
import { beforeEach, expect, it, vi } from 'vitest';
import { patchUserMetadata } from './authMetadataQueue';
import { invalidateAccountSession } from './accountSession';

const mocks = vi.hoisted(() => ({ update: vi.fn(), session: vi.fn() }));
vi.mock('../api/supabase', () => ({ supabase: { auth: { updateUser: mocks.update } } }));
vi.mock('../lib/supabase-utils', () => ({ getSupabaseSession: mocks.session }));
vi.mock('../lib/diagnostics', () => ({ logDiagnostic: vi.fn() }));
const owner = { id: 'owner', user_metadata: { display_name: 'profile' } };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.session.mockResolvedValue({ user: owner });
  mocks.update.mockResolvedValue({ data: { user: owner }, error: null });
});

it('rejects a queued patch on a different active account', async () => {
  const result = await patchUserMetadata({ daily_goal: 'private' }, 'other');
  expect(result.error).toBeDefined();
  expect(mocks.update).not.toHaveBeenCalled();
});

it('rejects a patch after a sign-out and sign-in even with the same user id', async () => {
  const result = patchUserMetadata({ daily_goal: 'private' }, owner.id);
  invalidateAccountSession();
  expect((await result).user).toBeNull();
  expect(mocks.update).not.toHaveBeenCalled();
});

it('suppresses stale callbacks and allows the next session to write', async () => {
  mocks.update.mockImplementationOnce(async () => {
    invalidateAccountSession();
    return { data: { user: owner }, error: null };
  });
  expect((await patchUserMetadata({ display_name: 'old' }, owner.id)).user).toBeNull();
  expect((await patchUserMetadata({ display_name: 'new' }, owner.id)).user?.id).toBe(owner.id);
  expect(mocks.update).toHaveBeenCalledTimes(2);
});
