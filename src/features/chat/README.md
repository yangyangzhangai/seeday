# Chat Module

2026-12-20 · 时间线仅渲染 EventCard 及其附属心情。第一条心情按活动写入，后续心情挂靠同日最近活动；活动转换要求存在前一同日活动。心情直接转换为活动，取消独立心情拆分/归回。历史心情按同日时间线恢复，首条无父活动时按零时长活动展示。星尘与记录 ID 保持关联。

2026-12-20 · 从活动或心情的珍藏表情打开的 `StardustCard` 只有在四行预览截断正文时才显示展开操作。切换珍藏时恢复默认预览。弹窗在安全区和键盘上方定位，长文内部滚动，关闭与展开收起操作使用 44px 触控高度。实时 `AIAnnotationBubble` 保持原有展示方式。

2026-12-20 · 键盘服务以 UIKit 报告的 WebView 高度和底部交叠量计算剩余遮挡。聊天输入聚焦时按帧合并键盘与可视视口变化，通过 SeedayKeyboard.restoreViewport 校正外层原生滚动偏移，保留时间线内部位置。

2026-12-19 · 聊天页只使用 MainLayout 的 BottomNav。输入框不再依赖横向变换或底栏折叠动画。键盘变化时仅校正外层页面偏移，保持时间线滚动位置。输入法组词期间回车不发送。

2026-12-18 · 日记图片首次上传和离线补传都使用与头像一致的 `cacheControl: 0`，保留私有引用、旧链接按账号读取和补传前后复核。

2026-12-18 · 聊天选图保留私有存储引用，选图、上传和补传均检查发起账号。补传完成后若对应图片已被替换或删除，不再回写。

2026-12-16 · Chat date loads only replace the currently selected day. Draft restoration requires the scoped key. Magic Pen keeps rejected inserts in the failed draft list. Deletions supersede pending writes. Crop, upload and deferred image retries recheck the active login. Public image access still needs separate server-side review.

2026-12-16. Chat image slots and both avatar controls use `useImagePicker` → `imagePickerActions` → `SeedayImagePicker` on iOS. Camera capture requires video permission. PHPicker and Files return only explicit selections without requesting broad photo-library access. Chat accepts up to two ordered images when a second slot is available. Avatars accept one. The original browser file input remains available on web.

## Entry

- Page entry: `src/features/chat/ChatPage.tsx`

## Public Interface

- Route: `/chat`
- Main user flows:
  - Auto-recognized record input: `sendAutoRecognizedInput()` returns one of `new_activity / mood_about_last_activity`; lexical mood evidence is resolved against same-day activities
  - English local evidence uses `compromise/two` grammar plus exact matches from the latest 50 activity messages; this history is local context, not a new persisted profile or classification kind
  - Magic Pen side flow: simple single-intent input may use the local fast path; mixed activity+mood evidence is checked before short-text handling and routes the whole unsliced input to `parseMagicPenInput(...)`; AI keeps `activity / mood / todo_add / activity_backfill`
  - Complex Magic Pen AI output passes a semantic quality gate before use. Empty, low-coverage, missing-time-anchor, or under-split output keeps the original input in the existing unparsed review area and then uses the local parser where it can safely recover drafts; the app does not switch to a second AI provider
  - Remote-failure recovery uses one conservative ZH/EN/IT semantic fallback: it segments clauses, reuses the shared activity/mood lexicons, requires action context for todo intent, and leaves wishes, negation, cross-day text, and conflicting evidence unparsed instead of guessing
  - Latest-message correction: message row supports quick reclassify between `activity` and `mood` through `reclassifyRecentInput(messageId, nextKind)`
  - Primary record input path uses local rule classification by default (no unconditional classifier API call)
- Mood quick record (`isMood` message path) remains as the message semantic output, not a separate chat-mode toggle
- New activity auto-mood detection infers its language from the entered text and begins cloud mood persistence only after the parent message has been persisted or queued, preventing multilingual misclassification and parent-row races.
- Chinese Magic Pen period-only drafts use the specification windows: morning `09:00-11:00`, noon `12:00-13:00`, afternoon `15:00-17:00`, and evening `20:00-21:00`.
- Activity cards support two independent cloud image slots (`imageUrl` / `imageUrl2`); when both are empty, the photo picker accepts up to two files in one selection and runs the existing crop/upload flow once per slot. Upload/retry paths must preserve the slot identity instead of synthesizing a fake second message id, and every replacement upload must get a fresh storage object path so delete-then-reupload cannot reuse a stale object. Stored references use `seeday://storage/seeday-images/…`. `useStoredImage` resolves owned references and legacy paths with an authenticated download. The AI bubble can open a record-specific report via `feedbackActions`.

