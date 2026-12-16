// DOC-DEPS: LLM.md -> docs/SEEDAY_DEV_SPEC.md
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  readSecure: vi.fn(),
  writeSecure: vi.fn(),
  removeSecure: vi.fn(),
  readLegacy: vi.fn(),
  removeLegacy: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true, getPlatform: () => 'ios' },
  registerPlugin: () => ({ get: mocks.readSecure, set: mocks.writeSecure, remove: mocks.removeSecure }),
}));
vi.mock('@capacitor/preferences', () => ({
  Preferences: { get: mocks.readLegacy, remove: mocks.removeLegacy },
}));

import { persistentStorageAdapter } from './storageService';

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.unstubAllGlobals());

it('copies an existing session to Keychain before removing the legacy item', async () => {
  mocks.readSecure.mockResolvedValue({ value: null });
  mocks.readLegacy.mockResolvedValue({ value: 'synthetic-session' });
  mocks.writeSecure.mockResolvedValue(undefined);
  mocks.removeLegacy.mockResolvedValue(undefined);
  await expect(persistentStorageAdapter.getItem('synthetic-key')).resolves.toBe('synthetic-session');
  expect(mocks.writeSecure).toHaveBeenCalledWith({ key: 'synthetic-key', value: 'synthetic-session' });
  expect(mocks.writeSecure.mock.invocationCallOrder[0]).toBeLessThan(mocks.removeLegacy.mock.invocationCallOrder[0]);
});

it('preserves the old item if Keychain migration fails', async () => {
  mocks.readSecure.mockResolvedValue({ value: null });
  mocks.readLegacy.mockResolvedValue({ value: 'synthetic-session' });
  mocks.writeSecure.mockRejectedValue(new Error('synthetic-write-failure'));
  await expect(persistentStorageAdapter.getItem('synthetic-key')).rejects.toThrow('synthetic-write-failure');
  expect(mocks.removeLegacy).not.toHaveBeenCalled();
});

it('retries cleanup after an interrupted migration and still reads the Keychain session', async () => {
  const removeLocal = vi.fn();
  vi.stubGlobal('window', { localStorage: { removeItem: removeLocal } });
  mocks.readSecure.mockResolvedValueOnce({ value: null }).mockResolvedValue({ value: 'synthetic-session' });
  mocks.readLegacy.mockResolvedValue({ value: 'synthetic-session' });
  mocks.removeLegacy.mockRejectedValueOnce(new Error('synthetic-cleanup-failure')).mockResolvedValue(undefined);

  await expect(persistentStorageAdapter.getItem('synthetic-key')).resolves.toBe('synthetic-session');
  expect(removeLocal).toHaveBeenCalledOnce();
  expect(removeLocal).toHaveBeenCalledWith('synthetic-key');
  await expect(persistentStorageAdapter.getItem('synthetic-key')).resolves.toBe('synthetic-session');
  expect(mocks.readLegacy).toHaveBeenCalledOnce();
  expect(mocks.writeSecure).toHaveBeenCalledOnce();
  expect(mocks.removeLegacy).toHaveBeenCalledTimes(2);
  expect(removeLocal).toHaveBeenCalledTimes(2);
});

it('removes legacy copies before removing the Keychain session on sign-out', async () => {
  const removeLocal = vi.fn();
  vi.stubGlobal('window', { localStorage: { removeItem: removeLocal } });

  await persistentStorageAdapter.removeItem('synthetic-key');
  expect(mocks.removeLegacy.mock.invocationCallOrder[0]).toBeLessThan(mocks.removeSecure.mock.invocationCallOrder[0]);
  expect(removeLocal.mock.invocationCallOrder[0]).toBeLessThan(mocks.removeSecure.mock.invocationCallOrder[0]);
});
