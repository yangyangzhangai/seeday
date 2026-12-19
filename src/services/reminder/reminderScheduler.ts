// DOC-DEPS: LLM.md -> docs/PROACTIVE_REMINDER_SPEC.md -> src/services/reminder/reminderTypes.ts
import type { ScheduledReminder, ReminderType } from './reminderTypes';
import type { UserProfileManualV2 } from '../../types/userProfile';
import { toLocalDateStr } from '../../lib/dateUtils';
import { buildReminderOccurrence } from './reminderResponse';
import { buildWeekendReminderQueue, usesQuietWeekend } from './weekendSchedule';
import {
  captureStorageGuard,
  getScopedClientStorageKey,
  isMultiAccountIsolationV2Enabled,
  resolveStorageScopeForUser,
} from '../../store/storageScope';
import {
  scheduleBatchNotifications,
  cancelAllNotifications,
  matchesPendingReminders,
  type LocalNotificationPayload,
} from '../notifications/localNotificationService';

// ─────────────────────────────────────────────
// 通知 ID 生成（命名规范：reminder_<type>_<HHMM>）
// ─────────────────────────────────────────────

function reminderTypeToIndex(type: ReminderType): number {
  const TYPES: ReminderType[] = [
    'wake', 'work_start', 'lunch_start', 'lunch_end', 'work_end',
    'class_morning_start', 'class_morning_end', 'class_afternoon_start',
    'class_afternoon_end', 'class_evening_start', 'class_evening_end',
    'meal_lunch', 'meal_dinner', 'sleep',
    'evening_check', 'weekend_morning_check', 'weekend_afternoon_check', 'weekend_evening_check',
    'idle_nudge', 'session_check',
  ];
  const idx = TYPES.indexOf(type);
  return idx >= 0 ? idx : TYPES.length;
}

function makeNotificationId(type: ReminderType, date: Date): number {
  const yyyymmdd =
    date.getFullYear() * 10000
    + (date.getMonth() + 1) * 100
    + date.getDate();
  return yyyymmdd * 100 + reminderTypeToIndex(type);
}

function resolveActionTypeId(
  type: ReminderType,
): LocalNotificationPayload['actionTypeId'] {
  if (type === 'evening_check' || type === 'weekend_evening_check') {
    return 'EVENING_CHECK';
  }
  if (type === 'weekend_morning_check' || type === 'weekend_afternoon_check') {
    return 'WEEKEND_CHECK';
  }
  return 'CONFIRM_DENY';
}

// ─────────────────────────────────────────────
// 节假日检测（结果缓存到持久存储，当日有效）
// ─────────────────────────────────────────────

const pendingHolidayChecks = new Map<string, Promise<boolean>>();

export async function getIsFreeDay(date: Date, countryCode: string, storageUserId?: string): Promise<boolean> {
  const localDate = toLocalDateStr(date);
  const legacyKey = `freeDay_${localDate}`;
  const key = getScopedClientStorageKey(
    legacyKey,
    resolveStorageScopeForUser(storageUserId ?? null),
  );
  const cached = localStorage.getItem(key);
  if (cached !== null) return cached === 'true';
  if (isMultiAccountIsolationV2Enabled()) {
    const legacyCached = localStorage.getItem(legacyKey);
    if (legacyCached !== null) {
      localStorage.setItem(key, legacyCached);
      localStorage.removeItem(legacyKey);
      return legacyCached === 'true';
    }
  }

  // 周末直接判定，无需请求
  const day = date.getDay();
  if (day === 0 || day === 6) {
    localStorage.setItem(key, 'true');
    return true;
  }

  // The settings page, foreground timers and native scheduler can start together.
  const requestKey = `${key}:${countryCode}`;
  const pending = pendingHolidayChecks.get(requestKey);
  if (pending) return pending;
  const request = checkHoliday(localDate, countryCode, key).finally(() => pendingHolidayChecks.delete(requestKey));
  pendingHolidayChecks.set(requestKey, request);
  return request;
}

