# CURRENT TASK (Session Resume Anchor)

2026-12-21 · [沙盒订阅](MEMBERSHIP_SPEC.md)已修正线上旧 Plus 标记拦截，复核白名单正反例及函数权限，原激活失败账号已反馈真机成功。另一账号待核对 Apple 登录对应的测试名单和恢复结果。旧账号与新账号共用原始交易号时仍须核实归属，未迁移绑定。

2026-12-20 · 批注日上限调整为普通账号低档 5 条、Plus 99 条。概率和冷却保持原值，见 [Store 规则](../src/store/README.md)。

2026-12-20 · 聊天和新手导览统一活动卡片及附属心情。当天首条心情输入按活动写入，已有活动时附在同日最新活动下，唯一活动禁止转成心情。历史独立心情按同日时间线兼容，缺少父活动的首条旧心情按零时长活动呈现，保留原 ID、文字及星尘。四档手机尺寸 WebKit 模拟及 1060 项单元测试通过；待签名版 iPhone 复测。

2026-12-20 · 聊天珍藏弹窗按回复实际截断状态显示展开和收起，适配 iOS 安全区、键盘、内部滚动和触控。WebKit 与 Chromium 在四档手机尺寸及桌面尺寸验证通过，待签名版 iPhone 真机复测。心情显示规则见本文件顶部。

2026-12-20 · 已复现并修复当天首条日记自动保存后退出编辑状态的问题。桌面 Chrome 以模拟数据、模拟键盘事件和真实组件验证 568、667、823 像素三档视口高度。接下来在 iPhone 无当日日记的账号输入首行并停顿一秒，确认保存按钮和光标仍可见，再检查长文、切换输入法与两处手动保存收键盘。尚未完成原生验证。

2026-12-20 · 本地跟进 A-08、A-25。保留 UIKit 键盘通知，修正聊天与两处日记输入的外层偏移及编辑区遮挡。待在同一台 iPhone 上对比首次点按、二次点按、连续开合、切换输入法、长文编辑和收起后位置。Swift 编译与签名包验证仍待完成，Capacitor 核心的 [A01](SEEDAY_A_CODE_AUDIT.md) 独立复核。

2026-12-19 · 日记页日历统一日期行高，为周报和月报圆点留出独立空间，保留原点击范围。

2026-12-19 · 「我的作息」按当前选择的起床、睡觉时间预览周末提醒。首条取 10:00 与起床后一小时中较晚的时间，睡眠时段跳过。「周末少打扰」默认开启，关闭后周六、周日使用日常作息。原项目本地预览已核对开关联动，待真机复核保存后的通知送达。

2026-12-19 · A-22 至 A-25 纳入 Build 65 复测范围。复测系统通知权限恢复及锁屏送达、AI 设置末尾可滚动、聊天输入和切换键盘。周末按「周末少打扰」开关选择提醒方式。参见 [真机清单](QA_IOS_ROUND_2.md)。

2026-12-19 · 本地修复白名单内过期旧 IAP 账号被沙盒隔离的问题，内存 SQL 检查 77 项通过。待核对并更新线上 [订阅函数](../scripts/iap_lifecycle.sql)，确认 Vercel 名单并真机复测。若仍提示账号不匹配，检查 StoreKit 账号标识和原始交易归属，见[会员规格](MEMBERSHIP_SPEC.md)。

2026-12-19 · 用户确认修复版可在真机启动，原 iOS 27 闪退已解决。A08 两个旧账号都显示免费，手动恢复仍弹出账号归属提示。需区分测试订阅到期、旧订单缺少绑定、恢复时会话变化和服务端会员状态。详见 [A 复核记录](SEEDAY_A_CODE_AUDIT.md)。

2026-12-18 · 在 c670508 上整合公开网页和隐私草稿。保留 main 图片引用、输入统计开关、业务事件和授权版本。待核实生产图片桶与权限、三语文案、服务商留存和未登录线上链接。见 [A 复核记录](SEEDAY_A_CODE_AUDIT.md)。

2026-12-18 · 应用隐私清单已填 14 类，按[申报对照表](SEEDAY_A_CODE_AUDIT.md)复核最终归档、服务商留存和 ASC。保留 Capacitor 架构，核心框架两处方法替换仍需处理。

2026-12-18 · 管理页面限定到 Web。iOS 构建复制 dist-ios 并检查后台入口和上报标记。锁定的 Capacitor 7.6.9 真机框架命中两处系统内部选择器，需原生替换及签名包复验。隐私清单和 ASC 仍待核对，见 [A01、A02、A07](SEEDAY_A_CODE_AUDIT.md)。

2026-12-18 · 合并 A 的送审分支 `19d6e66` 与 main `6255e2d`。已统一账号切换、图片补传、AI 授权和订阅恢复流程。送审前仍需核对 Supabase 迁移与线上环境变量，在 Apple 两个环境投递 V2 测试通知，并用签名包实测购买恢复、原生选图、找回密码和切换账号。见[会员规格](MEMBERSHIP_SPEC.md)和[A 的复验记录](SEEDAY_A_CODE_AUDIT.md)。

