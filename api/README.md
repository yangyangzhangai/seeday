<!-- DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> docs/AI_USAGE_INVENTORY.md -> src/api/README.md -->

2026-12-18 · 缺少服务角色配置时，删号保留 HTTP 503，订阅及相关统计查询保留 HTTP 500，统一返回 service_unavailable。服务端仍独立校验看板权限。

2026-12-18 · `POST /plant-generate` requires explicit `allowAi: true`, eligible membership and valid database consent to use AI. A missing or false flag limits generation to the static path. Input metrics require explicit opt-in.

2026-12-11: Annotation derives the owner of caches, state and telemetry from the authenticated, consented account. Delete account accepts an optional `expectedUserId` assertion from current clients and returns `409 delete_account_context_changed` before deletion when it differs from the authenticated user. The authenticated identity remains the source of the deletion target. Older clients that omit the assertion retain the existing contract.

2026-12-04: IAP transactions with an Apple account token can claim the ownership ledger only for the matching account. A historical transaction with no Apple token requires an already verified ledger row for the same environment, original transaction ID, and account. Install the ownership migration before deploying. Input telemetry accepts current metadata-only requests and stops persisting text sent by older clients.

2026-12-03: IAP activation and restore require the Apple transaction appAccountToken to match the authenticated user and the atomic ownership claim to succeed. Apply scripts/iap_subscription_owners.sql before deploying. Conflict returns 409; ledger unavailable returns 503.

# API Serverless Guide

`api/*` 是 Vercel Serverless Functions，负责在服务端持有密钥并调用第三方模型。

## 边界约束

1. 仅处理服务端逻辑，不依赖 `window`、`localStorage` 等浏览器对象。
2. 前端统一通过 `src/api/client.ts` 调用，不在 `src/**` 直连第三方 AI。
3. 所有函数统一设置 CORS，并只接受各自的预期方法（含 `OPTIONS` 预检）；当前绝大多数为 `POST`，`/api/plant-history` 为 `GET`。
4. 密钥统一从 `process.env` 读取；模型由 `src/server/ai-routing.ts` 集中选择，仅使用 DeepSeek，关闭 thinking。模型/语言映射、请求预算见 `docs/AI_USAGE_INVENTORY.md`。
5. 第三方 AI 端点必须在调用服务商前核验当前版本的 `user_account_state.ai_consent_*`。纯 AI 端点未同意返回 `403 ai_consent_required`，consent 状态无法读取时返回 `503 ai_consent_verification_failed`；不得因校验故障放行。

## Apple V2 (B-10)

POST /api/subscription?apple=production or ?apple=sandbox accepts only Apple's signedPayload JSON. The server verifies the notification and nested JWS before any service-role writes. The dedicated branch never executes a client action. Verified TEST, ignored, duplicate and processed events return 200. Invalid input or signature returns 400, conflicting ownership 409, temporary failures 503. Both device verification and webhooks require scripts/iap_lifecycle.sql. See [deployment and real-device checks](../docs/MEMBERSHIP_SPEC.md).

## 端点清单（与当前实现一致）

| Method | Route | File | Success shape |
| --- | --- | --- | --- |
| `POST` | `/api/annotation` | `annotation.ts` (entry) + `src/server/annotation-handler.ts` + `src/server/annotation-prompts.ts` + `src/server/annotation-prompt-builder.ts` | `{ content, tone, displayDuration, source, reason?, suggestion? }` |
| `POST` | `/api/classify` | `classify.ts` | `{ success: true, data, raw }` |
| `POST` | `/api/diary` | `diary.ts` | full/teaser: `{ success: true, content }`; insight: `{ insight }` |
| `POST` | `/api/magic-pen-parse` | `magic-pen-parse.ts` | `{ success: true, data: { segments, unparsed }, raw, traceId, parseStrategy, providerUsed }` |
| `POST` | `/api/todo-decompose` | `classify.ts`（`module=todo_decompose` 分支；`vercel.json` 重写兼容旧路径） | `{ success: true, steps, parseStatus, model, provider }` |
| `POST` | `/api/extract-profile` | `extract-profile.ts` | `{ success: true, profile, skipped?, reason? }` |
| `POST` | `/api/delete-account` | `delete-account.ts` | `{ ok: true }` |
| `POST` | `/api/plant-generate` | `plant-generate.ts` | `{ success, status, plant, diaryStatus?, message? }` |
| `GET` | `/api/plant-history` | `plant-history.ts` | `{ success, records }` |
| `POST` | `/api/plant-asset-telemetry` | `live-input-telemetry.ts`（`vercel.json` 兼容重写，按事件类型或旧请求字段进入植物素材分支） | `{ success, id }` (`{ success: false, skipped: true }` when table not provisioned) |
| `POST` | `/api/live-input-telemetry` | `live-input-telemetry.ts` | `{ success, id }` 或未选择时 `{ success: true, skipped: true }` |
| `GET` | `/api/live-input-telemetry` | `live-input-telemetry.ts` | default: `{ success, summary, byInternalKind, correctionPaths, topReasons, byLang, plantFallbackLevels, diaryStickerActions, series, recentEvents }`; when `module=user_analytics`: `{ overview, dailySeries, retention, generatedAt }` or `{ found, user }` (`type=user_lookup`); when `module=holiday_check`: `{ isFreeDay, reason, name? }` |
| `POST` | `/api/subscription` | `subscription.ts` | iap: `{ success, plan, isPlus, expiresAt, verificationEnvironment }`; stripe checkout: `{ success, checkoutUrl }`; stripe finalize: `{ success, plan, isPlus, expiresAt, verificationEnvironment }` |

