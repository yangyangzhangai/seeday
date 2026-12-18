import { createClient } from '@supabase/supabase-js';
import { Capacitor } from '@capacitor/core';
import { persistentStorageAdapter } from '../services/native/storageService';
import { createInstrumentedFetch, logDiagnostic } from '../lib/diagnostics';

const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im94c2J1a29maXBlb2lraXJreXl5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzAyNzMwNTYsImV4cCI6MjA4NTg0OTA1Nn0.IqVYxwU7r45Mj4kSuJlrI3gFw2rfjr-K48lwJbFq5oQ';
const DEFAULT_SUPABASE_URL = 'https://oxsbukofipeoikirkyyy.supabase.co';
const SUPABASE_DB_TIMEOUT_MS = 30_000;

function resolveSupabaseUrl(): string {
  const raw = (import.meta.env.VITE_SUPABASE_URL || '').trim();
  if (!raw) return DEFAULT_SUPABASE_URL;
  return raw;
}

const SUPABASE_URL = resolveSupabaseUrl();
const supabaseFetch = createInstrumentedFetch('supabase');

logDiagnostic('info', 'supabase.client.init', {
  url: SUPABASE_URL,
  hasEnvUrl: Boolean(import.meta.env.VITE_SUPABASE_URL),
  hasEnvAnonKey: Boolean(import.meta.env.VITE_SUPABASE_ANON_KEY),
  isNative: Capacitor.isNativePlatform(),
  platform: Capacitor.getPlatform(),
});

const authLocks = new Map<string, Promise<unknown>>();

async function nativeAuthLock<R>(_name: string, _acquireTimeout: number, fn: () => Promise<R>): Promise<R> {
  const previous = authLocks.get(_name) ?? Promise.resolve();
  let release: () => void = () => {};
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const next = previous.catch(() => {}).then(() => current);

  authLocks.set(_name, next);

  await previous.catch(() => {});
  try {
    return await fn();
  } finally {
    release();
    if (authLocks.get(_name) === next) {
      authLocks.delete(_name);
    }
  }
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  db: {
    timeout: SUPABASE_DB_TIMEOUT_MS,
  },
  global: {
    fetch: supabaseFetch,
  },
  auth: {
    storage: persistentStorageAdapter,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    flowType: Capacitor.isNativePlatform() ? 'pkce' : 'implicit',
    lock: Capacitor.isNativePlatform() ? nativeAuthLock : undefined,
  },
});

// Recovery must never sign the main App session in or overwrite an OAuth PKCE verifier.
export function createRecoveryAuth() {
  return createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      storageKey: 'seeday-recovery-volatile',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      flowType: 'implicit',
    },
  }).auth;
}
