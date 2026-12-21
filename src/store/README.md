# Store Layer Guide

## 批注与任务建议触发规则（2026-12-20 代码核对）

- `annotationHelpers.ts` 的基础概率为 low 30%、medium 60%、high 90%。普通账号设置页仅可选 low，默认也是 low。活动名超过 10 字或含问号/感叹号、指定强烈心情等条件可增加 15 个百分点，最终最高 100%。完成活动另有深度工作、深夜和连续完成的加成。实际触发还需通过冷却和日限额。
- 全局批注冷却从上次成功生成批注起计 5 秒，同类型事件从上一次同类型记录起计 5 秒。两者计时起点不同。普通账号 low/medium/high 每日批注上限分别为 5/5/8，普通账号设置页仅可选 low。Plus 每日上限为 99。关闭 AI 时不触发。明确请求建议可绕过普通批注概率与冷却门控。
- `useAnnotationStore.ts` 的普通任务建议每天最多 4 条，每个时段最多 2 条。时段按本地时间为 06:00–13:00、13:00–19:00、其余时间。上一条为建议时不能连续生成建议。最近 7 天反馈不足 5 条时最小间隔为 60 分钟，接受率大于 70% 时为 30 分钟，小于 30% 时为 120 分钟，其余为 60 分钟。明确请求和恢复提醒绕过上述建议门控，但恢复提醒仍依赖进入批注生成流程。
- 恢复提醒按活动瓶关联待办检查前三个完整自然日无完成记录。首次提醒在历史完成时间中位数前后两小时内，无历史时为 10:00–14:00。同一瓶每天最多两次，第二次至少间隔 4 小时。见 `src/lib/recoverySuggestion.ts`。
- 当前概率和冷却是代码常量。前端 `VITE_` 环境变量在构建时注入，需要重新部署才能生效。若需运行时调整，可由现有服务端接口读取环境变量并向客户端提供公开配置，客户端需接入该配置；当前尚未实现此配置入口。

2026-12-19 · 账号资料 `manual.weekendRuleEnabled` 仅接受布尔值，未设置时启用周末少打扰。设置页通过 `freeDayReminderTimes` 按编辑中的作息格式化周末队列，使用本地时间，预览不会写入账号。作息快照按账号保存，云端字段优先。`routineReminderActions.ts` 和 `useRoutineDay` 为前台提醒提供当地日期及休息日判断，跨日和回到前台时更新，清理后丢弃旧请求。

2026-12-19 · `useNotificationPermissionStore` 仅在内存保存系统通知权限。refresh 只接受最近一次查询结果，enable 防止重复打开设置。设备权限与账号作息开关分开，沿用 useReminderSystem 原有的前台检查，恢复权限不再额外触发重排。

2026-12-18 · 图片补传沿用账号和图片位置校验，上传缓存有效期与首次上传一致，均为 0。

2026-12-18 · `paymentActions.ts` 统一导出当前支付适配器，`membershipActions.ts` 从服务端刷新会员。账号资料写入和授权决定按用户串行提交，只有显式授权或拒绝、撤回重试能写入授权字段。图片补传会复核会话、账号及图片位置，只保存私有对象引用。

2026-12-17 · monitorMembership 在登录、回前台、前台每五分钟和交易更新时刷新可信会员状态，每 30 秒检查本地到期。见 [B-10](../../docs/MEMBERSHIP_SPEC.md)。
2026-12-16 · A-22–A-34. Reset all twelve domain stores without persisting empty defaults before hydrating the next scope. Sign-out preserves the owner's offline work. Confirmed deletion clears scoped storage. `captureStorageGuard` checks both the original account and the login revision before delayed callbacks can write. Unknown legacy records stay outside user scopes. New outbox entries carry an owner. A `chat.delete` entry supersedes pending message, image and mood work, waits for in-flight message writes and stays queued on failure. See `messageWrites.ts`, `chatDateActions.ts` and `accountIsolation.integration.test.ts`.

2026-12-16. `consentLoadedFor` identifies the account whose consent has been read or explicitly saved. Auth startup uses one account-state load, checks the active storage scope, and keeps pending refusals ahead of stale cloud grants. Failed reads cannot create a default row. `passwordRecoveryActions` uses an isolated recovery session. `imagePickerActions` serializes image picking and discards results after an account switch.

