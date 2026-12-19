// DOC-DEPS: docs/PROACTIVE_REMINDER_SPEC.md -> src/services/reminder/reminderTypes.ts
import { isWeekend } from 'date-fns';
import { DEFAULT_SLEEP_TIME, DEFAULT_WAKE_TIME } from '../../lib/time';
import type { UserProfileManualV2 } from '../../types/userProfile';
import type { ScheduledReminder } from './reminderTypes';

type SleepSchedule = Pick<UserProfileManualV2, 'wakeTime' | 'sleepTime'>;

export function usesQuietWeekend(date: Date, enabled = true) {
  return enabled && isWeekend(date);
}

function minutes(time: string | undefined, fallback: string) {
  const valid = time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : fallback;
  const [hour, minute] = valid.split(':').map(Number);
  return hour * 60 + minute;
}

function awakeWindow({ wakeTime, sleepTime }: SleepSchedule) {
  const wake = minutes(wakeTime, DEFAULT_WAKE_TIME);
  const sleep = minutes(sleepTime, DEFAULT_SLEEP_TIME);
  // Local wall-clock intervals include wake-up and exclude bedtime.
  const isAwake = (at: number) => wake > sleep
    ? at >= wake || at < sleep
    : at >= wake && (wake === sleep || at < sleep);
  return { wake, isAwake };
}

export function canShowWeekendReminder(now: Date, manual: UserProfileManualV2) {
  if (!isWeekend(now)) return true;
  return manual.weekendRuleEnabled !== false && awakeWindow(manual).isAwake(now.getHours() * 60 + now.getMinutes());
}

export function buildWeekendReminderQueue(manual: SleepSchedule): ScheduledReminder[] {
  const { wake, isAwake } = awakeWindow(manual);
  const first = Math.max(10 * 60, wake + 60);
  const queue: ScheduledReminder[] = [];
  // Once the first check-in reaches the afternoon slot, keep only the later slots.
  if (first < 16 * 60 && isAwake(first)) {
    const time = `${Math.floor(first / 60)}:${String(first % 60).padStart(2, '0')}`;
    queue.push({ type: 'weekend_morning_check', time });
  }
  if (isAwake(16 * 60)) queue.push({ type: 'weekend_afternoon_check', time: '16:00' });
  if (isAwake(20 * 60)) queue.push({ type: 'weekend_evening_check', time: '20:00' });
  return queue;
}
