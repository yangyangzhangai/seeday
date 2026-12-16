// DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> src/store/README.md
import { cancelAllNotifications } from '../services/notifications/localNotificationService';
import { Capacitor } from '@capacitor/core';
import { getNativeAuthRedirectUrl } from '../lib/mobileAuthBridge';
import { useAnnotationStore } from './useAnnotationStore';
import { canAutoMigrateLegacyV1Persist } from './authLocalMigrationPolicy';
import { readLocalDataOwner } from './authLocalOwnerHelpers';
import { patchUserMetadata } from './authMetadataQueue';
import { ensureTodayLoginDayInCloud, normalizeLoginDays } from './authProfileCloudStore';

import type { AnnotationDropRate, MembershipPlan, MembershipState, UserPreferences } from './authStoreTypes';
import { cancelChatTasks, useChatStore } from './useChatStore';
import { rehydrateAllDomainPersistStores, resetDomainMemory } from './domainPersistHydration';
import { useFocusStore } from './useFocusStore';
import { useGrowthStore } from './useGrowthStore';
import { useMoodStore } from './useMoodStore';
import { useOutboxStore } from './useOutboxStore';
import { clearPersistedKeys } from './persistMigrationHelpers';
import { ALL_DOMAIN_PERSIST_KEYS } from './persistKeys';
import { useReportStore } from './useReportStore';
import { migrateLegacyV1PersistToScope } from './scopedPersistMigration';
import {
  purgeAccountStorage,
  captureStorageGuard,
  isMultiAccountIsolationV2Enabled,
  logStorageScopeEvent,
  readActiveStorageScope,
  resolveStorageScopeForUser,
  setActiveStorageScope,
  type StorageScope,
} from './storageScope';
import { useStardustStore } from './useStardustStore';
import { useTodoStore } from './useTodoStore';
import { formatUserFacingDiagnostic, logDiagnostic } from '../lib/diagnostics';

const DOMAIN_FETCH_FRESHNESS_MS = 60_000;
const ANNOTATION_DAILY_LIMIT_BY_DROP_RATE: Record<AnnotationDropRate, number> = {
  low: 3,
  medium: 5,
  high: 8,
};
const MEMBERSHIP_TEMPORARY_UNLOCK_ENABLED = false;
const PLUS_ANNOTATION_DAILY_LIMIT = 9999;

const PLUS_PLAN_ALIASES = new Set(['plus', 'pro', 'premium', 'vip', 'member', 'paid', 'true', '1', 'yes']);
const FREE_PLAN_ALIASES = new Set(['free', 'basic', 'trial', 'none', 'false', '0', 'no']);
const DOMAIN_REFRESH_CONCURRENCY = 2;

export const DEFAULT_MEMBERSHIP_STATE: MembershipState = MEMBERSHIP_TEMPORARY_UNLOCK_ENABLED
  ? { plan: 'plus', isPlus: true, source: 'temporary_unlock' }
  : { plan: 'free', isPlus: false, source: 'default_free' };