## Typography Semantics

- The active date header, timeline empty state and time labels, event/mood card hierarchy, attached mood notes, timer/status text, input feedback, mood chips, and yesterday summary use the global page-title, body, description, and caption semantics.
- The Chat date controls render inside the shared frosted `src/components/layout/Header.tsx` shell; their existing calendar geometry and behavior remain feature-owned.
- Magic Pen preserves four nested tiers: `16px` section and editable draft titles, `14px` group labels and auto-written body text, `12px` supporting/status text, and `16px` time/date controls. Its edit, crop, and upgrade dialogs follow the same shared title/body/form tiers.
- Magic Pen todo dates use a compact app-styled trigger with a localized value and local Lucide icon. It opens the shared `AppCalendarPicker`, which reuses the global `.calendar-wrapper` foundation without inheriting Report-only future-date restrictions or Report/Diary markers; the existing local-date conversion and draft update path remain unchanged.
- Card geometry, mood serif treatment, images, calendar-circle geometry, colors, actions, classification, upload/sync, timers, draft validation/commit, and persistence remain feature-owned.

## Upstream Dependencies

- Stores:
  - `src/store/useChatStore.ts`
  - `src/store/useMoodStore.ts`
  - `src/store/useAnnotationStore.ts`
  - `src/store/useStardustStore.ts`
- Services:
  - `src/services/input/liveInputClassifier.ts`
  - `src/services/input/liveInputContext.ts`
  - `src/services/input/magicPenParser.ts`
  - `src/services/input/magicPenFallbackSemantics.ts`
  - `src/services/input/magicPenDraftBuilder.ts`
  - `src/features/chat/chatPageActions.ts` (message-row reclassify + mode-on send orchestration + pending guard)
- Chat action flow:
  - `src/store/chatActions.ts` (`classify -> dispatch -> post-effects` pipeline + latest-message reclassify timeline repair helpers)
  - `src/store/chatTimelineActions.ts` (timeline write actions: insert/update/delete/convert/mood-bind)
  - `src/store/magicPenActions.ts` (Magic Pen draft commit orchestration)
- API client: `src/api/client.ts`
- UI feedback components: `src/components/feedback/*`

## Downstream Impact

- `/chat` writes message/activity/mood data used by `/report` analytics
- Chat actions can trigger annotation and stardust generation paths
- Changes in message schema impact `useReportStore` and DB mappers

## Related Docs

- `LLM.md`
- `docs/ACTIVITY_MOOD_AUTO_RECOGNITION.md`
- `docs/ACTIVITY_MOOD_CLASSIFICATION_CURRENT_STATE.md`
- `docs/MAGIC_PEN_CAPTURE_SPEC.md`
- `docs/PROJECT_MAP.md`
- `FEATURE_STATUS.md`
- `docs/ARCHITECTURE.md`
- `docs/CURRENT_TASK.md`

## Test Coverage Anchor

- Chat row correction wiring regression: `src/features/chat/chatPageActions.test.ts`
- Magic Pen parser regression: `src/services/input/magicPenParser.test.ts`
- Magic Pen remote-failure regression: `src/services/input/magicPenParser.remoteFallback.test.ts`
- Magic Pen ZH/EN/IT local-fallback regression: `src/services/input/magicPenParserLocalFallback.test.ts`
- Magic Pen commit orchestration regression: `src/store/magicPenActions.test.ts`
- Reminder timer regression: `src/services/reminder/reminderActivityActions.test.ts`, `src/services/notifications/localNotificationService.test.ts`, `src/services/timing/timingSessionService.test.ts`, and `src/store/chatDayBoundary.test.ts`

## Reminder Activity Timing

- Routine-notification confirmation is idempotent per reminder type and local calendar day before asynchronous work begins.
- Reminder-created activity records preserve the timing session explicitly started by the reminder; ordinary Chat input still ends the current timing session.
- Persisted or cloud-loaded duplicate active activity cards are reconciled on cold start by keeping the newest card active and closing older cards at the newest start time.

