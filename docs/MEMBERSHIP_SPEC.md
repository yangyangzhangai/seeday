# Seeday 会员制度现行规格

> DOC-DEPS: docs/PROJECT_MAP.md -> src/store/README.md -> api/README.md
> 2026-12-16 本地代码。线上迁移、商店地区和原生交易待验。详细复测见 [B-03、04、08、10](SEEDAY_B_CODE_AUDIT.md)。

## 1. 谁可以用 Plus

[判定函数](../src/lib/membership.ts) 供应用、分类、植物和后台统计使用。只读服务端维护的 Auth app_metadata。用户资料、界面状态及 user_account_state 计划快照不能发放权益。

1. membership_plan 为 plus 且 membership_expires_at 严格晚于当前时间，按有效订阅处理。
2. 否则检查 trial_started_at。从开始时刻起 7 × 24 小时内为应用试用，开始前及到期时均不算。引导请求 activate_trial，未成功仍能继续引导。该试用独立于 Apple 首购优惠。
3. 均不满足时按 Free。历史账号若只有旧标记，先查真实交易及到期证据。不得仅凭资料补发。

## 2. 客户端限制

[会员动作](../src/store/membershipActions.ts) 在购买与恢复成功后读取账号。登录期间每 30 秒及可见性变化重算本地有效性，变化后刷新。Free 偏好收口至 Van、low，批注上限 3 次/天。Plus 批注上限 9999。见 [偏好](../src/store/authPreferenceHelpers.ts)和[运行配置](../src/store/authStoreRuntimeHelpers.ts)。以下是功能界面门控，第三方 AI 另需当前版本同意。服务端单独授权的范围须逐接口验证。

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
- iOS 用 [StoreKit](../ios/App/App/SeedayIAPPlugin.swift) 的 displayPrice。按月及按年均需自动续期且周期匹配。登录账号 UUID 作为 appAccountToken。[订阅后端](../api/subscription.ts)核对 Apple 交易与账号，调用 [归属 RPC](../scripts/iap_subscription_owners.sql) 按环境、原始交易号绑定。409 表示账号不符，503 表示暂不能确认归属。旧无标识沙盒交易需重新测试购买。没有已知正式历史付费用户。
- [iOS 适配器](../src/services/payment/iap/index.ts) 合并同一账号同一交易的并发请求。服务端验单并保存结果后才请求 finish。失败保留未完成交易，登录、联网、回前台再查。手动恢复才调用 AppStore.sync。用户取消、待批准和交付失败分开。过期返回 Free 不当作恢复成功。
- 个人设置有恢复和管理入口，删号确认页提示管理续订。取消续订在 Apple 进行。Seeday 已移除只清本地权益的 cancel 分支。删号不会停止平台扣款。
- Web Stripe 使用 stripe_prices、stripe_checkout、stripe_finalize。服务端读取已配置的价格、校验周期，前端按币种格式化。参考 [Stripe Price](https://docs.stripe.com/api/prices/object) 和[币种规则](https://docs.stripe.com/currencies)。iOS 构建强制选择 IAP。
- 后端写入 Auth app_metadata，同时保留兼容字段和账号状态摘要。不同交易较短的有效期不能覆盖已有更长有效期的保护只覆盖顺序处理。并发、升降级、续订、退款、撤销、宽限期和 App 关闭期间的状态变更仍需验证。未实现独立的商店通知或定时对账链路。
