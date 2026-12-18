# Seeday App Store 审核条款矩阵

2026-12-18 · §4.2 单独核验产品实用性，§2.5.1 单独核验原生 API。§5.1 的应用隐私清单已更新，见 [A07 对照表](SEEDAY_A_CODE_AUDIT.md)。最终归档与商店问卷待复核。

2026-12-18 · C1、C3、C9 证据更新见 [A01、A02、A07](SEEDAY_A_CODE_AUDIT.md)。iOS 网页资源排除后台；锁定的 Capacitor 真机框架有两处非公开 API 风险，待原生修复、归档复查。

2026-12-17 · B-10 · [V2 订阅通知](MEMBERSHIP_SPEC.md)补充 3.1.2 验收。模拟结果见审核记录，真实交易与生产、沙盒投递仍待确认。

核对日期为 2026-12-16（北京时间），适用于下表各行。Apple 英文版更新于 2026-10-16。本次代码以 [main@5aa6b4b](https://github.com/yangyangzhangai/seeday/commit/5aa6b4bda950abfbd850178c878fdd34c39e5355) 为基线，逐行结论已合入本地 12 月 16 日修复。尚未部署。范围为 iOS App Store 通用规则，未取得实际 storefront、Archive 和线上配置。美国、欧盟、日本、中国大陆等地区的支付、分发和资料要求待依实际地区核对。语言设置不能代表发行地区。

**适用性和通过状态分别记录。** 「暂不适用」是按当前源码范围作出的初判，最终由 Archive 和 ASC 确认。「待定」表示分发、功能或适用条件仍需证据。相同结论的子条款合并在一行。下表为分阶段源码证据与后续取证台账，目前无综合放行结论。A/B 编号对应双人审核计划。

12 月 17 日补充源码和本地数据库复测，见 E4 至 E6。条款原文及地区范围沿用 12 月 16 日核对记录。尚未根据实际发行区复核，不作地区放行结论。

## 官方来源

- O1 [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)：按条款编号定位英文原文。
- O2 [App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/)：隐私标签、数据用途、身份关联和追踪。
- O3 [App 内账号删除](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion) 与 O4 [TN3194](https://developer.apple.com/documentation/technotes/tn3194-handling-account-deletions-and-revoking-tokens-for-sign-in-with-apple)：账号和关联数据删除、Apple 令牌撤销。
- O5 [App Store Server API](https://developer.apple.com/documentation/appstoreserverapi)：交易、订阅状态和验证证据。项目是否调用特定端点另以源码确认。
- O6 [送审资料说明](https://developer.apple.com/help/app-review/before-submitting-for-review/complete-review/)：实际审核资料与测试账号。

O1–O6 为本表局部编号，和双人计划的资料编号分开，交叉核对按标题和链接。另核对 [开发者计划协议](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/)、[订阅展示](https://developer.apple.com/app-store/subscriptions/)、[交易完成](https://developer.apple.com/documentation/storekit/transaction/finish())、[异步交易](https://developer.apple.com/documentation/storekit/transaction/updates) 与 [ASC 版本说明](https://developer.apple.com/help/app-store-connect/release-notes/)。以签署的协议和提交当日页面为准。

工程对照资料包括 [StoreKit 未完成交易](https://developer.apple.com/documentation/storekit/transaction/unfinished)、[Capacitor 自定义原生代码](https://capacitorjs.com/docs/v7/ios/custom-code) 与 [原账号删除指南入口](https://developer.apple.com/support/offering-account-deletion-in-your-app/)。这些用于核对实现，不另计入条款。

### 本轮重点条款原文定位

以下为 12 月 16 日 O1 英文版的短摘录，范围同上。其他行用官方编号和中文核对要点，未逐句存档。每次送审应把变化的条款、发行区、取证时间和证据编号记入对应行。

| 编号 | 原文短摘录 | 本轮落点 |
| --- | --- | --- |
| 1.2 | “AI content creation apps” | B-12，私密场景仍要检查生成内容 |
| 2.5.19 | “hidden, dormant, or undocumented features” | B05，管理页、调试与旧入口 |
| 3.1.1 | “restore mechanism” | B-08，用户可恢复和发货保障 |
| 3.1.2(c) | “what the user will get for the price” | B-10，价格和可用权益 |
| 5.1.2(i) | “obtain explicit permission” | B-09，第三方 AI 共享 |

## 第一章 安全

| O1 条款 | 适用性与原因 | A/B | 源码证据或待补证 |
| --- | --- | --- | --- |
| 1.1.1–1.1.7 | 适用。用户会看到应用素材和生成的文本。 | A09/B04 | 从 [批注处理器](../src/server/annotation-handler.ts) 和 [日记 API](../api/diary.ts) 查生成内容。输出边界与商店素材待核。 |
| 1.2 | 适用。生成私密批注和日记。 | A07/A09/B01/B04/B10 | B-12 [批注](../src/components/feedback/AIAnnotationBubble.tsx#L318)与[日记](../src/features/report/ReportDetailModal.tsx#L810)可定位举报。E4、E5 验证查看权限。待实测过滤、送达、限时响应、滥用处置、公开联系方式。若无用户互动，记录无需用户间屏蔽的依据。 |
| 1.2.1 | 暂不适用。未发现创作者分发平台。 | A09/B10 | 聊天与报告入口，核实是否另有公开分享社区。 |
| 1.3 | 待定。依赖儿童类别与目标受众。 | A09/B10 | ASC 类别、年龄问卷及商店文案待证。 |
| 1.4.1 | 待定。核对 AI 陪伴是否呈现为医疗诊断、治疗或专业建议。 | A09/B04/B10 | 待复核批注、日记提示词、示例输出及商店宣传。 |
| 1.4.2–1.4.5 | 暂不适用。当前日记与订阅入口无药物剂量、管制品销售或危险活动服务。 | A09/B10 | `src/features/chat`、`src/features/profile`、`api/subscription.ts`。最终功能待 A 确认。 |
| 1.5、1.6 | 适用。需提供支持并保护日记、账号和权益。 | A05/A06/B01–B03/B06–B09 | B-01/02/06/07/11 已改管理员、切号、误删、图片与日志。E4、E5 已在隔离环境验证[私有桶脚本](../scripts/setup_seeday_images_storage.sql)与[只读盘点](../scripts/seeday_review_preflight.sql)。待核生产权限、旧链接及支持 URL。 |
| 1.7 | 暂不适用。暂无犯罪举报服务。 | A09/B10 | 候选包功能清单待核。 |

## 第二章 性能

| O1 条款 | 适用性与原因 | A/B | 源码证据或待补证 |
| --- | --- | --- | --- |
| 2.1(a–b) | 适用。账号、服务及内购必须可审。 | A08/A09/B08–B10 | B-08 [主动恢复](../src/features/profile/components/SubscriptionControls.tsx)及[延迟交付测试](../src/services/payment/iap/index.test.ts)。按 O6 核对审核账号、后台版本、沙盒商品、重启补发。 |
| 2.2 | 适用。TestFlight 与正式分发阶段需分别核对。 | A09/B10 | Archive、ASC 版本和审核记录待证。 |
| 2.3.1(a–b) | 适用。给审核人员明确说明变更和操作入口。 | A02/A09/B05/B10 | App 管理路由、付费、AI 模式。隐藏功能另按 2.5.19 查，不能只改备注。 |
| 2.3.2 | 适用。标明额外付费内容。 | A08/B08/B10 | B-10 [购买弹窗](../src/components/membership/MembershipPurchaseModal.tsx)去掉未推出的年报及未验证优惠。旧 weekly/monthly 键实际为魔法笔、待办拆解。与三语截图逐字核对。 |
| 2.3.3、2.3.4 | 截图适用，预览视频如提交则适用。 | A09/B10 | ASC 分语言截图、视频、测试账号隐私待核。 |
| 2.3.5–2.3.10 | 适用。类别、分级、命名、适龄素材、权属、平台标识。 | A09/B10 | ASC 与实际功能、素材来源逐项对照。 |
| 2.3.11、2.3.13 | 待定。仅预购或 App 内活动启用时触发。 | A09/B10 | ASC 开关待证。 |
| 2.3.12、2.3.14 | 版本更新说明和创意素材按提交项适用。 | A09/B10 | 核对新增功能、商店头图等与实际交付一致。 |
| 2.4.1–2.4.2、2.4.4 | 适用。需验证支持设备、资源使用与系统设置要求。 | A05/A09 | `ios/App`、`capacitor.config.ts`。设备与后台行为待真机。 |
| 2.4.3、2.4.5 | 暂不适用。当前候选范围为 iOS，Apple TV、Mac App Store 分发待 ASC 确认。 | A09/B10 | iOS 工程、ASC 平台待证。 |
| 2.5.1–2.5.6、2.5.9 | 适用。原生桥接、WebView、后台、IPv6 与系统行为需核对。 | A01/A02/A05/A06/B05/B09 | `ios/App/App/AppDelegate.swift`、`capacitor.config.ts`。实际链接 SDK、远程代码、真机网络待核。 |
| 2.5.7、2.5.10 | 不适用。官方保留空号。 | A09 | O1。 |
| 2.5.8、2.5.11–2.5.13、2.5.17 | 暂不适用。未确认有替代主屏幕、Siri/Shortcuts、通话拦截、人脸认证或 Matter。 | A01/A06 | 最终 target、插件和 Entitlements 待核。 |
| 2.5.14 | 适用。记录用户活动及输入。 | A04/B06 | B-05 [输入统计](../src/lib/inputMetrics.ts)默认关闭，[服务端测试](../src/server/input-metrics.test.ts)核验旧请求和落库字段。另核通知、植物与诊断等独立事件的提示和同意。 |
| 2.5.15 | 有条件适用。区分照片选择与通用文件选择。 | A05/B02 | 图片选择入口、实际支持的文件来源待真机查看。 |
| 2.5.16、(a) | 通知适用，App Clip 暂未发现。 | A06/A09/B10 | 本地提醒和归档 targets。 |
| 2.5.18 | 暂不适用。首轮未发现展示广告入口。 | A03/A09/B10 | 需核对最终 SDK 与 ASC 配置。 |
| 2.5.19 | 适用。核对管理页、远程开关、旧入口。 | A02/A09/B01/B05 | B-06、B-11 已去登录删除及批注调试响应。[管理路由](../src/App.tsx)仅 Web 构建保留，复查签名包、权限和服务端授权。 |

## 第三章 商业

| O1 条款 | 适用性与原因 | A/B | 源码证据或待补证 |
| --- | --- | --- | --- |
| 3.1.1 | 适用。数字权益购买和恢复。 | A08/B08 | B-03、08 [原生桥](../ios/App/App/SeedayIAPPlugin.swift)在[后端验证](../api/subscription.ts)成功后结束交易。O5，待核归属表、同账号重装、换号拒绝、延迟批准与断网恢复。 |
| 3.1.2(a) | 适用。持续价值、周期和多设备。 | A08/B08 | B-04 [统一判定](../src/lib/membership.ts)校验有效期和 7 天应用试用。实测多设备、退款、续订、过期、宽限期和服务端状态来源。 |
| 3.1.2(b) | 适用。月付和年付切换。 | A08/B08 | 核实 ASC 订阅组、升降级与重复订阅。 |
| 3.1.2(c) | 适用。购买前说明价格和权益。 | A08/B08/B10 | B-10 [StoreKit 商品](../ios/App/App/SeedayIAPPlugin.swift)检查周期，展示本地价、续订、隐私、条款。核对 ASC 实际 EULA、地区价及审核截图。 |
| 3.1.1(a)、3.1.3(b) | 待定。外链与跨平台购买取决于地区及实际产品。 | A02/A08/B05/B08/B10 | 后端有 Stripe，`vite.config.ts` 默认 IAP。美国与其他 storefront 分别核实实际包、权益和授权。 |
| 3.1.3(a、c–g) | 暂不适用。未见阅读器、企业专供、真人对人服务、实物、独立免费伴侣或广告管理用途。 | A08/B08 | 产品为日记数字订阅，待核最终销售范围。 |
| 3.1.4 | 暂不适用。暂无硬件解锁权益的证据。 | A08/B08 | 会员与交易入口，最终商品待核。 |
| 3.1.5(i–v) | 暂不适用。暂无钱包、挖矿、交易所或代币业务。 | A08/B10 | `api/subscription.ts` 的产品与支付范围。 |
| 3.2.1(i–viii) | 暂不适用。未见应用推广、租赁、Wallet、保险、募捐、赠款或理财业务。 | A08/B10 | 商业路径为日记 Plus，待核最终商品。 |
| 3.2.2(v、x) | 适用。核实无任意限制和强制评价等换权益行为。 | A08/A09/B10 | 登录、会员、评分入口和地区待核。 |
| 3.2.2(i、iii、iv、vii–ix) | 暂不适用。未见仿商城、广告、募捐、操纵排名、交易或借贷。 | A09/B10 | 复核最终包。ii、vi 为官方空号。 |

## 第四章 设计

| O1 条款 | 适用性与原因 | A/B | 源码证据或待补证 |
| --- | --- | --- | --- |
| 4.1(a–c)、4.3(a–b) | 适用。核实品牌、原创性及有无重复提交。 | A09/B10 | 核对图标、名称、开发者名下 App 和 Bundle ID。 |
| 4.2、4.2.2、4.2.3(i–ii) | 适用。独立使用价值与额外资源。 | A09/B10 | 记录→待办→日报。待真机演示及首次下载核对。 |
| 4.2.1、4.2.6、4.2.7(a–e) | AR、远程桌面暂不适用。模板批量分发待核主体。 | A09/B10 | 不能凭技术框架或包名确定模板分发。4.2.4、4.2.5 官方空号。 |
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
| 5.1.1(i) | 适用。收集、共享、留存、撤回、删除。 | A07/B04/B10 | B-09 三语 i18n 已起草，核准 [AI 清单](AI_USAGE_INVENTORY.md)、实际配置、留存、线上政策与 O2。 |
| 5.1.1(ii–iv) | 适用。授权、最小化、可选权限。 | A04/A05/A07/B02/B04/B06 | B-05/07/09 [本地检查测试](../src/api/privacyGuards.test.ts)，实测拒绝、撤回重试、图片权限及跨设备同步。 |
| 5.1.1(v) | 适用。App 可建号。 | A06/B07 | B-06 去除旧登录删除，[主动删除](../api/delete-account.ts)仍先撤销 Apple，再清 Storage、业务表及 Auth。按 O3/O4、[清单](../src/server/account-deletion-data.ts)核对邮箱、Apple、混合账号、重试与订阅管理。 |
| 5.1.2(i) | 适用。第三方 AI 接收用户内容。 | A07/B04–B06/B10 | B-09 [服务端核验](../src/server/ai-consent.ts)要求 v2，[混合入口](../api/plant-generate.ts#L274)还需本机允许。E6 验证异常和拒绝走静态文字。待逐入口记录真实接收者、目的、授权前后请求次数及跨设备结果。 |
| 5.1.1(vi–viii) | 凭证保护适用。Safari 控件和非本人数据汇集按实际使用核实。 | A03/A06/B02/B05 | 登录、网页入口及画像来源待核。 |
| 5.1.1(ix) | 待定。涉及敏感信息或特定行业时核实提交主体。 | A09/B10 | 核实是否要求敏感资料、实际服务者及账号类型，单凭日记品类无法判定。 |
| 5.1.1(x) | 适用。可选联系信息。 | A07/B02/B06/B10 | B-12 [反馈表单](../src/features/profile/components/FeedbackPanel.tsx)邮箱可空，仍与账号关联。E4、E5 验证空邮箱提交、读取权限和新表级联清除。待核生产旧表与端到端删除。 |
| 5.1.2(ii–v) | 适用目的限制、画像与照片数据用途。未发现通讯录营销。 | A03/A04/B04/B06/B10 | B-05 输入事件、B-07 照片、个人记忆开关与 O2 对照。 |
| 5.1.2(vi–vii) | 暂不适用。未发现 HomeKit、HealthKit 等专项来源或 Apple Pay，StoreKit 订阅另核。 | A03/A08/B10 | 核对归档框架和权限。 |
| 5.1.3(i–iv) | 暂不适用 HealthKit 或人体研究专项。心情与活动仍纳入 5.1.1/5.1.2 数据审核。 | A03/B04/B10 | 首轮关键字扫描未发现 HealthKit。最终依赖与营销定位待确认。 |
| 5.1.4(a–b)、5.1.5 | 儿童数据待定。定位专项暂不适用，需区分地区设置与设备定位。 | A06/B02/B10 | 最终权限、数据字段及发行地区、受众待证。 |
| 5.2.1–5.2.5 | 权利及第三方服务条款适用。第三方音视频下载专项暂未发现。 | A03/A09/B05/B10 | `src/assets`、依赖锁文件、供应商实现。权属、授权条款及商店素材待证。 |
| 5.3.1–5.3.4、5.4、5.5 | 暂不适用。当前范围为日记数字订阅，暂无真实金钱博彩、VPN、MDM。 | A09/B10 | 最终包、商品和 Entitlements 待确认。 |
| 5.6.1–5.6.4 | 适用。涉及评价、开发者身份、发现机制和质量。 | A09/B09/B10 | ASC 账号、审核资料与实际 App 行为待证。 |

## 附件 C1–C10 历史事件对照

2026-12-16 复查。以下为其他开发者的陈述和论坛线索，不能推定 Seeday 有相同问题。未知发行区与最终裁定不作推测。协议 §3.2(f) 与审核指南第 3.2 节分开核对。

| 案例及关注点 | 对应检查与结果 | 后续证据 |
| --- | --- | --- |
| [C1 Flutter 待办](https://github.com/flutter/flutter/issues/36338)，隐藏功能 | A02/B05，§2.3.1、2.5.19。[预览](../src/App.tsx#L87)受 DEV 限制，但[七条管理路由](../src/App.tsx#L460)仍在源码，受管理员保护。 | A 用 Release 核对角色、实际打包、管理功能必要性和审核说明。不能凭使用框架推定拒审。 |
| [C2 CodePush](https://github.com/microsoft/react-native-code-push/issues/2434)，停用仍有残留 | A02/A09/B05，§2.5.2。源码、npm 清单及锁文件未检出 CodePush 或常见热更新插件，检查了 Capacitor 配置。 | 复核归档原生依赖、内嵌 JS 和远端更新能力。 |
| [C3 论坛索引](https://developer.apple.com/forums/topics/app-store-distribution-and-marketing/app-store-distribution-and-marketing-app-store-connect?sortBy=replies&sortOrder=DESC)，AmazonIVSPlayer 私有符号 | A01/A03，§2.5.1。附件给出 ITMS-90338 线索，未确认个案归因。`AppDelegate.swift` 仅 DEBUG 设置检查开关。 | 针对 Archive 的每个 Framework 核对 SDK 版本、符号和隐私清单，不能由 Swift 源码判通过。 |
| [C4 第三方 AI](https://developer.apple.com/forums/thread/815842)，发什么、给谁 | A07/B04，§5.1.2(i)。v2 草案已区分默认和备用路由。 | 按实际路由核对接收方和用途，见 B-09。 |
| [C5 政策和同意](https://developer.apple.com/forums/thread/826199) | A07/B04/B10，§5.1.1(i–ii)、5.1.2(i)。植物新增本地许可，普通写入不再重放授权。 | 比对隐私网址、三语政策和标签，测离线撤回后零外发。 |
| [C6 新闻聚合](https://developer.apple.com/forums/thread/835821)，最低功能 | A09/B10，§4.2.2。Seeday 有聊天记录、待办与报告，和单纯聚合场景不同。 | 录制从新建到回看的一条完整路径，验证拒绝 AI 后仍可用。 |
| [C7 多款应用终止](https://developer.apple.com/forums/thread/843244) | B10，协议 §3.2(f)、指南 §4.3、5.6。帖主关于原因的判断未获证实。 | 核实同主体其他产品、重复分发及通知记录。 |
| [C8 JLIO 等警告](https://www.reddit.com/r/appledevelopers/comments/1xmmmft/apple_issued_my_developer_account_a_pending/) | B10，协议 §3.2(f)。涉及多个产品的待终止通知自述。 | 由账号持有人核实历史通知、团队权限与产品清单，源码不能证明账号状态。 |
| [C9 待终止通知](https://developer.apple.com/forums/thread/836727)，隐藏功能 | A02/B05/B10，§2.5.19。iOS 构建指定 IAP。已移除批注调试响应和 B-06 旧流程，管理页仍需复测。 | 对照实际包、后端开关、审核账号和普通账号。服务端保留 Stripe 本身不能证明 iOS 有外购。 |
| [C10 身份核验](https://developer.apple.com/forums/thread/849108) | A09/B10，§5.6.2。作者推测账号关联，原因未经确认。 | 由持有人核实主体、合同、联系方式、支持页和公开名称。只记结果，不收集身份证件。 |

## 2026-12-16 证据归档

| 编号 | 范围与地区 | 核对结果 | 待补证据 |
| --- | --- | --- | --- |
| E1 · B01–B08 | 本地合成数据，不区分商店 | [本次验收记录](SEEDAY_B_CODE_AUDIT.md)，116 个文件、886 项测试通过 | A05、A06、A07、A08 真机截图与 B 侧请求、入库、外发计数 |
| E2 · A01、A02 / B05、B09 | iOS 网页资源，未选 storefront | 构建及复制通过，复制目录未检出源码映射 | Archive 版本、SDK、隐私清单、Release 导航和服务端映射 |
| E3 · A08、A09 / B08、B10 | 实际发行区待 ASC 确认 | 三语草案就绪，交易、定价和政策尚未核准 | 按区记录商品、语言、价格、试用、隐私网址、EULA 和审核账号。无证据不得标通过 |

## 2026-12-17 补充证据

| 编号与条款 | A/B、范围与地区 | 本地复测 | 尚缺证据 |
| --- | --- | --- | --- |
| E4 · §1.2、1.6、2.1、5.1.1 | A05/A07、B01/B02/B03/B06。合成账号，未指定商店 | [反馈服务端权限](../src/server/feedback-dashboard.test.ts)、[资料队列](../src/store/authMetadataQueue.test.ts)、[图片补传](../src/store/useOutboxStore.test.ts)通过。全量共 119 个文件、911 项通过 | 真实角色、举报处理和切号复测，含公开支持页 |
| E5 · §1.6、3.1.1、3.1.2、5.1.1 | A05/A06/A08、B02/B06/B07/B08。内存 PostgreSQL，不涉及实际地区 | [49 项 SQL 断言](../scripts/verify-review-sql.mjs)通过，图片隔离、反馈、账号状态、统计及唯一交易归属均有覆盖 | 生产 schema、Storage 缓存、真实迁移记录及沙盒交易。数据库验证不覆盖 Apple 账号验证或扣款 |
| E6 · §2.5.19、5.1.2(i) | A02/A07、B03/B04/B05。模拟上游，未指定商店 | [植物测试](../src/server/plant-consent.test.ts)七种禁用情况均未调用 AI 服务，有效许可调用一次。[待办拆解](../src/server/ai-request-contract.test.ts)两家供应商报错均不暴露响应正文 | 实际部署配置、供应商留存、撤回后多设备表现、Release 日志和真实发行区 |

## 下一次更新所需证据

本地处理明细、部署次序及验收步骤见 [B 角色审核记录](SEEDAY_B_CODE_AUDIT.md)。B-06 至 B-09 均须部署或真机证据才可关闭。

记录核对日期、官方条款、适用 storefront、Git SHA、文件及行号、实际观察和 A/B 复核人。按最终 Archive、Vercel 部署 ID 和 Supabase schema 标识关联证据。优先关闭 AI 外发、遥测原文、删号、权益及审核账号五项待证。将源码与文档不一致的位置修订到对应原文档。删除重复或过时文档前核对引用、独有内容及历史用途。