`/api/classify` requires `Authorization: Bearer <supabase access token>` and enforces Plus membership; non-Plus requests return `403 { error: 'membership_required' }`.
`/api/annotation`、AI 模式 `/api/diary`、`/api/classify`/`todo-decompose`、`/api/magic-pen-parse`、`/api/extract-profile` 都要求 Supabase bearer token 与当前 AI consent 版本。`/api/diary` teaser 不调用 AI，保持无 consent 的确定性模板路径。
`/api/classify` unified response contract: `{ success: true, data: { kind: 'activity' | 'mood', activity_type: 'study' | 'work' | 'social' | 'life' | 'entertainment' | 'health', mood_type: 'happy' | 'calm' | 'focused' | 'satisfied' | 'tired' | 'anxious' | 'bored' | 'down' | null, matched_bottle: { type, id, stars } | null, confidence }, raw }`; `kind` is hard-constrained to binary `activity|mood` (no null/unknown).
`/api/todo-decompose` is rewritten to the `/api/classify` `todo_decompose` branch, so it follows the same auth + Plus guard and membership error contract.
`/api/magic-pen-parse` request body includes: `rawText`, `todayDateStr`, `currentHour`, optional `lang` (`zh`/`en`/`it`), and optional local-time context (`currentLocalDateTime`, `timezoneOffsetMinutes`) for finer future/past disambiguation.
`segments[*]` may include `timeRelation` (`realtime`/`future`/`past`/`unknown`) for parser-first runtime gating.
`/api/magic-pen-parse` 对可解析 JSON 仍执行语义质量门槛：空提取、低原文覆盖、漏掉明确时间锚点或复杂句拆分严重不足均视为 `low_quality`。远端失败时，响应会把完整 `rawText` 保留在 `unparsed`，供前端运行既有本地兜底。服务商与模型配置统一见 `docs/AI_USAGE_INVENTORY.md`。
Plant endpoints require `Authorization: Bearer <supabase access token>` and validate current user before DB read/write.
`/api/plant-generate` 仅在符合 Plus 条件、请求 `allowAi === true` 且云端同意为当前版本时，可调用第三方生成植物文案。省略字段、不同意或校验失败时保留静态路径。
`/api/extract-profile` requires `Authorization: Bearer <supabase access token>` and accepts `recentMessages[] + lang` (`zh`/`en`/`it`) from frontend weekly-report flow.
`/api/delete-account` requires `Authorization: Bearer <supabase access token>` plus `SUPABASE_SERVICE_ROLE_KEY`. It fails closed: for Apple-linked accounts the iOS client reauthorizes through the native Apple sheet and sends a fresh authorization code; the server exchanges it for an Apple token, verifies the returned Apple subject/audience against the linked Supabase identity, revokes the token, then deletes known user-scoped tables, all `seeday-images/<userId>/**` objects, and finally the Supabase Auth user. Any exchange/identity/revoke/storage/table/auth failure aborts the remaining flow.
`/api/plant-generate` `status` supports: `too_early` / `empty_day` / `generated` / `already_generated` / `monthly_exhausted`.
`/api/plant-generate` accepts optional `action: 'snapshot_existing'`. This action is allowed before 20:00 only for an already-existing user/date record and stores its current cloud-derived root/activity/direction snapshot inside `root_metrics`; it never creates a new plant.
Newly generated records include the same root snapshot, and Plus observation text is rejected/retried when it exceeds the card budget before falling back to the existing localized static line.
Frontend annotation and report-diary requests now include the current `aiMode`, and plant diary generation reads `user_metadata.ai_mode` server-side so all diary/comment surfaces can follow the same four companion personas.
`/api/diary` now supports `mode: 'full' | 'teaser'`; teaser mode uses deterministic template selection (no LLM call) for Free diary teaser rendering.
`/api/diary` full mode uses a soft 2-4 paragraph length target and never post-slices the generated body by character or word count. Provider truncation or a missing terminal sentence triggers one concise retry; a second incomplete result returns an error so it cannot be persisted as a generated diary.
`/api/diary` `action='insight'` returns one complete card-sized phrase: Chinese uses a 20-character safety budget, while English and Italian use at most eight whole words and are never sliced mid-word.
`/api/subscription` (client actions) requires `Authorization: Bearer <supabase access token>` and `SUPABASE_SERVICE_ROLE_KEY`; iOS flow supports `source='iap'` (`activate`/`restore`) and web stripe flow supports `source='stripe'` with `action='stripe_checkout'` (create checkout session URL) + `action='stripe_finalize'` (verify returned `stripe_session_id` then persist membership metadata). The handler now also mirrors the normalized plan/trial snapshot into `public.user_account_state` so frontend onboarding/account-state reads do not depend on ad-hoc metadata aliases alone.

