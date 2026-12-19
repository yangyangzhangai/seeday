// DOC-DEPS: src/store/README.md -> src/store/routineReminderActions.ts
import { useEffect, useState } from 'react';
import { isSameDay } from 'date-fns';
import { observeRoutineDay, reminderCountryCode } from '../store/routineReminderActions';
import { useAuthStore } from '../store/useAuthStore';

interface RoutineDay {
  userId: string;
  country: string;
  date: Date;
  free: boolean;
}

export function useRoutineDay(enabled: boolean) {
  const userId = useAuthStore(state => state.user?.id);
  const country = useAuthStore(state => reminderCountryCode(state.user?.user_metadata?.country_code));
  const [day, setDay] = useState<RoutineDay | null>(null);
  useEffect(() => {
    if (!enabled || !userId) {
      setDay(null);
      return;
    }
    return observeRoutineDay(userId, country, (free, date) => {
      setDay(prev => prev?.userId === userId && prev.country === country
        && prev.free === free && isSameDay(prev.date, date)
        ? prev : { userId, country, free, date });
    });
  }, [enabled, userId, country]);
  return enabled && day && day.userId === userId && day.country === country ? day : null;
}
