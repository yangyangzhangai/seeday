# Seeday 会员制度现行规格

2026-12-18 · `paymentActions.ts` 统一导出支付适配器，`membershipActions.ts` 负责重新读取可信会员状态。个人页的 `membershipSync.ts` 只处理结账返回，不修改用户元数据。恢复过程中若服务器明确返回 `409 iap_account_mismatch`，继续检查下一笔。网络失败或其他服务错误时停止本批次。

> DOC-DEPS: docs/PROJECT_MAP.md -> src/store/README.md -> api/README.md
> 2026-12-17 本地代码。线上迁移、商店地区和原生交易待验。详细复测见 [B-03、04、08、10](SEEDAY_B_CODE_AUDIT.md)。

## 1. 谁可以用 Plus

[判定函数](../src/lib/membership.ts) 供应用、分类、植物和后台统计使用。只读服务端维护的 Auth app_metadata。用户资料、界面状态及 user_account_state 计划快照不能发放权益。

1. membership_plan 为 plus 且 membership_expires_at 严格晚于当前时间，按有效订阅处理。
2. 否则检查 trial_started_at。从开始时刻起 7 × 24 小时内为应用试用，开始前及到期时均不算。引导请求 activate_trial，未成功仍能继续引导。该试用独立于 Apple 首购优惠。
3. 均不满足时按 Free。历史账号若只有旧标记，先查真实交易及到期证据。不得仅凭资料补发。

## 2. 客户端限制

[会员动作](../src/store/membershipActions.ts) 在购买与恢复成功后读取账号。每 30 秒检查到期，进入前台和前台每五分钟刷新服务端状态。Free 偏好收口至 Van、low，每日批注上限为 5 条。Plus 每日批注上限为 99 条。见 [偏好](../src/store/authPreferenceHelpers.ts)和[运行配置](../src/store/authStoreRuntimeHelpers.ts)。以下是功能界面门控，第三方 AI 另需当前版本同意。服务端单独授权的范围须逐接口验证。

## 3. 普通功能 vs 会员功能对齐表

说明：`普通功能`=Free 长期可用；`会员功能`=Plus 才可用；trial 期间按 Plus 执行。

| 模块 | 功能 | 普通功能（Free） | 会员功能（Plus） | 对齐结论 | 代码锚点 |
|---|---|---|---|---|---|
| Profile | AI 人格 Van | 可选 | 可选 | 已对齐 | `src/constants/aiCompanionVisuals.ts` |
| Profile | AI 人格 Agnes/Zep/Momo | 锁定 | 可选 | 已对齐 | `src/constants/aiCompanionVisuals.ts` |
| Profile | AI 人格切换门控 | 非 Plus 点选弹升级提示 | 正常切换 | 已对齐 | `src/features/profile/components/AIModeSection.tsx` |
| Profile | 批注频率 low | 可选 | 可选 | 已对齐 | `src/features/profile/components/AIAnnotationDropRate.tsx` |
| Profile | 批注频率 medium/high | 锁定 | 可选 | 已对齐 | `src/features/profile/components/AIAnnotationDropRate.tsx` |
| Profile | 作息编辑（起床/睡觉/三餐） | 可编辑 | 可编辑 | 已对齐 | `src/features/profile/components/RoutineSettingsPanel.tsx` |
| Profile | AI 专属记忆开关/编辑 | 锁定并显示升级引导 | 可用（需开关） | 已对齐 | `src/features/profile/ProfilePage.tsx` |
| Chat | 魔法笔模式 | 锁定，弹升级弹窗 | 可开启 | 已对齐 | `src/features/chat/ChatPage.tsx` |
| Growth | 待办 AI 拆解 | 锁定，提示并跳转升级页 | 可调用 API 拆解 | 已对齐 | `src/features/growth/SubTodoList.tsx` |
| Report | 每日报告（统计层） | 可生成/可查看 | 可生成/可查看 | 统计与 AI 日记分开 | `src/features/report/ReportPage.tsx` |
| Report | 观察日记正文 | 仅 teaser + 模糊遮罩 + 升级按钮 | 完整 AI 正文 | 已对齐 | `src/store/useReportStore.ts` |
| Report | 日记书页观察区 | teaser + 升级按钮 | 完整正文 | 已对齐 | `src/features/report/DiaryBookViewer.tsx` |
| Report | 周/月入口 | UI 显示“开发中”提示 | UI 显示“开发中”提示 | 待产品口径收口 | `src/features/report/ReportPage.tsx` |
| Prompt 注入 | 用户画像快照注入 annotation | 不注入 | 开关开启后注入 | 已对齐 | `src/store/useAnnotationStore.ts` |
| Prompt 注入 | 周报触发画像提取 | 不触发 | 开关开启后触发 | 已对齐 | `src/store/reportActions.ts` |

