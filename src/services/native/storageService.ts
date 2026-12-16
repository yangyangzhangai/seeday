// DOC-DEPS: LLM.md -> docs/SEEDAY_DEV_SPEC.md -> src/store/storageScope.ts
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const AuthStorage = registerPlugin<{
  get(options: { key: string }): Promise<{ value: string | null }>;
  set(options: { key: string; value: string }): Promise<void>;
  remove(options: { key: string }): Promise<void>;
}>('SeedayAuthStorage');

function canUseLocalStorage(): boolean {
  return typeof window !== 'undefined' && !!window.localStorage;
}

export function isNativeStorageAvailable(): boolean {
  return Capacitor.isNativePlatform();
}

function usesKeychain(): boolean {
  return isNativeStorageAvailable() && Capacitor.getPlatform() === 'ios';
}

async function removeLegacyIosItem(key: string): Promise<void> {
  try {
    await Preferences.remove({ key });
  } finally {
    if (canUseLocalStorage()) window.localStorage.removeItem(key);
  }
}

async function getIosItem(key: string): Promise<string | null> {
  const secure = await AuthStorage.get({ key });
  let value = secure.value;
  if (value === null) {
    const legacy = await Preferences.get({ key });
    value = legacy.value ?? (canUseLocalStorage() ? window.localStorage.getItem(key) : null);
    if (value === null) return null;
    await AuthStorage.set({ key, value });
  }
  // The session is already in Keychain. A later read can retry interrupted cleanup.
  await removeLegacyIosItem(key).catch(() => {});
  return value;
}

export async function getPersistentItem(key: string): Promise<string | null> {
  if (usesKeychain()) return getIosItem(key);
  if (isNativeStorageAvailable()) {
    const { value } = await Preferences.get({ key });
    if (value !== null) return value;
    const legacy = canUseLocalStorage() ? window.localStorage.getItem(key) : null;
    if (legacy !== null) {
      await Preferences.set({ key, value: legacy });
      window.localStorage.removeItem(key);
    }
    return legacy;
  }
  return canUseLocalStorage() ? window.localStorage.getItem(key) : null;
}

export async function setPersistentItem(key: string, value: string): Promise<void> {
  if (usesKeychain()) {
    await AuthStorage.set({ key, value });
    await removeLegacyIosItem(key);
    return;
  }
  if (isNativeStorageAvailable()) {
    await Preferences.set({ key, value });
    return;
  }
  if (canUseLocalStorage()) window.localStorage.setItem(key, value);
}

export async function removePersistentItem(key: string): Promise<void> {
  if (usesKeychain()) {
    await removeLegacyIosItem(key);
    await AuthStorage.remove({ key });
    return;
  }
  if (isNativeStorageAvailable()) {
    await Preferences.remove({ key });
    return;
  }
  if (canUseLocalStorage()) window.localStorage.removeItem(key);
}

export const persistentStorageAdapter = {
  getItem: getPersistentItem,
  setItem: setPersistentItem,
  removeItem: removePersistentItem,
};
