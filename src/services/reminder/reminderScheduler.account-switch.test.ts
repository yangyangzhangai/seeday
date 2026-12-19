import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../notifications/localNotificationService', () => ({
  scheduleBatchNotifications: vi.fn(async () => true),
  cancelAllNotifications: vi.fn(async () => {}),
  matchesPendingReminders: vi.fn(async () => false),
}));

import {
  cancelAllNotifications,
  matchesPendingReminders,
  scheduleBatchNotifications,
} from '../notifications/localNotificationService';
import { buildFrontendCheckSchedule, buildReminderQueue, routineDayMode, scheduleRemindersForToday } from './reminderScheduler';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => Array.from(map.keys())[index] ?? null,
    removeItem: (key) => {
      map.delete(key);
    },
    setItem: (key, value) => {
      map.set(key, String(value));
    },
  };
}

describe('reminderScheduler account switch isolation', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    (globalThis as { localStorage?: Storage }).localStorage = storage;
    (globalThis as { window?: Window }).window = { localStorage: storage } as Window;
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 3, 25, 9, 0, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.clearAllMocks();
    delete (globalThis as { localStorage?: Storage }).localStorage;
    delete (globalThis as { window?: Window }).window;
  });

  it('skips an identical weekend queue when both wake times are before 09:00', async () => {
    const options = { manual: { wakeTime: '07:30' }, aiMode: 'van', countryCode: 'CN', getCopyFn: () => 'copy' };
    await scheduleRemindersForToday(options);
    const [scheduled] = vi.mocked(scheduleBatchNotifications).mock.calls[0];
    expect(scheduled.map(item => item.at.getHours())).toEqual([10, 16, 20, 10, 16, 20]);
    vi.mocked(matchesPendingReminders).mockResolvedValueOnce(true);
    await scheduleRemindersForToday({ ...options, manual: { wakeTime: '08:45' } });
    expect(matchesPendingReminders).toHaveBeenCalledWith(scheduled);
    expect(cancelAllNotifications).toHaveBeenCalledOnce();
    expect(scheduleBatchNotifications).toHaveBeenCalledOnce();
  });

  it('reschedules both weekend days after editing wake and sleep, matching the foreground times', async () => {
    const opts = { aiMode: 'van', countryCode: 'CN', getCopyFn: vi.fn(() => 'copy') };
    await scheduleRemindersForToday({ ...opts, manual: { wakeTime: '09:30' } });
    const manual = { wakeTime: '11:30', sleepTime: '19:45' };
    await scheduleRemindersForToday({ ...opts, manual });
    const [[original], [updated]] = vi.mocked(scheduleBatchNotifications).mock.calls;
    expect(original[0].at).toEqual(new Date(2026, 3, 25, 10, 30));
    const foreground = [25, 26].flatMap(day => buildFrontendCheckSchedule(manual, new Date(2026, 3, day), true));
    expect(updated.map(item => item.at)).toEqual(foreground.map(entry => entry.triggerTime));
    expect(updated.map(item => item.at.getHours())).toEqual([12, 16, 12, 16]);
    expect(updated[0].at.getMinutes()).toBe(30);
    expect(opts.getCopyFn).toHaveBeenCalledWith('weekend_morning_check',
      expect.objectContaining({ scheduledFor: updated[0].at.toISOString() }));
  });

  it('replaces both weekend days with the normal schedule and can switch back', async () => {
    const manual = { wakeTime: '09:30', hasWorkSchedule: true, workStart: '11:00', sleepTime: '23:00' };
    const options = { manual, aiMode: 'van', countryCode: 'CN', getCopyFn: () => 'copy' };
    await scheduleRemindersForToday(options);
    await scheduleRemindersForToday({ ...options, manual: { ...manual, weekendRuleEnabled: false } });
    await scheduleRemindersForToday({ ...options, manual: { ...manual, weekendRuleEnabled: true } });
    const [[original], [regular], [restored]] = vi.mocked(scheduleBatchNotifications).mock.calls;
    expect(regular.map(item => item.extra?.reminderType)).toEqual([
      'wake', 'sleep', 'work_start', 'evening_check', 'wake', 'sleep', 'work_start', 'evening_check',
    ]);
    expect(regular[0].at).toEqual(new Date(2026, 3, 25, 9, 30));
    expect(regular[4].at).toEqual(new Date(2026, 3, 26, 9, 30));
    expect(restored).toEqual(original);
    expect(cancelAllNotifications).toHaveBeenCalledTimes(3);
  });

  it('keeps the master switch authoritative even with weekend mode disabled', async () => {
    await scheduleRemindersForToday({
      manual: { wakeTime: '09:30', weekendRuleEnabled: false }, reminderEnabled: false,
      aiMode: 'van', countryCode: 'CN', getCopyFn: () => 'copy', storageUserId: 'owner',
    });
    expect(cancelAllNotifications).toHaveBeenCalledWith(true, 'owner');
    expect(scheduleBatchNotifications).not.toHaveBeenCalled();
  });

  it('uses the same weekend preference for in-app reminders, including classes', () => {
    const manual = { hasClassSchedule: true, classSchedule: {
      weekdays: [1, 2, 3, 4, 5], morning: { start: '08:30', end: '11:45' },
    } };
    const date = new Date(2026, 3, 26);
    expect(buildFrontendCheckSchedule(manual, date, true).map(e => e.triggerTime.getHours()))
      .toEqual([10, 16, 20]);
    const regular = buildFrontendCheckSchedule({ ...manual, weekendRuleEnabled: false }, date, true);
    expect(regular.map(e => e.type)).toEqual(['class_morning_start', 'class_morning_end', 'evening_check']);
    expect(regular[0].triggerTime).toEqual(new Date(2026, 3, 26, 8, 30));
  });

  it('leaves weekdays and weekday holidays unchanged', () => {
    const date = new Date(2026, 3, 24);
    const manual = { wakeTime: '11:45', sleepTime: '19:30', weekendRuleEnabled: false };
    expect(routineDayMode(date, false, false)).toBe('regular');
    expect(buildReminderQueue(manual, date, false)[0]).toEqual({ type: 'wake', time: '11:45' });
    expect(buildReminderQueue(manual, date, true).map(entry => entry.time)).toEqual(['10:00', '16:00', '20:00']);
    expect(routineDayMode(new Date(2026, 3, 25), true, false)).toBe('regularWeekend');
  });

  it('keeps reminder schedule markers isolated across user scopes', async () => {
    vi.stubEnv('VITE_MULTI_ACCOUNT_ISOLATION_V2', 'true');

    const baseOptions = {
      manual: {},
      aiMode: 'van',
      countryCode: 'CN',
      getCopyFn: () => 'copy',
    };

    await scheduleRemindersForToday({ ...baseOptions, storageUserId: 'user-a' });
    await scheduleRemindersForToday({ ...baseOptions, storageUserId: 'user-b' });

    expect(localStorage.getItem('seeday:v2:user:user-a:local:reminder_scheduled_date')).toBe('2026-04-25');
    expect(localStorage.getItem('seeday:v2:user:user-b:local:reminder_scheduled_date')).toBe('2026-04-25');
    expect(localStorage.getItem('seeday:v2:user:user-a:local:reminder_today_count')).toBe('3');
    expect(localStorage.getItem('seeday:v2:user:user-b:local:reminder_today_count')).toBe('3');
    expect(localStorage.getItem('reminder_scheduled_date')).toBeNull();
    expect(localStorage.getItem('reminder_today_count')).toBeNull();
    expect(cancelAllNotifications).toHaveBeenCalledTimes(2);
    expect(scheduleBatchNotifications).toHaveBeenCalledTimes(2);
  });
});
