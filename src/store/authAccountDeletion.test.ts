// DOC-DEPS: LLM.md -> src/store/README.md -> api/README.md
import type { User } from '@supabase/supabase-js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  deleteAccount: vi.fn(),
  signOut: vi.fn(),
  session: vi.fn(),
  authorizeApple: vi.fn(),
}));

vi.mock('../api/client', () => ({ callDeleteAccountAPI: mocks.deleteAccount }));
vi.mock('../api/supabase', () => ({ supabase: { auth: { signOut: mocks.signOut } } }));
vi.mock('../lib/diagnostics', () => ({ logDiagnostic: vi.fn() }));
vi.mock('../lib/supabase-utils', () => ({ getSupabaseSession: mocks.session }));
vi.mock('../services/native/appleSignInService', () => ({
  authorizeWithNativeApple: mocks.authorizeApple,
  isNativeAppleSignInAvailable: () => true,
}));
vi.mock('./authStoreRuntimeHelpers', () => ({
  resolveOAuthRedirectUrl: () => 'seeday-test://auth/callback',
  setScopeForAuthUser: (id: string | null) => setActiveStorageScope(resolveStorageScopeForUser(id)),
  clearLocalDomainStores: vi.fn(),
}));

import { deleteConfirmedAccount } from './authAccountDeletion';
import { clearLocalDomainStores } from './authStoreRuntimeHelpers';
import { readActiveStorageScope, captureAccountScope, resolveStorageScopeForUser, setActiveStorageScope } from './storageScope';

const emailUser: User = { id: 'sample-account', app_metadata: {}, user_metadata: {}, aud: 'authenticated', created_at: '' };
const appleUser: User = { ...emailUser, id: 'sample-apple-account', app_metadata: { providers: ['apple'] } };
const otherUser: User = { ...emailUser, id: 'other-account' };
let currentUser: User;

function setAccount(user: User): void {
  currentUser = user;
  setActiveStorageScope(resolveStorageScopeForUser(user.id));
}

const getCurrentUser = () => currentUser;

beforeEach(() => {
  vi.resetAllMocks();
  const storage = new Map<string, string>();
  vi.stubGlobal('window', { localStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    removeItem: (key: string) => storage.delete(key),
    setItem: (key: string, value: string) => storage.set(key, value),
  } });
  setAccount(emailUser);
  mocks.session.mockResolvedValue({ user: emailUser });
  mocks.signOut.mockResolvedValue({ error: null });
});
afterEach(() => vi.unstubAllGlobals());

it('deletes and signs out the initiating account when the scope stays current', async () => {
  const origin = captureAccountScope(emailUser.id);
  await expect(deleteConfirmedAccount(origin, getCurrentUser)).resolves.toEqual({ error: null });
  expect(mocks.deleteAccount).toHaveBeenCalledWith(origin, { authorizationCode: undefined });
  expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'global' });
  expect(readActiveStorageScope().type).toBe('anonymous');
  expect(clearLocalDomainStores).toHaveBeenCalledOnce();
});

it.each([false, true])('discards Apple confirmation after the account scope changes (returns to original: %s)', async (returnsToOriginal) => {
  setAccount(appleUser);
  let authorize!: (result: { authorizationCode: string }) => void;
  mocks.authorizeApple.mockReturnValue(new Promise((resolve) => { authorize = resolve; }));

  const deletion = deleteConfirmedAccount(captureAccountScope(appleUser.id), getCurrentUser);
  setAccount(otherUser);
  if (returnsToOriginal) setAccount(appleUser);
  authorize({ authorizationCode: 'sample-code' });

  await expect(deletion).resolves.toMatchObject({ error: expect.any(Error) });
  expect(mocks.deleteAccount).not.toHaveBeenCalled();
  expect(mocks.signOut).not.toHaveBeenCalled();
});

it('leaves a later account signed in when the initiating deletion completes', async () => {
  let complete!: () => void;
  mocks.deleteAccount.mockReturnValue(new Promise<void>((resolve) => { complete = resolve; }));
  const deletion = deleteConfirmedAccount(captureAccountScope(emailUser.id), getCurrentUser);
  await vi.waitFor(() => expect(mocks.deleteAccount).toHaveBeenCalledOnce());
  setAccount(otherUser);
  complete();

  await expect(deletion).resolves.toEqual({ error: null });
  expect(mocks.signOut).not.toHaveBeenCalled();
});

it.each([null, { user: otherUser }])('skips sign-out when the initiating session is no longer active (%j)', async (session) => {
  mocks.session.mockResolvedValue(session);
  await expect(deleteConfirmedAccount(captureAccountScope(emailUser.id), getCurrentUser))
    .resolves.toEqual({ error: null });
  expect(mocks.signOut).not.toHaveBeenCalled();
});