2026-12-04: Outbox flushes are serialized per account and storage-scope revision. A scope change supersedes earlier flushes, including work awaiting an orphan-mood check or metadata serialization. Scope-aware metadata writes verify their expected account immediately before submission.

2026-12-03: Pending annotation reads, writes and retries are scoped to the originating account epoch, including A-to-B-to-A switches.

`src/store/*` 是 Zustand 状态层，负责页面状态、数据同步编排、以及本地持久化策略。

## 当前 store 列表

| Store | Responsibility | Persist |
| --- | --- | --- |
| `useAuthStore.ts` | 登录/注册/会话初始化 | No |
| `useChatStore.ts` | 消息流、记录模式、活动编辑 | Yes |
| `useTodoStore.ts` | Growth 页内的 Todo CRUD、计时、分类、消息联动 | Yes |
| `useGrowthStore.ts` | 成长瓶（Bottle）、每日目标与弹窗状态 | Yes |
| `useFocusStore.ts` | Focus session、活动关联、时长持久化 | Yes |
| `useReportStore.ts` | 报告生成、报告列表、AI 日记 | Yes |
| `usePlantStore.ts` | 植物根系片段、当日植物、方向配置与历史读取 | Yes |
| `useMoodStore.ts` | 心情映射、自定义标签（含裁剪） | Yes |
| `useAnnotationStore.ts` | AI 批注触发与展示 | Yes |
| `useStardustStore.ts` | 星尘生成与同步 | Yes |
| `useReminderStore.ts` | 主动提醒当日确认态、前台弹窗与快捷记录上下文 | Yes |

## 组织约定

1. `useXxxStore.ts`: state 与 action 的主入口。
2. `xxxActions.ts`: 多步骤副作用逻辑（例如 API 调用 + 写库 + 状态回写）。
3. `xxxHelpers.ts`: 可复用纯函数，避免在 store 内堆叠长函数。
4. `useXxxStore.types.ts`: 当 store 入口过长时，抽离类型与接口定义。
5. `xxxLegacy.ts`: 历史数据兼容/回填逻辑，避免污染主 store 可读性。
6. `authStoreRuntimeHelpers.ts` / `authStoreAccountActions.ts`: `useAuthStore` 的运行时编排与账号动作拆分文件（用于控制入口文件体积，保持初始化主链路可读）。

## 代码约束

1. 前端 AI 能力统一走 `src/api/client.ts`，不要在 store 里直连第三方 Key。
2. 保持 action 单一职责；复杂流程优先下沉到 `*Actions`。
3. 新增持久化字段要考虑清理策略，避免 localStorage 无限增长。
4. 跨 store 调用优先使用 `useXxxStore.getState()`，避免循环依赖。
5. `useAuthStore` 邮箱注册采用“验证码确认”链路：`signUp(...)` 发起注册后，通过 `verifySignUpCode(email, code)` 完成 `verifyOtp(type='signup')` 校验（`resendSignUpCode(email)` 负责重发）。
6. `useAuthStore.deleteAccount(origin)` 使用确认页记录的账号及本地作用域代次。使用 Apple 登录的 iOS 账号先经原生授权，再校验上下文后调用 `/api/delete-account`。收到成功响应后，仅当原账号仍为当前会话才调用 Supabase 退出，由标准退出事件清理本地数据。历史待删除流程也使用同一绑定。

## Annotation Store Notes
## Chat Input Classification

2026-12-20: Historical detached moods are normalized using the same-day timeline. First orphan moods become zero-duration activities in the local view, with their original IDs and content. New conversions and writes persist the attached relation.

