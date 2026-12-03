# Seeday App Store 审核条款矩阵

核对日期：2026-12-03（北京时间）。官方主规范：Apple 英文版，页面标注更新于 2026-10-16。源码基线：GitHub `main@3dc6725df7a2e28508caaad66bae9d2fc07dff3b`。适用范围：iOS App Store 通用规则。实际 storefront、候选归档与生产部署仍待核实。美国、欧盟、日本、中国大陆等地区条件须结合实际发行配置和功能逐项确认。

**适用性和通过状态分别记录。** 「暂不适用」是按当前源码范围作出的初判，最终由 Archive 和 ASC 确认。「待定」表示分发、功能或适用条件仍需证据。相同结论的子条款合并在一行。下表为首轮源码证据与后续取证台账，目前无综合放行结论。A/B 编号对应双人审核计划。

## 官方来源

- O1 [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)：按条款编号定位英文原文。
- O2 [App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/)：隐私标签、数据用途、身份关联和追踪。
- O3 [App 内账号删除](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion) 与 O4 [TN3194](https://developer.apple.com/documentation/technotes/tn3194-handling-account-deletions-and-revoking-tokens-for-sign-in-with-apple)：账号和关联数据删除、Apple 令牌撤销。
- O5 [App Store Server API](https://developer.apple.com/documentation/appstoreserverapi)：交易、订阅状态和验证证据。项目是否调用特定端点另以源码确认。
- O6 [送审资料说明](https://developer.apple.com/help/app-review/before-submitting-for-review/complete-review/)：实际审核资料与测试账号。

## 第一章 安全

| O1 条款 | 适用性与原因 | A/B | 源码证据或待补证 |
| --- | --- | --- | --- |
| 1.1.1–1.1.7 | 适用。用户会看到应用素材和生成的文本。 | A09/B04 | 从 [批注处理器](../src/server/annotation-handler.ts) 和 [日记 API](../api/diary.ts) 查生成内容。输出边界与商店素材待核。 |
| 1.2、1.2.1 | 1.2 待定。官方原文明确列入 AI 内容创建应用，私密日记场景仍需核对实际生成、分享及反馈机制。1.2.1 创作者内容暂不适用。 | A09/B04/B10 | 从 `src/features/chat`、`api/diary.ts` 追可见性和分享。公开发布、内容防护及反馈路径待完整核对。 |
| 1.3 | 待定。依赖儿童类别与目标受众。 | A09/B10 | ASC 类别、年龄问卷及商店文案待证。 |
| 1.4.1 | 待定。核对 AI 陪伴是否呈现为医疗诊断、治疗或专业建议。 | A09/B04/B10 | 待复核批注、日记提示词、示例输出及商店宣传。 |
| 1.4.2–1.4.5 | 暂不适用。当前日记与订阅入口无药物剂量、管制品销售或危险活动服务。 | A09/B10 | `src/features/chat`、`src/features/profile`、`api/subscription.ts`。最终功能待 A 确认。 |
| 1.5、1.6 | 适用。需提供支持联系方式并保护账号、日记、图片和权益。 | A05/B01–B03/B06–B09 | `api/`、`scripts/`、`src/server/supabase-request-auth.ts`。支持 URL、生产权限及数据隔离待证。 |
| 1.7 | 暂不适用。暂无犯罪举报服务。 | A09/B10 | 候选包功能清单待核。 |

## 第二章 性能

| O1 条款 | 适用性与原因 | A/B | 源码证据或待补证 |
| --- | --- | --- | --- |
| 2.1(a–b) | 适用。需可登录、服务可用、内购可审。 | A08/A09/B08–B10 | [订阅入口](../api/subscription.ts)、O6。真机、审核账号、生产部署及订阅资料待证。 |
| 2.2 | 适用。TestFlight 与正式分发阶段需分别核对。 | A09/B10 | Archive、ASC 版本和审核记录待证。 |
| 2.3.1–2.3.10 | 适用。覆盖元数据、截图、分级、付费披露及地区。 | A02/A08/A09/B05/B10 | 核对路由、商品、可达功能与 ASC。隐藏功能另见 2.5.19。 |
| 2.3.11–2.3.13 | 待定。根据实际预购、功能描述和其他元数据条件核对原文。 | A09/B10 | ASC 完整字段待核。 |
| 2.4.1–2.4.2、2.4.4 | 适用。需验证支持设备、资源使用与系统设置要求。 | A05/A09 | `ios/App`、`capacitor.config.ts`。设备与后台行为待真机。 |
| 2.4.3、2.4.5 | 暂不适用。当前候选范围为 iOS，Apple TV、Mac App Store 分发待 ASC 确认。 | A09/B10 | iOS 工程、ASC 平台待证。 |
| 2.5.1–2.5.6、2.5.9 | 适用。原生桥接、WebView、后台、IPv6 与系统行为需核对。 | A01/A02/A05/A06/B05/B09 | `ios/App/App/AppDelegate.swift`、`capacitor.config.ts`。实际链接 SDK、远程代码、真机网络待核。 |
| 2.5.7、2.5.10 | 不适用。官方保留空号。 | A09 | O1。 |
| 2.5.8、2.5.11–2.5.13、2.5.17 | 暂不适用。未确认有替代主屏幕、Siri/Shortcuts、通话拦截、人脸认证或 Matter。 | A01/A06 | 最终 target、插件和 Entitlements 待核。 |
| 2.5.14–2.5.16 | 适用或有条件适用。照片权限、系统文件选择和通知需按候选功能核实。 | A04/A06/B06 | `Info.plist`、`src/services/notifications`、遥测入口。选择器、通知与 App Clip 状态待核。 |
| 2.5.18 | 暂不适用。首轮未发现展示广告入口。 | A03/A09/B10 | 需核对最终 SDK 与 ASC 配置。 |
| 2.5.19 | 适用。需要核对管理页、调试能力、旧接口和远程开关的实际可达性。 | A02/A09/B01/B05 | [部署路由](../vercel.json)、`src/features/telemetry`、[AI 路由](../src/server/ai-routing.ts)。Release 可达性及生产配置待证。 |

## 第三章 商业

| O1 条款 | 适用性与原因 | A/B | 源码证据或待补证 |
| --- | --- | --- | --- |
| 3.1.1、3.1.2(a–c) | 适用。付费数字权益及订阅。 | A08/B08/B10 | `UpgradePage.tsx`、`SeedayIAPPlugin.swift`、[订阅 API](../api/subscription.ts)、O5。价格、购买恢复、有效期、交易归属和退款待证。 |
| 3.1.1(a)、3.1.3(a–g) | 待定。外部购买规则随 storefront、分发方式和实际入口变化。 | A02/A08/B05/B08/B10 | 服务端有 Stripe Checkout 及 finalize。iOS 包实际支付路径、地区和 entitlement 待确认。 |
| 3.1.4 | 暂不适用。暂无硬件解锁权益的证据。 | A08/B08 | 会员与交易入口，最终商品待核。 |
| 3.1.5(i–v) | 暂不适用。暂无钱包、挖矿、交易所或代币业务。 | A08/B10 | `api/subscription.ts` 的产品与支付范围。 |
| 3.2.1、3.2.2 | 适用一般商业行为约束。与金融、捐赠等特殊模式有关的条件暂未发现触发。 | A08/B08/B10 | 商品、促销、导航与 ASC 配置待核。 |

## 第四章 设计

| O1 条款 | 适用性与原因 | A/B | 源码证据或待补证 |
| --- | --- | --- | --- |
| 4.1、4.2、4.3 | 适用。需核实产品原创性、功能完整性和重复分发情况。 | A09/B10 | 客户端日记、待办和报告路径。最终包、素材权利及 ASC 记录待证。 |
| 4.4.1–4.4.2 | 暂不适用。首轮未发现键盘或 Safari 扩展。 | A03/A09 | Archive targets 待确认。 |
| 4.4.3、4.6 | 不适用。官方保留空号。 | A09 | O1。 |
| 4.5.1–4.5.6 | 通知和 Apple 服务有关规则适用。RSS、Apple Music、Game Center 条款暂未找到对应能力。 | A06/A09/B10 | `ios/App`、`src/services/notifications`。推送实际配置、素材及 Apple 服务清单待核。 |
| 4.7.1–4.7.5 | 待定。区分内建 AI 人格与在应用内提供的软件或 chatbot。 | A02/A07/B04/B05/B10 | 批注入口和 AI 供应商路由。复核有无可加载的独立软件、插件或 bot 目录。 |
| 4.8 | 适用。登录含第三方选项，需核对等效登录。 | A06/B07/B10 | `src/features/auth/AuthPage.tsx`、`ios/App/App/App.entitlements`。最终登录选项与回调待真机。 |
| 4.9 | 暂不适用。可见的 iOS 交易实现使用 StoreKit。 | A08/B08 | `SeedayIAPPlugin.swift`。仍需核实候选包支付入口。 |
| 4.10 | 适用。需核对订阅授予的是哪些权益。 | A08/B08 | `UpgradePage.tsx`、`api/subscription.ts`。商品文案及实测待核。 |

## 第五章 法律

| O1 条款 | 适用性与原因 | A/B | 源码证据或待补证 |
| --- | --- | --- | --- |
| 5.1.1(i–iv、vi–ix) | 适用一般隐私、授权和最小化规则。按实际数据用途判断特殊子项。 | A03–A07/B02–B06/B10 | `PrivacyInfo.xcprivacy`、`PrivacyPolicyPanel.tsx`、O2。逐字段对照权限、实际数据流和 ASC 标签。 |
| 5.1.1(v) | 适用。App 创建账号。 | A06/B07 | [删除入口](../api/delete-account.ts#L48) 源码先执行 Apple 撤销，再清 Storage、业务表及 Auth。以 [删除对象清单](../src/server/account-deletion-data.ts) 对照生产 schema，分别验证邮箱与 Apple 专用账号，结合 O3/O4。 |
| 5.1.2(i) | 适用。AI 供应商接收个人内容。 | A07/B04–B06/B10 | [批注入口](../src/server/annotation-handler.ts#L325) 先调用 [同意校验](../src/server/ai-consent.ts)，拒绝与读库错误分别返回 403、503。其他入口、供应商配置、撤回复测待证。 |
| 5.1.2(ii–viii) | 适用数据用途限制。追踪及广告相关义务按实际行为核对。 | A03/A04/B04–B06/B10 | [遥测入口](../api/live-input-telemetry.ts#L115) 可按配置写原文，后台代码可展示片段。需核对客户端发送字段、报表权限、生产开关及历史留存，结合 O2。 |
| 5.1.3(i–iv) | 暂不适用 HealthKit 或人体研究专项。心情与活动仍纳入 5.1.1/5.1.2 数据审核。 | A03/B04/B10 | 首轮关键字扫描未发现 HealthKit。最终依赖与营销定位待确认。 |
| 5.1.4(a–b)、5.1.5 | 儿童数据待定。定位专项暂不适用，需区分地区设置与设备定位。 | A06/B02/B10 | 最终权限、数据字段及发行地区、受众待证。 |
| 5.2.1–5.2.5 | 权利及第三方服务条款适用。第三方音视频下载专项暂未发现。 | A03/A09/B05/B10 | `src/assets`、依赖锁文件、供应商实现。权属、授权条款及商店素材待证。 |
| 5.3.1–5.3.4、5.4、5.5 | 暂不适用。当前范围为日记数字订阅，暂无真实金钱博彩、VPN、MDM。 | A09/B10 | 最终包、商品和 Entitlements 待确认。 |
| 5.6.1–5.6.4 | 适用。涉及评价、开发者身份、发现机制和质量。 | A09/B09/B10 | ASC 账号、审核资料与实际 App 行为待证。 |

## 下一次更新所需证据

首轮 B 源码发现与测试证据见 [B 角色审核记录](SEEDAY_B_CODE_AUDIT.md)。重点关联 §1.6 的遥测权限及跨账号批注，§3.1 的交易归属，§5.1 的原文遥测与外发。

记录核对日期、官方条款、适用 storefront、Git SHA、文件及行号、实际观察和 A/B 复核人。按最终 Archive、Vercel 部署 ID 和 Supabase schema 标识关联证据。优先关闭 AI 外发、遥测原文、删号、权益及审核账号五项待证。将源码与文档不一致的位置修订到对应原文档。删除重复或过时文档前核对引用、独有内容及历史用途。