`cancel` 已删除。Apple 自动续费通过系统管理页处理。`activate_trial` 为 Seeday 独立试用。网页 `stripe_prices` 返回 `{ plans: [{ id, amount, currency }] }`，按服务端配置查询价格并校验周期，缺失商品不展示价格。
Apple App Store Server API authorization JWTs are signed with ES256 using the JWS-required IEEE-P1363 signature encoding. Transaction lookup uses Apple's current `api.storekit.apple.com` hosts and retries against Sandbox when Production returns `401` or `404`, covering TestFlight/Sandbox transactions without changing the client request contract; `api/subscription.test.ts` guards both behaviors.
Annotation request `userContext` now supports `statusSummary`, `contextHints`, `frequentActivities`, `todayContext`, `characterStateText`, `characterStateMeta`, `currentDate`, `countryCode`, `holiday`, optional `latitude`/`longitude`, optional env context (`weatherContext`/`seasonContext`/`weatherAlerts`), `allowSuggestion`, `consecutiveTextCount`, and `recoveryNudge` for suggestion-mode gating and interruption-recovery reminders. `pendingTodos[*]` also supports `createdAt/ageDays` so suggestion mode can detect stale todos.
Annotation request `userContext` now also supports optional `userProfileSnapshot` (long-term profile snapshot text + meal-time hints), which is injected into prompt when `long_term_profile_enabled=true`.
Annotation request `userContext` additionally supports optional `userId` for lateral-association state partitioning (`userId + aiMode`); server samples one association focus per call and injects it into prompt U4. State is persisted in `auth.users.user_metadata.lateral_association_state_v1` when `SUPABASE_SERVICE_ROLE_KEY` is available, otherwise it falls back to in-memory cache.
Annotation server now includes low-narrative-density detection (`today_narrative_cache_v1`) in the same `/api/annotation` flow: score is rule-based (freshness/density/emotion/vocab), trigger decision is server-side only and score-driven (continuous probability based on `currentScore` + `todayRichness`), and at most one narrative instruction is injected per request.
`/api/annotation` response may include `narrativeEvent` (`eventType`, `eventId`, `instruction`, `isTriggeredReply`) for frontend condensation telemetry (`event_condensed`).
Annotation no longer returns prompt diagnostics or writes full prompt logs. Magic Pen diagnostics require a development process and `MAGIC_PEN_DEBUG=1`. Database and upstream exception details are omitted from the affected error responses.
Character-state prompt injection can be soft-disabled server-side via `ANNOTATION_CHARACTER_STATE_ENABLED=false` (fallbacks to `none/无/nessuno` in prompt U3 block).
Annotation prompt assembly is unified by `src/server/annotation-prompt-builder.ts`, which packages `model + instructions + input` for both annotation and suggestion branches before calling the model.
Annotation event payload now supports todo-completion context fields in `eventData` (`todoCompletionContext` + optional compact `summary`) so `/api/annotation` can distinguish normal activity records from completed todos without prompt changes.
Annotation suggestion payload may include reward metadata (`rewardStars`, `rewardBottleId`, `recoveryKey`) so frontend can grant one-time bonus stars after completion. For stale todo suggestions, payload may also include pre-decompose metadata (`decomposeReady`, `decomposeSourceTodoId`, `decomposeSteps[]`) generated before suggestion is shown.
Live input telemetry ingest/dashboard currently share one endpoint (`/api/live-input-telemetry`) and use `Authorization: Bearer <supabase access token>`; dashboard additionally requires `SUPABASE_SERVICE_ROLE_KEY` plus admin allowlist/metadata. The dashboard now aggregates `live_input_events`, `plant_asset_events`, and `telemetry_events` (`diary_sticker_*` + annotation telemetry events such as `density_scored/event_triggered/lateral_sampled`) as a unified telemetry view.
`/api/live-input-telemetry` `GET` now also supports `module=user_analytics` to return growth/premium/retention metrics and `type=user_lookup` user diagnostics without a separate `/api/user-analytics` function.
`/api/live-input-telemetry` `GET` also supports `module=holiday_check&date=YYYY-MM-DD&country=XX` for reminder scheduling (weekend/legal holiday check), replacing standalone `/api/check-holiday` to keep Hobby deployment within the function limit.
分类与纠正事件须显式传 `metricsOptIn: true`。服务端仅写认证账号、类型、长度和限定分类字段，分类 reasons 只保留会员分类枚举。管理页不再返回原文预览。植物素材、设置等事件须独立核验。