2026-12-17 · [326c8ea](https://github.com/yangyangzhangai/seeday/commit/326c8eae514933f9d5db0cfd4001335d120b55e3) 已推送，[GitHub Quality](https://github.com/yangyangzhangai/seeday/actions/runs/50076450680) 与两个 Vercel 项目均报成功。生产、沙盒路径空 POST 各返回 400，普通订阅接口无令牌返回 401。仅证实路由已上线。尚未核实云端变量、Supabase 迁移、Apple 签名投递、真实交易及 iOS 真机。

2026-12-17 · B-10 已实现 V2 验签、去重及订阅状态事务。下一步按[会员规格第 5 节](MEMBERSHIP_SPEC.md)执行数据库迁移、服务器配置、两环境 Apple 投递与实单测试。暂缓送审。

2026-12-17 · 八类 AI 三语仅调用 DeepSeek。已删除其他适配器、SDK、切换开关与旧参数，限制官方主机并拒绝跳转。三语说明和部署指引已同步。以下旧版本记录仅供追溯，现行配置见 [AI 清单](AI_USAGE_INVENTORY.md)。线上密钥和实际调用待核。

2026-12-17 · 全应用手动保存成功后显示两秒三语提示，沿用 app-body 和主题绿。自动保存静默，本机优先的记录仍可能等待云同步。

12 月 17 日版本的 120 个文件共 921 项测试通过，数据库模拟 49 项通过。先按[验收和部署顺序](SEEDAY_B_CODE_AUDIT.md)核实真实环境。反馈读取要先上线服务端及新看板，再限制客户端直读。禁止把本地演练当成生产证据。

Last Updated: 2026-12-21
Owner: current working session

Session Notes:

- 2026-12-16 · A-22–A-36. Local review fixes and regression results are recorded in docs/SEEDAY_A_CODE_AUDIT.md. Original 45 isolated checks and 935 project tests passed. Local unsigned iOS Release contains no source maps. Deploy the updated plant handler with the candidate backend before device verification. Signed TestFlight, live access controls, disclosures, Sandbox and reviewer B checks remain open. No submission or deployment was made in this round.

- 2026-12-16: Local device fixes A-17, A-18, A-19 and A-21 are in the working tree. Check the Supabase Reset Password template for `{{ .Token }}` before live testing. See the A audit report for device acceptance. No production changes or TestFlight upload.

- 2026-12-16: Switched the local iOS API base to the www host for A-20 and copied the rebuilt web assets into the Xcode project. A new TestFlight build must verify AI responses and subscription restoration on device. Build 61 still uses the root host. See docs/SEEDAY_A_CODE_AUDIT.md.

- 2026-12-11: Applied local fixes for B-06 and B-07. Annotation ownership comes from the authenticated server session. Account deletion retains the originating account and storage scope and the API rejects a mismatched account assertion before deletion. The historical Gemini credential revocation (B-08), candidate deployment and disposable-account device checks remain pending. See docs/SEEDAY_B_CODE_AUDIT.md.

- 2026-12-10: Applied local fixes for A-13 through A-16 from the independent code re-review. AI requests recheck the originating account, storage-scope revision and consent before sending. IAP restore checks the next candidate after an explicit ownership conflict. Purchase and restore report success only after verified Plus delivery. Reading a Keychain session retries removal of legacy iOS copies. Device and StoreKit Sandbox checks remain pending. See docs/SEEDAY_A_CODE_AUDIT.md.

- 2026-12-04: Applied A-side review fixes locally. Outbox work is bound to the storage-scope revision. iOS OAuth exchanges authorization codes with PKCE and session storage migrates to device-only Keychain. The iOS paywall uses StoreKit prices, provides explicit restore, and acknowledges transactions only after verified entitlement delivery. Input telemetry no longer sends or stores raw input on current paths. Capacitor iOS is pinned to 7.6.9 and UIKit public notifications replace the keyboard dependency. Final signed TestFlight, Sandbox, production deployment and disclosure verification remain pending. See docs/SEEDAY_A_CODE_AUDIT.md.

- 2026-10-29: Fixed reported Vercel Node ESM compile errors: shared annotation parser no longer reads Vite-only `import.meta.env` on failure; server-reachable type imports use `.js`; diary signoff reads the last array element without ES2022 `at`. Excluded API test files from deployment via `.vercelignore` and corrected subscription test import. Added `tsconfig.server.json` and `lint:server` to `lint:all` because root `tsc --noEmit` does not check referenced projects or server entrypoints. Native Node parser regression covers malformed/invalid output. Validation: server typecheck, lint/docs/state checks, full secret scan and production build pass; all 861 existing tests pass and the new native Node regression passes after correcting its punctuation expectation. Explicit app/node typechecks report 29/2 pre-existing errors, identical to HEAD with no new diagnostics; user authorized committing and pushing this fix on 2026-10-29; deployment outcome remains unverified. These build errors do not establish the cause of the earlier classifier 401.

- 2026-10-28: User approved API parameter tuning only. Applied the discussed DeepSeek temperature/output budgets to all call paths while retaining disabled thinking. Full diary/retries: 1.0/1600; annotation: 1.1/256; suggestion: 0.7/512; rewrite: 1.2/256; classification: 0.2/384; decomposition: 0.5/768; insight: 0.6/128; profile and Magic Pen: 0.2/4096; plant: 1.0/256. OpenAI/Gemini retain prior settings. Prompts, environment-variable migration and timeout changes are deferred. Validation: all 861 unit tests, lint/type/docs/state checks, full-repository secret scan and production build pass; user authorized committing and pushing on 2026-10-28; deployment outcome must be verified separately.

- 2026-10-21: Migrated all eight AI capabilities and all languages to non-thinking DeepSeek by default. Full diary uses `deepseek-v4-pro`; annotations/suggestions, classification, decomposition, insights, profiles, Magic Pen, and short plant observations use `deepseek-flash`. `src/server/ai-routing.ts` centralizes model selection and `AI_PROVIDER_MODE=legacy` restores retained OpenAI/Gemini adapters through configuration plus redeployment. Endpoint contracts, prompts, token budgets, consent/auth checks and local fallbacks remain unchanged. Updated the inventory, environment example and API guides; production deployment and real-provider quality/latency checks are still pending. On 2026-10-28, fetched and fast-forwarded main to `9a55ec3`, then reapplied these edits and resolved both documentation conflicts while retaining upstream UI history. HEAD matches origin/main.
- 2026-10-28 validation: preloaded Chat/Mood stores before fake timers in the orphan-mood test to eliminate its dynamic-import timeout without changing production behavior or increasing timeout. Post-merge lint/type/docs/state checks, secret scan, build, and all 861 tests across 108 files pass. User authorized committing and pushing on 2026-10-28; deployment outcome must be verified separately.

- 2026-08-04: Closed the remaining user-facing shared-UI migration gaps without entering the explicitly preserved purchase, Diary Book content, Report calendar, or Onboarding showcase boundaries. Chat, Growth, Report, and Profile now render their unchanged page-specific contents through the shared frosted `Header`; Auth copy and actions use the established display/body/caption/badge/form semantics; AI consent, reminder, evening-check, quick-activity, and fatal-error surfaces use shared modal and typography foundations. `AppSelectMenu` now supports placeholders and invalid states and replaces the separate Feedback menu plus Root Direction's transparent native select layer while preserving values, duplicate validation, telemetry, and save behavior. Root Direction's decorative backdrop no longer impersonates the close control, while its visible close button now carries the existing localized accessible name.

- 2026-08-04: Migrated active Onboarding surfaces to the established global typography and modal semantics while preserving its presentation hierarchy. The `30px` welcome heading, `24px` step headings, AI companion names, illustrations, progress bar, card geometry, and motion remain visually independent; subtitles, feature rows, form-adjacent copy, statuses, small labels, CTAs, icon hit areas, and the active Routine time-picker shell now use shared semantics. Existing shared Terms, Privacy, EventCard, MoodCard, and MoodPicker surfaces remain reused without overrides. Authentication, verification, trial activation, Journal classification, Todo/Bottle/Routine state, onboarding persistence, and navigation are unchanged; the unreferenced legacy `OnboardingTimePicker.tsx` remains untouched.

- 2026-08-04: Migrated Report through two explicit presentation boundaries. The ordinary Report root, detail pages, stats, task/activity surfaces, plant-root controls, notices, buttons, and form-adjacent copy now use the global page/section/body/description/caption/badge/form semantics. Report's calendar retains its independent frosted Diary shell together with its own today/future disabling and weekly/monthly markers. Diary Book applies shared semantics only to its app shell and search modal; book covers, shelf composition, page-scale typography, paper content, and viewer motion remain an independent Diary Book layout. Report generation, snapshots, locking, navigation, persistence, and calculations are unchanged.

- 2026-08-04: Replaced Magic Pen's hidden browser-native todo date interaction layer with a shared `react-calendar` picker rendered above the review sheet. The picker reuses the global `.calendar-wrapper` foundation, keeps the existing localized date label and local-date-to-09:00 timestamp conversion, closes after selection/outside press/Escape, and introduces no Report future-date restrictions or Diary/report markers. Draft validation, persistence, and all non-date Magic Pen behavior are unchanged.

- 2026-08-04: Kept Magic Pen activity/todo draft project-title inputs at the shared `16px` form tier because narrow iOS WebKit must preserve that size to prevent focus zoom. Raised only the Activity, Todo, and Auto-written group labels from the `12px` caption tier to the `14px` body tier with medium weight. Supporting/status text remains `12px`; no Magic Pen behavior, other Chat typography, card geometry, copy, or persistence changed.

- 2026-08-04: Replaced Magic Pen's visibly browser-native todo date field with a compact, full-width app-styled trigger aligned to the existing warm draft card. The trigger uses a local Lucide calendar icon, localized date formatting, a 44px minimum touch target, and a subtle focus state while retaining the native date input as an invisible interaction layer. Date values, validation, draft updates, accessibility labeling, and persistence are unchanged.

- 2026-08-01: Migrated the active Chat presentation path to the established global typography semantics without changing Chat or Magic Pen behavior. The date header, empty state, timeline time labels, event/mood card titles, attached mood notes, timers, input feedback, Magic Pen title/subtitle/groups/drafts/statuses, edit sheet, crop sheet, upgrade dialog, mood chips, and yesterday summary now use the shared page-title, section-title, body, description, caption, and form tiers. Card geometry, colors, mood serif treatment, images, actions, upload/sync, classification, timers, draft validation/commit, and persistence are unchanged; fixed calendar geometry and the unused legacy `MessageItem` remain intentional exceptions. A development-only `preview=ui` hash query can hide the AI consent gate for visual review without granting consent or bypassing API enforcement.

- 2026-07-31: Implemented versioned third-party AI consent end to end. Signed-in users now receive a separate unselected ZH/EN/IT consent dialog before any AI data can be sent, can continue with non-AI features, and can review/withdraw under Profile → AI Data & Consent. Consent status/version/timestamps persist in `user_account_state`; pure AI calls are blocked centrally in the client and independently rechecked server-side, while hybrid plant generation skips OpenAI and uses local copy without consent. Updated the three-language privacy/delete wording and ASC/compliance submission materials to the verified 2026-07-31 Supabase/OpenAI/Gemini evidence. Production still requires the consent SQL migration, Vercel deployment, a new iOS build, Apple Sign in credentials, and Gemini key confirmation/rotation if the active key is one of the red unrestricted keys.

- 2026-07-31: Reviewed the supplied Supabase/OpenAI/Gemini compliance screenshots against active runtime code. Supabase is Free with no scheduled backups, PITR, or Log Drains. Gemini `Tshine` is Tier 1 Postpay with GenerateContent storage disabled; the enabled 55-day Interactions storage is not used by Seeday. OpenAI has all three voluntary data-sharing categories disabled and per-call API logging enabled, with no ZDR/MAM setting shown. Added explicit `store: false` to every active OpenAI Chat Completions and Responses request so Seeday does not create provider application state; default provider abuse-monitoring boundaries still apply. DeepSeek written retention/DPA evidence remains open.

- 2026-07-30: Closed the repository-side iOS API/delete-chain blockers. `.env.ios` now supplies the production `/api` base and `npm run build:ios` validates it, builds in iOS mode, and copies the bundle into the Xcode project; the generated local iOS bundle was verified to contain the absolute production API base. Account deletion keeps recursive `seeday-images/<userId>/**` removal plus the complete known user-table list and fail-closed behavior. Apple-linked iOS deletion now obtains a fresh native authorization code at delete time, exchanges it server-side, verifies returned Apple subject/audience against the linked Supabase identity, revokes the Apple token, and only then starts data/Auth deletion. Targeted Apple/storage/table failure tests pass. Vercel obsolete Qwen/Zhipu/Chutes variables were removed; Apple Team ID/client ID were added, while the Sign in with Apple Key ID and `.p8` private key still require operator input before production deletion can pass.
- 2026-07-31: Restored the full unit-test baseline on `codex/premerge-stability-fixes`. New Chat activity mood persistence now waits until its parent message has been persisted or queued, and automatic mood language follows the input text rather than the UI language. Magic Pen's Chinese period windows now match the capture specification (`09-11 / 12-13 / 15-17 / 20-21`), and todo hydration accepts numeric-string `sort_order` values. Stale prompt/suggestion assertions and timezone-sensitive reminder/report tests were corrected, Vitest excludes nested `.claude/worktrees`, and the new GitHub Quality workflow runs lint, all unit tests, and the production build for pull requests and `main` pushes. The orphan-mood outbox integration case now has a scoped 10-second budget because its first-run dynamic Store imports approach the global 5-second limit under full-suite load. Full verification: 103 test files / 823 tests passed.

- 2026-07-31: Reordered both Growth todo editors to show Due Date & Time, Repeat, Priority, then Link to Bottle after the task title. This covers the expanded todo card and Add Task modal; Priority values, selected palettes, update/draft handlers, persistence, typography, and copy are unchanged.

- 2026-07-31: Unified every visible text role inside the expanded Growth todo editor with the parent todo row at the shared `14px` body tier, covering labels, priority/recurrence controls, browser date text, the compact bottle trigger, Steps content/actions, Pin, and title editing. `AppSelectMenu` now exposes a scoped `default` / `compact` typography option so Add Task remains `16px`; the existing narrow-WebKit native-control safeguard can still force the date input to `16px` on iPhone to prevent focus zoom.

- 2026-07-30: Aligned the expanded Growth todo editor's priority and recurrence choices with its existing date/time and Link to Bottle controls at the shared `16px` form tier. Field labels, Steps content, and Pin remain at the `12px` caption tier; task update handlers, values, persistence, colors, and copy are unchanged.

- 2026-07-30: Added a reusable `AppSelectMenu` based on the existing Feedback dropdown language and migrated only Growth's two Link to Bottle fields as the first controlled rollout. The custom menu uses the app's rounded glass trigger, `14px` options with at least `44px` touch height, selected-state tint/checkmark, bounded internal scrolling, automatic selected-option reveal, outside-press dismissal, and Escape dismissal. Existing bottle IDs, local draft updates, and save handlers are unchanged; Growth now contains no native `<select>`, while Root Direction and Feedback remain outside this pass pending visual approval.

- 2026-07-30: Completed the controlled Growth-page typography-token migration without changing todo ordering, drag behavior, completion, recurrence, focus timing, star rewards, bottle data, persistence, colors, or copy. The page and section hierarchy, bottle labels, compact todo rows, expanded editors, nested steps, add/detail/delete dialogs, loading/error states, and ordinary focus-mode copy now use global semantics; native controls remain `16px`. Functional display sizes for timers, celebrations, active-focus titles, and the Daily Goal prompt remain intentional exceptions. Browser checks covered the root page, bottle detail, add-bottle/add-todo dialogs, expanded todo editing, and focus setup in English plus root/modal fit in Chinese and Italian, with no semantic-text or horizontal overflow.

- 2026-07-30: Widened every English Root Direction selection field from `140px` to `155px` so the longest category label, `Work & Study`, stays on one line. Chinese remains `110px`, Italian remains `155px`, and the modal geometry, typography, values, and save behavior are unchanged.

- 2026-07-30: Completed the typography-token migration for Profile secondary surfaces without changing copy, layout, colors, navigation, persistence, account deletion, or payment behavior. The standalone Routine and AI Personal Memory routes plus Region, Root Direction, Change Password, Help, About, Privacy, Terms, Feedback, and Delete Account panels now use the shared page-title, section-title, item-title, body, description, caption, form, and badge semantics. The Routine time-wheel state sizing and About brand glyph remain intentionally local, and the separate Upgrade/payment flow was excluded. Browser checks covered routes and representative panels in English, Chinese, and Italian with no semantic-text or horizontal overflow.

- 2026-07-30: Completed the page-level typography-token migration for the Profile root page without changing its business flows. `UserInfoCard`, `AIModeSection`, embedded annotation sensitivity, the FREE membership card, and `LanguageSwitcher` now use the global item-title, body, description, caption, form, and badge semantics instead of local numeric font sizes. Membership colors, profile statistics, avatar geometry, toggle behavior, navigation, payment, and account actions remain unchanged. Browser checks confirmed the expected `24/16/12/10px` hierarchy and no semantic-text overflow in Chinese, English, or Italian.

- 2026-07-30: On `codex/ui-redesign`, completed the first controlled typography-token migration for shared UI: main and supported subpage headers now use `app-page-title`; standard modal/sheet titles use `app-section-title` through `APP_MODAL_TITLE_CLASS`; every visible native form control uses `app-form-text` directly or through `APP_MODAL_INPUT_CLASS`; and Profile settings use `app-item-title` / `app-description` instead of the removed Profile-only title class. Bottom Nav remains icon-only, so it has no visible label typography to migrate. Browser checks confirmed `24px` page titles, `16px` modal/item/form text, `12px` descriptions, no horizontal overflow on Profile/Growth/Report/memory, and no Profile item overflow in Chinese, English, or Italian.

- 2026-07-30: Standardized Profile main-page function titles at `16px` through the shared `.profile-fn-title` style and aligned the only undersized main-page function subtitle (Daily Goal) from `10px` to `12px`. Existing `12px` AI-mode copy remains unchanged; badges, statistics, buttons, and standalone settings-page labels are outside this typography tier.

- 2026-07-30: Normalized every visible native `input`, `textarea`, and `select` declaration below `16px` to an explicit `16px` across Auth, Chat/Magic Pen, Growth, Onboarding, Profile, Report, and Telemetry. A TypeScript AST audit of all 55 native form controls now reports zero visible controls below `16px`; the Region placeholder's independent `10px` pseudo-element override was also removed so placeholder and entered text match.

- 2026-07-30: Raised the standalone personal-memory page's enable-toggle title from the shared `14px` Profile function-title style to `16px`, leaving its description and save-status copy unchanged.

- 2026-07-30: Aligned the AI personal-memory editor label and textarea at an explicit `16px` after user review. This also matches the existing iOS focus-zoom prevention rule, which had already overridden the older small component-level textarea size to `16px` on iPhone even when desktop previews rendered it smaller.

- 2026-07-30: Replaced the user-facing eight-second startup diagnostic panel with the confirmed localized loading message (`zh` / `en` / `it`) while retaining detailed timing and stage data in diagnostics only. The global outbox retry action now reuses the existing localized `retry` label and no longer exposes internal sync status, attempt counts, retry timestamps, or raw errors through a browser title tooltip.

- 2026-07-30: Finished the confirmed UI foundation fixes without changing business callbacks: mobile-only full-bleed page-frame overrides now stop at `767px`, the personal-memory textarea declares `16px` directly on every platform, generic button hover/press transforms are zero-specificity defaults, confirmed compact icon buttons/switches receive transparent `44x44` hit areas, and all runtime Material Symbols were replaced with local Lucide SVG components so navigation/actions no longer depend on icon-font readiness.

- 2026-07-30: Lowered the global typography baseline specificity so explicit component line-height utilities and inline line heights can take effect, and did the same for Profile's default medium-weight typography so `font-light` / `font-semibold` / `font-bold` hierarchy is no longer suppressed. Default `1.5` line-height and Profile `500` weight remain in place for text without a component-level override.

- 2026-07-30: Hardened `/api/delete-account` so account deletion now fails closed instead of silently best-effort deleting partial data. The handler uses the service-role client to explicitly delete all known user-scoped tables (including `telemetry_events`, `user_feedback`, `reminder_responses`, `user_profiles`, `user_account_state`, `user_login_days`, and `timing_sessions`), recursively removes all `seeday-images/<userId>/**` storage objects before auth deletion, and attempts Apple Sign in token revocation first when the current session exposes a provider token/refresh token plus the server has Apple credentials. Missing service-role config or any delete/revoke failure now aborts the flow with an API error instead of continuing to delete the auth user.

- 2026-07-30: Updated the in-app ZH/EN/IT privacy-policy i18n copy to match the current DeepSeek/OpenAI/Gemini runtime, identify Supabase as Free, and disclose Open-Meteo coordinate use. Removed unverified AI-provider “session-only retention” and “never trains” promises; provider retention and training now defer to applicable terms and actual account settings pending submission evidence.

- 2026-07-29: Updated the daily diary lock contract so generating today's AI diary after 20:00 still freezes the AI observation copy and snapshot immediately, but `My Diary` (`reports.userNote`) stays editable until the next local-day 06:00. Report detail page 2 now exposes that conditional edit window, and `useReportStore.updateReport()` rejects expired user-note writes so late UI or sync paths cannot reopen the note after lock time.

- 2026-07-29: Retired Qwen, Zhipu, and Chutes without changing the existing GPT/OpenAI or Gemini routes. Classification and Magic Pen now use DeepSeek; annotation remains `zh=DeepSeek / en,it=OpenAI`; todo decomposition remains `zh=DeepSeek / en,it=Gemini`; diary/insight/profile/plant diary remain OpenAI. The orphaned Chutes `/api/report` endpoint was deleted, and `docs/AI_USAGE_INVENTORY.md` is now the sole provider/model/data-scope SSOT.

- 2026-07-29: Split the oversized chat-store integration regression file into shared helpers plus four focused Vitest files (`useChatStore.autoRecognition/sync/timeline/reclassify.integration.test.ts`) so chat-store regression coverage stays intact while every individual test file is back under the max-lines pre-commit limit.

- 2026-07-29: Tightened Growth todo card status density. `src/features/growth/GrowthTodoCard.tsx` now renders `today / tomorrow / overdue` as smaller inline pills immediately after the todo title text instead of below it, and pinned todos show a matching compact pin pill in the same left-attached title flow so collapsed cards stay denser without creating a right-aligned status block.

- 2026-07-29: Switched Growth todo manual decompose to `DeepSeek` for Chinese only while keeping English/Italian on Gemini. `src/server/todo-decompose-service.ts` now defaults `zh` to `deepseek-chat`, keeps `en/it` on `gemini-2.5-flash`, caps normalized output to at most 5 sub-steps, and all API/docs/env notes were updated to reflect the new provider split.

- 2026-07-29: Fixed chat activity-card image replacement resurrecting deleted photos after a delete-then-reupload flow. Chat image uploads now write each slot to a fresh storage object path instead of reusing one fixed public URL, hidden uploader deletes can still remove legacy fixed-path objects, and `updateMessageImage()` now uses the durable `chat.upsert` sync contract for public URLs/null clears while keeping local data-URL fallbacks pending until `image.reupload` finishes, preventing silent cloud refresh from restoring stale image fields.

- 2026-07-29: Replaced the seven system Emoji leading the Welcome trial-intro feature rows with seven user-provided transparent hand-drawn PNG crops. Assets are stored under `src/assets/onboarding/trial-features/`, mapped in the established diary / magic pen / task breakdown / mood / goal / memory / companions order, and rendered in fixed `48px` contain boxes without changing onboarding copy or trial behavior. The personal-memory crop was vertically recentered and its rendered image alone is shifted left `4px` and down `8px` to compensate for its transparent-canvas balance and the card's top-aligned content.

- 2026-07-29: Added a local-development-only preview for the real Welcome trial-intro page at `#/onboarding?preview=trial`. It starts directly on step 2 while suppressing onboarding account-state writes and trial activation, allowing the current feature-leading emoji artwork to be reviewed safely without changing the signed-in account.

- 2026-07-29: Updated Chat activity-card photo picking so an empty card can select two images in one native picker action. The existing crop flow processes the selected files sequentially and preserves the independent `imageUrl` / `imageUrl2` storage, retry, and timeline-update paths; cards with one existing image continue to offer only the remaining slot.

- 2026-07-26: Fixed email-signup duplicate-account feedback across both `AuthPage` and onboarding `StepAuth`. The signup action now preserves Supabase `data` so the UI can detect the provider's duplicate-email obfuscation response (existing confirmed user comes back as a no-error signup payload with empty `identities`), duplicate signup attempts now show the existing localized `auth_error_user_exists` message instead of entering the OTP state, and shared auth-signup helper tests lock both the obfuscated-response detector and duplicate-message mapping order.

- 2026-07-26: Tightened todo-completion annotation prompting without changing trigger timing or event types. The normal `/annotation` prompt path now receives raw `eventData`, and when `todoCompletionContext.isTodoCompletion === true` it injects one extra localized instruction (ZH/EN/IT) telling the companion to answer around the just-finished todo with more positive, encouraging feedback.

- 2026-07-26: Fixed Stardust memory-card expand affordance mismatch. `src/components/feedback/StardustCard.tsx` no longer gates the expand/collapse control on `message.length > 200`; the card still defaults to `line-clamp-4`, but now always shows the manual expand toggle so narrow mobile layouts or long wrapped words do not hide the rest of a stored annotation with no way to open it.

- 2026-07-26: Split `useChatStore` runtime-only helpers into new `src/store/chatStoreRuntime.ts`, moving legacy-row filtering, manual-end timer bookkeeping, and day-rollover refresh orchestration out of `src/store/useChatStore.ts` so the chat store is back under the hard max-lines pre-commit limit without changing chat behavior or contracts.

- 2026-07-26: Fixed Growth todo timer completion desync across Growth -> Chat. Completing a started todo from the Growth list now ends the original linked timeline activity instead of creating and ending a second synthetic completion card, `useChatStore.endActivity()` now persists the full ended message through the existing `chat.upsert` durability path with pending/synced state updates, and chat cloud/local merge now preserves a locally ended pending card over a stale cloud `is_active=true` row until sync catches up. Regression coverage was added in `src/store/useChatStore.integration.test.ts` and `src/store/chatSyncHelpers.test.ts`.

- 2026-07-24: Fixed the Report root snapshot backfill serverless crash on `/api/plant-generate`. `src/lib/plantRootSnapshot.ts` now uses explicit ESM `.js` import specifiers for its `rootRenderer` and plant-type dependencies, matching the serverless runtime path resolution used by `api/plant-generate.ts` / `src/server/plant-shared.ts` and preventing `ERR_MODULE_NOT_FOUND` when `snapshot_existing` auto-runs on report open.

- 2026-07-24: Switched Magic Pen remote parsing from the exhausted Qwen/Zhipu path to the repo's existing DeepSeek OpenAI-compatible runtime (`deepseek-chat` by default). The client parser now auto-corrects Han-script input to `lang='zh'` before both remote parse and local fallback, preventing English UI language from sending Chinese Magic Pen notes through EN prompts/rules when providers fail.

- 2026-07-24: Expanded the English stretched-word mood fallback for ordinary record input. The EN mood-pattern path now normalizes a small whitelist of elongated intensifiers (`sooo/reeeally/veeery/quiiite`) and high-value mood adjectives (`goooood/greeeat/happppy/tiiiired/saaad`) before sentence-level mood matching only, so those forms stay `standalone_mood` without changing activity/history parsing or stored user text. Regression coverage was added in `src/services/input/liveInputClassifier.i18n.test.ts`.

- 2026-07-24: Fixed iOS Capacitor My Diary save keyboard dismissal on the Report root plant surface. Tapping Save now completes the existing note persist path, exits edit mode, and explicitly dismisses the focused textarea / native iPhone keyboard together, while guarding the blur-triggered autosave path from double-saving during the close sequence.

- 2026-07-24: Reworked annotation suggestion routing to stop mixed-source todo jumps. Suggestion mode now uses its own companion system prompt instead of the plain-annotation prompt, forced suggestion fallback returns one whole payload (`content + actionLabel + target`) from a single source, todo targeting now trusts `todoId` as the sole locator and rewrites `todoTitle` from the canonical pending-todo row, and allow-suggestion mode no longer swaps in a different fallback todo when a suggested target is invalid.

- 2026-07-24: Fixed latest activity->mood reclassify state repair. When a misclassified activity card is converted back into a mood card, the adjacent previous activity now restores both `duration=undefined` and `isActive=true`, while the converted mood card explicitly drops active state. Reclassify also updates `dateCache` and persists `is_active` / `detached`, preventing the previous activity timer/end button from disappearing again after date switches or reloads.

- 2026-07-24: Simplified the Report / Diary header's Diary Book entry to an icon-only `44x44` book button on both the root report page and persistent diary detail header. The localized label remains in `aria-label` / `title`, removing language-length pressure from the top bar without changing the open-Diary-Book behavior.

- 2026-07-24: Replaced Magic Pen's keyword-only remote-failure fallback with one conservative ZH/EN/IT semantic classifier. It segments multilingual clauses, reuses shared activity/mood lexicons, distinguishes realtime/past/future/action/mood/intent/wish/negation/cross-day evidence, requires action context before creating a todo, and preserves ambiguous text for review. Chinese `得` no longer acts as a standalone duty signal; English/Italian complex notes can recover current activity/mood, future todos, and past backfills locally.

- 2026-07-24: Hardened Magic Pen multilingual and complex-sentence parsing. AI-routed inputs now default to Qwen `qwen-plus`, reject semantically empty/low-coverage/missing-time/under-split JSON before trying Zhipu, preserve the complete original input after provider exhaustion, and no longer silently truncate requests at 500 characters. The existing high-confidence realtime auto-write gate remains unchanged.

- 2026-07-24: Reduced the Report root activity/mood eco-sphere charts from 150px to 140px and unified data, empty-transparent, movement-boundary, and collision sizing through one shared constant; ring radii and label size scale with the new visual size.

- 2026-07-24: Removed the full observation diary's fixed character/word slicing. Full diary generation now uses a soft 2-4 paragraph target, retries once when the provider stops early or the final sentence is incomplete, and refuses to persist a second incomplete result. Diary detail first-page analysis now wraps in full with vertical scrolling on shorter screens, while todo completion and habit stars remain separate secondary statistic lines.

- 2026-07-24: Locked generated observation diaries against startup sparse-report repair and later same-ID updates. Report hydration, cloud fetch, Realtime, Diary Book, and detail navigation now resolve same-day duplicates through one deterministic preference rule, while both report surfaces share one observation-text resolver and the same existing localized loading/fallback copy.

- 2026-07-24: Fixed Diary todo/habit insights being cut mid-word by the former shared 20-character slice. Short insights now use complete compact sentences (up to 8 words for English/Italian and a 20-character safety budget for Chinese), both Diary surfaces preserve normal word wrapping, and stored v1 first-page snapshots upgrade once from their frozen counts before remaining immutable as v2.

- 2026-07-24: Unified historical plant reads under `usePlantStore` with account-scoped date caching, range request dedupe, and month preload before Diary Book opens; Report detail and viewer no longer own separate caches or clear a visible plant during reconciliation. Daily diary generation now persists an immutable first-page snapshot for activity, mood, todo, and habit charts/counts/copy, and both diary surfaces consume it; legacy generated reports freeze a deterministic snapshot from their stored report stats on first open.

- 2026-07-24: Matched the persistent diary header controls back to the original Report header geometry: Calendar remains `44x44`, Diary Book is again a `44px`-high text button, and narrow screens move the title left to avoid overlap. The card-only plant popup now saves its current side after a stationary 650ms long press with haptic feedback and suppresses the following flip click. Diary detail seeds plant data from the true current-day persisted plant or a user/date-scoped session cache, preserving cached content while cloud history reconciles and allowing the offscreen second-page image to preload.

- 2026-07-23: Restored both Calendar and Diary Book controls to the persistent today-diary header. Calendar rendering now lives outside the pre-diary plant-page branch so it opens from either report surface. The detail plant popup now centers only the flippable card over the backdrop, omitting the former white sheet and save action while preserving close, backdrop dismiss, and frozen root behavior.

- 2026-07-23: Made a generated today diary the persistent `/report` primary surface. Report entry resolves the existing daily report during the first render instead of briefly mounting the plant card and handling a later query action; diary generation enters page 2 and no longer auto-slides after completion. The primary detail stays inside the report frame with bottom navigation available, its header opens Diary Book instead of closing to the plant surface, and its plant image opens the frozen flippable card whose backdrop returns to the same detail page.

- 2026-07-23: Moved the localized plant registry name from the line below `PlantFlipCard` into a compact centered bottom metadata row beside the date, sharing the same subdued color and sizing; the export-only front uses the same layout, while the root back, diary detail photo label, and generation data remain unchanged.

- 2026-07-23: Hardened the daily-plant lock contract. Manual and evening-reminder plant actions now show the existing irreversible confirmation before generation; generated records persist the exact root segments, direction order, and activity-detail snapshot inside `root_metrics`, while legacy records lazily freeze their current cloud reconstruction on first open. Plant observation copy now has card-sized server limits with retry/fallback, and historical overlong copy renders as a sentence-aware compact version without an ellipsis.

- 2026-07-23: Fixed recurring `moods` 409/23503 sync failures caused by local mood metadata outliving its parent message. Activity deletion now clears matching local/cloud mood rows and mood outbox entries; auth upload and outbox replay verify parent messages across local messages, date cache, pending chat writes, and cloud before pruning only confirmed orphans. Standalone `is_mood` messages and unresolved offline parents are retained.

- 2026-07-23: Added App-to-App routine reminder response synchronization. Concrete reminder occurrences now use a local-date/type/scheduled-time key, responses persist idempotently in `reminder_responses` with offline outbox retry, and login/foreground/network/Realtime merges suppress matching popups and cancel matching local notifications where the OS permits.

- 2026-07-23: Fixed generated activity cards remaining after a completed Growth todo is unchecked. `deleteActivity()` now removes the message from the active timeline and every persisted date-cache bucket atomically, preventing date switches or reloads from restoring the withdrawn activity.

- 2026-07-23: Improved compact Growth todo-card touch accuracy without removing whole-card detail expansion. Completion/start/focus keep their visual sizes but now use 44px touch targets; the right action cluster absorbs near misses, and pointer-origin tracking prevents a press that starts on an action then drifts outside from expanding the card.

- 2026-07-20: Removed the Xcode Swift concurrency warning in `SeedayIAPPlugin.swift` by moving StoreKit transaction listener JS notifications into a `@MainActor` helper and using a background-priority `Task` instead of `Task.detached` with nested `MainActor.run`; StoreKit purchase/restore payloads and JS event name are unchanged.

- 2026-07-20: Split `useTodoStore` sync/cascade helper logic into new `src/store/todoStoreSync.ts`, bringing `src/store/useTodoStore.ts` back under the hard max-lines pre-commit limit without changing todo behavior or contracts.

- 2026-07-20: Fixed the remaining Growth todo delete resurrection races beyond the earlier durable cloud-delete patch. `fetchTodos()` now re-applies the latest local delete tombstones when an in-flight refresh finishes, retains aged tombstones while a matching `todo.delete` outbox entry still exists, and `useRealtimeSync` now ignores late todo `INSERT/UPDATE` events for tombstoned IDs so deleted tasks do not pop back immediately or after foreground refresh; focused regressions cover stale-fetch and late-realtime cases.

- 2026-07-20: Expanded English activity/mood evidence with the existing MIT `compromise` dependency, narrowed to `compromise/two`: POS/root grammar now covers phrasal verbs, movement destinations, action objects, location phrases, short noun/title input, mental-state overrides, contracted future and broad negation. Exact matches from the latest 50 local activity messages add non-persisted history evidence. Ordinary output remains strict three-way and Magic Pen remains four segment kinds.

- 2026-07-20: Fixed successful TestFlight/Sandbox IAP purchases failing membership activation after Apple Production lookup returned HTTP 401. `/api/subscription` now uses Apple's current StoreKit API domains, creates a fresh JWT per upstream request, and tries Sandbox after either Production 401 or 404; focused coverage locks the 401-to-Sandbox fallback while the native purchase/request contract remains unchanged.
- 2026-07-20: Added old-password verification to Profile password changes for email-password users. `ChangePasswordPanel` now requires the current password, verifies it with Supabase `signInWithPassword` for the current account email, and only then calls `updateUser({ password })`; set-password flow for non-email identity accounts is unchanged.
- 2026-07-20: Softened Growth todo card bottom shadow into a gray-green tint via a shared `TODO_CARD_SHADOW` constant, enlarged the left completion checkbox from 16px to 20px with a finer border, and increased the right-side priority/start/focus visuals with wider spacing; card shape and interactions are unchanged.
- 2026-07-20: Tuned Report visuals per design feedback: the root-page soil image is taller by moving the soil canvas top offset from 130px to 106px and increasing the outer root canvas clamp to `320px/calc(100% - 120px)/540px`; the diary detail activity/mood donut charts render at 0.9x their previous size. Eco-sphere charts above the soil remain 150px.
- 2026-07-20: Fixed persistent "同步失败 1" caused by annotation outbox retries colliding with an already-written Supabase row. `annotation.insert` retry now uses `upsert(onConflict: id)`, so duplicate `annotations_pkey` conflicts are treated idempotently while preserving the same annotation ID/content.
- 2026-07-20: Fixed unstable auth avatar hydration/update behavior. `useAuthStore` snapshots now reuse a user-scoped cached avatar URL before background `user_profiles` refresh finishes, `updateAvatar()` now shows the cropped image optimistically and syncs the final storage URL back into both `user_profiles.avatar_url` and Auth metadata `avatar_url`, and focused tests now lock the cache + metadata sanitizer paths so login no longer flashes an old/default avatar as often.
- 2026-07-19: Fixed Growth todo parent/subtask delete consistency. `useTodoStore.deleteTodo()` now cascades parent deletes through all descendant subtasks, and `fetchTodos()` now treats legacy orphan subtasks as delete candidates instead of stripping `parentId` and promoting them into top-level todos after refresh; regression coverage now locks both paths.
- 2026-07-19: Started the unified account-state migration for onboarding and membership snapshots. Added `user_account_state` schema/scripts plus frontend helpers/store wiring so route guards now read `useAuthStore.accountState.onboardingStatus` instead of the old `created_at + profile/local flag` mix; onboarding progress/completion writes a user-scoped pending account-state locally first, then syncs cloud, and `/api/subscription` now mirrors trial/plan snapshots into the same table.
- 2026-07-19: Fixed chat activity-card second-image uploads showing the first image twice. Image uploaders now pass an explicit `imageUrl` / `imageUrl2` slot instead of faking a second message ID, storage/outbox reupload paths now differ per slot, and `updateMessageImage()` keeps `messages` plus `dateCache` in sync so newly confirmed second photos persist correctly in the timeline.
- 2026-07-19: Added the current plant's localized registry name as small text beneath the generated plant card and beneath the plant photo in Diary detail. The name is resolved from the existing ZH/EN/IT plant registry by `plantId`; plant generation, artwork, card actions, and diary content are unchanged.
- 2026-07-19: Added a shared 60-second resend cooldown to both email signup verification screens. The initial successful code request and every successful resend restart the timer; while active, the resend control is disabled and displays the remaining seconds using the existing translated resend label.
- 2026-07-19: Fixed cross-account auth profile retention during initialization and session refresh. `useAuthStore` now preserves an in-memory `userProfileV2` only when the previous and current authenticated user IDs match, so a newly selected account cannot inherit another account's `onboardingCompleted` state; same-account refresh fallback remains unchanged.
- 2026-07-17: Fixed post-purchase IAP activation returning HTTP 400 after a successful StoreKit transaction. `/api/subscription` now emits the Apple App Store Server API ES256 JWT signature in the JWS-required IEEE-P1363 format instead of Node's default DER encoding; a regression test verifies the 64-byte signature and public-key validation. Native StoreKit purchase, product IDs, and membership UI are unchanged.
- 2026-07-17: Made the Report root page height responsive to its actual content viewport instead of global `vh`. The root canvas now uses `clamp(300px, calc(100% - 136px), 520px)`, keeping Generate Plant higher and ensuring the My Diary heading plus the complete first placeholder line remain visible on iPhone layouts with different safe areas and bottom-nav insets.
- 2026-07-17: Enlarged only the two floating activity/mood donut charts above the Report soil by 50%, from `100px` to `150px`. Their inner/outer radii, labels, and motion bounds scale with the chart while colors and soil layout remain unchanged.
- 2026-07-17: Removed the middle-edge `‹ / ›` controls from both Diary detail pages. The two-dot indicator, horizontal swipe navigation, entry motion hint, and top back/close controls remain unchanged.
- 2026-07-17: Fixed edited routine reminders while the app stays foregrounded and duplicate cold-start confirmations. Changing a routine trigger time now re-arms only that reminder type and uses the trigger timestamp in foreground popup dedupe keys; notification confirmation also has a 10-second process-level claim guard so store hydration cannot replay the same native callback into a second activity card.
- 2026-07-17: Growth collapsed todo cards keep the compact roughly 40px row, but title/due text and the right-side priority/start/focus visuals are restored to their standard sizes. The ambient shadow is tightened to `6px/3px`; expanded cards use a fixed `22px` radius, matching the compact card's visible curvature without scaling the arc with panel height. Radius changes are no longer animated; editor controls and the quick-add row remain unchanged.
- 2026-07-17: Growth todo-card vertical spacing was adjusted from `8px` to the user-specified `10px`; no other list layout values changed.
- 2026-07-17: Growth todo completion now preserves the current card order for `700ms` after a check action. The completed visual state appears immediately, then the existing completed-item sorting runs, preventing the card from appearing to disappear or jump before the action is visible.
- 2026-07-17: Fixed duplicate activity timers after routine-notification confirmation: native notification listeners now register once and always use the latest handlers, same-day reminder confirmation is idempotent before timing/chat writes, reminder-generated activity records no longer immediately end their newly started timing session, and cold-start hydration reconciles legacy duplicate active chat cards/timing sessions by keeping only the newest active record.
- 2026-07-16: Ordinary record-input classification is now strict three-way (`new_activity / standalone_mood / mood_about_last_activity`): the legacy mixed local type and write branch were removed, Magic Pen keeps its four AI segment kinds but routes mixed activity+mood evidence to AI before the short-text fast path, and the MIT-licensed `compromise` adapter adds English phrasal-verb evidence so `get up` variants classify as activities. Product/current-state/lexicon/Magic Pen docs and the global document map were synchronized.
- 2026-07-16: Fixed Growth todo delete resurrection for cloud-missed deletes: `useTodoStore.deleteTodo()` now treats 0-row soft-delete responses as failures, queues durable `todo.delete` outbox retries when immediate cloud delete cannot be confirmed, and `fetchTodos()` now flushes outbox before reading cloud todos so one-time tasks deleted offline or during auth/network races no longer reappear on the next login.
- 2026-07-19: Removed todo-delete AI annotation triggering globally: `useTodoStore.deleteTodo()` no longer emits `task_deleted`, annotation trigger typing/weights/default fallbacks were pruned accordingly, and regression coverage now asserts delete-only flows do not call `triggerAnnotation()`.
- 2026-07-15: 修复 Report 日历中今天/未来禁用日期连成白色块的问题：仅在 `report-calendar-frost` 内覆盖 `react-calendar` 的默认禁用底色，使日期按钮恢复透明外观；日期禁用逻辑、选中态和全局玻璃按钮 base 均保持不变。
- 2026-07-15: Fixed Diary Book occasional future-blank landing: report calendar now disables today/future daily cells instead of allowing accidental future `daily` report generation, and Diary Book initial open now resolves to the latest non-future daily report with real diary signals before falling back to the latest non-future placeholder; added `reportPageHelpers` regression coverage for future-date blocking and initial-target selection.
- 2026-07-15: Fixed new-user onboarding bounce after Growth daily-goal popup: route guards now treat `onboardingCompleted` evidence as sticky across auth refreshes (cloud profile, pending local profile, and user-scoped local completion flag), `applyUserSnapshot()` no longer clears a known profile just because refreshed Auth metadata lacks `user_profile_v2`, and Growth daily-goal popup evaluation now persists by user/day in `useGrowthStore` instead of volatile `sessionStorage` so iOS foreground restores stop re-triggering the popup + onboarding flash loop.
- 2026-07-15: Growth 瓶子横向列表隐藏系统粗滚动条，改为居中的短款半透明圆角滑动指示器；指示器跟随横向进度并在停止滑动 650ms 后淡出，不改变瓶子尺寸、间距和原生滚动行为。
- 2026-07-15: Growth 目标瓶与习惯瓶视觉区分：新增 `src/assets/growth/bottle_goal.png`，仅 `type === 'goal'` 的瓶子使用新瓶身；习惯瓶及瓶内星星图片、散布逻辑保持不变。
- 2026-07-15: Diary 详情双页页头调整：日期横线下新增两点分页指示器，当前页显示实心；第一页右边缘显示低透明度 `›`，第二页左边缘显示低透明度 `‹`，统一放大为 `32px`，无圆形背景并垂直居中；首次进入第一页时内容与箭头共同轻微左移回弹一次，顶部导航及横向滑动逻辑不变。
- 2026-07-14: Report 根系画布修复宽屏错位：土壤左右改为与标题一致的 `16px` 留白；根系保持原始 `360 x 520` 比例，不再随宽屏横向拉伸，并通过响应式坐标计算将根系起点持续锚定在土壤表面中央。根系角度、长度与活动数据未改动。
- 2026-07-14: 修复线上 Growth 页面渲染失败：`useReminderSystem` 在保留今日计时加载逻辑时漏掉了 `useTimingStore` import，Safari 运行到该 effect 时抛出 `Can't find variable: useTimingStore`；现已补回导入，不改提醒逻辑或页面样式。
- 2026-07-13: Completed an as-is audit of activity/mood classification and GitHub OSS research in `docs/ACTIVITY_MOOD_CLASSIFICATION_CURRENT_STATE.md`: documented the local rule/evidence/write pipeline, traced `get up` to the zero-evidence `ambiguous_default_to_mood` fallback, separated intent routing from activity-category and mood-tag classification, and shortlisted commercially usable NLP/lexical/classifier projects with recommended integration stages.
- 2026-07-15: Fixed chat manual time-edit end-state drift: ongoing activities now stay ongoing when users only adjust the start time, but become explicitly ended once users edit the end time; `updateActivity()` now syncs both `dateCache` and cloud `is_active` so the next activity no longer rewrites a manually set end time, and the edit modal now defaults an ongoing card's end time to the current moment instead of mirroring the start time.
- 2026-07-13: Auth signup OTP feedback strengthened: email-code signup now keeps a stable sent-code card tied to `pendingSignUpEmail`, shows the concrete target email in both `AuthPage` and onboarding `StepAuth`, preserves the reminder across verify failures, and aligns OTP UI details (6-digit input clamp, verify CTA, resend entry, placeholder) to reduce the “code sent but no reminder” confusion.
- 2026-07-14: Growth `Add Task` 弹窗的重要程度选项已与待办卡片展开态共用同一份选中颜色映射：High 粉色、Medium 黄色、Low 绿色；新增 `growthTodoPriorityStyles.ts` 作为两处唯一样式来源，Repeat 频率按钮继续保持蓝色。
- 2026-07-14: Chat 活动卡片内心情备注右侧的转换按钮已改为复用拍照按钮的 `showActionButtons` 显示条件：点击卡片后出现，点击卡片外空白处消失；转换逻辑、按钮样式及只读状态保持不变。
- 2026-07-13: 全应用公共玻璃 base 已改为显式视觉外壳接入：`src/index.css` 仅对 `.app-glass-button` 提供双层渐变、透明细边框、外阴影和无磨砂默认值，弹窗公共按钮与心情标签等有圆形/圆角矩形外壳的按钮接入该类；月份标题、无框图片、纯文字与纯图标触发器不再因原生 `<button>` 标签被误套外壳。
- 2026-07-13: 公共玻璃按钮 base 已按确认版更新：移除白色 `inset` 内高光与 `blur/saturate` 磨砂滤镜，新增可由 `--app-glass-*` CSS 变量换色的双层渐变背景结构；现有按钮可保留各自背景覆盖，不固定为单一颜色。同步清理两个 Profile 派生玻璃样式中重新写入的内高光。
- 2026-07-13: Profile 页 AI 角色选择按钮新增局部视觉预览：只调整 `AIModeSection` 选中态，改为日历选中态结构的绿色双层渐变，去掉内高光与磨砂滤镜；公共玻璃 base、其他 Profile 按钮、按钮颜色和圆角均未改动。
- 2026-07-13: Chat 心情标签再次统一：`MoodPickerModal`、`EventCard` 与旧列表 `MessageItem` 现在共用同一个按钮 class 与 `getMoodGlassStyle()`；移除活动卡片残留的旧手写渐变。`calm/down` 与 `bored/tired` 色组进一步拉开，并参考首页日历选中态，将左上纯白高光改为浅化后的心情色，保留公共玻璃 base 的边框、阴影与磨砂参数。
- 2026-07-13: 心情标签玻璃样式继续微调：`src/lib/moodColor.ts` 中左上主高光白色透明度已下调，减弱 mood pill 左上发亮感；同时 mood 色板重新拉开到更明显的马卡龙区分，避免 `calm/down` 与 `bored/tired` 等档位过于接近。
- 2026-07-13: 继续修正首页心情弹窗“选中态始终同一色”问题：确认 `MoodPickerModal` 已切到 `getMoodGlassStyle()` 后，又补齐 `src/lib/moodColor.ts` 中缺失的 `getMoodGlassStyle()` / `getMoodTextColor()` / `anxious` 固定色，避免弹窗拿到旧版单色逻辑。
- 2026-07-13: 修正首页心情弹窗残留旧版统一蓝色选中态：`src/features/chat/MoodPickerModal.tsx` 已移除 `APP_SELECTED_GLOW_*`，改为按 `getMoodGlassStyle()` 为不同 mood 分配颜色，并与外层活动卡片 mood 标签共用同一套颜色来源。
- 2026-07-13: 首页活动流右侧心情标签按钮壳子继续对齐到心情弹窗选中按钮：`src/features/chat/MessageItem.tsx` 已直接改用与 `MoodPickerModal` 同级的 `rounded-full border px-3 py-1.5 text-xs shadow-sm transition-colors` 结构，并把字体族放到按钮本体上，减少肉眼观感差异。
- 2026-07-13: 首页活动流右侧心情标签继续收口：`src/features/chat/MessageItem.tsx` 中列表态 mood 按钮已改为直接复用 `getMoodGlassStyle()`，与心情弹窗选中按钮保持同一套质感、边框和阴影，不再使用简化纯底色版本。
- 2026-07-13: 公共玻璃按钮壳子继续扩展到四个导航页与次级页面：将 `APP_GLASS_BUTTON_BASE_STYLE` 真正接入 Growth 新建瓶/瓶子详情/待办弹窗/每日目标弹窗/专注结束按钮、Report 植物生成与日记相关按钮、Diary shelf/viewer 顶部按钮、Profile 信息页关闭按钮与删除账号弹窗，并让 `APP_GREEN_GLASS_BUTTON_STYLE`、`APP_PROFILE_JELLY_BUTTON_STYLE`、`APP_PROFILE_JELLY_TOGGLE_ON_STYLE` 统一直接继承同一套 base 参数，保持原颜色与圆角不变。
- 2026-07-13: 根系方向设置弹窗右侧选择框语言宽度微调：中文从 `100px` 调整为 `110px`，意大利语从 `160px` 调整为 `155px`，其他语言仍为 `140px`。
- 2026-07-13: 根系方向设置弹窗右侧选择框改为按语言适配固定宽度：中文 `100px`、意大利语 `160px`、其余语言保留 `140px`。
- 2026-07-13: 按用户明确指定，根系方向设置弹窗右侧选择框固定宽度已改为 `140px`。
- 2026-07-13: 根系方向设置弹窗右侧选择框继续缩短：在上一轮基础上再次下调固定宽度，进一步压缩 `Entertainment` 后的空余留白。
- 2026-07-13: 根系方向设置弹窗右侧选择框宽度再次明显收短：固定宽度进一步下调到接近 `Entertainment` 文案占用长度，避免用户侧“看不出变化”。
- 2026-07-13: 根系方向设置弹窗右侧选择框宽度已从偏长版本继续收短，固定宽度下调到更接近最长选项文案的适配长度，避免英文/意大利语版本视觉过长。
- 2026-07-13: 根系方向设置弹窗中，英文/意大利语版本右侧选择框宽度已固定为统一长度，避免因 `Entertainment` / `Work & Study` / 意大利语长词导致不同项宽度忽长忽短。
- 2026-07-13: 根系方向设置弹层中，右侧下拉选择胶囊的文字样式已对齐外侧方向标签：从 `text-xs font-semibold` 调整为 `text-[13px] font-medium`，与“左 / 中偏右 / 右”等文案保持一致。
- 2026-07-13: 按用户要求单独回调 Profile 页“选择陪伴伙伴”按钮圆弧：该组按钮恢复原来的较小圆角（约 `rounded-lg`），不再跟随 Profile 其余按钮的 `50px` 圆弧；其他按钮保持现状。
- 2026-07-13: Profile 页按钮圆弧按用户要求统一收口到 `50px`：已覆盖 AI 角色按钮、陪伴频率按钮、Routine 页按钮、保存/反馈/地区/会员/密码/删除账号等主要按钮；卡片与输入框圆角暂未跟随此轮调整。
- 2026-07-13: 修正 Profile 果冻按钮“颜色被洗浅”问题：保留 `APP_PROFILE_JELLY_BUTTON_STYLE` / `APP_PROFILE_JELLY_TOGGLE_ON_STYLE` 的果冻壳子结构，但将底色恢复到 Profile 原先绿色体系（按钮底色回用 `APP_GREEN_GLASS_BG`，开关开启态回用 `APP_GREEN_TOGGLE_ON_STYLE` 的绿色）。
- 2026-07-13: 按用户确认，将 Chat 心情按钮那套“果冻质感”壳子移植到 Profile 页现有绿色按钮：新增 `APP_PROFILE_JELLY_BUTTON_STYLE` / `APP_PROFILE_JELLY_TOGGLE_ON_STYLE`，并接入 AI 角色、陪伴频率、Profile 内保存按钮、反馈/帮助/地区按钮及相关绿色开关；除颜色外沿用同一套边框、blur/saturate、阴影与渐变结构。
- 2026-07-13: Chat 首页活动卡片右上角相机按钮与心情标签按钮已按用户要求改为“除颜色外，直接套用公共玻璃按钮壳子代码”：边框、阴影、blur/saturate 参数不再做近似微调，仅保留各自蓝色/心情色彩。
- 2026-07-13: Chat 首页活动卡片右上角相机按钮与心情标签按钮已继续向公共玻璃按钮壳子收口：统一更强的边框高光、20px 级 blur/saturate 与内侧高光阴影，保留各自原有蓝色/心情色彩区分，不改右侧关闭按钮。
- 2026-07-13: 按用户确认扩展到全应用范围：现有绿色主按钮、绿色选中态按钮与 Profile 内绿色开关已统一收口到同一套共享参数，核心公共源集中到 `src/lib/modalTheme.ts`（绿色玻璃背景/边框/阴影/文字/开关开启态）。
- 2026-07-13: Profile 页 AI 角色选择按钮选中态外壳已进一步对齐 `Companion frequency` 的 `High` 按钮：保留头像/名称内容不变，仅将选中态渐变、边框与阴影切换到同一套按钮参数，缩小两组控件的视觉差异。
- 2026-07-13: Profile 页 AI 角色选择按钮外层结构已按用户给定按钮模板替换：统一为 `rounded-lg border py-1.5 text-xs font-medium transition-all` 这一组壳子，同时保留头像/名称/锁图标内容。
- 2026-07-13: 按用户收窄范围，仅调整 Profile 页两个开关与 `High` 按钮颜色到 `#D0E6A1` 参考绿色；其余样式结构保持不变。
- 2026-07-13: 继续按设计统一绿色按钮到 `#D0E6A1` 系列：补齐 Profile AI 角色选择按钮选中态，以及 Report/Diary 页下方绿色按钮（`Generate Plan` / 早提示确认 / 日记保存）到同一组绿色玻璃参数。
- 2026-07-13: 按用户要求回引入按钮公共“底层壳子” base：将 `border / boxShadow / backdropFilter / WebkitBackdropFilter` 抽到 `src/lib/modalTheme.ts` 的 `APP_GLASS_BUTTON_BASE_STYLE`，并接入现有主按钮、关闭按钮、次按钮及已落地的顶部玻璃按钮；外形和颜色保持各自原样。
- 2026-07-13: Profile 页 AI 角色选择按钮已回调为“只换色、不加亮”版本：保留原选中态高光结构与阴影强度，仅将绿色替换到 `#D0E6A1` 参考色系。
- 2026-07-13: Profile 页 AI 角色选择按钮选中态已切换到参考绿 `#D0E6A1` 系列，玻璃渐变与阴影同步换成该色阶。
- 2026-07-13: Growth 展开半卡片中的重要程度 `medium` 选中态黄色已切换到参考色 `#FEFFAF` 系列，对应玻璃渐变与阴影同步改为该色阶。
- 2026-07-13: Diary 页右上角两颗按钮左侧主高光透明度已从 `0.92` 下调到 `0.80`，仅收弱表层左端亮度，其余渐变/磨砂参数保持不变。
- 2026-07-13: Diary 页左侧日历按钮现已追平右侧 `Diary Book` 按钮：绿色、渐变停靠点、边框高光、阴影与轻磨砂参数统一，右上角两颗按钮当前为同款样式。
- 2026-07-13: Diary 页 `Diary Book` 顶部按钮参数再次收口：保留当前 `#D0E6A1` 绿色与轻磨砂 `blur/saturate` 设置，仅将渐变停靠点、边框高光和主体阴影回调到用户确认版 `greenGlassStyle` 数据。
- 2026-07-13: Diary 页 `Diary Book` 顶部按钮继续微调：减弱左侧高光（左端浅色与边框亮层透明度下调），同时提升轻磨砂质感（blur 提高、saturate 收低，并加入更淡的内侧高光）。
- 2026-07-13: Diary 页 `Diary Book` 顶部按钮颜色单独回切到设计指定绿 `#D0E6A1`，保持与左侧日历按钮同类玻璃外壳，但右侧按钮绿色层次恢复为参考图色阶。
- 2026-07-13: Diary 页 `Diary Book` 顶部按钮已与左侧日历按钮统一外观样式：当前两者共用同一套 header button 玻璃外壳，仅保留图标/文案差异。
- 2026-07-13: `Diary Book` 顶部按钮视觉再次细调：绿色基准改为 `#D0E6A1`，并加入轻微磨砂质感（更柔的 blur/saturate + 更淡的内侧高光），保留原有绿色玻璃按钮方向但雾感更轻。
- 2026-07-13: Diary 页右上角日历/日记本按钮颜色进一步校准到统计环绿色系，当前改为和 activity donut 主绿 `#D5E8CE` 同档的浅绿玻璃渐变，而不是沿用 growth CTA 的偏黄绿。
- 2026-07-13: Chat 活动卡片心情标签也已补齐玻璃化：标签本体从半透明纯底改为带边缘高光、色调渐变与轻阴影的玻璃胶囊样式，和右上角功能按钮质感统一。
- 2026-07-13: Chat/Diary 按钮玻璃质感补齐：`EventCard` 右上角照片上传与转心情按钮改为带浅色边缘高光的彩色玻璃圆按钮；`ReportPage` 顶部日历/日记本按钮统一到共享绿色玻璃 CTA 风格。
- 2026-07-13: Growth 页面绿色玻璃 CTA 统一继续扩展到 `AddGrowthTodoModal` 与 `DailyGoalPopup` 的主确认按钮；当前 growth 内常用确认动作基本都已对齐到同一套 `#D0E6A1` 玻璃参数。
- 2026-07-13: Growth 新建 habit 后的自动建待办确认弹窗主按钮也已并入确认版绿色玻璃 CTA，和瓶子详情、新建瓶弹窗、发送按钮保持一致。
- 2026-07-13: Growth/Chat 绿色玻璃 CTA 样式继续统一：将确认版 `#D0E6A1` 按钮参数抽到 `src/lib/modalTheme.ts` 公共常量，并同步应用到瓶子详情弹层主按钮与首页输入框发送按钮，保证瓶子/发送主动作视觉语言一致。
- 2026-07-13: Growth 习惯目标瓶右侧增加按钮已对齐新建养液瓶弹窗确认版绿色玻璃参数：沿用 `#D0E6A1` 主色与同一套双层渐变/边框高光/阴影数据，统一页面内瓶子相关 CTA 视觉语言。
- 2026-07-13: Growth 新建养液瓶弹窗按钮样式继续对齐：`AddBottleModal` 中 `Type` 选中态与 `Save` 主按钮统一改为 `#D0E6A1` 档绿色玻璃质感，保留原有轻透渐变层次，仅调整色阶与按钮一致性。
- 2026-07-13: Growth 顶部“习惯目标”副标题改为按需提示：默认不再常驻显示 `growth_bottle_section_hint`，改为点击标题后在标题右侧弹出小浮层，3 秒未操作自动消失，点击空白区域也会关闭。
- 2026-07-10: Chat 首页活动卡手动结束按钮新增 3 秒误触撤销窗口：首次点击仅进入 `pendingManualEnds` 灰态缓冲，3 秒内再次点击可取消并继续沿用原计时；超时后才真正调用 `endActivity()`，避免 todo 完成/星星发放/annotation 等副作用过早落地。
- 2026-07-13: Fixed overlapping active activity cards across chat/todo/focus/reminder entry points: `sendMessage()` now closes all ongoing activities before opening a new one, timeline manual insert/edit blocks ranges that conflict with an ongoing activity, and reminder confirm/manual-input flows now share one timing+chat helper so cold-start notification confirms and deny->custom-input both keep timing sessions and chat cards in sync.
- 2026-07-10: Fixed AI diary English word splitting in report diary surfaces: `ReportDetailModal` observation text no longer uses `wordBreak: break-all`, and `DiaryBookViewerPageContent` now keeps Chinese justified while EN/IT use left-aligned wrapping to avoid narrow-column word fragmentation.
- 2026-07-10: Split `DiaryBookViewer` page-content/render constants into `DiaryBookViewerPageContent.tsx` and `diaryBookViewerTheme.ts`, bringing `src/features/report/DiaryBookViewer.tsx` back under the max-lines pre-commit hard limit without changing viewer behavior.
- 2026-07-10: Updated report plant->diary flow: after today's plant card appears, tapping the card CTA now reuses `ReportPage`'s existing today-diary open path so the app opens the diary detail page/modal directly instead of generating in place without navigation.
- 2026-07-13: Updated report diary-return flow: once today's AI diary finishes generating from the plant CTA, the modal pauses on page 2 for 2 seconds and auto-slides back to page 1; after a diary exists, the bottom-nav report button now deep-links straight into today's page-1 diary detail instead of reopening the plant root surface.
- 2026-07-10: Fixed recurring todo "Delete all future" from a completed instance: the action now removes the recurrence template and the currently selected completed instance, while preserving older completed history.
- 2026-07-10: Fixed chat activity card image reflow: when image 1 is deleted, any remaining image 2 now shifts into the first visible position instead of staying stranded on the right.
- 2026-07-10: Fixed chat activity card image-slot rendering: removing image 1 no longer hides image 2; added `eventCardImages` regression coverage for the second-image-only state.
- 2026-07-10: Fixed English diary activity/mood copy fallback: diary book/detail views now recompute localized activity and mood summaries when stored summaries are from another language, and `/api/diary` now localizes raw-input/date/history prompt labels for EN/IT.
- 2026-07-10: Chat neutral placeholder English copy polish: `chat_placeholder_neutral` now uses "Capture this moment, the tree will remember it" in `src/i18n/locales/en.ts`; ZH/IT were left unchanged.
- 2026-07-07: Supabase/iOS startup diagnostics round 1: app initialization now opens after session restore + storage scope + local cache rehydrate, while cloud refresh, local-to-cloud sync, outbox flush, streak, and deletion checks run in background with per-stage diagnostics. Added request timing/requestId logging for Supabase and `/api/*`, detailed auth/outbox/payment/chat diagnostics, and user-visible failure messages for startup/error-boundary/retry surfaces. Next step: extend the same requestId + structured logs to remaining Vercel endpoints and add business-level logs to Todo/Growth/Report/Mood stores plus native iOS WebView startup logs.
- 2026-07-07: Auth metadata shrink follow-up: added SQL and frontend support to move growing `login_days`, `user_profile_v2`, and `long_term_profile_enabled` out of JWT-backed Auth metadata into `user_login_days` and `user_profiles`. Frontend now writes these tables first, uses metadata only as migration fallback, and keeps local-first profile UX.

- 2026-05-05: 日记长度与 Agnes 输出结构收口：`/api/diary` 新增长度最高优先规则（随语言限制正文长度）并在服务端增加超长兜底裁剪（保留落款）；Agnes 三语 diary prompt 删除“正文后【】小标题板块”要求，改为单段正文；Report 日记观察区补滚动兜底避免长文被裁切
- 2026-05-05: Magic Pen 时间冲突规则回调：允许与已完成活动重叠写入（交给 `insertActivity` 自动切分），禁止与进行中活动重叠；batch 内重叠仅标记后一条，修复“与其他条目时间重叠”导致频繁写入失败
- 2026-05-04: 日记生成提示文案修正（三语）：修复“生成日记”流程误复用 `plant_generate_already/plant_generate_success` 导致出现“今日植物已生成”；新增 `report_generate_already/report_generate_success` 并同步 ZH/EN/IT，中文已按产品文案更新为“日记已经生成，去日记本里看看吧~”
- 2026-05-01: 日记展示与摘要修复：保留 AI 日记原始换行（修复【】小标题前换行丢失）、优化 `/api/diary` 落款识别避免 Van 双落款、`generateMoodSummary` 增加总时长为 0 兜底避免 `NaN%`
- 2026-05-01: 植物卡片下载导出修复：保存图片改为使用 front export 专用节点（移除“轻点翻转”提示文案、增加底部留白），修复导出图最底行文案被遮挡问题；UI 端保留翻转提示
- 2026-05-01: 帮助与支持底部灰字文案更新（三语）：改为“如需支持请发邮件至 …”；移除邮箱下划线样式；FAQ“取消订阅”改为双入口（App Store 头像→订阅 / 设置→姓名→订阅）
- 2026-05-01: 日记生成按钮 loading 文案缩短并保留人设名（`report_generating` -> `{{companion}} 正在写日记...`），同步 EN/IT
- 2026-05-01: Onboarding StepJournal iOS 键盘抬升修复：输入区底部增加 `var(--keyboard-height)`，键盘弹出时输入框随之上移，避免被 WKWebView 键盘遮挡
- 2026-05-01: 日记按钮规则收口：沿用现有按钮，不新增入口；改为 20:00 后且当日未生成才可点，生成后按钮置灰不可再点（植物翻卡 + 日记详情双入口统一）
- 2026-05-01: Profile 长期画像输入框 placeholder 字号微调为 10px（`UserProfilePanel`）
- 2026-05-01: Profile 长期画像输入框内容字号同步微调为 10px（与 placeholder 一致）
- 2026-05-01: 帮助与支持 FAQ 文案校正：统一“AI 伙伴”称呼；补充编辑/删除分入口说明；补充待办操作、按钮说明、瓶子入口说明；明确每日植物与今日日记 20:00 后可见
- 2026-05-01: 帮助与支持新增“联系我们”展示：面板内直接显示支持邮箱，点击后通过 `mailto:` 打开邮件客户端
- 2026-05-01: Onboarding 地区占位示例按语言本地化：英文改为 `New York or London`，意大利语改为 `Milano`，并移除英文 `e.g.` 后的逗号样式
- 2026-05-01: 帮助与支持文案二次润色：去除生硬破折号、补“消息卡片”措辞、删除重复任务独立条目与瓶子重复问答入口、置顶按钮改为明确动作文案
- 2026-05-01: 帮助与支持待办按钮文案终稿：统一分号节奏，会员能力改为“分步完成”，补充“点击闹钟开启按步骤连续专注模式”
- 2026-05-01: 帮助与支持“瓶子是什么”文案更新为单行：调整为“后续将开放满瓶浇灌周报与月报植物能力，敬请期待”
- 2026-05-01: 帮助与支持三语对齐：英文/意大利文 FAQ 同步中文现状口径（AI 伙伴、消息卡片删除、20:00 规则、待办按钮与连续专注）；联系信息改为底部一行灰色小字，仅保留联系邮箱
- 2026-05-01: 登录页与新手引导登录步骤的树苗图标改为统一图片入口（`/assets/auth-login-mascot.png`），两处视觉保持一致
- 2026-05-01: iOS Review（ASR/NR）代码审计 Round 1.2 完成并回填主台账：新增 10 条已审条款（`2.4.2`、`2.5.3/2.5.4/2.5.6/2.5.9/2.5.11/2.5.12/2.5.13/2.5.16/2.5.17/2.5.18`）；确认 Apple 登录占位 URI 与删除账号主链路已修复；新增高风险项 `R-ASR-004~007`（`forceOnboarding` 生产可触发、`isInspectable` 生产开启、缺少 `PrivacyInfo.xcprivacy`、生产 `console.log`）
- 2026-05-01: iOS Review（ASR/NR）Round 1.3：按产品决策删除 `forceOnboarding` 全部覆盖逻辑（query/env），`R-ASR-004` 标记为已修复
- 2026-05-01: iOS Review（ASR/NR）Round 1.4：删除账号相关文案统一为“立即删除”（中/英/意），隐私政策数据留存口径同步改为“删除后立即永久删除”；新增 `ios/App/App/PrivacyInfo.xcprivacy` 并加入 iOS target resources，`R-ASR-006` 标记为已修复
- 2026-05-01: iOS Review（ASR/NR）Round 1.5：按产品决策暂不调整 `isInspectable`；已清理前端可见日志并统一 `import.meta.env.DEV` 保护（auth/report/annotation/stardust/sync/parser 等路径）
- 2026-05-01: iOS Review（ASR/NR）Round 1.6：补审 `4.5.4`（Push 合规）与 `5.1.2`（数据使用/共享）；确认通知权限非主功能强依赖且权限请求由用户触发，新增提审前人工核对项（ASC 隐私标签与第三方共享披露一致性）
- 2026-05-01: iOS Review（ASR/NR）交接基线更新：`docs/IOS_REVIEW_ASR_NR_AUDIT_SPEC.md` 新增“当前风险状态 + 下个会话接手清单”；明确优先收敛 `R-ASR-005`（`isInspectable` 发布包默认开启）
- 2026-05-01: iOS Review（ASR/NR）Round 1.7：完成 `R-ASR-005` 修复，`ios/App/App/AppDelegate.swift` 中 `webView.isInspectable` 改为仅 DEBUG 开启，发布包默认关闭；主台账 `2.5.1` 结论同步更新为符合
- 2026-05-01: iOS Review（ASR/NR）Round 1.8：继续收敛 `R-ASR-007`，`api/subscription.ts` 新增 `SUBSCRIPTION_VERBOSE_LOGS` 开关并收口详细 IAP/server `console.log`，生产默认关闭详细轨迹日志
- 2026-05-01: iOS Review（ASR/NR）Round 1.9：完成剩余 `ASR & NR` 条款逐条代码审计（清单待审 0）；新增 28 条审计结论与证据路径，提审前人工核对项聚焦 ASC 分类/年龄分级/隐私标签/开发者身份一致性；代码侧剩余风险继续聚焦 `R-ASR-007`（生产日志收口）
- 2026-05-01: iOS Review（ASR/NR）R-ASR-007 前端日志进一步收口：移除非必要前端 `console.log`（chat/magic-pen/store/parser/api-client debug 等），当前 `src/**` 仅保留 server 路径日志待继续复核
- 2026-05-01: iOS Review（ASR/NR）R-ASR-007 server 日志继续收口：移除 `src/server/annotation-handler.ts`、`src/server/annotation-handler-utils.ts`、`src/server/todo-decompose-service.ts` 非必要 `console.log`；当前 `src/**` 已无 `console.log` 残留
- 2026-05-01: iOS Review（ASR/NR）R-ASR-007 持续收口：前端 `useChatStore/useTodoStore` 将生产路径 `console.error` 与 `catch(console.error)` 改为 DEV-only；服务端 `api/report.ts`、`api/classify.ts`、`api/diary.ts`、`api/magic-pen-parse.ts` 错误日志改为结构化摘要（长度/状态码），不再输出原始文本预览
- 2026-05-01: iOS Review（ASR/NR）R-ASR-007 Round 1.12：继续收口前端 store 日志，将 `reportActions`、`authStoreRuntimeHelpers`、`useReportStore`、`useAnnotationStore`、`useStardustStore`、`authDataSyncHelpers`、`authPreferenceHelpers` 的生产路径 `console.warn/error` 改为 DEV-only，减少用户端可见错误对象
- 2026-05-01: iOS Review（ASR/NR）Round 1.13：`src/App.tsx` 路由切换为 `HashRouter`（Capacitor 场景稳定性）；`src/components/feedback/ErrorBoundary.tsx` 日志改为 DEV-only；`api/subscription.ts` 增加生产环境 `APPLE_IAP_VERIFY_BYPASS=true` 的硬阻断
- 2026-05-01: iOS 本地持久化最小迁移（第一批关键项）：新增 `src/services/native/storageService.ts`（native 使用 `@capacitor/preferences`，web 保持 localStorage，并自动迁移 legacy key）；`src/api/supabase.ts` auth session 存储改走统一适配器；`src/services/reminder/reminderScheduler.ts` 关键调度键（`freeDay_*` / `reminder_scheduled_date` / `reminder_today_count`）改走统一持久化适配器
- 2026-05-02: iCloud Sync 审计修复（F1-F4）：偏好设置改走 outbox（`preference.upsert`）消灭内存队列崩溃丢失；`useNetworkSync` 新增 `visibilitychange` 触发 `refreshSession` 跨设备同步偏好；`reminderScheduler` 调度键从 Preferences 迁移至 localStorage（WebKit 层，已排除 iCloud 备份）；`isMultiAccountIsolationV2Enabled` 改为默认启用防账户数据泄露
- 2026-05-01: iOS Review（ASR/NR）Round 1.14：通知 action 文案改走 i18n（中/英/意）；`NSUserNotificationsUsageDescription` 改为本地化 `InfoPlist.strings`（`en/it/zh-Hans`）并将 Info.plist 默认文案改为英文基线
- 2026-05-01: 隐私政策补齐供应商披露：设置页中文隐私政策更新 AI 供应商名单（OpenAI/DeepSeek/Qwen/智谱/Gemini）并按 iOS 提审口径仅保留 IAP，不写 Stripe；新增提审填写模板 `docs/ASC_SUBMISSION_CODE_BASED_FILL_TEMPLATE.md` 供 ASC 后台对照
- 2026-05-01: Report 链路下线收口：`/api/report` 移除 Chutes 外部调用与 `CHUTES_API_KEY` 读取，改为占位返回；同步清理 `CHUTES_API_KEY` 文档/配置残留
- 2026-05-01: Report 功能整体下线：删除 `api/report.ts` API 端点 + 前端 `runReportAIAnalysis` + `triggerAIAnalysis` action + `callReportAPI` 及类型定义；Report 基础功能（日报/月报生成、Diary 日记、AI日记）不受影响
- 2026-05-02: 偏好 outbox 收口：`preference.upsert` 入队改为同类去重（仅保留最后一条快照），并在 `queuePreferenceSnapshot` 后立即触发一次非阻塞 `outbox.flush()`，减少队列冗余与跨设备偏好生效延迟

---

## 当前主线 A：Growth 待办 × 瓶子 iOS 套壳稳定性（TODO_BOTTLE_IOS_P0）

Status: 实施中（高优先）

### 待完成（本线核心）

- [ ] **P0-1 复现与可观测增强**：补齐 toggle/delete/recur 结构化日志与 iOS 复现脚本

### 验收标准（DoD）

- [ ] 同模板同日最多 1 条未完成实例，完成后取消不会再生重复实例
- [ ] “只删今天”当天不复活；“以后都删”模板与未来实例不再出现
- [ ] 删除后 UI 立即移除，前后台切换/网络抖动后不复活
- [ ] 编辑哪条改哪条，连续 20 次无错位
- [ ] iOS 拖拽重排稳定可用（长按或拖拽手柄手测通过）

---

## 当前主线 E：会员 AI 分类分层（MEMBERSHIP_AI_CLASSIFICATION）

Status: 实施中（第二阶段收口中）
执行前必读：`docs/MEMBERSHIP_AI_CLASSIFICATION_PRD.md`、`docs/MEMBERSHIP_AI_CLASSIFICATION_TECH_DESIGN.md`

### 开发前阅读清单（必须）

- [ ] 阅读需求文档：`docs/MEMBERSHIP_AI_CLASSIFICATION_PRD.md`
- [ ] 阅读技术文档：`docs/MEMBERSHIP_AI_CLASSIFICATION_TECH_DESIGN.md`
- [ ] 对照现有代码入口：`src/store/useChatStore.ts`、`src/store/useTodoStore.ts`、`src/api/client.ts`、`api/classify.ts`、`src/store/useAuthStore.ts`

### 待完成

- [ ] 手测 50 条回归：Free 0 调用、Plus 50 调用

---

## 当前主线 B：存储系统 P1/P2 收口

Status: 实施中（剩余验收与文档收口）
规格文档：`docs/DATA_STORAGE_AUDIT_REPORT.md`

### DATA_STORAGE_P1

- [ ] **P1-1' / C-5** Outbox 失败 UI（底层 cooldown 已有，需最终验收闭环）

### DATA_STORAGE_P2

- [ ] P2-5.4 完成回归与监控验收后移除开关（或保留紧急回滚开关）

### 文档同步要求

- [ ] `src/store/README.md`：更新 scoped persist / hydrate 顺序 / owner 策略
- [ ] `docs/DATA_STORAGE_AUDIT_REPORT.md`：将历史风险改为已治理项并补迁移说明
- [ ] `docs/CHANGELOG.md`：按 Phase 记录变更与回滚点
- [ ] `docs/PROJECT_MAP.md`：若新增 store 基础设施目录/文件，更新索引

---

## 当前主线 C：AI 建议模式（P7 收口）

Status: P0-P6 已完成，剩联调与运营化

- [ ] 联调验收：建议出现 -> 点击去做 -> 自动凝结 -> 超时/X 不凝结
- [ ] 事件漏斗埋点：show/click/close/timeout
- [ ] 数据库核对：`annotations.suggestion_accepted` 字段存在性与 migration

---

## 当前主线 D：日记功能重建（DIARY_REBUILD_PLAN）

Status: 主链路可用，剩余增强项

- [ ] V3：MoodEnergyTimeline（补时间轴结构）
- [ ] D5（剩余）：历史趋势补 mood key 跨日分布
- [ ] V5（可选）：TodoCompletionCard 组件化视觉升级
- [ ] A7（低优先）：`getDateRange` title 多语言写入 reports

---

## 早期遗留（需决策或补收口）

- [ ] User Profile：关闭长期画像后的数据治理与清除交互细节
- [ ] 低叙事密度能力（Doc1/P1）的线上 DoD 验收与 2 周运营复盘

---

## 会话恢复顺序

1. `LLM.md`
2. `docs/CURRENT_TASK.md`（本文件）
3. `docs/PROJECT_MAP.md`
4. `docs/SEEDAY_DEV_SPEC.md`
5. 按任务读取模块 README / 规格文档

---

## 归档说明

- 本文件仅保留进行中与未收口事项。
- 已完成历史细节统一查 `docs/CHANGELOG.md`。