function toLocalDateStr(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getTodayDateStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getAnnotationConfigFromPreferences(
  preferences: Pick<UserPreferences, 'aiModeEnabled' | 'annotationDropRate'>,
  isPlus = DEFAULT_MEMBERSHIP_STATE.isPlus,
): { enabled: boolean; dailyLimit: number; dropRate: AnnotationDropRate } {
  return {
    enabled: preferences.aiModeEnabled,
    dailyLimit: isPlus
      ? PLUS_ANNOTATION_DAILY_LIMIT
      : (ANNOTATION_DAILY_LIMIT_BY_DROP_RATE[preferences.annotationDropRate] ?? 3),
    dropRate: preferences.annotationDropRate,
  };
}

export function syncAnnotationStateWithPreferences(preferences: UserPreferences, isPlus: boolean): void {
  const nextConfig = getAnnotationConfigFromPreferences(preferences, isPlus);
  useAnnotationStore.setState((state) => ({
    config: {
      ...state.config,
      ...nextConfig,
    },
    currentAnnotation: preferences.aiModeEnabled ? state.currentAnnotation : null,
  }));
}

export function clearLocalDomainStores(scope = readActiveStorageScope(), keepOffline = false): void {
  cancelChatTasks();
  resetDomainMemory();
  if (!isMultiAccountIsolationV2Enabled()) {
    clearPersistedKeys(ALL_DOMAIN_PERSIST_KEYS);
  } else if (!keepOffline && scope.userId) {
    purgeAccountStorage(scope.userId);
  }
}

function shouldFetchDomain(lastFetchedAt: number | null | undefined): boolean {
  if (!lastFetchedAt) return true;
  return Date.now() - lastFetchedAt > DOMAIN_FETCH_FRESHNESS_MS;
}

async function runDomainRefreshStep(
  domain: string,
  userId: string,
  shouldRun: boolean,
  task: () => Promise<void>,
): Promise<void> {
  if (!shouldRun) {
    logDiagnostic('debug', 'auth.domain_refresh.skipped_fresh', {
      domain,
      userId,
    });
    return;
  }

  const startedAt = Date.now();
  logDiagnostic('info', 'auth.domain_refresh.start', {
    domain,
    userId,
  });
  try {
    await task();
    logDiagnostic('info', 'auth.domain_refresh.success', {
      domain,
      userId,
      elapsedMs: Date.now() - startedAt,
    });
  } catch (error) {
    logDiagnostic('error', 'auth.domain_refresh.failed', {
      domain,
      userId,
      elapsedMs: Date.now() - startedAt,
      error,
      userFacing: formatUserFacingDiagnostic(`云端模块刷新 ${domain}`, error, {
        path: `refreshDomainStoresForSession:${domain}`,
        elapsedMs: Date.now() - startedAt,
      }),
    });
  }
}

async function runDomainRefreshQueue(tasks: Array<() => Promise<void>>, concurrency = DOMAIN_REFRESH_CONCURRENCY): Promise<void> {
  const workers = Array.from({ length: Math.min(concurrency, tasks.length) }, async (_, workerIndex) => {
    for (let taskIndex = workerIndex; taskIndex < tasks.length; taskIndex += concurrency) {
      await tasks[taskIndex]();
    }
  });
  await Promise.allSettled(workers);
}

export async function refreshDomainStoresForSession(userId: string): Promise<void> {
  const current = captureStorageGuard();
  const annotationStore = useAnnotationStore.getState();
  const chatStore = useChatStore.getState();
  const todoStore = useTodoStore.getState();
  const reportStore = useReportStore.getState();
  const moodStore = useMoodStore.getState();
  const growthStore = useGrowthStore.getState();
  const focusStore = useFocusStore.getState();
  const stardustStore = useStardustStore.getState();
  const startedAt = Date.now();
  logDiagnostic('info', 'auth.domain_refresh.all.start', { userId });

  const refreshTasks = [
    () => runDomainRefreshStep('outbox', userId, true, () => useOutboxStore.getState().flush(userId)),
    () => runDomainRefreshStep('chat_messages', userId, shouldFetchDomain(chatStore.lastFetchedAt), () => chatStore.fetchMessages()),
    () => runDomainRefreshStep('reports', userId, shouldFetchDomain(reportStore.lastFetchedAt), () => reportStore.fetchReports()),
    () => runDomainRefreshStep('annotations', userId, shouldFetchDomain(annotationStore.lastFetchedAt), () => annotationStore.fetchAnnotations()),
    () => runDomainRefreshStep('todos', userId, shouldFetchDomain(todoStore.lastFetchedAt), () => todoStore.fetchTodos()),
    () => runDomainRefreshStep('moods', userId, shouldFetchDomain(moodStore.lastFetchedAt), () => moodStore.fetchMoods()),
    () => runDomainRefreshStep('growth_bottles', userId, shouldFetchDomain(growthStore.lastFetchedAt), () => growthStore.fetchBottles()),
    () => runDomainRefreshStep('focus_sessions', userId, true, async () => {
      await focusStore.recoverSessionAfterHydration();
      if (current(userId) && shouldFetchDomain(focusStore.lastFetchedAt)) {
        await focusStore.fetchSessions();
      }
    }),
    () => runDomainRefreshStep('stardust', userId, true, async () => {
      await stardustStore.syncPendingStardusts();
      if (current(userId) && shouldFetchDomain(stardustStore.lastFetchedAt)) {
        await stardustStore.fetchStardusts();
      }
    }),
  ];

  await runDomainRefreshQueue(refreshTasks.map(task => async () => { if (current(userId)) await task(); }));

  logDiagnostic('info', 'auth.domain_refresh.all.done', {
    userId,
    elapsedMs: Date.now() - startedAt,
  });
}

export function hasAnyLocalDataToMigrate(): boolean {
  const hasMessages = useChatStore.getState().messages.length > 0;
  const hasTodos = useTodoStore.getState().todos.length > 0;
  const hasReports = useReportStore.getState().reports.length > 0;
  const hasBottles = useGrowthStore.getState().bottles.length > 0;
  const hasFocusSessions = useFocusStore.getState().sessions.length > 0;
  const growth = useGrowthStore.getState();
  const hasDailyGoal = Boolean(growth.dailyGoal && growth.goalDate);
  const mood = useMoodStore.getState();
  const hasMoodData =
    Object.keys(mood.activityMood).length > 0
    || Object.keys(mood.customMoodLabel).length > 0
    || Object.keys(mood.customMoodApplied).length > 0
    || Object.keys(mood.moodNote).length > 0;
  return hasMessages || hasTodos || hasReports || hasBottles || hasFocusSessions || hasDailyGoal || hasMoodData;
}

export function hasAnyPersistedDomainData(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const key = window.localStorage.key(i);
    if (!key) continue;
    if (key.startsWith('seeday:v1:') || key.startsWith('seeday:v2:user:') || key.startsWith('seeday:v2:anon:')) {
      return true;
    }
  }
  return false;
}