- `src/store/chatActions.ts` is the Store owner of ordinary record-input dispatch.
- Ordinary record dispatch returns exactly two results: `new_activity` and `mood_about_last_activity`. The lexical classifier still distinguishes mood evidence prior to resolving its destination.
- `getLiveInputContext()` supplies the latest related activity and up to 50 exact normalized activity phrases; history can add activity evidence but cannot override an input that already has mood evidence.
- English mood-pattern evidence also uses a small stretched-word whitelist (`sooo`, `reeeally`, `goooood`, etc.) before matching; this normalization is mood-only and does not alter the stored message text.
- `new_activity` calls the normal `sendMessage(..., { skipMoodDetection: false })` path; mixed mood evidence does not create a separate Store branch.
- Any mood classification resolves against the latest same-day activity and sends its explicit ID to `sendMood()`. Without a parent, the input follows `sendMessage()`. Conversion updates both message rows and the parent notes; detached/reattach actions were removed.
- Magic Pen commit orchestration remains in `src/store/magicPenActions.ts` and uses the parser's four segment kinds, not the ordinary classifier's internal kinds.
- Product/score rules are owned by `docs/ACTIVITY_MOOD_AUTO_RECOGNITION.md`; current code audit is in `docs/ACTIVITY_MOOD_CLASSIFICATION_CURRENT_STATE.md`.