---

## 4. 交易交付

- Free 会员卡转到升级页。购买弹窗从当前构建的支付适配器取价。缺失或周期错误的商品不能下单。日记、魔法笔、待办拆解是不同功能，旧 weekly、monthly 翻译键不代表周报或月报。
- iOS 用 [StoreKit](../ios/App/App/SeedayIAPPlugin.swift) 的 displayPrice。按月及按年均需自动续期且周期匹配。登录账号 UUID 作为 appAccountToken。[订阅后端](../api/subscription.ts)核对 Apple 交易与账号，调用 [归属 RPC](../scripts/iap_subscription_owners.sql) 按环境、原始交易号绑定。409 表示账号不符，503 表示暂不能确认归属。缺失 appAccountToken 的历史交易仅在同一环境、同一原始交易号已绑定当前账号时允许恢复，不允许由本次请求建立归属。
- [iOS 适配器](../src/services/payment/iap/index.ts) 合并同一账号同一交易的并发请求。服务端验单并保存 Plus 权益后才请求 finish。失败保留未完成交易，登录、联网、回前台再查。手动恢复才调用 AppStore.sync。用户取消、待批准和交付失败分开。过期返回 Free 不当作恢复成功。
- 个人设置有恢复和管理入口，删号确认页提示管理续订。取消续订在 Apple 进行。Seeday 已移除只清本地权益的 cancel 分支。删号不会停止平台扣款。
- Web Stripe 使用 stripe_prices、stripe_checkout、stripe_finalize。服务端读取已配置的价格、校验周期，前端按币种格式化。参考 [Stripe Price](https://docs.stripe.com/api/prices/object) 和[币种规则](https://docs.stripe.com/currencies)。iOS 构建强制选择 IAP。
- IAP 通过同一事务写入 Auth app_metadata 与账号快照，设备恢复和通知共享交易状态。

## 5. B-10 订阅生命周期与上线验收

2026-12-17 的实现复用 [subscription](../api/subscription.ts)，已验证两个公网入口拒绝空请求。Apple 投递和权益写入待测。下列地址用于部署完成后在 [App Store Connect](https://developer.apple.com/help/app-store-connect/configure-in-app-purchase-settings/enter-server-urls-for-app-store-server-notifications/) 的 App 信息中分别选择 Version 2。Supabase 项目根地址无法执行本接收逻辑。

| 环境 | 服务器 URL |
| --- | --- |
| 生产 | `https://www.seedayapp.com/api/subscription?apple=production` |
| 沙盒 | `https://www.seedayapp.com/api/subscription?apple=sandbox` |

### B 负责的部署前置条件

1. 先按[审核记录](SEEDAY_B_CODE_AUDIT.md)核对其他审核改动的迁移顺序。在隔离库执行[只读检查](../scripts/seeday_review_preflight.sql)，依次核实或安装 [账号状态](../scripts/user_account_state_schema.sql)、[原始交易归属](../scripts/iap_subscription_owners.sql)、[生命周期](../scripts/iap_lifecycle.sql)。用有权更新 auth.users 的迁移角色。复查匿名、登录角色无法调用 RPC，service_role 可以。验收后再同步生产。
2. Vercel 服务端配置 Supabase URL、anon key、service role 和 `APPLE_IAP_ISSUER_ID`、`APPLE_IAP_KEY_ID`、`APPLE_IAP_PRIVATE_KEY`、`APPLE_IAP_BUNDLE_ID`、`APPLE_IAP_APP_ID`（ASC 中的数字 Apple ID）。确认月付年付商品与当前包一致。私钥使用 App Store Server API 凭证，和 Apple 登录分开。缺少配置或数据库函数时购买、恢复可能失败。
3. `APPLE_IAP_SANDBOX_USERS` 只填写专用沙盒、TestFlight 和审核演示账号的 **Seeday 用户 UUID**，用逗号分隔。默认空，沙盒仅记账，客户端激活返回 403。测试账号不得混用真实订阅。沙盒交易不能覆盖已有生产交易或 Stripe 权益。测试完清理专用账号并撤下名单，移出名单不会清空已有快照。
   - 2026-12-21 · 对缺少环境的旧 Plus，白名单账号有已验签、归属匹配且有效的沙盒交易时，允许替换已明确过期的旧记录（含活动赠送），也允许替换没有来源、到期时间、交易号、原始交易号和商品号的历史标记。保留生产归属、Stripe、尚未到期、日期异常和有来源或交易信息却缺少到期时间的记录。测试规则不改变正式购买。缺少账号标识的未绑定交易仍需单独核对归属。
   - 已安装旧版的项目需重新执行 [iap_lifecycle.sql](../scripts/iap_lifecycle.sql)。脚本只更新结构、权限和函数，下一次有效验单或通知才更新会员。用 [内存库回归](../scripts/verify-review-sql.mjs) 及 TestFlight 分别验证新购、恢复和跨账号拒绝。
4. 部署相同提交后，从公网向两个地址分别 POST 空 JSON，应直接返回 400。若返回 401 仍是用户鉴权路径，3xx 需排查域名、代理和 TLS。2026-12-17 部署前探测中裸域名 308 跳回自身，www 两个地址均为 401，故 iOS 也改用 www。核对实际构建环境覆盖值，重新打包。

### A 与 B 联合验收

A 在 ASC 保存上表两个地址，确认通知版本。B 在安全终端注入同一应用的服务端变量，执行下列命令。脚本会实际请求 Apple 发送 TEST，并在一分钟内查询投递状态、验签。只记录环境、时间、结果、部署 SHA，勿记录私钥或原始 JWS。

```sh
npx vite-node --script src/server/apple-notification-check.ts sandbox
npx vite-node --script src/server/apple-notification-check.ts production
```

- 两边均需看到 SUCCESS。TEST 不授予权益。还要用专用账户实测购买、关 App 后续费、关续订后保留到期前权益、到期、退款、退款撤回、撤销、扣款失败、宽限到期及恢复。逐笔对照 Apple 交易、iap_latest、Auth app_metadata 与 user_account_state，再打开 App 核对结果。试用仍有效时单独核算。
- [验签](../src/server/apple-notifications.ts)使用 [Apple 官方库](https://github.com/apple/app-store-server-library-node) 在线校验证书和签名，按 [Apple PKI](https://www.apple.com/certificateauthority/) G3 根证书 DER 指纹固定信任锚。更换根证书前核实指纹并回归。核对应用、环境、商品、交易和续订归属。无令牌只能沿用已绑定的原始交易。事件按环境和通知 UUID 去重，同一订阅按购买时间和签名时间处理，重复或旧事件不得重复延长权益。测试跨环境重放、错签、同交易重放与旧退款晚到。
- 状态写入失败返回 503。按[Apple 响应和补偿规则](https://developer.apple.com/documentation/appstoreservernotifications/responding-to-app-store-server-notifications)监控失败，沙盒不重试。漏单时人工查 Notification History 和 All Subscription Statuses，核对后重放 Apple 签名通知。暂无定时对账。回退时保留账表，暂停依赖新接口的发版并核对漏单，避免回退到会重新发放已退款权益的旧版本。