async function checkHoliday(localDate: string, countryCode: string, key: string): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `/api/live-input-telemetry?module=holiday_check&date=${localDate}&country=${countryCode}`,
      { signal: controller.signal },
    );
    if (res.ok) {
      const { isFreeDay } = (await res.json()) as { isFreeDay: boolean };
      localStorage.setItem(key, String(isFreeDay));
      return isFreeDay;
    }
  } catch {
    // 网络失败时保守当作工作日
  } finally {
    clearTimeout(timer);
  }

  localStorage.setItem(key, 'false');
  return false;
}

// ─────────────────────────────────────────────
// 提醒队列构建
// ─────────────────────────────────────────────

function buildWeekdayReminderQueue(manual: UserProfileManualV2): ScheduledReminder[] {
  const queue: ScheduledReminder[] = [];

  // 通用作息
  if (manual.wakeTime) queue.push({ type: 'wake', time: manual.wakeTime });
  if (manual.sleepTime) queue.push({ type: 'sleep', time: manual.sleepTime });

  if (manual.hasWorkSchedule) {
    if (manual.workStart) queue.push({ type: 'work_start', time: manual.workStart });
    if (manual.lunchStart) queue.push({ type: 'lunch_start', time: manual.lunchStart });
    if (manual.lunchEnd) queue.push({ type: 'lunch_end', time: manual.lunchEnd });
    if (manual.workEnd) queue.push({ type: 'work_end', time: manual.workEnd });
  } else {
    // 无工作日程，使用通用三餐时间
    if (manual.lunchTime) queue.push({ type: 'meal_lunch', time: manual.lunchTime });
  }

  if (manual.dinnerTime) queue.push({ type: 'meal_dinner', time: manual.dinnerTime });

  if (manual.hasClassSchedule && manual.classSchedule) {
    const { morning, afternoon, evening } = manual.classSchedule;
    if (morning?.start) queue.push({ type: 'class_morning_start', time: morning.start });
    if (morning?.end) queue.push({ type: 'class_morning_end', time: morning.end });
    if (afternoon?.start) queue.push({ type: 'class_afternoon_start', time: afternoon.start });
    if (afternoon?.end) queue.push({ type: 'class_afternoon_end', time: afternoon.end });
    if (evening?.start) queue.push({ type: 'class_evening_start', time: evening.start });
    if (evening?.end) queue.push({ type: 'class_evening_end', time: evening.end });
  }

  // 晚间总结固定 20:00
  queue.push({ type: 'evening_check', time: '20:00' });

  return queue;
}

export function routineDayMode(date: Date, isFreeDay: boolean, weekendRuleEnabled = true) {
  if (usesQuietWeekend(date, weekendRuleEnabled)) return 'quietWeekend';
  if (usesQuietWeekend(date)) return 'regularWeekend';
  return isFreeDay ? 'fixed' : 'regular';
}

export function buildReminderQueue(
  manual: UserProfileManualV2,
  date: Date,
  isFreeDay: boolean,
): ScheduledReminder[] {
  const mode = routineDayMode(date, isFreeDay, manual.weekendRuleEnabled);
  if (mode === 'quietWeekend') return buildWeekendReminderQueue(manual);
  if (mode === 'fixed') return buildWeekendReminderQueue({});
  return buildWeekdayReminderQueue(manual);
}

// ─────────────────────────────────────────────
// 每日调度（取消旧通知 → 重建今日/明日队列）
// ─────────────────────────────────────────────

/** 将 'HH:MM' 字符串解析为指定 date 当天的 Date 对象 */
function timeStringToDate(hhmm: string, baseDate: Date): Date {
  const [hh, mm] = hhmm.split(':').map(Number);
  const d = new Date(baseDate);
  d.setHours(hh, mm, 0, 0);
  return d;
}

export function buildFrontendCheckSchedule(manual: UserProfileManualV2, date: Date, isFreeDay: boolean) {
  return buildReminderQueue(manual, date, isFreeDay)
    .map(({ type, time }) => ({ type, triggerTime: timeStringToDate(time, date) }))
    .sort((a, b) => a.triggerTime.getTime() - b.triggerTime.getTime());
}

