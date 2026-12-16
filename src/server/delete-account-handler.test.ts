// DOC-DEPS: LLM.md -> api/README.md
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAuth: vi.fn(),
  revokeApple: vi.fn(),
  deleteStorage: vi.fn(),
  deleteRows: vi.fn(),
  deleteUser: vi.fn(),
}));

vi.mock('./supabase-request-auth.js', () => ({ requireSupabaseRequestAuth: mocks.requireAuth }));
vi.mock('./account-deletion-data.js', () => ({ deleteStorageObjects: mocks.deleteStorage, deleteUserRows: mocks.deleteRows }));
vi.mock('./apple-account-revoke.js', () => ({ revokeAppleAuthorization: mocks.revokeApple }));

import handler from '../../api/delete-account';

const account = { id: 'sample-account' };
const adminClient = { auth: { admin: { deleteUser: mocks.deleteUser } } };

function response() {
  const mock = { setHeader: vi.fn(), status: vi.fn(), json: vi.fn() };
  mock.status.mockReturnValue(mock);
  return mock;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requireAuth.mockResolvedValue({ user: account, adminClient });
  mocks.deleteUser.mockResolvedValue({ error: null });
});

it.each([{}, { expectedUserId: account.id }])('uses the authenticated account for every deletion step with body %j', async (body) => {
  const res = response();
  await handler({ method: 'POST', body } as VercelRequest, res as unknown as VercelResponse);
  expect(mocks.revokeApple).toHaveBeenCalledWith(account, { authorizationCode: undefined });
  expect(mocks.deleteStorage).toHaveBeenCalledWith(adminClient, account.id);
  expect(mocks.deleteRows).toHaveBeenCalledWith(adminClient, account.id);
  expect(mocks.deleteUser).toHaveBeenCalledWith(account.id);
  expect(res.status).toHaveBeenCalledWith(200);
});

it('rejects a stale account assertion before any deletion step', async () => {
  const res = response();
  await handler({ method: 'POST', body: { expectedUserId: 'stale-account' } } as VercelRequest, res as unknown as VercelResponse);
  expect(res.status).toHaveBeenCalledWith(409);
  expect(mocks.revokeApple).not.toHaveBeenCalled();
  expect(mocks.deleteStorage).not.toHaveBeenCalled();
  expect(mocks.deleteRows).not.toHaveBeenCalled();
  expect(mocks.deleteUser).not.toHaveBeenCalled();
});
