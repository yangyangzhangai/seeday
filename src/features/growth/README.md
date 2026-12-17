# Growth Module

## Entry

- Page entry: `src/features/growth/GrowthPage.tsx`

## Public Interface

- Route: `/growth`
- Main user flows:
  - Bottle management: create habit/goal bottles, track star accumulation, mark achieved
  - Todo management: add/toggle/delete/start todos with priority, recurrence, bottle linking
  - Focus sessions: full-screen Pomodoro timer (countdown 1-60 min or count-up) triggered from todo cards
  - Daily goal popup: conditional daily prompt (once per day, first Growth page visit). Metadata updates carry the initiating account ID. Responses from earlier sessions are ignored.
  - Cross-feature integration: todo completion and focus sessions create activity cards in `/chat` timeline

## Component Hierarchy

```
GrowthPage
├── BottleList
│   ├── BottleCard (x N, horizontal scroll)
│   └── AddBottleModal
│   └── BottleDetailSheet
├── GrowthTodoSection
│   ├── GrowthTodoCard (x N, sorted/filtered list)
│   └── AddGrowthTodoModal
├── DailyGoalPopup (conditional overlay)
└── FocusMode (conditional full-screen overlay)
    └── FocusTimer
```

## Typography Semantics

- The Growth page title uses the shared page-title semantic; Habits & Goals and Recent Tasks use the shared section-title semantic.
- The Growth title and sync action render inside the shared frosted `src/components/layout/Header.tsx` shell without changing sync behavior.
- Bottle names and progress, todo copy, supporting labels, status feedback, modal copy, and native form controls use the shared caption, description, body, section-title, and form semantics according to their role.
- Compact todo rows and every visible text role inside the expanded todo editor use the shared `14px` body tier. The iOS-only native-control safeguard may still force the date/time input to `16px` on narrow WebKit viewports to prevent focus zoom.
- Both Link to Bottle fields use the shared `src/components/AppSelectMenu.tsx` custom listbox instead of a browser-native select. The expanded todo editor opts into the component's compact `14px` trigger, while the Add Task dialog keeps the default `16px` trigger; both retain `14px` options, `44px` option targets, selected-option reveal, and the original bottle-ID value flow.
- Focus timers, celebration copy, active-focus titles, and the Daily Goal prompt title keep their intentional display sizing; typography tokens do not normalize those functional emphasis states.

## Upstream Dependencies

- Stores:
  - `src/store/useGrowthStore.ts` (bottles, daily goal, star system)
  - `src/store/useTodoStore.ts` (todos, recurring generation, template management)
  - `src/store/useFocusStore.ts` (focus session state)
  - `src/store/useChatStore.ts` (sendMessage, endActivity for timeline integration)
  - `src/store/useAuthStore.ts` (user preferences, daily goal metadata)
- Helpers:
  - `src/lib/activityType.ts` (`normalizeTodoCategory`)
  - `src/lib/utils.ts` (`cn`)
- API: `src/api/supabase.ts` (auth.getUser, auth.updateUser for daily goal date sync)

## Key Business Logic

- **Bottle types**: habit (ongoing) / goal (completable with round tracking)
- **Bottle artwork**: habit bottles use `glass-bottle.png`; goal bottles use the distinct `bottle_goal.png` shell while sharing the existing star artwork and layout.
- **Bottle carousel**: the native horizontal scrollbar is hidden; a short translucent rounded indicator follows scroll progress and fades out after interaction.
- **Star system**: incremented on todo completion + focus session completion; displayed as scattered visuals in bottle
- **Bottle detail sheet**: tap bottle to open unified actions (create linked todo / irrigate / continue / delete)
- **Check-in stats**: bottle stores `checkinDates` (`YYYY-MM-DD`) and exposes `last7Days/currentStreak/bestStreak`
- **Todo recurrence**: once / daily / weekly (with day-of-week selection); templates generate instances
- **Todo card density**: collapsed cards keep a compact row while retaining the standard title and icon visuals. Completion/start/focus controls use 44px transparent touch targets without enlarging their visible artwork; the right action cluster is a no-expand guard zone, while the title and remaining card surface still toggle details. Urgent date states (`today / tomorrow / overdue`) now render as small inline title-side pills instead of a second line below the title, and pinned todos add a matching compact pin pill beside the title. The ambient shadow stays tight to all sides with a light gray-green tint, and expanded cards switch immediately to a fixed 22px radius so their visible corner curvature matches the compact card without a radius animation.
- **Todo card spacing**: adjacent todo cards use a fixed `10px` vertical gap.
- **Completion feedback**: completing a todo updates its checked state immediately but holds the current card order for `700ms` before completed-item sorting moves it, so the completion action remains visible.
- **Started-todo completion**: if a todo was previously started from Growth and already owns an active Chat timeline card, completing it from the todo list ends that original linked activity instead of generating a second completion-only card.
- **Focus timer**: circular SVG drag picker for duration; auto-completes countdown; awards star + creates activity card
- **Daily goal**: synced to Supabase user_metadata (`daily_goal`, `daily_goal_date`); popup evaluation is tracked in the persisted Growth store per user/day to avoid iOS foreground/session-storage re-prompts

## Downstream Impact

- Bottle and todo data consumed by `/report` for daily todo breakdown (habitCheckin, goalProgress, independentRecurring, oneTimeTasks)
- Focus sessions and todo completions create activity cards visible in `/chat` timeline
- Daily goal preference toggled from `/profile` (DailyGoalToggle)
- Growth store bottles data used in `/report` ReportDetailModal

## Related Docs

- `LLM.md`
- `docs/PROJECT_MAP.md`
- `docs/CURRENT_TASK.md`

## Shared Button Surface

- Growth controls with a visible rounded or circular shell opt into `.app-glass-button` or the shared inline base.
- Unframed text, image, and bare icon triggers are excluded; existing colors, radii, dimensions, priority states, and destructive variants remain authoritative.
- `growthTodoPriorityStyles.ts` is the shared selected-state palette for todo priority controls in both `AddGrowthTodoModal` and expanded `GrowthTodoCard` views.

Manual Save actions use the shared two-second SaveNotice after an accepted edit. Local-first edits can still be awaiting cloud sync. Automatic saves stay silent.
