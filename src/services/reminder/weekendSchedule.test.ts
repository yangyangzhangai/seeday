// DOC-DEPS: docs/PROACTIVE_REMINDER_SPEC.md -> src/services/reminder/weekendSchedule.ts
import { expect, it } from 'vitest';
import i18n from '../../i18n';
import { getReminderCopy } from './reminderCopy';
import { buildWeekendReminderQueue, canShowWeekendReminder } from './weekendSchedule';

it.each([
  ['07:30', '23:00', ['10:00', '16:00', '20:00']],
  ['09:00', '00:00', ['10:00', '16:00', '20:00']],
  ['09:05', '01:30', ['10:05', '16:00', '20:00']],
  ['11:30', '20:00', ['12:30', '16:00']],
  ['08:30', '16:00', ['10:00']],
  ['15:00', '23:00', ['16:00', '20:00']],
  ['17:00', '02:00', ['20:00']],
  ['21:30', '06:00', []],
  ['23:30', '07:30', []],
  ['bad', '25:03', ['10:00', '16:00', '20:00']],
] as const)('uses local weekend hours for wake %s and sleep %s', (wakeTime, sleepTime, times) => {
  expect(buildWeekendReminderQueue({ wakeTime, sleepTime }).map(entry => entry.time)).toEqual(times);
});

it('keeps the afternoon action on a collision and blocks catch-up after bedtime', () => {
  const manual = { wakeTime: '15:00', sleepTime: '16:02' };
  expect(buildWeekendReminderQueue(manual)).toEqual([{ type: 'weekend_afternoon_check', time: '16:00' }]);
  expect(canShowWeekendReminder(new Date(2026, 11, 19, 16, 1), manual)).toBe(true);
  expect(canShowWeekendReminder(new Date(2026, 11, 19, 16, 2), manual)).toBe(false);
});

it.each(['zh', 'it', 'en'])('uses a time-neutral check-in after noon in %s', async language => {
  await i18n.changeLanguage(language);
  const at = (hour: number) => ({ scheduledFor: new Date(2026, 11, 19, hour).toISOString() });
  for (const mode of ['van', 'agnes', 'zep', 'momo'] as const) {
    const late = getReminderCopy(mode, 'weekend_morning_check', at(12));
    expect(late).not.toMatch(/上午|早上|morning|mattina|reminder_weekend_late/i);
    expect(late).not.toBe(getReminderCopy(mode, 'weekend_morning_check', at(10)));
  }
});