export async function ensureTodayLoginDay(user: any): Promise<any> {
  const today = getTodayDateStr();
  const existingDays = normalizeLoginDays(user?.user_metadata?.login_days);
  const nextDays = existingDays.includes(today) ? existingDays : [...existingDays, today].slice(-90);
  try {
    await ensureTodayLoginDayInCloud(user, today);
  } catch {
    return user;
  }
  return {
    ...user,
    user_metadata: {
      ...(user?.user_metadata || {}),
      login_days: nextDays,
    },
  };
}

function normalizeMembershipPlan(raw: unknown): MembershipPlan | null {
  if (typeof raw === 'boolean') {
    return raw ? 'plus' : 'free';
  }
  if (typeof raw !== 'string') return null;
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return null;
  if (PLUS_PLAN_ALIASES.has(normalized)) return 'plus';
  if (FREE_PLAN_ALIASES.has(normalized)) return 'free';
  return null;
}

export function resolveOAuthRedirectUrl(): string {
  const isValidAbsoluteUrl = (value: string): boolean => {
    try {
      const parsed = new URL(value);
      return Boolean(parsed.protocol);
    } catch {
      return false;
    }
  };
  if (Capacitor.isNativePlatform()) return getNativeAuthRedirectUrl();
  const webOrigin = typeof window !== 'undefined' ? window.location?.origin || '' : '';
  if (webOrigin && isValidAbsoluteUrl(webOrigin)) {
    return webOrigin;
  }
  return '';
}