- `useAnnotationStore.ts` 现包含 suggestion 专用频率门控（分时段配额 + 日上限 + 动态最小间隔），不会限制普通文字批注。
- suggestion 反馈通过 `recordSuggestionOutcome(annotationId, accepted)` 记录，写回本地状态与 `annotations.suggestion_accepted`。
- today context（今日上下文）已接入：基于关键词识别 `health/special_day/major_event` 写入日级缓存，并在 annotation 请求时透传 `userContext.todayContext`；批注落库时同步写入 `annotations.today_context` 便于回放和分析。
- annotation 时间/节日上下文已接入：透传 `userContext.currentDate`，并优先读取 `user_metadata.country_code` 作为 `userContext.countryCode`（无值时服务端用 timezone 兜底解析）。
- 行为-角色状态映射已接入：`useAnnotationStore` 在触发前构建 `userContext.characterStateText/meta`，状态来源于 `src/lib/characterState/*` 的 matcher + tracker + builder（支持延迟触发/streak/密度衰减/同日去重）。
- 新增 recovery nudge（中断挽回提醒）：仅当瓶子连续 3 天无完成时，`useAnnotationStore` 会透传 `userContext.recoveryNudge` 强制建议（2 星奖励不再对未关联瓶子的重复待办触发）。
- recovery nudge 触发时段：优先使用目标历史完成时段；无历史时默认中午 12 点窗口（±2h）；同一 key 每天最多提醒 2 次，二次提醒最小间隔 4 小时。
- 新增一次性 2 星奖励状态：点击中断挽回建议后激活，完成匹配 todo/bottle 时由 `consumeRecoveryBonusForCompletion()` 消费并返回奖励星数。
- 新增“长期未完成待办预拆解”透传：suggestion 命中 stale todo 时，payload 可携带 `decomposeSteps`；点击建议后通过 `pendingSuggestionIntent` 跨页传递给 Growth 页并落地子待办（已存在子待办时跳过重复创建）。
- 横向联想与叙事缓存按服务端认证账号和当前 AI 人格隔离，客户端不再传递账号标识。
- 新增低叙事密度触发透传：`useAnnotationStore` 会接收 `/api/annotation` 返回的 `narrativeEvent` 元数据（`eventType/eventId/instruction/isTriggeredReply`），用于识别本次回复是否来自低密度事件注入。
- 待办完成事件已与普通记录分流：`GrowthTodoSection`/`FocusMode` 在完成待办时触发 `activity_completed`，普通输入仍走 `activity_recorded`。
- 待办完成会透传 `eventData.todoCompletionContext`（importance/recurrence/createdAt/ageDays/bottle/threeMonth），用于让 annotation 感知“这是待办完成”。
- token 控制策略：仅“特殊待办”附加 `eventData.summary`（单行摘要 + 近 90 天统计）。特殊判定为任一命中：关联瓶子、重复任务（daily/weekly/monthly）、创建 >= 3 天；其余一次性新建轻量待办不附加 summary。
- 用户画像 v1.1 基建已接入：`useAuthStore` 新增 `longTermProfileEnabled` + `userProfileV2` 状态，并提供 `updateLongTermProfileEnabled()` / `updateUserProfile()`。2026-07-07 起，`login_days` 改写 `user_login_days`，`user_profile_v2` / `long_term_profile_enabled` 改写 `user_profiles`，Auth metadata 仅作为旧账号迁移兜底，避免 JWT 请求头继续增长。
- 作息与 AI 专属记忆已拆分：作息字段（`wakeTime/sleepTime/mealTimes`）保持普通功能可编辑，AI 专属记忆（`manual.freeText` + prompt 注入）按 Plus 功能门控。
- 语言偏好已接入云端同步：`useAuthStore.updateLanguagePreference()` 会将 UI 语言写入 `user_metadata.i18nextLng`；登录初始化与 `SIGNED_IN` 时若云端缺失该 key 会自动回填，若存在则优先云端值并同步到 i18n。
- suggestion 画像门控已接入：`useAnnotationStore` 在 `isPlus && longTermProfileEnabled=true` 时构建并透传 `userContext.userProfileSnapshot`，并将 declared/observed 饭点注入建议上下文提示检测。
- 周报触发画像提取已接入：`useReportStore.generateReport('weekly', ...)` 会在 `isPlus && longTermProfileEnabled=true` 时并行调用 `/api/extract-profile`（携带最近消息），并在成功后通过 `useAuthStore.updateUserProfile(...)` 合并写回 `observed/dynamicSignals/anniversariesVisible/hiddenMoments/lastExtractedAt`。
- suggestion 反馈埋点扩展：当用户接受且该条批注 `narrativeEvent.isTriggeredReply=true` 时，会额外写入 `telemetry_events.event_condensed`（携带 `eventType/eventId`）供低叙事密度质量复盘。
- `useReportStore.generateAIDiary()` now branches by membership: Plus -> full AI diary (`aiAnalysis`), Free -> teaser copy (`teaserText`) for blur-lock upgrade UI.
- metadata 并发写已串行化：新增 `authMetadataQueue.ts`，`updateLanguagePreference/updateAvatar/updatePreferences` 及迁移写入统一走 `patchUserMetadata(...)`；画像与登录日期已拆到业务表，减少 `user_metadata` 覆盖竞争和 JWT 体积。
- 账号生命周期状态已开始从零散 metadata/profile/local flag 收口到 `user_account_state`：`useAuthStore` 现在维护 `accountState`，路由守卫优先读取 `onboarding_status`，本地仅保留 user-scoped pending account-state 作为离线/写云失败兜底；冲突策略为“completed/skipped 不回退，未完成时取进度更靠后的 step”。
- `updateAiConsent()` 单独写入 v2 选择。拒绝、撤回先本地生效，授予须等云端成功。按账号串行写入，普通状态更新不会重放授权或会员字段。植物另传本地许可，云端仍须独立核验。见 [B-09](../../docs/SEEDAY_B_CODE_AUDIT.md)。
- `accountSession.ts` 以账号和会话代次隔离异步结果。登录不处理旧删号标记。`feedbackActions.ts` 绑定反馈来源及账号。`membershipActions.ts` 协调购买、恢复和到期时的偏好与批注限制。
- `useMoodStore.fetchMoods()` 改为 cloud + local merge（云端覆盖同 ID，本地独有保留），避免前后台拉取覆盖在途心情写入。
- `useAnnotationStore.fetchAnnotations()` 改为 cloud + local pending 合并，且 `todayStats.events` 上限从 400 下调到 150。
- `useAnnotationStore` 持久化新增双重裁剪：`annotations` 仅保留最近 30 天（本地未同步项例外），`characterStateTracker` 仅保留最近 7 天/未过期效果，hydration 时也会再次防御性裁剪。
- `useFocusStore` 现持久化 `currentSession/queue`，并在 hydration 后自动回收超时会话；`useTimingStore` 已接入 persist，冷启动可直接恢复当日计时状态。
- `useReminderStore` 已从裸 localStorage 迁移为 Zustand persist（`seeday:v1:reminder`），并在 merge 中保留跨日自动重置 confirmed 状态。
- `useReminderStore` 现同时持久化具体 reminder occurrence key（本地日期 + 类型 + 计划时间），并通过 `recordResponse()` / `syncCloudResponses()` 与 `reminder_responses` 合并；同类型作息在当天改时间后会生成新 occurrence，不会被旧回执误跳过。
- `useRealtimeSync` 已按高频/低频拆为双通道：`messages+moods` 走 `user-sync-hf-*`，其余 domain 走 `user-sync-lf-*`，降低单通道故障对聊天实时感的影响。
- 全域 persist key 已统一收口到 `src/store/persistKeys.ts` 的 `seeday:v1:<domain>`，各 store 在 hydration 时会一次性迁移旧 key，并在 `clearLocalDomainStores()` 中统一清理，降低跨账号残留风险。
- `useAuthStore.initialize()` 现按各 domain store 的 `lastFetchedAt` 做 60 秒新鲜度门控；本地缓存足够新时跳过重复拉云，仅保留本地恢复、pending push 与 realtime 增量更新。
- `useOutboxStore` 按作用域保存待重试写入，覆盖消息、心情、专注、报告、批注和反馈结果、待办删除、植物方向、图片补传、偏好及提醒响应。连续失败 3 次进入一小时冷却。并发刷新期间同一任务只执行一次，跨会话停止本批并放弃旧状态回写。
- `patchUserMetadata(patch, owner)` 在排队前绑定发起账号，执行前后验证身份和会话，不再保留跨请求资料副本。每日目标、语言、头像、位置、名称、偏好和迁移均传入 owner。
- `loadFeedbackDashboard(owner)` 在读反馈前后检查会话。视图按账号重新挂载。仅管理员服务端接口可读，权限见 [API 说明](../../api/README.md)。
- 提醒回执写云失败会进入 `reminder.response` outbox；相同 occurrence 只保留最新一条，联网、前台恢复或手动重试时以 `(user_id, occurrence_key)` 幂等 upsert。
- `annotation.insert` outbox 重试使用 `upsert(onConflict: id)`，因此同一批注若已在云端存在会被视为同步成功，不再因 `annotations_pkey` 重复主键进入长期失败。
- `mood.upsert` 重试与登录上云会先核验父 `messages`：本地消息、日期缓存、待补传 `chat.upsert` 或云端消息任一存在时均不会被误删；仅在云端检查完整且本地/云端均无父消息时，才清理确认孤立的 mood map 与 outbox。附属心情的 `messages.is_mood=true` 仍属于合法消息。
- `useChatStore` 现为新发消息接入显式 `syncState`：本地新消息先标记 `pending` 并立即展示，首次写库失败时进入 `chat.upsert` outbox；云端回拉/flush 成功后回写为 `synced`，本地仅在 `pending/failed` 时保留“云端不存在”的条目，避免把已被删除的消息误当成离线数据复活。
- `useChatStore.endActivity()` 现也走同一套 `chat.upsert` durable sync：本地先把活动卡结束并标记为 `pending`，成功写云后改回 `synced`，失败则进入 outbox；同 ID 合并时，若本地 `pending/failed` 卡片的持久化字段已比云端更新（例如本地已结束、云端仍 `is_active=true`），则优先保留本地版本，避免首页刷新把刚结束的活动复活。
- `useChatStore.updateMessageImage()` 现与其他聊天消息编辑共享 durable sync 语义：私有图片引用写入和图片清空都会先本地标记 `pending`，再通过 `chat.upsert` 落云，失败进入 outbox；本地 data URL 仅作为离线临时预览保留，必须等 `image.reupload` 产出私有对象引用 后才会上云，避免把临时 data URL 写进 `messages.image_url(_2)` 或被静默刷新用旧云端图片覆盖回来。
- `useChatStore.sendMessage()/sendMood()` 现保证 `messages` 与 `dateCache` 同步更新（包括“自动结束上一条活动”后的 `duration/isActive` 变化），避免提醒弹窗确认后因缓存口径不一致出现“新活动闪现后消失/上一条未自动结束”的竞态。
- `useChatStore.sendMessage()` 现会在新活动创建前统一收口所有 ongoing 活动（不再只关闭最后一条 record），并且 `insertActivity()/updateActivity()` 会拦截与 ongoing 活动冲突的手动时间编辑，避免时间线被污染后出现双活动同时计时。
- `useChatStore.sendMessage()` 的自动心情写云现在等待父 `messages` 写入成功或进入 `chat.upsert` 队列后再开始，避免 `moods.message_id` 抢先写入触发外键失败；自动心情语言按输入文字推断，不再沿用界面语言。
- `useChatStore.updateActivity()` 现会区分 ongoing 活动的“只改开始时间”和“手动改结束时间”两种编辑：只改开始时间时保持 ongoing；一旦用户显式改了结束时间，则立即写成已结束并同步 `dateCache`/云端 `is_active=false`，避免下一条活动再次改写结束时间。
- `useChatStore.deleteActivity()` 会原子清理当前 `messages`、所有持久化 `dateCache` 日期分组、对应的 pending manual-end 状态、附属 mood maps 与 `mood.upsert` outbox，并在删云端 message 前先删对应 mood row，避免撤回活动后缓存复活或遗留 `23503` 外键重试。
- `useChatStore` 新增首页活动“手滑误触结束”缓冲层：`pendingManualEnds` 为非持久化的 3 秒待确认结束态，仅聊天首页时间线消费；倒计时内再次点击可取消，超时后才真正调用 `endActivity()` 并触发 todo/星星/annotation 等副作用。
- 会员 AI 分类分层（2026-04）已接入 `useChatStore`：Free 路径仅本地规则（不触发 `/api/classify`）；Plus 路径按 messageId 复用单次 classify 结果（`kind/activity_type/mood_type/matched_bottle/confidence`），`mood_type` 在无手动覆盖时回写 mood store。
- 星星判定策略已收敛：`todo_link` 优先；Free 仅关键词兜底；Plus 优先 `matched_bottle` 后再关键词兜底。
- 输入统计默认关闭，按账号和设备单独选择。开启后只传长度、分类、置信度和限定标签，纠正只传长度与前后类别。仍关联登录账号。
- `useTodoStore.refineTodoCategoryWithAI()` 已接入 Plus 路径统一 classify 结果消费（读取 `data.activity_type`），Free 用户不触发该 AI 分类调用。
- `usePlantStore.setDirectionOrder()` 现改为真正 local-first durable：方向配置先本地生效并刷新根系预览，云端写失败时自动进入 `plant.directionOrder` outbox，待联网/前台恢复/重新初始化时补推，不再因为首次写失败而回退本地选择。
- `useTodoStore.deleteTodo()` 现对一次性/重复待办删除补上 durable fallback：本地仍先移除并记录 `pendingDeletedTodoIds`，但若云端软删除因无 session、网络抖动或 0-row 未命中而未真正落库，会自动写入 `todo.delete` outbox；`fetchTodos()` 在拉云前会先 flush 队列，并在最终合并云端结果时再次读取最新 tombstone，避免 in-flight refresh 把刚删掉的待办写回本地。删除父待办时会级联删除全部子待办，避免刷新后把孤儿子待办扶正成顶层任务；`fetchTodos()` 也会把历史遗留的 orphan subtrees 识别为删除对象并入队 durable cloud delete，而不是清空 `parentId`。`useRealtimeSync` 对 tombstoned todo 的晚到 `INSERT/UPDATE` 也会直接忽略，避免删除后立即/切后台刷新后被 realtime 重新显示。
- `useTodoStore.deleteTodo()` 不再触发 annotation 事件；AI 批注当前仅由记录/完成/心情/闲置/过劳等保留事件驱动，删除待办只执行本地移除与 durable cloud delete。
- `useReportStore.updateReport()` 现也接入 durable fallback：本地仍先乐观更新；若当前无 session 或 `reports.update(...)` 失败，则将完整 report 作为 `report.upsert` 入队，确保 title/content/stats/userNote/AI 结果类二次编辑不会因为瞬时网络问题丢失。
- `useReportStore.updateReport()` 现在也会拦截已过期的 `daily.userNote` 修改：`My Diary` 只允许编辑到报告对应日期次日当地 `06:00`，逾期后即便页面误触发更新也不会再写入本地或 outbox。
- `useAnnotationStore.recordSuggestionOutcome()` 现也接入 durable fallback：用户点“接受/拒绝建议”时本地状态先更新；若当前无 session 或 `suggestion_accepted` 更新失败，则把结果写入 `annotation.outcome` outbox，避免建议反馈丢失。
- `useAuthStore` 的长期画像开关与语言切换也改成 local-first：先更新本地 UI，再后台写云端；画像开关写 `user_profiles`，语言仍写 Auth metadata。Profile 面板不再因为后台同步而闪出“Saving...”。
- `useAuthStore` 的 onboarding 守卫现改为 `user_account_state` 优先：主判断读取 `accountState.onboardingStatus`；`userProfileV2.onboardingCompleted` 与旧 `seeday_onboarded_*` 本地标记只作为迁移/冷启动 fallback，避免 Google/Apple OAuth 新账号绕过 onboarding 或云端写失败后反复被送回引导。
- `useAuthStore` 的 profile 刷新兜底按用户 ID 隔离：仅同一账号的 metadata/session 刷新可暂时保留内存中的 `userProfileV2`；初始化或认证事件切换到其他账号时必须丢弃旧 profile，避免继承上一账号的 onboarding 完成状态。
- 头像链路现收口为“cloud profile + Auth metadata + user-scoped local cache”三层协同：`updateAvatar()` 先本地乐观显示裁剪结果，再写 `user_profiles.avatar_url`，并把最终私有对象引用 回写到 Auth metadata；`useAuthStore.initialize()` / `SIGNED_IN` 首屏快照会优先套用最近一次 user-scoped 本地头像缓存，减少旧头像闪回和默认头像空闪，后台 `user_profiles` 拉取成功后再用云端值校正。
- Outbox flush 触发点已接入 `useAuthStore.initialize()`、`useNetworkSync` 的 `online` 事件、以及 `useAppForegroundRefresh` 的前台恢复，断网后的核心写操作可在重连后自动补推。
- Outbox 失败 UI 已按 Young 极简方案落地：统一“右上角小云朵 + `重试` 文案”按钮（`CloudRetryButton`），仅在需要手动补推时展示；点击即触发 `useOutboxStore.retryNow()`，不向用户暴露技术级错误详情。
- `usePlantStore.loadTodayData()` 对根系方向配置改为 local-first 合并：云端无数据时保留本地；云端若仅返回默认顺序且本地已有非默认自定义顺序，则保留本地，避免自定义方向被旧云端值回滚。
- `usePlantStore.ensureTodayRootSnapshot()` 为缺少生成时快照的旧植物调用现有 `/api/plant-generate` `snapshot_existing` 动作；新旧植物一旦拿到 `rootSnapshot`，卡片背面只读取快照，不再跟随当天消息或方向设置变化。
- `usePlantStore.loadPlantHistory(startDate, endDate)` 统一管理账号隔离的日期植物缓存与范围请求去重；Report detail 和 Diary Book 不再各自维护缓存，打开月份前会先填充同一份内存缓存，云端回拉不会先清空已显示植物。
- `useReportStore.generateAIDiary()` 成功时把第一页活动、情绪、待办、习惯的数据与分析文案固化到 `stats.diaryPageSnapshot` v2；`ensureDiaryPageSnapshot()` 为缺少快照的旧日报补齐确定性快照，并仅对已有 v1 快照使用其冻结的待办/习惯计数重新请求一次完整短评，升级成功后不再变化。
- `reportRecordResolver.ts` 统一处理同类型/同日期报告：已生成 `aiAnalysis`/`teaserText` 的记录优先于占位记录，已有生成文案与快照不会被后续稀疏更新清空；持久化水合、云端拉取、Realtime 和 Report 页面都复用这套规则。`generateReport()` 遇到已生成报告会直接返回原 ID，昨日自动补全只修复尚未生成的稀疏报告。
- `DATA_STORAGE_P2` Phase 2/3 已接入：新增 `scopedPersistStorage.ts` 并将 12 个 persisted domain store 统一改为 `skipHydration + 手动 rehydrate`，在 `VITE_MULTI_ACCOUNT_ISOLATION_V2` 开启时按 active scope 读写 `seeday:v2:user:<userId>:<domain>` / `seeday:v2:anon:<domain>`；关闭开关时保持 `seeday:v1:<domain>` 兼容行为。
- `useAuthStore.initialize()` / `SIGNED_IN` / `SIGNED_OUT` 已改为 scope-first 顺序：先切换 scope，再 `rehydrateAllDomainPersistStores()`，最后执行 sync/fetch；`clearLocalDomainStores` 改为 scope-aware 清理，避免全域盲清。
- `useOutboxStore.flush()` 已增加 active scope 校验：在 v2 模式下仅当 `activeScope.userId === resolvedUserId` 时才执行 flush，避免切号后串账号补推。
- `storageScope.ts` 新增 `getScopedClientStorageKey()` 供非 domain key 使用；首批用户行为 key（聊天草稿、昨日日志弹窗去重、提醒确认 pending、night reminder dismiss、提醒调度计数）已改为 scope-aware 命名。
- `useGrowthStore` 新增 `dailyGoalEvaluatedDate` 持久字段：Growth 每日目标弹窗改为按 user-scoped persist 记录“当天已评估”，不再依赖易失 `sessionStorage` 首登标记，减少 iOS 前后台切换后的重复弹窗与连带路由抖动。
- 非 domain key 第二批已接入：植物图片 URL 缓存（`PlantImage`）与 idle nudge 调度时间戳（`localNotificationService`）现按 user scope 分桶，避免切号后读取到其他账号本地痕迹。
- `reminderScheduler` 的 `freeDay_<date>` 缓存已定稿为 user-scoped，并与 `localNotificationService` 一起统一复用 `storageScope.getScopedClientStorageKey()`，避免分散实现导致的命名漂移。
- 提醒确认链路现统一复用 `src/services/reminder/reminderActivityActions.ts`：系统通知确认、前台弹窗确认、弹窗内手动输入、QuickActivityPicker 补录都会同步执行 timing + chat 记录，冷启动补确认也会回放活动卡写入，不再只切 reminder timing session。
- 作息通知确认现具备双层防重：原生通知 action/received listener 在 App 生命周期内只注册一次，同一用户当日同一提醒类型在异步 timing/chat 写入前同步标记确认，并通过进程内短时 claim 防止冷启动水合覆盖确认态后重复处理同一回调；冷启动加载会把历史遗留的多条 active chat/timing 记录收敛为仅最新一条继续计时。
- `useReminderStore.rearmReminders(types)` 只会清除用户实际改动时间的作息类型当日确认态，未改时间的提醒继续保持已确认状态。
- `reminderScheduler` 额外补齐 legacy 迁移：v2 开启时若命中旧 `freeDay_<date>` 全局 key，会自动迁移到 scoped key 并清理旧 key；`todoStoreHelpers` 也已将 `todo-storage` 明确标注为 legacy 迁移键常量。
- `DATA_STORAGE_P2` Phase 5 启动：新增 `authLocalMigrationPolicy` 统一 owner 判定策略；v2 下仅 owner 可信（`anonymous` / `user(current)`）时自动执行 legacy `seeday:v1:*` 迁移，`unknown-owner` 进入安全模式并阻断自动上云。

