// DOC-DEPS: docs/SEEDAY_A_CODE_AUDIT.md -> src/store/README.md
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAuthStore } from './useAuthStore';
import { useChatStore } from './useChatStore';
import { useOutboxStore } from './useOutboxStore';
import { rehydrateAllDomainPersistStores, setScopeForAuthUser } from './authStoreRuntimeHelpers';

const fake = vi.hoisted(() => ({ id: 'A', from: vi.fn() }));
vi.mock('../api/supabase', () => ({
  supabase: { from: fake.from, auth: { signOut: async () => ({ error: null }) } },
}));
vi.mock('../lib/supabase-utils', async (original) => ({
  ...await original<typeof import('../lib/supabase-utils')>(),
  getSupabaseSession: async () => ({ user: { id: fake.id } }),
}));

async function login(id: string) {
  fake.id = id;
  setScopeForAuthUser(id);
  useAuthStore.setState({ user: { id, user_metadata: {}, app_metadata: {}, aud: 'authenticated', created_at: '' } });
  await rehydrateAllDomainPersistStores();
}

beforeEach(async () => {
  const db = new Map<string, string>();
  const storage = {
    getItem: (key: string) => db.get(key) ?? null,
    setItem: (key: string, value: string) => db.set(key, value),
    removeItem: (key: string) => db.delete(key),
  };
  vi.stubGlobal('localStorage', storage);
  vi.stubGlobal('window', { localStorage: storage, dispatchEvent: vi.fn(), addEventListener: vi.fn() });
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Unexpected external request')));
  await login('A');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it('preserves offline work for A while keeping B empty', async () => {
  useOutboxStore.getState().enqueue({ kind: 'todo.delete', payload: { todoId: 'A-todo' } });
  await useAuthStore.getState().signOut();
  await login('B');
  expect(useOutboxStore.getState().entries).toEqual([]);
  await useAuthStore.getState().signOut();
  await login('A');
  expect(useOutboxStore.getState().entries).toMatchObject([{ ownerId: 'A', payload: { todoId: 'A-todo' } }]);
});

function delayedQuery() {
  let resolve = (_value: unknown) => {};
  const promise = new Promise<unknown>(done => { resolve = done; });
  const query = {
    select: () => query, eq: () => query, gte: () => query, lte: () => query, order: () => promise,
  };
  fake.from.mockReturnValueOnce(query);
  return (date: string) => resolve({ data: [{
    id: date, content: 'sample', mode: 'record', type: 'text', user_id: 'A', activity_type: 'work',
    timestamp: new Date(date + 'T12:00:00').getTime(),
  }], error: null });
}

it('keeps the last selected day visible when requests finish in reverse order', async () => {
  const first = delayedQuery();
  const second = delayedQuery();
  const { fetchMessagesByDate } = useChatStore.getState();
  const older = fetchMessagesByDate('2026-12-10');
  const newer = fetchMessagesByDate('2026-12-11');
  second('2026-12-11');
  await newer;
  first('2026-12-10');
  await older;
  expect(useChatStore.getState().messages.map(m => m.id)).toEqual(['2026-12-11']);
  expect(useChatStore.getState().dateCache['2026-12-10'][0].id).toBe('2026-12-10');
});

it('drops a pre-logout response even when the same account returns', async () => {
  const release = delayedQuery();
  const request = useChatStore.getState().fetchMessagesByDate('2026-12-10');
  await vi.waitFor(() => expect(fake.from).toHaveBeenCalledWith('messages'));
  await useAuthStore.getState().signOut();
  await login('A');
  release('2026-12-10');
  await request;
  expect(useChatStore.getState().messages).toEqual([]);
  expect(useChatStore.getState().dateCache['2026-12-10']).toBeUndefined();
});