export function resolveMembershipState(
  user: { user_metadata?: Record<string, any>; app_metadata?: Record<string, any> } | null | undefined,
  options?: { temporaryUnlockEnabled?: boolean; nowMs?: number },
): MembershipState {
  const temporaryUnlockEnabled = options?.temporaryUnlockEnabled ?? MEMBERSHIP_TEMPORARY_UNLOCK_ENABLED;
  const nowMs = options?.nowMs ?? Date.now();
  const userMeta = user?.user_metadata || {};
  const appMeta = user?.app_metadata || {};
  const expires = appMeta.membership_expires_at ?? userMeta.membership_expires_at;
  const expired = expires != null && !(new Date(expires).getTime() > nowMs);
  const membershipCandidates = [
    appMeta.membership_plan,
    userMeta.membership_plan,
    appMeta.plan,
    userMeta.plan,
    appMeta.subscription_plan,
    userMeta.subscription_plan,
    appMeta.membership_tier,
    userMeta.membership_tier,
    appMeta.tier,
    userMeta.tier,
    appMeta.membership?.plan,
    userMeta.membership?.plan,
    appMeta.subscription?.plan,
    userMeta.subscription?.plan,
    appMeta.is_plus,
    userMeta.is_plus,
    appMeta.plus_member,
    userMeta.plus_member,
    appMeta.vip,
    userMeta.vip,
  ];
  for (const candidate of membershipCandidates) {
    const plan = normalizeMembershipPlan(candidate);
    if (plan === 'plus' && expired) break;
    if (plan) {
      return {
        plan,
        isPlus: plan === 'plus',
        source: 'metadata',
      };
    }
  }
  const trialStartedAtRaw = appMeta.trial_started_at ?? userMeta.trial_started_at;
  const trialStartedAtMs = typeof trialStartedAtRaw === 'string' || typeof trialStartedAtRaw === 'number'
    ? new Date(trialStartedAtRaw).getTime()
    : Number.NaN;
  const trialWindowMs = 7 * 24 * 60 * 60 * 1000;
  if (Number.isFinite(trialStartedAtMs) && trialStartedAtMs <= nowMs && nowMs - trialStartedAtMs < trialWindowMs) {
    return { plan: 'plus', isPlus: true, source: 'trial' };
  }
  if (temporaryUnlockEnabled) {
    return { plan: 'plus', isPlus: true, source: 'temporary_unlock' };
  }
  return { plan: 'free', isPlus: false, source: 'default_free' };
}

function normalizeDailyGoalDate(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const value = raw.trim();
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const slash = value.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (slash) {
    const [, y, m, d] = slash;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return toLocalDateStr(parsed.getTime());
}

export function hydrateGrowthDailyGoalFromMeta(meta: Record<string, any>): void {
  const remoteGoal = typeof meta.daily_goal === 'string' ? meta.daily_goal : '';
  const remoteGoalDate = normalizeDailyGoalDate(meta.daily_goal_date);
  if (!remoteGoal && !remoteGoalDate) return;
  useGrowthStore.setState((state) => ({
    dailyGoal: remoteGoal || state.dailyGoal,
    goalDate: remoteGoalDate || state.goalDate,
  }));
}

export function setScopeForAuthUser(userId?: string | null, source: string = 'unknown'): StorageScope {
  const scope = resolveStorageScopeForUser(userId);
  const previous = readActiveStorageScope();
  if (previous.userId && previous.userId !== scope.userId) {
    void cancelAllNotifications(true, previous.userId);
    cancelChatTasks();
  }
  setActiveStorageScope(scope);
  logStorageScopeEvent('scope_set', { source, scope: scope.type, userId: scope.userId });
  return scope;
}

export function applyLegacyScopeMigrationIfAllowed(scope: StorageScope, source: string, currentUserId: string): void {
  if (!isMultiAccountIsolationV2Enabled()) return;
  // Never let a later login assign itself a previously unowned legacy snapshot.
  const legacyKey = 'seeday:legacy-owner:v1';
  if (typeof window === 'undefined' || !window.localStorage) return;
  const storage = window.localStorage;
  const initialOwner = storage.getItem(legacyKey) ?? readLocalDataOwner().userId ?? '';
  storage.setItem(legacyKey, initialOwner);
  if (initialOwner !== currentUserId) return;
  const owner = { type: 'user' as const, userId: initialOwner };
  const dryRun = migrateLegacyV1PersistToScope(scope, { dryRun: true });
  if (dryRun.moved.length === 0) return;
  const autoMigrate = canAutoMigrateLegacyV1Persist({
    owner,
    currentUserId,
    isolationV2Enabled: true,
  });
  logStorageScopeEvent('migration_decision', { source, autoMigrate, ownerType: owner.type });
  if (!autoMigrate) return;
  migrateLegacyV1PersistToScope(scope, { dryRun: false });
  logStorageScopeEvent('migration_executed', { source, ownerType: owner.type });
}

export { rehydrateAllDomainPersistStores };
