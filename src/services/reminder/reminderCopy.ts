// DOC-DEPS: LLM.md -> docs/PROACTIVE_REMINDER_SPEC.md -> src/services/reminder/reminderTypes.ts
import i18next from 'i18next';
import type { AiCompanionMode } from '../../lib/aiCompanion';
import type { ReminderType } from './reminderTypes';

// 4 人格 × 所有提醒类型的固定文案（不调 AI 接口）
export const REMINDER_COPY: Record<AiCompanionMode, Record<ReminderType, string>> = {
  van: {
    work_start: '{name}，你今天开始上班了吗？',
    lunch_start: '{name}，上午辛苦啦，吃饭了吗？',
    lunch_end: '{name}，午休结束，回去了吗？',
    work_end: '{name}，辛苦啦，下班了吗？',
    class_morning_start: '{name}，上午的课要开始了吗？',
    class_morning_end: '{name}，上午的课结束了吗？',
    class_afternoon_start: '{name}，下午的课开始了吗？',
    class_afternoon_end: '{name}，下午的课结束了吗？',
    class_evening_start: '{name}，要去上晚自习了吗？',
    class_evening_end: '{name}，晚自习结束了吗？',
    wake: '{name}，早安，起床啦？',
    sleep: '{name}，准备睡觉了吗？',
    meal_lunch: '{name}，要去吃午饭了吗？',
    meal_dinner: '{name}，晚饭时间到啦',
    evening_check: '今天过得怎么样？看看日报或生成植物吧',
    weekend_morning_check: '周末上午好！在做什么呀？',
    weekend_afternoon_check: '下午好，今天玩得开心吗？',
    weekend_evening_check: '周末的晚上好！要看看今日日报吗？',
    idle_nudge: '好久不见～今天有什么想聊的吗？',
    session_check: '你上次记录{activity}是 3 小时前，还在继续吗？',
  },
  agnes: {
    work_start: '{name}，又是开工的时间，做好准备了吗？',
    lunch_start: '{name}，午餐时间到，好好吃饭。',
    lunch_end: '{name}，午休结束，继续加油。',
    work_end: '{name}，工作结束了，该收尾啦。',
    class_morning_start: '{name}，上午的课即将开始，准备好了吗？',
    class_morning_end: '{name}，上午的课结束了吗？',
    class_afternoon_start: '{name}，下午的课开始了，专注起来。',
    class_afternoon_end: '{name}，下午的课结束了吗？',
    class_evening_start: '{name}，晚自习时间到了。',
    class_evening_end: '{name}，晚自习结束了吗？',
    wake: '{name}，新的一天开始了，起床吧。',
    sleep: '{name}，今天到这里，去休息吧。',
    meal_lunch: '{name}，该去吃午饭了。',
    meal_dinner: '{name}，晚饭时间，好好吃。',
    evening_check: '今天的记录需要你来整理。',
    weekend_morning_check: '周末了，上午有什么好计划？',
    weekend_afternoon_check: '周末下午，有没有好好放松？',
    weekend_evening_check: '周末结束了，回顾一下今天吧。',
    idle_nudge: '你已经有一段时间没有记录了，要来看看吗？',
    session_check: '{activity}的进展怎么样了？3 小时没更新啦。',
  },
  zep: {
    work_start: '{name}，上班时间到，是时候开干啦。',
    lunch_start: '{name}，午饭了，别再死磕了。',
    lunch_end: '{name}，行吧，继续搬砖。',
    work_end: '{name}，下班！今天就到这儿。',
    class_morning_start: '{name}，上课了，专心点。',
    class_morning_end: '{name}，上午课结束了吗？',
    class_afternoon_start: '{name}，下午课开始了。',
    class_afternoon_end: '{name}，下午课结束了吗？',
    class_evening_start: '{name}，晚自习开始了。',
    class_evening_end: '{name}，晚自习结束了吗？',
    wake: '{name}，起床了，别赖床。',
    sleep: '{name}，睡觉去吧，别熬夜。',
    meal_lunch: '{name}，去吃午饭吧。',
    meal_dinner: '{name}，该吃晚饭了。',
    evening_check: '一天结束啦，看看今天做了啥。',
    weekend_morning_check: '周末了，上午干嘛呢？',
    weekend_afternoon_check: '下午好，周末怎么过的？',
    weekend_evening_check: '周末过得咋样，看看日报不？',
    idle_nudge: '嘿，还活着吗？来说说话。',
    session_check: '嘿，{activity}还在搞吗？3 小时没动静了。',
  },
  momo: {
    work_start: '{name}，上班啦～不急，慢慢进入状态～',
    lunch_start: '{name}，吃饭啦～今天想吃什么～',
    lunch_end: '{name}，回去工作啦～慢慢来～',
    work_end: '{name}，下班啦～今天也辛苦啦～',
    class_morning_start: '{name}，要上课啦～带上小本本～',
    class_morning_end: '{name}，上午课结束了吗～',
    class_afternoon_start: '{name}，下午课开始啦～',
    class_afternoon_end: '{name}，下午课结束了吗～',
    class_evening_start: '{name}，晚自习开始啦～',
    class_evening_end: '{name}，晚自习结束了吗～',
    wake: '{name}，早安～慢慢睁眼睛～',
    sleep: '{name}，困了吧～盖好被子再睡～',
    meal_lunch: '{name}，午饭时间啦～',
    meal_dinner: '{name}，晚饭时间到啦～',
    evening_check: '今天也结束啦～来种颗小植物吧～',
    weekend_morning_check: '周末早上好～悠闲地做什么呢～',
    weekend_afternoon_check: '下午好～今天开心吗～',
    weekend_evening_check: '周末晚上好～来种颗小植物吧～',
    idle_nudge: '好久没见到你啦～有想和我说的吗～',
    session_check: '上次记录{activity}已经过了 3 小时，还在吗～',
  },
};