### 反馈看板与访问边界（2026-12-17）

- `GET /api/live-input-telemetry?module=feedback` 返回 `{ rows }`，按创建时间倒序最多 200 条。字段为 id、email、subject、issue_type、description、created_at。响应禁止缓存，客户端不再直接查表。
- 认证后仅服务端角色、受控账号名单或已验证的邮箱名单可读。未认证返回 401，未获授权返回 403，无法安全查询返回 503。其他看板的邮箱名单也要求已验证。
- 先部署接口和新版看板，再核对并执行 [user_feedback_access.sql](../scripts/user_feedback_access.sql)。提交仍走 Supabase 登录态写入本人反馈。数据库授权和业务工具兼容性须在测试项目验证。
- 待办拆解移除供应商失败正文日志和旧详细日志开关。AI 授权读取异常与返回错误均按无法确认处理，纯 AI 路径返回 503，植物走静态文字。

## 外部服务配置

- 模型迁移不改变前端端点、请求字段或响应结构。所有语言走 DeepSeek Chat Completions，完整日记用 Pro，其余能力用 Flash，均发送 `thinking: { type: 'disabled' }`。
- AI 服务商、模型、发送数据范围和 AI 日志边界只在 `docs/AI_USAGE_INVENTORY.md` 维护；本文件不再复制 provider 映射。
- `/api/subscription` 使用 Apple App Store Server API（`APPLE_IAP_ISSUER_ID`、`APPLE_IAP_KEY_ID`、`APPLE_IAP_PRIVATE_KEY`、`APPLE_IAP_BUNDLE_ID`）和 Stripe API（`STRIPE_SECRET_KEY`、`STRIPE_PRICE_MONTHLY`、`STRIPE_PRICE_ANNUAL`）。
- `/api/delete-account` 使用独立的 Sign in with Apple 凭据：`APPLE_SIGN_IN_TEAM_ID`、`APPLE_SIGN_IN_KEY_ID`、`APPLE_SIGN_IN_PRIVATE_KEY`、`APPLE_SIGN_IN_CLIENT_ID`。它们不能用 App Store Connect IAP issuer/key 替代；iOS App 的 client ID 应与 bundle ID 一致。

## 本地调试（Windows）

- `npm run lint:server` checks all production API entrypoints and their dependencies using `tsconfig.server.json` (NodeNext/ES2020); it is included in `lint:all`. The root solution's `tsc --noEmit` does not check these files.
- Shared helpers used by server handlers must not access Vite-only `import.meta.env`; use explicit `.js` extensions for Node ESM imports, including type-only imports.
- `.vercelignore` excludes `api/**/*.test.ts` from deployment while retaining local/CI test discovery, following [Vercel's deployment exclusion mechanism](https://vercel.com/docs/deployments/vercel-ignore).

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

说明：当前仓库的 `npm run dev` / `npm run dev:vite` 都只启动 Vite 前端，未内置本地 serverless runtime。

## 新增/修改函数 checklist

1. 校验 `req.method`，拒绝非预期方法。
2. 参数校验失败返回 `4xx`，并提供可读 `error` 信息。
3. 下游 AI 请求失败时返回结构化 JSON，不透出敏感信息。
4. 同步 `src/api/client.ts` 的请求/响应类型。
5. 修改后至少执行 `npx tsc --noEmit` 与 `npm run build`。

## Endpoint test anchor

- `src/server/magic-pen-parse.test.ts` + `src/server/magic-pen-quality.test.ts`: 覆盖入参校验、包裹 JSON 解析、低质量输出、本地安全兜底和中英文覆盖率/时间锚点判断。