## 变更自检

- `useGrowthStore.ts`（2026-04）：Bottle 新增 `checkinDates`（按 `YYYY-MM-DD` 去重）用于 Growth 瓶子详情面板统计：近 7 天打卡天数、当前连续天数、历史最长连续天数。
- `useTodoStore.ts`（2026-04）：`fetchTodos()` 同步改为“父待办先推、子待办后推”，并增加 `parent_id` 外键冲突恢复（父任务补推 + 孤儿 `parentId` 去引用兜底），避免重试循环失败。
- `useTodoStore.ts` + `dbMappers.ts`（2026-04）：新增待办 `sortOrder` 及 bigint 字段写库夹紧，避免异常极值导致 Supabase `22003 bigint out of range`。
- `dbMappers.ts`（2026-07）：待办 hydration 兼容 Supabase 返回的数字字符串 `sort_order`，秒级时间戳会统一转换为毫秒后再参与排序，无效值才回退到截止/创建时间。
- `useTodoStore.ts` + `useGrowthStore.ts`（2026-04）：新增待办完成奖励星数映射（`todoCompletionRewardStarsMap`）与 `decrementBottleStars()` 回滚 action；取消完成时按历史奖励值对称扣星，并在当日无其他同瓶完成时回滚 `checkinDates`。

```bash
npx tsc --noEmit
npm run build
```
