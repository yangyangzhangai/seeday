// DOC-DEPS: src/store/README.md -> src/features/profile/README.md
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getIsFreeDay } from '../services/reminder/reminderScheduler';
import { mergeUserProfile, parseUserProfileV2 } from './authProfileHelpers';
import { freeDayReminderTimes, observeRoutineDay, reminderCountryCode } from './routineReminderActions';

vi.mock('../services/reminder/reminderScheduler', async importOriginal => ({
  ...await importOriginal<typeof import('../services/reminder/reminderScheduler')>(),
  getIsFreeDay: vi.fn(),
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 18, 23, 59, 59));
  vi.stubGlobal('window', { setTimeout, clearTimeout });
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.resetAllMocks();
});

it('uses the account and local calendar day, including midnight', async () => {
  vi.mocked(getIsFreeDay).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const update = vi.fn();
  const stop = observeRoutineDay('owner', ' it ', update);
  await vi.advanceTimersByTimeAsync(1000);
  expect(getIsFreeDay).toHaveBeenLastCalledWith(new Date(2026, 11, 19), 'IT', 'owner');
  expect(update.mock.calls).toEqual([
    [false, new Date(2026, 11, 18, 23, 59, 59)],
    [true, new Date(2026, 11, 19)],
  ]);
  expect(reminderCountryCode(null)).toBe('CN');
  stop();
  expect(vi.getTimerCount()).toBe(0);
});

it('ignores stale responses after a resume or an account change', async () => {
  let resolve!: (free: boolean) => void;
  vi.mocked(getIsFreeDay).mockReturnValueOnce(new Promise(done => { resolve = done; }))
    .mockResolvedValue(true);
  const update = vi.fn();
  const stop = observeRoutineDay('owner', 'CN', update);
  document.dispatchEvent(new Event('visibilitychange'));
  resolve(false);
  await Promise.resolve();
  document.dispatchEvent(new Event('visibilitychange'));
  stop();
  document.dispatchEvent(new Event('visibilitychange'));
  await Promise.resolve();
  expect(getIsFreeDay).toHaveBeenCalledTimes(3);
  expect(update.mock.calls).toEqual([[true, expect.any(Date)]]);
});

it('formats Chinese weekend times as a compact list', () => {
  expect(freeDayReminderTimes('zh')).toBe('10:00、16:00、20:00');
  expect(freeDayReminderTimes('zh', '11:30', '19:45')).toBe('12:30、16:00');
  expect(freeDayReminderTimes('zh', '21:00', '06:00')).toBe('');
});

it.each(['zh', 'en', 'it'])('separates the actual day-off times in %s', language => {
  expect(freeDayReminderTimes(language)).toMatch(/10:00\D+16:00\D+20:00/);
});

it('preserves an explicit false through a profile round trip and unrelated edits', () => {
  const saved = mergeUserProfile(null, { manual: { weekendRuleEnabled: false, reminderEnabled: true } });
  const restored = parseUserProfileV2(JSON.parse(JSON.stringify(saved)));
  const edited = mergeUserProfile(restored, { manual: { wakeTime: '07:30' } });
  expect(edited.manual).toMatchObject({ weekendRuleEnabled: false, reminderEnabled: true });
  expect(parseUserProfileV2({ manual: { weekendRuleEnabled: 'false' } })?.manual.weekendRuleEnabled)
    .toBeUndefined();
});
