// DOC-DEPS: src/features/profile/README.md -> src/store/README.md -> docs/PROACTIVE_REMINDER_SPEC.md
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, CalendarDays, type LucideIcon } from 'lucide-react';
import { APP_PROFILE_JELLY_TOGGLE_ON_STYLE } from '../../../lib/modalTheme';
import { freeDayReminderTimes } from '../../../store/routineReminderActions';
import { useNotificationPermissionStore } from '../../../store/useNotificationPermissionStore';

interface Props {
  wakeTime: string;
  sleepTime: string;
  enabled: boolean;
  weekendRuleEnabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  onWeekendChange: (enabled: boolean) => void;
}

interface RowProps {
  title: string;
  description?: string;
  icon: LucideIcon;
  active: boolean;
  disabled?: boolean;
  onChange: (enabled: boolean) => void;
}

function ReminderRow({ title, description, icon: Icon, active, disabled, onChange }: RowProps) {
  const id = useId();
  return (
    <div className={disabled ? 'opacity-50' : undefined}>
      <div className="flex min-h-7 items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon size={14} className="shrink-0 text-[#8fae91]" aria-hidden />
          <span className="app-caption font-black text-black">{title}</span>
        </div>
        <button type="button" role="switch" aria-checked={active} aria-label={title}
          aria-describedby={description ? id : undefined} disabled={disabled} onClick={() => onChange(!active)}
          className="app-hit-target-44 relative h-5 w-9 shrink-0 rounded-full border border-transparent transition-colors"
          style={active ? APP_PROFILE_JELLY_TOGGLE_ON_STYLE : { background: '#cbd5e1' }}>
          <span className={`absolute left-0 top-1/2 -mt-2 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${active ? 'translate-x-4' : 'translate-x-0.5'}`} />
        </button>
      </div>
      {description && (
        <p id={id} className="app-description mt-1 pl-[22px] leading-relaxed text-[#617767]">
          {description}
        </p>
      )}
    </div>
  );
}

export function RoutineReminderSettings({ wakeTime, sleepTime, enabled, weekendRuleEnabled, onEnabledChange, onWeekendChange }: Props) {
  const { t, i18n } = useTranslation();
  const times = freeDayReminderTimes(i18n.language, wakeTime, sleepTime);
  const { status, opening, failed, enable } = useNotificationPermissionStore();
  return (
    <section className="relative border-t border-black/5 pt-3">
      <ReminderRow icon={Bell} title={t('profile_routine_reminder_title')}
        active={enabled} onChange={onEnabledChange} />
      {status !== null && status !== 'granted' && (
        <button type="button" className="app-caption ml-[22px] min-h-11 text-blue-500 underline"
          disabled={opening} onClick={() => void enable()}>
          {t(failed ? 'retry' : 'profile_user_profile_reminder_grant_permission')}
        </button>
      )}
      <div className="mt-4">
        <ReminderRow icon={CalendarDays} title={t('profile_routine_weekend_rule')}
          active={weekendRuleEnabled} disabled={!enabled} onChange={onWeekendChange}
          description={times ? t('profile_routine_weekend_rule_hint', { times }) : t('profile_routine_weekend_quiet')} />
      </div>
    </section>
  );
}
