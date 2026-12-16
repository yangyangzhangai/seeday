// DOC-DEPS: LLM.md -> docs/CURRENT_TASK.md -> src/store/persistKeys.ts
import { PERSIST_DOMAINS, getV1PersistKey, type PersistDomain } from './persistKeys';

const STORAGE_SCOPE_KEY = 'seeday:active-storage-scope:v2';
const PERSIST_V2_PREFIX = 'seeday:v2';
let scopeRevision = 0;

export type StorageScope =
  | { type: 'unresolved'; userId: null }
  | { type: 'anonymous'; userId: null }
  | { type: 'user'; userId: string };

type SerializedStorageScope = {
  type?: string;
  userId?: unknown;
};

export function isMultiAccountIsolationV2Enabled(): boolean {
  const raw = String(import.meta.env.VITE_MULTI_ACCOUNT_ISOLATION_V2 ?? '').trim().toLowerCase();
  // Default enabled; opt-out only by explicitly setting the env var to a falsy value.
  return raw !== '0' && raw !== 'false' && raw !== 'off';
}

export function resolveStorageScopeForUser(userId?: string | null): StorageScope {
  // normalize('NFC') ensures consistent key generation regardless of Unicode form,
  // since localStorage keys are normalization-sensitive unlike APFS filenames.
  const trimmed = typeof userId === 'string' ? userId.trim().normalize('NFC') : '';
  if (trimmed) return { type: 'user', userId: trimmed };
  return { type: 'anonymous', userId: null };
}

function parseStorageScope(raw: string | null): StorageScope {
  if (!raw) return { type: 'unresolved', userId: null };
  try {
    const parsed = JSON.parse(raw) as SerializedStorageScope;
    if (parsed.type === 'anonymous') {
      return { type: 'anonymous', userId: null };
    }
    if (parsed.type === 'user' && typeof parsed.userId === 'string' && parsed.userId.trim()) {
      return { type: 'user', userId: parsed.userId.trim() };
    }
  } catch {
    return { type: 'unresolved', userId: null };
  }
  return { type: 'unresolved', userId: null };
}

export function readActiveStorageScope(): StorageScope {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { type: 'unresolved', userId: null };
  }
  return parseStorageScope(window.localStorage.getItem(STORAGE_SCOPE_KEY));
}

export function getStorageScopeRevision(): number {
  return scopeRevision;
}

export interface AccountScopeSnapshot {
  readonly userId: string;
  readonly revision: number;
}

export function captureAccountScope(userId: string): AccountScopeSnapshot {
  return { userId, revision: getStorageScopeRevision() };
}

export function isAccountScopeCurrent(snapshot: AccountScopeSnapshot, userId?: string | null): boolean {
  return snapshot.userId === userId && snapshot.revision === getStorageScopeRevision();
}

// A request can outlive sign-out and even a second login to the same account.
export function captureStorageGuard() {
  const revision = getStorageScopeRevision();
  const origin = readActiveStorageScope();
  return (sessionUserId?: string | null) => {
    const current = readActiveStorageScope();
    if (revision !== getStorageScopeRevision() || current.type !== origin.type || current.userId !== origin.userId) return false;
    if (sessionUserId && origin.type !== 'unresolved') return origin.userId === sessionUserId;
    return true;
  };
}

export function purgeAccountStorage(userId: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const store = window.localStorage;
  const scope = resolveStorageScopeForUser(userId);
  const prefix = isMultiAccountIsolationV2Enabled() ? PERSIST_V2_PREFIX + ':user:' + scope.userId + ':local:' : null;
  const keys = [getScopedClientStorageKey('chat_input_draft', scope), getScopedClientStorageKey('auth_avatar_url', scope),
    'seeday_pending_profile_v2_' + userId, 'seeday_pending_account_state_v1_' + userId, 'seeday_onboarded_' + userId];
  if (prefix) keys.push(...Object.keys(store).filter(key => key.startsWith(prefix)));
  if (typeof store.removeItem !== 'function') return;
  clearScopedDomainPersistKeys(scope);
  for (const key of keys) store.removeItem(key);
}

export function setActiveStorageScope(scope: StorageScope): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const current = readActiveStorageScope();
  if (current.type !== scope.type || current.userId !== scope.userId) {
    scopeRevision++;
    try { window.sessionStorage?.removeItem('live-input-telemetry-session-id'); } catch { /* private mode */ }
  }
  const payload = scope.type === 'user'
    ? { type: 'user', userId: scope.userId }
    : { type: scope.type, userId: null };
  try {
    window.localStorage.setItem(STORAGE_SCOPE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage write errors
  }
}

export function getScopedPersistKey(domain: PersistDomain, scope: StorageScope): string {
  if (!isMultiAccountIsolationV2Enabled()) {
    return getV1PersistKey(domain);
  }

  if (scope.type === 'user') {
    return `${PERSIST_V2_PREFIX}:user:${scope.userId}:${domain}`;
  }

  if (scope.type === 'anonymous' || scope.type === 'unresolved') {
    return `${PERSIST_V2_PREFIX}:anon:${domain}`;
  }

  return getV1PersistKey(domain);
}

export function getScopedDomainPersistKeys(scope: StorageScope): string[] {
  return PERSIST_DOMAINS.map((domain) => getScopedPersistKey(domain, scope));
}

export function clearScopedDomainPersistKeys(scope: StorageScope): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  for (const key of getScopedDomainPersistKeys(scope)) {
    window.localStorage.removeItem(key);
  }
}

export function getScopedClientStorageKey(baseKey: string, scope?: StorageScope): string {
  const normalized = baseKey.trim();
  if (!normalized) return baseKey;
  if (!isMultiAccountIsolationV2Enabled()) return normalized;

  const resolvedScope = scope ?? readActiveStorageScope();
  if (resolvedScope.type === 'user') {
    return `${PERSIST_V2_PREFIX}:user:${resolvedScope.userId}:local:${normalized}`;
  }
  return `${PERSIST_V2_PREFIX}:anon:local:${normalized}`;
}

export function logStorageScopeEvent(event: string, detail?: Record<string, unknown>): void {
  if (!import.meta.env.DEV) return;
}
