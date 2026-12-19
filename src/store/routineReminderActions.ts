// DOC-DEPS: src/store/README.md -> docs/PROACTIVE_REMINDER_SPEC.md -> src/services/reminder/reminderScheduler.ts
import { getIsFreeDay } from '../services/reminder/reminderScheduler';
import { buildWeekendReminderQueue } from '../services/reminder/weekendSchedule';

export function freeDayReminderTimes(language: string, wakeTime?: string, sleepTime?: string) {
  const times = buildWeekendReminderQueue({ wakeTime, sleepTime }).map(entry => entry.time);
  const style = language.startsWith('zh') ? 'narrow' : 'long';
  return new Intl.ListFormat(language, { style }).format(times);
}

export function reminderCountryCode(value: unknown): string {
  return typeof value === 'string' && /^[A-Za-z]{2}$/.test(value.trim())
    ? value.trim().toUpperCase()
    : 'CN';
}

// Read the same scoped day classification as the scheduler, without scheduling notifications.
export function observeRoutineDay(userId: string, country: unknown, update: (free: boolean, date: Date) => void) {
  let timer: number;
  let revision = 0;
  const refresh = () => {
    const request = ++revision;
    window.clearTimeout(timer);
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    timer = window.setTimeout(refresh, midnight.getTime() - now.getTime());
    void getIsFreeDay(now, reminderCountryCode(country), userId)
      .then(free => { if (request === revision) update(free, now); })
      .catch(() => {
        if (request === revision) update(now.getDay() === 0 || now.getDay() === 6, now);
      });
  };
  const resume = () => { if (!document.hidden) refresh(); };
  refresh();
  document.addEventListener('visibilitychange', resume);
  return () => {
    revision++;
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', resume);
  };
}