## Shared Button Surface

- Rounded or circular button shells in the chat page, sheets, and modals opt into `.app-glass-button` or the shared inline base.
- Unframed date labels, clickable images, text actions, and bare icon triggers are intentionally excluded; feature styles remain authoritative for color, radius, dimensions, and states.

## Latest Timeline Interaction Updates (2026-03-19)

- EventCard top-right action area is unified under card-active state:
  - camera upload trigger moved from in-card slot icon to action area
  - event-to-mood conversion button added next to delete
  - delete remains in the same action cluster
- Attached mood-row conversion buttons follow the same card-active visibility rule as the camera action: tap the event card to show them and tap outside to dismiss them.
- ImageUploader now supports external trigger mode:
  - `hideUploadButton` to hide in-slot camera icon
  - `openSignal` to programmatically open file picker from card action area
- Reclassify visibility policy is now strict latest-record-only:
  - Timeline computes `latestRecordMessageId` from all `record + text` messages
  - EventCard activity-to-mood requires the latest record and a previous activity on the same day; attached notes convert directly into activities.
- Store-level hard guard added for mood-to-event conversion:
  - `convertMoodToEvent(moodMsgId)` removes the parent note and only starts timing when the note is the latest record today.
- Timeline disappearance fix after event->mood conversion:
  - Activity-to-mood saves `detached: false` and adds the original message to the parent activity notes.
- Timeline rendering context note (2026-04-08):
  - `TimelineView.tsx` remains the single presentation entry for event/mood cards and is the UI side integration point for annotation-side context enrichment.

## Store Refactor Update (2026-03-21)

`src/store/useChatStore.ts` is decomposed into focused action modules to stay under the max-lines gate (1000 lines):

- `src/store/useChatStore.types.ts`: All shared types (`ChatState`, `Message`, `MoodDescription`, `YesterdaySummary`) and the `ChatState` interface.
- `src/store/chatStoreLegacy.ts`: Legacy `activity_type` backfill helper (`queueBackfillLegacyActivityTypes`).
- Legacy `activity_type='chat'` rows are filtered at runtime fetch boundaries and are no longer exposed as a first-class UI path.
- `src/store/chatActions.ts`: Auto-recognition pipeline (`classify -> dispatch -> post-effects`) and reclassify timeline-repair helpers (`buildRecentReclassifyResult`, `applyReclassifyMoodSideEffects`, `persistReclassifiedMessages`).
- `src/store/chatTimelineActions.ts` (new — 2026-03-21): Timeline write actions extracted via `createChatTimelineActions(set, get)` factory: `insertActivity`, `updateActivity`, `deleteActivity`, `updateMessageDuration`, `updateMessageImage`, `convertMoodToEvent`.
- `src/store/chatStoreRuntime.ts`: Small runtime-only helpers for day-rollover refresh, legacy-row filtering, and manual-end timer bookkeeping so `useChatStore` stays under the hard max-lines gate.
- `src/store/useChatStore.ts`: State entry + persist config + orchestration layer. Uses `...createChatTimelineActions(set, get)` to compose timeline actions. Does not contain business logic directly.
- `src/store/chatHelpers.ts`: Date helpers and DB row mappers (`getLocalDateString`, `mapDbRowToMessage`).

Deletion consistency:

- `deleteActivity()` removes the message from the active timeline and all date-cache buckets, clears its mood metadata and queued `mood.upsert` writes, then deletes the cloud mood row before the cloud message row.
- Attached moods remain normal `messages` rows with `is_mood=true`; historical detached rows remain readable for compatibility.

`src/store/useChatStore.ts` line count: 830 → 721 (as of 2026-03-24).

## Local-First Update (2026-04-21)

- `dateCache` is now `Record<string, Message[]>` (persisted directly), no `Map`/dual-cache path.
- Date switch path is local-first: `fetchMessagesByDate()` renders cached day instantly, then runs `_refreshDateSilently(dateStr)` in background.
- Realtime message sync updates `dateCache` for all dates, but only mutates visible `messages` when event date matches `activeViewDateStr`.

Manual Save actions use the shared two-second SaveNotice after an accepted edit. Local-first edits can still be awaiting cloud sync. Automatic saves stay silent.