type ReminderCopyLang = 'zh' | 'en' | 'it';

const LOCALIZED_REMINDER_COPY: Record<Exclude<ReminderCopyLang, 'zh'>, Record<ReminderType, string>> = {
  en: {
    work_start: '{name}, Starting work now?',
    lunch_start: '{name}, Time for lunch?',
    lunch_end: '{name}, Heading back after lunch?',
    work_end: '{name}, Wrapping up work?',
    class_morning_start: '{name}, Is your morning class starting?',
    class_morning_end: '{name}, Is your morning class over?',
    class_afternoon_start: '{name}, Is your afternoon class starting?',
    class_afternoon_end: '{name}, Is your afternoon class over?',
    class_evening_start: '{name}, Starting evening study?',
    class_evening_end: '{name}, Done with evening study?',
    wake: '{name}, Good morning. Are you up?',
    sleep: '{name}, Ready to sleep?',
    meal_lunch: '{name}, Going for lunch?',
    meal_dinner: '{name}, Dinner time.',
    evening_check: 'How was today? View your diary or grow a plant.',
    weekend_morning_check: 'Good weekend morning. What are you doing?',
    weekend_afternoon_check: 'Good afternoon. Having a nice weekend?',
    weekend_evening_check: "Weekend evening check-in. Want to view today's diary?",
    idle_nudge: 'Long time no see. Anything you want to tell me today?',
    session_check: 'You logged {activity} 3 hours ago. Still doing it?',
  },
  it: {
    work_start: '{name}, Inizi a lavorare adesso?',
    lunch_start: '{name}, È ora di pranzo?',
    lunch_end: '{name}, Torni dopo pranzo?',
    work_end: '{name}, Stai chiudendo il lavoro?',
    class_morning_start: '{name}, Sta iniziando la lezione del mattino?',
    class_morning_end: '{name}, È finita la lezione del mattino?',
    class_afternoon_start: '{name}, Sta iniziando la lezione del pomeriggio?',
    class_afternoon_end: '{name}, È finita la lezione del pomeriggio?',
    class_evening_start: '{name}, Inizi lo studio serale?',
    class_evening_end: '{name}, Hai finito lo studio serale?',
    wake: '{name}, Buongiorno. Ti sei svegliato?',
    sleep: '{name}, Pronto per dormire?',
    meal_lunch: '{name}, Vai a pranzo?',
    meal_dinner: '{name}, È ora di cena.',
    evening_check: "Com'è andata oggi? Guarda il diario o fai crescere una pianta.",
    weekend_morning_check: 'Buon weekend. Cosa stai facendo?',
    weekend_afternoon_check: 'Buon pomeriggio. Ti stai godendo il weekend?',
    weekend_evening_check: 'Check-in della sera del weekend. Vuoi vedere il diario di oggi?',
    idle_nudge: "Non ci vediamo da un po'. Vuoi raccontarmi qualcosa oggi?",
    session_check: 'Hai registrato {activity} 3 ore fa. Stai ancora continuando?',
  },
};

