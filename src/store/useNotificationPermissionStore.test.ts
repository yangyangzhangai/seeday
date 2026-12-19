// DOC-DEPS: src/store/README.md -> src/features/profile/README.md
import { beforeEach, expect, it, vi } from 'vitest';
import { useNotificationPermissionStore as store } from './useNotificationPermissionStore';

const api = vi.hoisted(() => ({ open: vi.fn(), check: vi.fn(), request: vi.fn() }));
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
  registerPlugin: () => ({ open: api.open }),
}));
vi.mock('../services/notifications/localNotificationService', () => ({
  checkNotificationPermission: api.check, requestNotificationPermission: api.request,
}));

beforeEach(() => {
  vi.resetAllMocks();
  store.setState({ status: null, opening: false, failed: false });
});

it('opens Settings only once after denial and re-reads permission on return', async () => {
  api.check.mockResolvedValue('denied');
  await Promise.all([store.getState().enable(), store.getState().enable()]);
  expect(api.open).toHaveBeenCalledOnce();
  expect(api.request).not.toHaveBeenCalled();
  expect(store.getState().status).toBe('denied');
  api.check.mockResolvedValue('granted');
  await store.getState().refresh();
  expect(store.getState().status).toBe('granted');
});

it('only opens Settings on link tap, never on a permission change', async () => {
  api.check.mockResolvedValueOnce('denied').mockResolvedValue('prompt');
  await store.getState().refresh();
  await store.getState().refresh();
  expect(api.open).not.toHaveBeenCalled();
  await store.getState().enable();
  expect(api.open).toHaveBeenCalledOnce();
  expect(api.request).not.toHaveBeenCalled();
});

it('discards stale permission responses after returning from Settings', async () => {
  let finish!: (status: string) => void;
  api.check.mockReturnValueOnce(new Promise(resolve => { finish = resolve; })).mockResolvedValue('granted');
  const previous = store.getState().refresh();
  await store.getState().refresh();
  finish('denied');
  await previous;
  expect(store.getState().status).toBe('granted');
});

it('allows retry if Settings cannot open', async () => {
  api.check.mockResolvedValue('denied');
  api.open.mockRejectedValueOnce(new Error('unavailable'));
  await store.getState().enable();
  expect(store.getState()).toMatchObject({ failed: true, opening: false });
  await store.getState().enable();
  expect(store.getState().failed).toBe(false);
});