export interface ScheduleOptions {
  manual: UserProfileManualV2;
  aiMode: string;
  storageUserId?: string;
  userName?: string;
  countryCode: string;
  notificationTitle?: string;
  /** (type, vars) → notification body text */
  getCopyFn: (type: ReminderType, vars?: { name?: string; activity?: string; scheduledFor?: string }) => string;
  reminderEnabled?: boolean;
  shouldSkipOccurrence?: (type: ReminderType, occurrenceKey: string) => boolean;
}

const SCHEDULE_DONE_KEY = 'reminder_scheduled_date';
const REMINDER_TODAY_COUNT_KEY = 'reminder_today_count';

/** 将队列 + 日期转换为通知 payload 列表 */
function buildPayloads(
  queue: ScheduledReminder[],
  baseDate: Date,
  opts: ScheduleOptions,
): LocalNotificationPayload[] {
  return queue.flatMap(({ type, time }) => {
    const at = timeStringToDate(time, baseDate);
    const occurrence = buildReminderOccurrence(type, at);
    if (opts.shouldSkipOccurrence?.(type, occurrence.occurrenceKey)) return [];
    return [{
      id: makeNotificationId(type, baseDate),
      title: opts.notificationTitle ?? 'Seeday',
      body: opts.getCopyFn(type, { name: opts.userName, scheduledFor: occurrence.scheduledFor }),
      at,
      actionTypeId: resolveActionTypeId(type),
      extra: { reminderType: type, ...occurrence },
    }];
  });
}

let scheduleRevision = 0;

export async function scheduleRemindersForToday(opts: ScheduleOptions): Promise<void> {
  const revision = ++scheduleRevision;
  const current = captureStorageGuard();
  const valid = () => revision === scheduleRevision && current(opts.storageUserId);
  if (!valid()) return;
  if (opts.reminderEnabled === false) {
    await cancelAllNotifications(true, opts.storageUserId);
    return;
  }

  const todayKey = toLocalDateStr(new Date());
  const storageScope = resolveStorageScopeForUser(opts.storageUserId ?? null);
  const scheduleDoneKey = getScopedClientStorageKey(SCHEDULE_DONE_KEY, storageScope);
  const reminderTodayCountKey = getScopedClientStorageKey(REMINDER_TODAY_COUNT_KEY, storageScope);
  const wasMarkedToday = localStorage.getItem(scheduleDoneKey) === todayKey;

  const now = new Date();
  const isTodayFreeDay = await getIsFreeDay(now, opts.countryCode, opts.storageUserId);
  if (!valid()) return;
  const todayQueue = buildReminderQueue(opts.manual, now, isTodayFreeDay);
  const futureTodayQueue = todayQueue.filter(({ time }) => timeStringToDate(time, now) > now);
  const todayPayloads = buildPayloads(futureTodayQueue, now, opts);

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const isTomorrowFreeDay = await getIsFreeDay(tomorrow, opts.countryCode, opts.storageUserId);
  if (!valid()) return;
  const tomorrowQueue = buildReminderQueue(opts.manual, tomorrow, isTomorrowFreeDay);
  const tomorrowPayloads = buildPayloads(tomorrowQueue, tomorrow, opts);

  // 一次性保底排「今天剩余 + 明天全天」，避免隔天早晨无通知
  const combinedPayloads = [...todayPayloads, ...tomorrowPayloads];
  const todayFutureCount = todayPayloads.length;

  // 若今天已标记完成，先检查 pending 是否完整，完整则直接跳过。
  if (wasMarkedToday) {
    const allAlreadyScheduled = await matchesPendingReminders(combinedPayloads);
    if (!valid()) return;
    if (allAlreadyScheduled) {
      localStorage.setItem(reminderTodayCountKey, String(todayFutureCount));
      return;
    }
  }

  // 取消旧通知（cancelAllNotifications 已排除 idle_nudge）
  await cancelAllNotifications();
  if (!valid()) return;
  if (combinedPayloads.length > 0) {
    const scheduled = await scheduleBatchNotifications(combinedPayloads);
    if (!scheduled || !valid()) return;
  }
  localStorage.setItem(scheduleDoneKey, todayKey);
  localStorage.setItem(reminderTodayCountKey, String(todayFutureCount));
}