type ReminderActionHint = {
  activityKey: string;
  mode: 'start' | 'end';
  eat?: true;
};

const REMINDER_ACTION_HINTS: Partial<Record<ReminderType, ReminderActionHint>> = {
  work_start: { activityKey: 'reminder_hint_noun_work', mode: 'start' },
  lunch_start: { activityKey: 'reminder_hint_noun_lunch', mode: 'start', eat: true },
  meal_lunch: { activityKey: 'reminder_hint_noun_lunch', mode: 'start', eat: true },
  lunch_end: { activityKey: 'reminder_hint_noun_work', mode: 'start' },
  work_end: { activityKey: 'reminder_hint_noun_work', mode: 'end' },
  class_morning_start: { activityKey: 'reminder_hint_noun_study', mode: 'start' },
  class_afternoon_start: { activityKey: 'reminder_hint_noun_study', mode: 'start' },
  class_evening_start: { activityKey: 'reminder_hint_noun_study', mode: 'start' },
  class_morning_end: { activityKey: 'reminder_hint_noun_study', mode: 'end' },
  class_afternoon_end: { activityKey: 'reminder_hint_noun_study', mode: 'end' },
  class_evening_end: { activityKey: 'reminder_hint_noun_study', mode: 'end' },
  meal_dinner: { activityKey: 'reminder_hint_noun_dinner', mode: 'start', eat: true },
  sleep: { activityKey: 'reminder_hint_noun_rest', mode: 'end' },
};

function getReminderCopyLang(): ReminderCopyLang {
  const lang = (i18next.language || 'zh').toLowerCase();
  if (lang.startsWith('en')) return 'en';
  if (lang.startsWith('it')) return 'it';
  return 'zh';
}

function buildReminderActionHintCopy(
  type: ReminderType,
  vars: { name?: string },
): string | null {
  const hint = REMINDER_ACTION_HINTS[type];
  if (!hint) return null;
  const lang = getReminderCopyLang();
  const sep = lang === 'zh' ? '，' : ', ';
  const prefix = vars.name ? `${vars.name}${sep}` : '';
  const activity = i18next.t(hint.activityKey);
  if (hint.mode === 'start') {
    const key = hint.eat ? 'reminder_hint_eat_start' : 'reminder_hint_start';
    return prefix + i18next.t(key, { activity });
  }
  return prefix + i18next.t('reminder_hint_end', { activity });
}

/**
 * 根据人格和提醒类型获取文案，替换 {name} 和 {activity} 占位符
 * - 无昵称时去掉 "{name}，" 前缀
 */
export function getReminderCopy(
  mode: AiCompanionMode,
  type: ReminderType,
  vars: { name?: string; activity?: string; scheduledFor?: string } = {},
): string {
  if (type === 'weekend_morning_check' && vars.scheduledFor && new Date(vars.scheduledFor).getHours() >= 12) {
    return i18next.t(`reminder_weekend_late_${mode}`);
  }
  const actionHintCopy = buildReminderActionHintCopy(type, vars);
  if (actionHintCopy) return actionHintCopy;

  const lang = getReminderCopyLang();
  const template = lang === 'zh'
    ? REMINDER_COPY[mode]?.[type] ?? REMINDER_COPY.van[type]
    : LOCALIZED_REMINDER_COPY[lang][type];
  return template
    .replace('{name}', vars.name ?? '')
    .replace('{activity}', vars.activity ?? '')
    .replace(/^[，,]\s*/, '');
}
