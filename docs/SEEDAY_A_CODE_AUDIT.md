# Seeday 送审 A 角色源码审核记录

## 2026-12-19 · A-22 至 A-25 本地修改，待新包真机验证

- A-22　点作息页「去开启通知权限」链接应直接进入通知设置，旧系统或打开失败退到应用设置。拒绝权限时不自动跳转。
- A-23　待验证，保留原有前台检查，不额外强制重排。恢复权限后核对已保存的提醒，锁屏后在有效时段复测。12 月 19 日是周六，修改工作日时间无法验证周末提醒。用户当时未收到通知的唯一原因尚未确定。
- A-24　AI 授权页滚到末尾，统计说明可完整阅读并能勾选，关闭后回到原个人页位置。
- A-25　移除了重复底栏和输入框居中变换，处理键盘动画前后的位置与滚动。尚未在原机复现偶发白屏，需在同一设备连续切换输入法、收起重开、锁屏返回并发送。

## 2026-12-19 · A08 旧账号订阅复测，待核实

- 用户反馈两个旧账号现在均显示普通会员，点击购买时都收到账号归属提示。第一账号曾在购买时遇到接口网络错误，第二账号曾成功显示会员。用户确认手动点击「恢复购买」后仍出现相同的账号提示，未恢复会员。
- Build 64 的会员页把恢复按钮传给独立恢复流程。无候选交易或仅收到服务端 409 归属冲突时，该流程通常返回通用恢复失败。恢复期间再次取登录会话为空或用户变化时，校验也会抛出账号不匹配，结束交易时也有归属校验。尚无运行记录确认触发步骤。
- 核对上传号为 61 的归档，旧版读取多个会员标记，命中后直接显示会员。新版付费资格要求服务端会员标记和有效到期日，试用另算。[TestFlight 默认加速续订](https://developer.apple.com/help/app-store-connect/test-a-beta-version/testing-subscriptions-and-in-app-purchases-in-testflight/)可能使历史测试订阅失效。未核实两个账户的真实到期日。
- 用户确认两次购买使用同一 Apple ID。切换 Seeday 账号可能仍读到相同的 Apple 订阅，需核实原始订单、有效期、服务端绑定和沙盒测试名单。尚不能认定两次返回的是同一笔交易。
- 原生购买校验会将交易缺少账号标识和标识不同显示为同一条提示。恢复流程允许无标识交易送服务端核实，需已有相符的订单绑定。不得仅据此提示认定用户登录错误或授予会员。

## 2026-12-19 · iOS 27 启动闪退复核

- TestFlight 1.0 (63) 在 iOS 27.2.1 上触发 UIKit 的 `UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`。日志 UUID 与归档符号一致，原包使用 iOS 27.3 SDK 且缺少场景配置。[Apple 迁移说明](https://developer.apple.com/documentation/uikit/transitioning-to-the-uikit-scene-based-life-cycle)
- 1.0 (64) 使用单窗口场景，保留 Main 和四个自定义插件。冷启动与运行中收到的 URL、通用链接均转交 Capacitor。无数据库、账号存储或第三方插件改动。
- 执行 `python3 scripts/check-ios-launch.py "<归档路径>"`，63 按预期失败，64 通过。64 本地签名及隐私清单检查通过。与 63 对照，213 个网页资源、编译后的图标和 Assets.car 一致。
- 独立目录的 Debug 首次和增量编译均通过，未见 priors 或未分配图标警告。原 Xcode 缓存未清除。相机、通知及 Cordova 依赖警告保留，原生扫描仍标记 Capacitor 的既有方法，需另行评估。
- 用户已在真机确认修复版可以启动并登录，原启动闪退复测通过。Xcode 的归档分发记录显示上传号 64。本次反馈未单独确认前后台切换、登录回调及键盘交互。

## 2026-12-18 · 公开网页及隐私改动合并复核

基线为 main `c670508`，对照审核员 A 工作备份 `b6dc610`。保留已合入的订阅、举报、隐私清单和 iOS 构建限制。

- 图片与头像沿用 main 私有对象引用、旧地址按账号读取和补传前后校验。合入首次上传与补传的零缓存有效期。新增下载权限、旧地址和错误响应测试。
- 输入统计沿用 main 默认关闭、按设备和账号开启的方案。设置、待办拆解、植物、批注等事件另行记录，三语政策分别说明。授权范围和接收方沿用 DeepSeek，维持 `2026-12-16.v2`。
- 三个公开页面可直接进入，隐私政策与服务协议复用应用内正文。帮助页提供邮件入口，不加载账号反馈表单。
- 本地 135 个测试文件共 1010 项通过，Web 和 iOS 网页资源构建通过，脚本核对 14 类隐私清单。测试中的存储服务为模拟环境，未验证生产桶权限、签名归档或真机行为。网站部署后仍需复测线上地址，并复核服务商条款和三语披露。

## 2026-12-18 · 合并后复核 A01、A02、A07

**暂缓原生放行。** 基线 main 0067aab。已验证锁定的第三方真机框架和本次重新构建的 Web、iOS 网页资源。还没有本次签名 Archive、设备运行日志或 ASC 隐私报告。

### A01 · 系统方法替换

[SwiftPM 锁文件](../ios/App/App.xcodeproj/project.xcworkspace/xcshareddata/swiftpm/Package.resolved) 指向 [7.6.9 包定义](https://github.com/ionic-team/capacitor-swift-pm/blob/ac5dacb8f1f5abf4b8297b34cfc3860d3f9202df/Package.swift)。从[官方发布页](https://github.com/ionic-team/capacitor-swift-pm/releases/tag/7.6.9)取两份压缩包，SHA-256 均匹配定义。扫描 ios-arm64 真机目录，排除模拟器和调试符号。

| 证据 | 核实结果 |
| --- | --- |
| Capacitor.framework/Capacitor | 文件长 838896 字节。命中完整的 _elementDidFocus:userIsInteracting:blurPreviousNode:activityStateChanges:userObject:、handleTapAction: 和 _swizzleKeyboardMethods。另有两类运行时方法替换函数引用。 |
| Cordova.framework/Cordova | 三个标记均未命中。此项扫描仅覆盖指定标记。 |
| 键盘 | [加载入口](https://github.com/ionic-team/capacitor/blob/7.6.9/ios/Capacitor/Capacitor/WKWebView%2BCapacitor.m#L12) 触发 [WebKit 方法替换](https://github.com/ionic-team/capacitor/blob/7.6.9/ios/Capacitor/Capacitor/WKWebView%2BCapacitor.swift#L33-L71)。类名按 WK 和 ContentView 拼接，单搜 WKContentView 会漏报。CAPBridgeViewController.swift 创建 WebView 时设置交互标志。 |
| 状态栏 | [状态栏分类](https://github.com/ionic-team/capacitor/blob/7.6.9/ios/Capacitor/Capacitor/UIStatusBarManager%2BCAPHandleTapAction.m#L7-L34) 在加载时查找和替换系统处理方法。项目未发现依赖 statusTap 的业务监听。 |

[§2.5.1](https://developer.apple.com/app-store/review/guidelines/#software-requirements) 要求使用公开 API。风险在于系统内部目标方法，不能把所有动态选择器一律视为违规。仅移除键盘插件、关闭自动聚焦、改 npm 缓存或删除字符串都不能消除 SwiftPM 核心二进制中的行为。抽查 [9.2.0 键盘实现](https://github.com/ionic-team/capacitor/blob/9.2.0/ios/Sources/Capacitor/WKWebView%2BCapacitor.swift) 和 [状态栏实现](https://github.com/ionic-team/capacitor/blob/9.2.0/ios/Sources/CapacitorObjCShims/UIStatusBarManager%2BCAPHandleTapAction.m) 仍有相同目标。

建议 A 先选经复核移除两处替换的官方框架。如需自维护源码版，应在受版本控制的依赖中移除两个加载入口和键盘替换实现，清理控制器对该标志的依赖。保留用户点击触发的输入聚焦与 UIKit 键盘通知，状态栏按需使用 [scrollsToTop](https://developer.apple.com/documentation/uikit/uiscrollview/scrollstotop)。核查所有插件统一解析至同一框架，干净构建后复测输入、键盘收起、滚动、登录和购买。

复验命令为 `python3 scripts/check-ios-native.py /path/to/Seeday.xcarchive`。也支持未加密 IPA 和 XCFramework ZIP。退出码 1 表示需复查，2 表示缺少可检查文件或参数无效。退出码 0 仅表示这三个标记未命中。仍需核对其他 Framework、签名和 Apple 上传校验。

### A02 · 管理功能

[§2.5.19](https://developer.apple.com/app-store/review/guidelines/#software-requirements) 针对隐藏、休眠或未记录的功能。原网页入口按受信任角色显示，不能据此认定违规。当前将后台留在 Web 的 #/telemetry。核验 Web 包保留总览和 6 个子页，iOS 构建及复制目录没有管理路由、管理模块和反馈看板查询。保留用户反馈、输入统计选择和业务事件写入。登录后实际写入、权限拒绝及管理员读取需在测试环境用两种角色联调。

### A07 · 2026-12-18 应用隐私清单与 App Store Connect 对照

[应用隐私清单](../ios/App/App/PrivacyInfo.xcprivacy) 已列入 Xcode Resources。以下 14 类均可与账号关联，按当前应用代码未用于跨公司广告追踪或向数据经纪商共享。用户主动关闭输入统计后仍有独立的业务事件。清单仅声明既有行为，没有开启新权限或新增数据上报。

| Apple 类型 | 用途 | 代码依据和判断 |
| --- | --- | --- |
| 姓名 Name | 应用功能、产品个性化 | [报告昵称](../src/store/reportActions.ts)和个人资料显示名。 |
| 电子邮件地址 Email Address | 应用功能、分析 | 登录、支持联系及[后台按邮箱查账号使用情况](../src/server/user-analytics-handler.ts)。 |
| 用户 ID User ID | 应用功能、产品个性化、分析 | 账号隔离、个人画像和活动统计使用用户标识。 |
| 大致位置 Coarse Location | 应用功能、产品个性化 | [地区设置](../src/features/profile/components/RegionSettingsPanel.tsx)保存用户手选城市、地区或国家的[地名编码结果](../src/services/location/geocode.ts)，用于天气、节假日和建议。坐标代表所选地区。 |
| 健康 Health | 应用功能、产品个性化 | [按账号保存的心情标签与笔记](../src/store/useMoodStore.ts)用于情绪回顾和个性化建议。对结构化情绪记录从严申报。 |
| 健身 Fitness | 应用功能、产品个性化 | [运动类别与活动时长](../src/lib/plantActivityMapper.ts)参与[个性化植物生成](../api/plant-generate.ts)。未发现读取 HealthKit 或运动传感器。 |
| 照片或视频 Photos or Videos | 应用功能 | [头像](../src/lib/avatarStorage.ts)及[记录图片](../src/hooks/useImageUpload.ts)上传。Apple 合并了照片和视频类别，此处依据为照片。 |
| 其他用户内容 Other User Content | 应用功能、产品个性化 | [日记、待办及报告同步](../src/store/authDataSyncHelpers.ts)，同意后用于 AI 个性化。日记采用聊天式输入，当前未发现读取用户邮箱内容、短信或通讯录。 |
| 客户支持 Customer Support | 应用功能 | [反馈和举报](../src/services/feedback/submitFeedback.ts)保存主题、类别、描述、账号和可选联系邮箱。 |
| 购买历史 Purchase History | 应用功能、分析 | [订阅归属和权益](../scripts/iap_lifecycle.sql)、会员转化与留存分析。Apple 处理付款，未发现应用接收银行卡号。 |
| 产品交互 Product Interaction | 应用功能、分析 | 登录连续天数、专注次数、[操作事件](../src/services/input/reportTelemetryEvent.ts)及活跃统计。 |
| 其他使用数据 Other Usage Data | 分析 | [输入统计](../api/live-input-telemetry.ts)在主动开启后保存长度、分类路径与纠正记录。 |
| 其他诊断数据 Other Diagnostic Data | 应用功能、分析 | [生成失败原因](../src/store/usePlantStore.ts)、资源回退和解析失败用于排错与分析。没有把仅开发模式的请求计时当作生产性能上报。 |
| 其他数据类型 Other Data Types | 应用功能、产品个性化 | [生活阶段、作息偏好及推断信号](../src/types/userProfile.ts)与[账号画像](../src/store/authProfileCloudStore.ts)，用于提示和建议。 |

**申报边界。** 位置按能定位到用户的实际范围判断。[账号写入](../src/store/authStoreAccountActions.ts)保留地名结果至六位小数。当前界面仅接受地名搜索，未观察到设备定位调用。若历史坐标、第三方日志、地址搜索或新增功能可以按三位小数或更细的经纬度定位用户，须重新判断精确位置。健康和健身两项依据结构化字段，未按自由文本可能包含的所有敏感主题扩展申报。

**归档复验。** 在仓库根目录执行 `python3 scripts/check-ios-privacy.py`，可另传最终 .xcarchive 路径比对主 App 清单。保留 Preferences 的 UserDefaults 理由 CA92.1。已核对 7.6.9 真机 Capacitor 和 Cordova 框架自带清单。A 仍需用 Xcode 生成汇总报告并对照最终包其他 SDK，B 核实 Supabase、Vercel、DeepSeek、Open-Meteo 等实际日志和留存，特别是 IP、设备标识、诊断和用户内容的二次用途。App Store Connect 需覆盖全部适用的合作方行为，并与三语政策一致。修改工程文件不会自动更新问卷。

依据见 Apple [清单填写说明](https://developer.apple.com/documentation/technotes/tn3184-adding-data-collection-details-to-your-privacy-manifest)、[隐私标签定义](https://developer.apple.com/app-store/app-privacy-details/)和 [Capacitor Preferences 说明](https://capacitorjs.com/docs/v7/apis/preferences)。

**2026-12-18 合并说明。** 以下记录保留 A 分支复验时的状态。合并后的 AI 配置见[现行清单](AI_USAGE_INVENTORY.md)，仅使用 DeepSeek。订阅、输入统计和私有图片按 [B 复验](SEEDAY_B_CODE_AUDIT.md) 与[会员规格](MEMBERSHIP_SPEC.md)验证。

**2026-12-16 修复后仍暂缓送审。** 原 45 项专项用例已全部通过，项目 935 项测试通过，本地未签名 Release 未包含源码映射。尚未部署服务端或上传新包。请以文末「本地修复与复验」为当前进度，前面的失败记录及行号保留作修复前证据。

2026-12-04，源码基线为 GitHub `main@5aa6b4bda950abfbd850178c878fdd34c39e5355`。按合规安全增补版 A01–A09 执行，优先级采用双人审核计划的内部标准。交叉复核参照 [B 角色审核记录](SEEDAY_B_CODE_AUDIT.md) 和 [共同条款矩阵](APPLE_REVIEW_CLAUSE_MATRIX.md)。

**2026-12-16 补审结论为暂缓送审。** 见文末 A-22 至 A-35 及 A-36。合成账号复现跨账号回写、离线删除后重传等风险。以下历史结论按时间保留，当前状态以最近一次证据为准。

**12 月 4 日初审记录。** 离线队列的跨账号竞态已在本地 Mock 复现。恢复购买入口、旧交易兼容、交易完成顺序和原文遥测尚需关闭。新源码已完成 iOS Web 资源构建，签名归档、真机、Sandbox、生产部署和 ASC 资料仍待核对。

2026-12-10 更新。A-13 至 A-16 已完成本地代码修复和自动复测，真机和 Sandbox 验收待完成。详见[复审修复与验证](#2026-12-10-复审修复与验证)。

2026-12-12 更新。已登记审核员 A 的探索性真机结果，包含一次购买后会员状态未更新和拒绝 AI 后重复弹窗，见[真机反馈与源码核对](#2026-12-12-审核员-a-真机反馈与源码核对)。

App Store Connect 截图确认 Seeday `1.0 (61)` 于 12 月 2 日 22:05 上传，二进制已验证，Bundle ID 为 `com.seeday.app`，SDK build 为 `23C57`。本机 Xcode 日志里的原始 IPA 名与截图一致，关联 22:01 的本机归档，并记录启用自动构建号管理。该归档和上传早于 `5aa6b4b` 的修复。它提供历史归档证据，新源码的验收需要对应的新 Build。

## 发现与修复验收

| 编号 | 证据与影响 | 最小修复与验收 |
| --- | --- | --- |
| A-01 · P0 · 本地 Mock 已复现 · A05 / §1.6 | [Outbox 检查账号后等待异步清理](../src/store/useOutboxStore.ts#L493)，恢复执行时从当前 Store 取队列，再按旧 `resolvedUserId` [调用写入执行器](../src/store/useOutboxStore.ts#L543)。隔离 Mock 中，账号切换后，旧 flush 实际调用了新队列条目的执行器。确认到错误的调度边界，生产写入结果取决于会话和数据库权限。 | 把 flush 绑定到账号及作用域代次，异步恢复、调用执行器和状态写回前重新检查；保留当前账号入队内容。A 复测延迟期间切换与切回，B 复核 RLS 和服务端无错误写入。 |
| A-02 · P0 · 源码确认 · A08 / §3.1.1 | [iOS 适配器](../src/services/payment/iap/index.ts#L417) 已支持显式恢复与同步。全仓调用方检索仅找到适配器和声明，两个可达会员入口 [升级页](../src/features/profile/UpgradePage.tsx#L79)、[会员卡](../src/features/profile/components/MembershipCard.tsx#L62) 都调用购买。用户缺少可以主动触发的恢复流程。 | 在 iOS 付费入口接通用户可主动执行的恢复。A 用同一 Seeday 账号在重装或另一台设备验证恢复，B 核对服务端权益与交易归属。 |
| A-03 · P0 · 源码确认，历史交易影响待证 · A08 / §3.1.1–2 | B-03 新版在 [StoreKit 购买](../ios/App/App/SeedayIAPPlugin.swift#L35) 传入账号 UUID，同时在 [恢复](../ios/App/App/SeedayIAPPlugin.swift#L91) 过滤无标记或不匹配的权益，[服务端归属](../api/subscription.ts#L288) 同样要求标记。旧 Build 61 购买入口未设置标记。新后端会拒绝无标记交易；如果后端先切，旧包购买后可能无法激活。已发出的历史交易和现网影响待 B 核对。 | 查历史交易是否存在及如何可信认领，先确认归属表和服务端上线顺序，再验证新旧客户端兼容。保留跨账号拒绝。A/B 联合验证同账号恢复、换号拒绝、重复到达、缺少归属 RPC 时的行为。 |
| A-04 · P0 · 源码确认，Sandbox 待证 · A08 / §3.1.1–2 | [原生购买](../ios/App/App/SeedayIAPPlugin.swift#L52) 在 [前端服务端激活](../src/services/payment/iap/index.ts#L379) 前调用 `finish()`。原生 [交易更新](../ios/App/App/SeedayIAPPlugin.swift#L114) 也先结束交易，全仓未找到 JS 订阅更新事件。激活失败、待批准后完成、进程中断时可能出现付费未开通。 | 权益成功写入后再确认交易，确保未完成交易可恢复处理、重试幂等。A/B 用 Sandbox 或隔离 Mock 验证延迟、后台恢复和服务器中断。 [Apple StoreKit finish 指南](https://developer.apple.com/documentation/storekit/transaction/finish%28%29) |
| B-05 · P1 · A 已交叉确认 · A04 / §5.1.1–2 | [本地聊天分类](../src/store/chatActions.ts#L344) 的 [遥测](../src/services/input/liveInputTelemetryCloud.ts#L63) 会发送输入原文及分类信息。认证通过后即可调用 [Seeday 遥测 API](../src/api/client.ts#L720)。[服务端开关](../api/live-input-telemetry.ts#L115) 控制落库，原文在开关关闭时仍传到 Seeday API。未看到该遥测分支把原文发给第三方 AI 的证据。 | 以 B-05 单号跟踪。客户端仅发送必要分类字段，服务端允许无原文的分类事件。A 用合成记录核对请求，B 核查生产开关、已存数据、留存、报表和 ASC 披露。 |
| A-05 · P1 · 源码确认，地区差异待证 · A08 / §3.1.2(c) | [付费页](../src/components/membership/MembershipPurchaseModal.tsx#L26) 固定金额，渲染固定美元符号。该页购买区下方目前只有取消和安全支付提示，条款、隐私及续费信息需核对实际付费入口与 ASC。不同商店可能与 Apple 确认页显示不一致。 | 取 StoreKit 本地化价格等产品信息，验证目标 storefront 的金额、周期、试用及续费。核对实际入口可访问条款和隐私政策。 [Apple StoreKit displayPrice](https://developer.apple.com/documentation/storekit/product/displayprice) |
| A-06 · P1 · 待验证 · A06 / §1.6、§4.8 | [iOS OAuth 回调](../src/lib/mobileAuthBridge.ts#L14) 识别回调路径，存在直接采纳会话令牌的分支。该处理器没有将回调与当前发起的登录流程关联，[Supabase 客户端配置](../src/api/supabase.ts#L57) 没有显式配置 PKCE。意外或迟到回调能否覆盖有效会话需隔离验证。 | 核对实际 Google／Apple 路径，优先使用绑定发起流程的授权码回调。用纯 Mock 验证未发起、已取消、重复或迟到的回调均不改变会话。 |
| A-07 · P1 · 源码差异已确认，生产待证 · A07 / §5.1.2(i) | [App 内隐私政策](../src/i18n/locales/en.extra.ts#L678) 仍描述旧分语种供应商分工，[当前默认路由](../src/server/ai-routing.ts#L37) 全语种走 DeepSeek。旧供应商仍有显式 legacy 配置。不能从默认值推断生产供应商。 | B 给出生产有效路由及外发证据。A 核对中英意弹窗和隐私政策，提交人同步 Review Notes 与 ASC 隐私申报。 [Apple 数据共享要求](https://developer.apple.com/app-store/review/guidelines/#privacy) |

## B 侧交叉复核

| B 编号 | A 侧复核结论 | 关闭证据 |
| --- | --- | --- |
| B-01 遥测管理员 | [客户端](../src/features/telemetry/isTelemetryAdmin.ts#L5) 和 [服务端](../src/server/supabase-request-auth.ts#L154) 已移除可编辑角色来源。新管理角色负向测试通过。 | B 核对生产对应部署、三种报表的普通账号拒绝，以及管理员正向访问。 |
| B-02 批注隔离 | [批注账号代次](../src/store/useAnnotationStore.ts#L54)、回包检查和带 owner 的队列已合入。新的 [隔离测试](../src/store/annotationAccountIsolation.test.ts) 随全量单测通过。A-01 是共用 Outbox 的独立竞态，关联同一轮双账号回归。 | A/B 在新候选 Build 确认迟到回包、队列和本地缓存，并验证旧队列条目兼容。 |
| B-03 交易绑定 | 账号标记与 [原始交易归属 SQL](../scripts/iap_subscription_owners.sql#L14) 已实现；复核发现 A-03、A-04。 | B 确认迁移、部署及兼容范围，A/B 验证端到端交易。 |
| B-04 付费能力判定 | [分类](../api/classify.ts#L151) 和 [植物 AI](../api/plant-generate.ts#L271) 仍有读取用户资料的权益路径。B 跟踪，A 对照 UI 权益。 | B 验证服务端权益来源与到期逻辑，A 用免费和付费账号对照入口与错误反馈。 |
| B-05 原文遥测 | A 复查仍可发送合成记录原文，见上表。 | 一个缺陷记录，A 附客户端请求证据，B 附生产及数据库证据。 |

## A01–A09 条款矩阵

以下记录 A 的适用条款增量。五章其他子条款沿用 [共同条款矩阵](APPLE_REVIEW_CLAUSE_MATRIX.md) 的适用性初判，待最终包和 ASC 复核。条款来源为 [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) 与表中专项，核对日为 2026-12-04。

| 检查项 / 条款 | 适用性与已核证据 | 判定 / 下一证据 |
| --- | --- | --- |
| A01 私有 API / §2.5.1 | 适用。检查自有 Swift、Capacitor 桥接与旧包 Mach-O 链接；自有代码未命中手动动态加载检索项。 | 新 Archive 的原生符号、第三方库完整扫描待验证。 |
| A02 隐藏与动态功能 / §2.3、§2.5.2、§2.5.19 | 适用。入口为 [路由及遥测角色门控](../src/App.tsx#L437)。Capacitor 使用本地资源；历史包抽检未见开发预览标记，管理路由仍在，源码按角色可达。 | 对新包确认管理员可达性、审核备注与正常账号权限，覆盖实际部署开关。 |
| A03 依赖及隐私清单 / §5.1、§5.2 | 适用。核对 SPM 描述、App 清单及旧包中 Capacitor、Cordova 清单。App 清单含 UserDefaults 理由。 | 新包聚合 Privacy Report、全部 Required Reason API、适用 SDK 签名、许可证及隐私标签待验证。 [Apple SDK 要求](https://developer.apple.com/support/third-party-SDK-requirements/) |
| A04 埋点 / §2.5.14、§5.1.1–2 | 适用。普通产品分析可关联认证用户。是否触发 ATT 要按实际跨应用或跨站追踪行为核对。 | 原文遥测见 B-05。字段、留存、申报、开启与撤回状态待闭环。 [Apple App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/) |
| A05 本地与网络 / §1.6、§2.5.2、§5.1 | 适用。核对 [账号作用域](../src/store/storageScope.ts#L17)、离线队列、AppDelegate WebKit 存储备份处理、旧包 ATS。 | A-01 已复现。新包双账号切换、备份范围、IPv6 与前后台网络恢复待验证。 |
| A06 权限、登录、删号 / §2.5.4–6、§2.5.14、§4.8、§5.1.1(v) | 适用。Info.plist 权限说明、Apple entitlement、OAuth 回调及客户端删号链均有源码证据。 | A-06 待验证。真机核对拒绝权限、登录取消、邮箱与 Apple 专用账号删除。 [Apple 删号指南](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion) |
| A07 AI 授权 / §5.1.1–2 | 适用。独立弹窗要求主动勾选，设置有撤回入口，API 有同意门控。 | A-07 待闭环。新旧账号的拒绝、授权、撤回及失败后的重新请求由 A/B 联验。 |
| A08 支付 / §3.1.1–2 | 适用。iOS 默认走 StoreKit，旧包未命中 Stripe Checkout 字符串。 | A-02 至 A-05 与 B-03 待关闭。最终包的商店、价格、续费、交易和恢复待验。 |
| A09 Release 和送审 / §2.1、§2.3、§4.2 | 适用。历史 Build 61 可追溯至本机归档；最新源码的 iOS Web 构建通过。 | 新签名归档、可登录审核账号、ASC 选包及商品、年龄、外部服务和对外说明待验证。 [Apple 审核资料要求](https://developer.apple.com/help/app-review/before-submitting-for-review/complete-review/) |

## 源码提取清单

### 埋点

| 事件 | 时机、字段与目的地 | 同意与留存证据 |
| --- | --- | --- |
| 分类、纠正和会员分类 | [分类遥测](../src/services/input/liveInputTelemetryCloud.ts) 在聊天自动分类、纠正等发生时调用 Seeday API。字段含原文、长度、类型、置信度、语言、事件或消息标识、会话及平台。服务端关联账号并写 `live_input_events`。 | 认证门槛已确认。原文落库取决于服务端开关，上传与生产留存见 B-05。 |
| 日记贴纸、根方向、待办拆解、瓶子和植物事件 | [通用遥测](../src/services/input/reportTelemetryEvent.ts) 取当前会话，将事件名、账号和调用方事件字段写 `telemetry_events`。 | 登录门槛已确认。按调用方逐字段核对用途、保留时间和访问者，生产证据待 B。 |
| 植物图资源回退 | [植物图片](../src/features/report/plant/PlantImage.tsx#L71) 解析素材后调用遥测 API，含素材标识和回退层级，写 `plant_asset_events`。 | 生产事件保留与删号清理待核。 |
| 叙事密度和触发结果 | [服务端叙事事件](../src/server/narrative-density-telemetry.ts#L13) 按实际账号写事件名及指标。 | 由 B 核对各触发路径、字段及生产留存。 |

### API 与外发

| 客户端入口 | 认证、接收方和控制 | 保留与待补证 |
| --- | --- | --- |
| 聊天、日报、魔法笔、画像、拆解、植物 | [API client](../src/api/client.ts) 转交 Seeday API。当前使用默认 DeepSeek 或受配置控制的 legacy 路由。纯 AI 入口有同意门控，混合植物路径可用本地文案。 | 保留有效功能。生产实际接收方、各路由负向断言和 A-07 待核。 |
| 分类遥测、植物素材、后台报表 | Seeday API 和 Supabase。发送端需登录，报表需受控角色或服务端允许名单。 | 保留必要指标，去除原文依赖。后台可达性与访问历史由 B 核对。 |
| 登录、同步、图片及删号 | Supabase Auth、DB 和 Storage。Apple 或 Google 登录使用对应系统或 OAuth 路径，Apple 删号由后端撤销授权。 | 保留。双账号隔离、回调和删号执行证据待补。 |
| 订阅 | iOS StoreKit 购买后由 Seeday API 向 Apple 核对交易，权益写回账号。Stripe 是另一套客户端适配器。 | 保留 iOS IAP。旧 Stripe 入口和生产服务端可达性由 B 复核。 |
| 地区天气 | Open-Meteo 接收地区所需的位置参数。 | 对照最终 UI 的启用方式、网络域名及 ASC 披露。 |

### 环境变量与构建配置

| 配置 | 源码行为 | 实际值证据和风险 |
| --- | --- | --- |
| `VITE_API_BASE` | iOS 构建要求绝对 URL，裸域补 `/api`。 | 隔离构建通过。最终包的域名和 Vercel 部署 ID 待关联。 |
| `VITE_PAYMENT_MODE`，`VITE_IAP_PRODUCT_MONTHLY`，`VITE_IAP_PRODUCT_ANNUAL` | 默认 IAP。显式 `stripe` 在构建时更换适配器。两个 IAP 商品有默认 ID。 | 新包支付模式与 ASC 商品待核。 |
| `VITE_MULTI_ACCOUNT_ISOLATION_V2` | 默认启用；显式 `0`、`false` 或 `off` 关闭作用域隔离。 | A-01 在开启态 Mock 已复现。最终包配置和兼容用户迁移需验证。 |
| AI 与输入统计（12 月 18 日更新） | 仅调用 DeepSeek。输入统计默认关闭，主动开启后仅发送长度和分类元数据。 | 核对云端是否已清理旧变量。 |
| `LIVE_INPUT_ADMIN_EMAILS`，`LIVE_INPUT_ADMIN_USER_IDS` | 服务端允许名单，此外接受受控 `app_metadata` 的角色。 | B 提供权限正反验证，避免在报告记录个人标识。 |

## 测试与产物证据

| 命令或检查 | 结果 |
| --- | --- |
| `npm run test:unit -- --silent` | 退出 0，111 文件、866 测试通过，包括 B 新增的角色、交易归属及账号隔离测试。 |
| 隔离目录的 Outbox 负向 Mock | 退出 1，A-01 失败断言。旧 flush 恢复后，一个属于新队列的条目进入了 mock 执行器。没有实际网络、数据库写入或生产数据参与。 |
| `npm run lint:all` 和 `npm run lint:secrets -- --all` | 退出 0。全仓工作树扫描 1433 个文件。行数警告仍在，无硬限错误；秘密扫描范围为工作树。 |
| `npx tsc -p tsconfig.app.json --noEmit`、`npx tsc -p tsconfig.node.json --noEmit` | 均退出 2。App 26 条、Node 2 条。比上一 SHA 的诊断文本，App 少 3 条，Node 相同，无新增。 |
| 隔离目录 `npm run build:ios` | 退出 0，Vite 生成并复制到 Capacitor iOS 目录。此项验证 Web 产物，正式签名 Archive 待执行。 |
| `xcrun swiftc -frontend -parse`、`plutil -lint` | AppDelegate 与 IAP Swift 文件语法验证通过，Info.plist、entitlements 及隐私清单格式合格。 |
| Build 61 历史归档 | SDK `iphoneos26.2`，最低 iOS 15，包含 iPhone 和 iPad 设备族。上传签名日志显示分发 entitlement 将 `get-task-allow` 置为 0。未用历史包替代新版本证据。 |

## 放行与人工补证

- A 在修复后新候选包用真机验证审核账号登录、拒绝权限、AI 拒绝／同意／撤回、双账号隔离，以及付费页、取消、购买与恢复。历史 Build 可辅助定位差异。
- B 提供运行中的 Vercel 部署、Supabase schema 和交易归属迁移标识、生产 AI 路由、遥测及 ASC 对照。A/B 合用合成记录和同一时间窗口，交叉核对外发与权益。
- 邮箱与 Apple 删号用专用可丢弃账号在测试环境执行，B 核对删除证据。如需生产删号回归，由获授权开发操作，保留审核演示账号。
- 补齐新 Archive、SDK 及分发签名、ASC 和地区配置。确认 P0 清零、关键待验证项关闭，P1 的处理有明确记录后，沿用原计划双人签字。当前无放行结论。

## A 侧补充审查及修复顺序

后续复查先固定在 `5aa6b4b`，修复在本地工作区进行。下表为这次补充找到的事项，最终状态以本节后面的验证记录为准。

| 编号 | 补充审查证据 | 验收 |
| --- | --- | --- |
| A-08 · P0 · A01/A03 | Build 61 的 App、Capacitor 和 Cordova Mach-O 动态链接中未见直接链接系统 PrivateFrameworks。安装的 Capacitor Keyboard iOS 源码在 `load` 调用 `changeKeyboardStyle`；实现通过运行时修改私有 WebKit 类的键盘外观方法，默认配置也经过该路径。当前 App 只需键盘高度、隐藏键盘和滚动控制。 | 用 UIKit 公共通知和 API 替换 iOS 插件确实使用的能力，确认候选包不再链接旧插件。真机验证聊天输入栏、键盘关闭后滚动与登录表单。 |
| A-09 · P0 · A02/A03 | npm 官方审计报告当前锁定的 `@capacitor/ios@7.6.2` 受 [GHSA-rvm3-566m-v7fv](https://github.com/advisories/GHSA-rvm3-566m-v7fv) 影响。历史包 Capacitor SwiftPM 也锁在 7.6.2。 | 将 iOS 运行时和 SwiftPM 锁同步到公告修复版本，复查实际链接产物。 |
| A-10 · P1 · A03/A05 | npm 生产依赖审计另列 React Router 及传递依赖告警。生产锁文件基线含 122 个非开发条目。两个未登记许可证的条目在本机包内均有 Unlicense 文本。GSAP 使用单独的 Standard License，需保留许可证证据。 | 采用可验证的升级范围。剩余公告明确记录实际使用路径与风险，保留许可证核对和最终候选包签名证据。 |

## 按官方规范清单逐项核对的源码结果

每个子项对应 [A 侧源码审核清单与 Apple 官方依据](SEEDAY_A_CODE_AUDIT_CHECKLIST.md)。此处源码取自 `git grep` 和 `git show HEAD:<path>` 所指的 `5aa6b4b`，原生证据使用从同一提交的隔离副本构建的无签名 Release。当前工作区内未提交的依赖和 Outbox 改动单独保留，不计入基线通过证据。

| 子项 | 直接观察与证据 | 审核结果 |
| --- | --- | --- |
| A01.1 | [AppDelegate](../ios/App/App/AppDelegate.swift#L59) 桥接配置的 Web Inspector 在 `#if DEBUG` 内。[自有 IAP 插件](../ios/App/App/SeedayIAPPlugin.swift#L29) 使用 StoreKit 2。隔离 Release 的 App、Capacitor、Cordova 分别扫描到 618、231、59 个未定义符号引用，三个二进制的 `otool -L` 均无直接 PrivateFrameworks 链接。 | 自有入口和链接完成抽查。间接运行时调用见 A01.2。 |
| A01.2 | 隔离 Release 实际注册 KeyboardPlugin。在锁定的依赖源码 `node_modules/@capacitor/keyboard/ios/Sources/KeyboardPlugin/Keyboard.m:57`，初始化进入该文件第 369 行的方法，用动态类查找修改键盘方法。 | **发现 A-08。** 私有类经运行时查找，直接框架链接扫描无法排除这个问题。 |
| A02.1 | [App 路由](../src/App.tsx#L437) 枚举了聊天、报告、成长、设置、升级、登录和七个遥测入口。[管理员组件](../src/App.tsx#L126) 与 [角色判定](../src/features/telemetry/isTelemetryAdmin.ts#L5) 控制遥测访问。Release JS 未匹配 `dev_preview`，源码登录预览位于 [DEV 条件](../src/App.tsx#L85)。 | 调试入口静态检查完成。遥测管理能力仍编入包，待用普通与管理员账号核对真实可达性和审核备注。 |
| A02.2 | [Capacitor 配置](../capacitor.config.ts) 指向本地 dist，隔离 Release 无 `server` 配置，在自有生产源码未找到运行时脚本加载的匹配项。锁定 iOS 运行时受供应商公告影响。 | **发现 A-09。** 访问边界须用修复版本重新验证。 |
| A03.1 | [npm 锁](../package-lock.json) 与 [SwiftPM 描述](../ios/App/CapApp-SPM/Package.swift) 核对；基线生产锁 122 个条目，两个缺锁内许可的包在本机安装目录有 Unlicense。npm 官方审计返回 1 项关键、9 项高、3 项中等级依赖报告，其中包含传递影响项。 | **发现 A-09、A-10。** 已记录 GSAP 单独许可；最终包的许可使用条件及品牌资产授权记录仍需责任人核对。 |
| A03.2 | [App 清单](../ios/App/App/PrivacyInfo.xcprivacy#L11) 在隔离 Release 的根目录，含 UserDefaults `CA92.1`。Capacitor、Cordova 各自带清单；三份均声明非追踪，采集类型数组为空。 | 三份清单存在。账号、正文与遥测确实有独立数据流，仍要与最终 Xcode Privacy Report 及 ASC 隐私申报对照；无签名 Release 无法证明最终 SDK 签名状态。 |
| A04.1 | [分类、纠正与会员分类](../src/services/input/liveInputTelemetryCloud.ts#L63) 发原文、长度和分类，经认证发送到 Seeday API；另有 [产品事件](../src/services/input/reportTelemetryEvent.ts#L31)、[服务端叙事事件](../src/server/narrative-density-telemetry.ts#L13) 与 [植物素材事件](../src/features/report/plant/PlantImage.tsx#L71)。 | **发现 B-05。** 发送原文和保留原文是两个不同的行为。 |
| A04.2 | [遥测请求处理](../api/live-input-telemetry.ts#L104) 将事件与认证账号关联；报告的原文存储受该文件第 115 行配置控制。隔离 Release 的三份清单声明不追踪。 | 数据可关联用户已确认。此次未见当前路径将数据交给广告追踪方的代码证据。生产 SDK 行为、开关、留存和 ASC 申报待对照。 |
| A05.1 | [Supabase 客户端](../src/api/supabase.ts#L50) 持久化会话，[原生适配器](../src/services/native/storageService.ts#L23) 使用 Preferences；[备份设置](../ios/App/App/AppDelegate.swift#L145) 排除 WebKit 存储。 [Outbox](../src/store/useOutboxStore.ts#L493) 在换号 Mock 中复现旧任务执行新队列条目。 | **发现 A-01、A-11。** 钥匙串迁移与升级、退出、删号、备份恢复验证需要单独验收。 |
| A05.2 | 隔离 Release 无 ATS 宽泛例外；[构建脚本](../scripts/build-ios.mjs#L17) 接受 HTTP(S)。[图片上传](../src/hooks/useImageUpload.ts#L97) 使用公开 URL；[存储 SQL](../scripts/setup_seeday_images_storage.sql#L6) 将共享 bucket 设为 public。 | **发现 A-12。** 先由 B 对照生产 bucket 和对象分类。用真实候选包确认实际 HTTPS 目的地和 IPv6-only 环境，构建成功不能代替网络验证。 |
| A06.1 | [登录 actions](../src/store/authStoreAccountActions.ts#L156) 有 Google OAuth、原生 Apple 登录与邮箱入口。[移动回调](../src/lib/mobileAuthBridge.ts#L22) 接受授权码或会话材料，回调分支没有与一次发起操作绑定。 | **发现 A-06。** 源码路径已确认，异常回调对会话的影响待隔离验证，登录等效性及取消恢复待真机。 |
| A06.2 | [权限声明](../ios/App/App/Info.plist#L71) 有相机、相册使用用途。[通知服务](../src/services/notifications/localNotificationService.ts#L164) 走原生权限请求。隔离 Release 无 `UIBackgroundModes`。 | 源码与产物字段已核。拒绝权限、系统返回及前后台行为待真机。 |
| A06.3 | [账户 action](../src/store/authStoreAccountActions.ts#L184) 申请 Apple 重新授权并调用 [删除 API](../api/delete-account.ts#L48)，后端先撤销 Apple 授权。 | 路径存在。邮箱和 Apple 专用账号的实际删除、失败反馈、后端清理和本地退出待 A/B 联验。 |
| A07.1 | [独立 AI 弹窗](../src/features/profile/components/AIConsentGate.tsx#L44)、[撤回入口](../src/features/profile/components/AIConsentSettingsPanel.tsx#L22) 和 [统一客户端门控](../src/api/client.ts#L419) 存在。分类、拆解、日报、批注、画像、魔法笔有各自后端检查；[植物](../api/plant-generate.ts#L280) 按同意结果选择是否走 AI。 | 主入口静态核对完成。生产环境出站行为、撤回后排队重试及同意版本切换需实际证据。B-05 是独立遥测问题。 |
| A07.2 | [三方披露与隐私政策](../src/i18n/locales/en.extra.ts#L658) 和 [默认／legacy 路由](../src/server/ai-routing.ts#L16) 逐项对照。默认生产候选实现全走 DeepSeek，显式 legacy 才使用旧分工。 | **发现 A-07。** 代码与一部分隐私披露口径存在差异。生产有效配置、三语披露和 ASC 标签待确认。 |
| A08.1 | [构建别名](../vite.config.ts#L6) 默认 IAP。隔离 Release JS 包含 StoreKit 购买桥接标记，未命中 Stripe Checkout 动作。[付费页](../src/components/membership/MembershipPurchaseModal.tsx#L26) 固定显示价格。 | **发现 A-05。** 最终归档和实际目标 storefront 的价格、续费、条款入口和商品状态待核。 |
| A08.2 | [适配器有恢复方法](../src/services/payment/iap/index.ts#L417)，全仓代码调用关系未发现用户入口。[原生购买及更新](../ios/App/App/SeedayIAPPlugin.swift#L52) 先结束交易，[服务端](../api/subscription.ts#L288) 另验证账号归属。 | **发现 A-02、A-03、A-04。** 归属和权益链须结合真实旧交易数据与新包 Sandbox 验证。 |
| A09.1 | 隔离副本原生 Release 编译成功，`App.app` 为 iOS 26.2 SDK、最低 iOS 15.0、设备族 iPhone/iPad、Bundle ID `com.seeday.app`。Build 61 的上传日志另有完整关联证据。 | 本地基线可编译。最终签名归档、送审 Build、归属 SQL 和生产部署 SHA 尚未对齐。 |
| A09.2 | [正式路由](../src/App.tsx#L437) 提供 App 主功能的入口，代码可定位会员和用户数据相关流程。 | 审核员是否能登录、截图和年龄分级、支持网址、Review Notes、首次商品和最终选包需核对实际 ASC，待集中人工验证。 |

### 本轮新增数据保护问题

| 编号 | 源码证据与状态 | 建议验收 |
| --- | --- | --- |
| A-11 · P1 · 源码确认 | iOS 登录会话通过 [Supabase 持久化设置](../src/api/supabase.ts#L57) 写到 [Capacitor Preferences](../src/services/native/storageService.ts#L42)，其原生后端为 NSUserDefaults。AppDelegate 的备份排除只涉及 WebKit 存储。 [Apple UserDefaults 说明](https://developer.apple.com/documentation/foundation/userdefaults) | 用 Keychain 保存会话材料，验证升级迁移只保留正确账号，退出和删号会清理。不要用真实材料做验证。 |
| A-12 · 高优先级 · 设计确认，生产待证 | [聊天图片上传](../src/hooks/useImageUpload.ts#L97) 为图片获取公开 URL，[离线补传](../src/store/useOutboxStore.ts#L260) 同样。SQL 将 [共享 bucket](../scripts/setup_seeday_images_storage.sql#L6) 配为公开。若生产同样配置，知道 URL 的持有者可以访问对应内容，影响范围取决于生产对象分类和当前路径。 | B 核对生产 bucket 以及头像与私人日记图的分布和留存。若私人日记图存在于公开 bucket，按阻断处理：迁入受账号权限控制的存储，验证旧 URL 收敛、授权读取、离线恢复和删号。 |

本轮交付范围是官方依据清单与源码结论。工作区在此之前已开始 A-01 修复及 Capacitor npm 更新，未提交。基线结果不以这些未完成修改替代。

## 本地修复与复核结果

记录日期为 2026-12-04。修复位于工作区，源码基线仍为 `5aa6b4b`。以下「本地通过」仅表示静态检查、Mock 或无签名 Release 通过。候选 Build 的放行仍待真人与生产取证。

| 编号 | 代码落实 | 本地证据与未关闭事项 |
| --- | --- | --- |
| A-01 | [Outbox](../src/store/useOutboxStore.ts)、[存储作用域](../src/store/storageScope.ts) 和 [元数据队列](../src/store/authMetadataQueue.ts) 使用账号及作用域代次保护异步写入；同一代次的 flush 串行处理。 | [换号 Mock](../src/store/useOutboxStore.test.ts) 已由失败转绿，旧 flush 不再执行新账号条目。真机换号与后台写入归属待联验。 |
| A-02 | [升级页](../src/features/profile/UpgradePage.tsx) 启用显式恢复，使用已有中英意 i18n 项，从 [支付状态入口](../src/store/paymentActions.ts) 进入 StoreKit。 | 无签名 Release 编译通过。Sandbox 同账号、重装、换设备验证待做。 |
| A-03 | [服务端归属检查](../api/subscription.ts) 对无标记历史交易只接受同环境、同原始交易 ID、同用户的既有受信归属行，不从当前恢复请求认领。原生恢复可提交符合商品范围的旧交易给后端核对。 | 归属单测验证未绑定旧交易拒绝，既有归属匹配才接受，旧交易分支不发起认领。B 须确认生产表和可信历史映射。旧 Build 61 新发出的无标记交易仍不能直接激活，部署切换需与新包协调。 |
| A-04 | [StoreKit 桥接](../ios/App/App/SeedayIAPPlugin.swift) 保留未完成交易，[支付适配器](../src/services/payment/iap/index.ts) 在后台验证且成功开通后确认完成。应用启动、前台、联网和原生交易更新可触发恢复。 | [交付顺序单测](../src/services/payment/iap/iapDelivery.test.ts) 验证开通成功后才 finish，后端失败保留未完成交易，取消不会激活其他交易。真实交易、Ask to Buy 和后台中断待 Sandbox。 |
| B-05 | [遥测发送](../src/services/input/liveInputTelemetryCloud.ts) 只传长度、分类等必要字段。[API](../api/live-input-telemetry.ts) 兼容旧客户端用原文字段计算长度，不再存正文或提取出的心情文本。 | [请求测试](../src/services/input/liveInputTelemetryCloud.test.ts) 验证会员分类与纠正请求不包含合成原文。生产历史数据、线上开关移除和申报清理由 B 核对。 |
| A-05 | [付费页](../src/components/membership/MembershipPurchaseModal.tsx) 展示 StoreKit 本地化金额，原生商品尚未返回价格时暂停购买，移除缺少当前商店证据的固定折扣和免费试用价格。Profile 的直购入口先进入有价格、条款和隐私入口的付费页。 | 无签名 Release 和 Web 构建通过。目标 storefront 的价格、续费与优惠是否吻合，待人工核对 Apple 确认页。 |
| A-06 | [原生回调](../src/lib/mobileAuthBridge.ts) 限制目标 URL，只处理授权码；[Supabase 客户端](../src/api/supabase.ts) 的原生流使用 PKCE。 | Mock 验证其他 host、其他 path 和仅带会话片段的回调不进入交换。旧登录升级、Google 跳转、原生 Apple 及取消流程等待真机。 |
| A-07 | 保留当前 i18n 文案。本地源码能确认默认路由，不能证明 Vercel 实际启用的供应商或其保留政策。 | B 提供有效路由与供应商证据后，核对或更新三语 i18n、隐私政策及 ASC。文字更新按仓库文案确认流程执行。 |
| A-08 | [UIKit 键盘桥接](../ios/App/App/AppDelegate.swift) 使用公共通知及关闭键盘 API。旧依赖已从 npm、SwiftPM 和打包插件列表移除。 | 无签名设备 Release 通过；其 Capacitor 插件清单不再包含旧 KeyboardPlugin。聊天、登录表单、悬浮键盘和收起滚动的行为待真机。 |
| A-09 | [SwiftPM](../ios/App/CapApp-SPM/Package.swift)、SwiftPM 锁及 npm 的 Capacitor iOS 已同步 7.6.9。 | Xcode 设备 Release 编译出包。生产依赖审计复扫未再报告该 Capacitor 公告。最终签名包和 App Store Connect 对应关系待核。 |
| A-10 | 移除未使用的 `react-use` 及其传递依赖。React Router DOM、UUID 已更新到兼容版本，并保留其他需要单独验证的依赖公告。 | 本地全量回归通过。仍要逐条评估剩余公告在发布包和后端的可达路径及升级风险。 |
| A-11 | [原生会话存储](../src/services/native/storageService.ts) 将 iOS 会话与 PKCE 材料保存到设备专用 Keychain。历史会话先写入安全存储，再移除旧副本。 | [迁移单测](../src/services/native/storageService.test.ts) 验证写入顺序及失败时不误删历史项。升级、退出、删号和系统恢复边界待真机。 |
| A-12 | 公开 bucket 的设计仍存在。实际生产对象归属和旧版客户端的读取兼容需要先确定，才可迁移到权限控制的访问路径。 | B 核对生产 bucket、私人图片与头像分类、旧 URL 和离线数据。私人记录若处于可公开读取的 bucket，维持送审阻断。 |

### 本地回归证据

- `npm run test:unit -- --silent` 通过，115 个测试文件、876 条测试。新增覆盖包括换号、原文最小化、付款交付顺序、旧交易归属、被拒绝的 OAuth 回调和 Keychain 迁移。
- `lint:all`、状态文档同步、全仓工作树密钥扫描和 `git diff --check` 通过。显式 TypeScript 仍报告 App 26 条、Node 2 条，与修复基线的诊断文本一致。
- `npm run build:ios` 与 Xcode 无签名 Release 通过。最终编译产物的网页入口与本地构建一致，旧 KeyboardPlugin 不在注册插件清单内。该产物没有上传。
- 生产依赖复扫从 13 个报告项降至 8 个（0 关键、5 高、3 中）。剩余为 i18next、js-yaml、Moment、OpenAI SDK、React Router、React Router DOM、ws 与 Zod 的直接或传递项。React Router 已升至兼容的 6.30.4，剩余公告仍需按运行路径判断；OpenAI SDK、Zod、i18next 和 Router 的跨大版本升级须单独验证契约。ws 来自 Supabase Realtime 与 OpenAI，js-yaml 与 Moment 来自假日日历依赖。A-10 仍开放。

### 最后一轮人工取证

1. **B 先补后台**。对齐 Vercel SHA、Supabase 归属迁移和可信历史交易映射、私人图片实际 bucket、生产 AI 供应商和遥测历史数据范围。可用脱敏配置及专用账号，保留真实凭据在后台。
2. **按同一个签名候选 Build 跑 iOS 回归**。先验证旧版升级后的登录恢复、键盘和双账号切换，再验证合成记录、AI 同意与撤回、Sandbox 购买与恢复。最后用专用账号做删号，审核演示账号不用于删除。
3. **用实测结果回填 A01–A09**。确认生产与最终 Archive 对应、审核账号可登录、App Store Connect 商品、价格、隐私及备注一致。任何关键项未关闭时保持暂缓。

## 2026-12-07 实际代码独立复审

本轮审查对象为 `5aa6b4b` 加当前未提交工作区。重新检查 Git diff 和入口到持久化的完整调用链，另在隔离目录复制被测源码，运行只使用合成数据的补充测试。未修改业务代码、访问生产或操作真机。

### 本轮新发现

| 编号 | 严重程度与证据 | 影响与复验条件 |
| --- | --- | --- |
| A-13 | **P0 待复验，源码确认账号绑定缺失。** [客户端 AI 请求](../src/api/client.ts#L419) 从当前 Store 读同意状态，再异步取认证会话，未向同文件的 `getAuthHeaders(expectedUserId)` 传发起账号。请求体已在调用前准备好。以 [批注 Store](../src/store/useAnnotationStore.ts#L465) 为例，账号代次检查在请求返回以后，[服务端同意](../src/server/ai-consent.ts#L31) 校验的是实际发请求的会话账号。 | 切换发生在异步取会话期间时，原账号的内容有可能跟随另一个账号的请求。生产数据外发未测试。修复应绑定原账号及会话代次，在发送前确认请求身份与当前同意。用隔离的延迟会话测试确认切换后停止出站。 |
| A-14 | **P1，本地 Mock 复现。** [Swift 恢复](../ios/App/App/SeedayIAPPlugin.swift#L87) 会返回多笔候选。 [JS 恢复](../src/services/payment/iap/index.ts#L275) 只选择第一笔，[后续流程](../src/services/payment/iap/index.ts#L364) 只验证该笔。模拟第一笔无归属、第二笔已建立归属时，第一笔被服务端拒绝后，恢复直接失败。 | 同一 Apple 账号有多笔旧权益时，即使后面有该 Seeday 账号可恢复的交易，也可能恢复失败。对归属不匹配可继续验证该账号的其他已验候选；网络和服务端不可用应单独处理，所有候选仍受服务端归属校验。 |
| A-15 | **P1，本地 Mock 复现。** [支付适配器](../src/services/payment/iap/index.ts#L326) 只在 `plan === 'plus'` 时结束交易，却按 `response.success` 返回成功。[服务端](../api/subscription.ts#L387) 可将已验证但失效的交易写为 `free`，[响应](../api/subscription.ts#L694) 仍为 `success: true`。[升级页](../src/features/profile/UpgradePage.tsx#L120) 据此提示购买或恢复成功。 | 收到免费结果时，用户被告知开通成功。区分服务端处理完成与权益交付，购买和恢复只在有效 Plus 返回后显示成功；验证过期和撤销等结果。 |
| A-16 | **P1，本地 Mock 复现。** [会话迁移](../src/services/native/storageService.ts#L28) 先写 Keychain 再删 Preferences 或 localStorage；如果中途退出或旧副本删除失败，下次读到 Keychain 值立即返回，不再尝试清理。 | 旧会话材料可能继续留在原有明文存储。安全存储有值时也应支持幂等的旧副本清除，并测试清理中断后重启及退出。 |

### 对原有代码结论的复核

| 检查组 | 实际复核 |
| --- | --- |
| A01–A03、A09 原生与发布 | 比对 SwiftPM 配置和锁文件，均为 Capacitor 7.6.9。读取上次本地无签名 Release，当前生成的网页入口相同；旧 KeyboardPlugin 不在该包注册清单或 App 导入符号中，Security Keychain 调用和三份隐私清单存在。Release 的 ATS 无宽泛例外。最终签名新包的实际内容、审核账号与 ASC 仍待取证。 |
| A04 遥测 | [发送器](../src/services/input/liveInputTelemetryCloud.ts#L77) 发送长度和分类字段，[API](../api/live-input-telemetry.ts#L159) 对收到的旧字段只用于长度兜底，原文及提取心情文本写为 null。生产历史数据和申报仍待核。 |
| A05 本地数据 | [Outbox](../src/store/useOutboxStore.ts#L537) 已在异步恢复后、执行前和状态写回前检查作用域，现有换号回归通过。[当前图片 SQL](../scripts/setup_seeday_images_storage.sql#L6) 仍将 bucket 设为公开；[上传](../src/hooks/useImageUpload.ts#L97) 与补传仍使用公开 URL。生产范围待 B 查证，A-12 未关闭。 |
| A06 登录与删号 | [原生 OAuth](../src/lib/mobileAuthBridge.ts#L22) 要求配置的回调及授权码，[Supabase](../src/api/supabase.ts#L57) 在原生使用 PKCE，对应单测通过。会话迁移的中断清理见 A-16。实际回调、账号删除和旧版升级仍待真机及后台联验。 |
| A07 AI 同意 | 服务端版本化同意仍存在。A-13 是客户端请求体跨账号的身份边界缺口，与 API 拒绝未授权会话是不同层面。B-04 的 [分类权益](../api/classify.ts#L151) 与 [植物权益](../api/plant-generate.ts#L270) 仍读取用户可编辑资料的部分字段，继续用原编号跟踪。实际 AI 供应商和三语披露仍待对照。 |
| A08 内购 | 付费页已接 StoreKit 价格和恢复入口，StoreKit 原生收尾发生在服务端返回付费权益后。新增边界问题见 A-14、A-15。还须核对历史归属数据和真实 Sandbox。 |

**本轮自动验证。** 当前工作区全量测试 115 个文件、876 条通过，`npm run lint:all` 也通过。隔离补充测试 8 条中 3 条失败，分别复现 A-14、A-15、A-16，另 5 条通过。这批隔离用例未写入仓库。A-13 是源码结论，未作为线上复现记录。

**放行状态仍为暂缓。** 本轮新增 P0 和三个 Mock 已复现问题纳入修复清单，A-12 继续等待生产图片权限证据。先完成代码修复与复测，再集中安排最终签名包、真机、Sandbox 和后台验证。

## 2026-12-10 复审修复与验证

基线为 `main@5aa6b4b` 加本地工作区，以下四项均为本轮本地代码修复。

| 编号 | 已修复行为 | 本地验证 | 待验收 |
| --- | --- | --- | --- |
| A-13 | AI POST 获取认证会话时指定发起账号。发送前重新比对当前账号、存储作用域代次与有效 AI 同意。[客户端实现](../src/api/client.ts#L426) | 模拟会话身份错误、账号切换、切回同一账号后代次变化和撤回同意，均在调用网络前停止。正常发起的请求携带对应账号的认证头。[测试](../src/api/client.test.ts) | 用签名测试包以两个测试账号验证切换和撤回同意。 |
| A-14 | 按 StoreKit 返回的顺序验证支持的候选。只有服务端明确返回 `409 iap_account_mismatch` 才继续验证下一笔。[恢复实现](../src/services/payment/iap/index.ts#L361) | 首笔归属冲突后第二笔可恢复。网络失败、503 和其他 409 当次终止。兼容返回单笔交易的桥接接口。[测试](../src/services/payment/iap/iapDelivery.test.ts) | 用 Sandbox 验证同账号恢复和交易归属拒绝。 |
| A-15 | 购买及恢复只有在服务端确认 Plus 交付后才返回成功并确认 StoreKit 交易。免费权益返回现有失败状态。[交付实现](../src/services/payment/iap/index.ts#L307) | 购买和恢复收到 `success: true, plan: free` 时均返回失败且不确认交易。Plus 路径在服务端交付完成后才确认。[测试](../src/services/payment/iap/iapDelivery.test.ts) | 用 Sandbox 核对有效和失效权益的实际界面及交易状态。 |
| A-16 | 读到 Keychain 会话后继续清理 Preferences 和 localStorage 中的旧副本。一次清理失败后可在下次读取时重试。[存储实现](../src/services/native/storageService.ts#L31) | 模拟 Keychain 写入失败、迁移后清理中断、再次读取和退出清理顺序。旧副本只在 Keychain 记录已存在后执行迁移清理。[测试](../src/services/native/storageService.test.ts) | 用真机验证旧版升级、重启、退出和再次登录。 |

全量单元测试 116 个文件、893 条通过。综合 lint、文档同步、状态一致性、全仓密钥扫描和 `git diff --check` 通过。`npm run build:ios` 完成 Web 构建及 Capacitor 资源复制。单独运行 App 和 Node 项目类型检查仍报告 26 条和 2 条，数量与此前记录一致，本轮修改的实现和测试文件无诊断。

放行暂缓。签名构建、真机、Sandbox 和此前尚未关闭的项目仍按原审核报告验收。

## 2026-12-12 审核员 A 真机反馈与源码核对

记录来源为审核员 A 的真机反馈。A 已确认手机使用此前 App Store Connect 记录的 TestFlight `1.0 (61)`，即本次本地修复前的构建。后续截图确认第二次购买操作显示 TestFlight 测试订阅，iOS 版本待补。表中「真机观察」是审核员 A 在 Build 61 的实际操作结果，源码核对以当前本地工作区为基线。此处结果作为修复前真机基线。

| 条目 | 真机观察 | 源码核对和处理状态 |
| --- | --- | --- |
| **A-17 · P2 · A06 相机拒绝后的恢复** | 拒绝相机权限后再次点拍摄，拍摄界面黑屏，App 仍能响应。 | 聊天图片入口通过 WebView 的文件选择器打开系统界面，源码未在打开前读取相机权限。修复应确保明确拒绝后能返回或选择其他来源，并用同一真机确认拍摄入口。记录为真机问题，触发入口和 iOS 版本待区分。[图片入口](../src/features/chat/components/ImageUploader.tsx#L75)、[系统文件输入](../src/features/chat/components/ImageUploader.tsx#L130) |
| **A06 相册权限与通知权限** | 拒绝相册权限后仍可以手动导入图片。拒绝通知权限后未收到通知。 | App 通过系统文件选择器获取手动选中的文件。Apple 的系统照片选择器可以在没有照片库访问授权时返回所选照片。现象与这种入口一致，单凭该操作不判定越权。通知拒绝路径本次观察通过。[图片选择结果](../src/features/chat/components/ImageUploader.tsx#L105)、[Apple 系统照片选择器](https://developer.apple.com/documentation/PhotoKit/selecting-photos-and-videos-in-ios?changes=lat_5&language=objc) |
| **A-18 · P1 · A07 AI 拒绝后反复询问** | 选择拒绝后切去其他导航页仍再次弹出。同一账号清理后台后重开也会再次询问。 | 当前 UI 的强制弹窗事件可在已拒绝状态下触发，拦截 AI 请求时会派发该事件。启动先应用会话本地快照，再异步读取云端同意，存在同意状态尚未加载时被当作未知的路径。还需核对测试包与云端 `declined` 是否确实落库，以及旧快照是否覆盖，与 B-09 联查。修复后验收拒绝后换页、冷启动、断网重试和主动重新打开同意设置。是否实际向第三方发送请求由 B 核实。[弹窗条件](../src/features/profile/components/AIConsentGate.tsx#L38)、[请求拦截事件](../src/api/client.ts#L194)、[冷启动](../src/store/useAuthStore.ts#L532)、[写入同意](../src/store/authStoreAccountActions.ts#L486) |
| **A06 / A09 现有账号登录** | 既有账号均可正常登录，审核员未发现其他登录和审核可见入口问题。 | 本次受测账号通过。拟提交的审核演示账号、最终签名包及后台对应关系仍待验收。 |
| **A-19 · 产品缺口 · A06 邮箱账号找回密码** | 登录页缺少忘记密码流程。 | 登录页提供邮箱密码登录、注册验证码及第三方登录。仓库未找到邮箱密码恢复路由或 `resetPasswordForEmail` 调用，个人设置里的改密码会先验证当前密码。单列产品待办，是否随本版本交付及三语文案待确认。[登录页](../src/features/auth/AuthPage.tsx#L63)、[修改密码](../src/features/profile/components/ChangePasswordPanel.tsx#L47) |
| **A-20 · P0 · A08 购买与会员状态不一致** | 审核员 A 补充确认，Build 61 第一次及再次点击购买，都是先显示「你目前已订阅此项目」的测试订阅提示，再显示订阅接口网络错误。App 页面仍显示普通会员，刷新后相同。再次操作有截图与请求编号。 | 放行阻断。两次现象与已复现的正式域名重定向循环一致，见下节。修通 API 请求后核对服务端返回、Auth 元数据、账号状态和付费功能。与已有 A-03、A-15、B-10 对照，保留独立验收项。[权益判定](../src/services/payment/iap/index.ts#L307)、[升级页](../src/features/profile/UpgradePage.tsx#L110)、[状态同步](../src/features/profile/membershipSync.ts#L45)、[服务端](../api/subscription.ts#L680) |
| **A-21 · 产品缺口 · A08 已订阅用户查看权益** | 普通用户可看到权益卡片，点击魔法笔能进入介绍弹窗。已是会员的用户看不到同类权益介绍。 | 当前个人页只对免费用户挂载会员卡。记录为显示和入口的产品缺口。实现前确认是否在个人页保留共享权益卡以及需要的三语文案。[个人页](../src/features/profile/ProfilePage.tsx#L41)、[权益卡](../src/features/profile/components/MembershipCard.tsx#L86) |

先定位 A-20 和 A-18。A-20 优先查现有测试交易，以相同账号的脱敏校验结果区分 StoreKit、后端交付和界面刷新。A-18 分别验证应用内切页和进程重启。

### A-20 补证：StoreKit 已有测试订阅，API 域名重定向循环

- 真机截图顺序为再次点击购买后，Apple 先显示「你目前已订阅此项目」，列出 Seeday Pro Monthly、续期日和标价，并注明 Beta 测试不收费。Seeday 会员卡仍显示 `FREE`。随后 Seeday 显示 `Vercel API /subscription` 网络异常，原始错误为 `Load failed`，耗时 284 ms，请求编号 `subscription-mxkarvn9-2`。编号按客户端生成规则对应北京时间 2026-12-12 18:54:07.605。该编号由客户端生成，是否到达部署函数须用服务端日志核对。[请求编号](../src/api/client.ts#L115)、[网络错误分支](../src/api/client.ts#L206)、[Vercel 入口日志](../api/subscription.ts#L474)、[Apple TestFlight 内购测试](https://developer.apple.com/documentation/storekit/testing-at-all-stages-of-development-with-xcode-and-the-sandbox)
- 18:59 从电脑进行公开 HTTPS 请求，`seedayapp.com/api/subscription` 返回 `308`，`Location` 指回同一 HTTPS 地址。19:01 使用 iOS WebView 常用来源和客户端实际请求头做无认证的 `OPTIONS` 检查，连续三次均返回相同的自重定向，curl 达到重定向上限后退出 47。两次检查均未携带账号或交易信息。源码中的正常预检处理会答复 200 并附 CORS 响应头。公开域名重定向循环可独立复现，足以解释请求在手机端无法取得可读响应。[预检实现](../src/server/http.ts#L6)
- 审核员 A 补充确认第一次操作也出现相同的两个弹窗。首次未留截图或请求编号，第二次记录可以与当前域名故障对照。修通预检和订阅接口后，优先验证在同一 Seeday 测试账号恢复或同步已有交易，并核对后端权益与界面同时生效。Build 61 的历史交易兼容继续关联 A-03。

#### 只读对比定位

2026-12-12 北京时间 22:50，保持请求路径与 Host 一致，对比公开入口和 Vercel 官方入口。HTTPS 直达仍做正常证书校验。均为不带凭据的 `OPTIONS`，未提交购买、恢复或用户数据。

| 入口 | 观察结果 |
| --- | --- |
| 经 Cloudflare 的 `https://seedayapp.com/api/subscription` | `308`，目标为同一 HTTPS 地址，响应标识为 Cloudflare。 |
| 对同域名直达 Vercel 的 HTTPS 入口 | `307`，目标为 `https://www.seedayapp.com/api/subscription`，响应标识为 Vercel。 |
| 对同域名直达 Vercel 的 HTTP 入口 | `308`，目标为 `https://seedayapp.com/api/subscription`，与公开 HTTPS 死循环的跳转目标相同。 |
| 公网与 Vercel 的 `www` HTTPS 对照 | 23:06 两条探测在连接或 TLS 阶段超时，`www` 的预检响应待确认。 |

12 月 12 日的首轮定位指向正式域名的代理链路。公开 HTTPS 响应与 Vercel HTTP 入口的跳转一致。当日 Cloudflare 未登录，Vercel CLI 本机凭据失效。

#### 2026-12-16 根因确认

- Cloudflare 控制台显示域级 SSL/TLS 当前为 `Flexible`，自动模式关闭，页面显示 226 天前变更。根域的 A 记录指向 Vercel 的 `76.76.21.21`，Cloudflare 代理开启。`www` 的 CNAME 指向 Vercel，状态为 `DNS only`。Single Redirects 和旧 Page Rules 均为 0 条，Configuration Rules 与 Origin Rules 未见覆盖条目。[Cloudflare Flexible 模式说明](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/flexible/)
- 旧 Xcode 归档 `2026-12-02 22:01` 的实际 Web bundle `index-CihEF7ag.js` 内含 `https://seedayapp.com/api`，与已关联的 TestFlight Build 61 一致。当前工作区 iOS 构建配置也指向该根域。[iOS API 基址](../.env.ios#L3)
- 12 月 16 日北京时间 18:40，根域订阅接口的无认证 `OPTIONS` 仍返回同地址 `308`。同样的预检发往带 `www` 的订阅接口，Vercel 直接返回 `200`，允许来源、方法及客户端请求头。

根域的 Cloudflare Flexible 使用 HTTP 连接 Vercel，Vercel 把 HTTP 请求重定向到同一个 HTTPS 根域，导致请求循环。若要兼容 Build 61，需修复根域的 HTTPS 转发并确保 API 能直接响应，另核对 Vercel 根域到 `www` 的 `307`。

#### 2026-12-16 A-20 影响范围复核（P0，本地已改，待真机验收）

- 审核员 A 反馈 Build 61 真机 AI 功能也无法正常使用。尚未逐项确认每个功能的报错。Xcode 上传记录及归档代码显示，Build 60 使用 `tshine2-13-new.vercel.app/api`，Build 61 使用 `seedayapp.com/api`。两包的订阅请求与各自的 AI 请求共用同一基址。[请求地址拼接](../src/api/client.ts#L216) · [AI 请求](../src/api/client.ts#L426) · [订阅请求](../src/api/client.ts#L467)
- 对 `/api/` 下的 `subscription`、`annotation`、`diary`、`magic-pen-parse`、`classify`、`extract-profile` 模拟 iOS 来源做无凭据 OPTIONS 预检。根域六项全部返回指向各自原地址的 308。带 `www` 的五个 AI 接口均返回 200，订阅接口首次 TLS 连接超时，随后三次返回 200。没有发送用户内容或交易，也没有测试模型输出或发放权益。
- 已将 [iOS 构建配置](../.env.ios#L3) 改为 `https://www.seedayapp.com/api`，同步配置示例和脚本注释。未变更 Cloudflare、Vercel、模型或支付逻辑。Build 61 仍使用原地址。
- `npm run build:ios` 和 Xcode 未签名真机 Release 编译通过。核对网页产物、Capacitor 资源和 Release App 内实际加载的入口脚本，三份 SHA-256 前缀均为 `9e27893239f75f0f`，已使用新基址，运行脚本中未发现旧基址。构建有资源体积、图标未分配及依赖弃用警告。静态检查通过，118 个测试文件共 906 项单测通过。
- 修改后再次检查上述六个新地址，所有 OPTIONS 均直接返回 200，允许 iOS 请求所用的方法与请求头。未执行带账号的业务请求，尚未签名上传。
- 新 TestFlight 包须用真机验证 AI 批注、完整日记及魔法笔确实得到后台结果，排除本地兜底。用同一测试账号恢复有效订阅，核对服务端权益、App 会员状态与重启后状态。继续关联 A-03 与 A-15，验收前保持阻断。

### 2026-12-16 真机反馈修复与验收清单

以下为 Build 61 之后的本地改动，覆盖上文初查时的待办状态。**仍暂缓送审。** 复测统一记录实际 TestFlight 构建号、设备、iOS 版本、测试账号代号、通过与否和异常时间。不要记录密码、验证码、令牌或私人日记。

| 编号 | 本地改动与证据 | 新包验收 |
| --- | --- | --- |
| A-17 相机 | [原生入口](../ios/App/App/SeedayImagePicker.swift) 在授权后才展示拍摄界面。拒绝和受限时返回提示。聊天图片、聊天页头像、“我的”头像均接入。 | 首次拒绝，再点拍摄，无黑屏并可返回。允许权限后能拍摄、取消、裁剪。聊天两张照片的顺序正确。 |
| A06 相册、通知 | 保留系统 PHPicker 手选照片和文件选择。未授予整个照片库访问权限仍能手选属于 [Apple 系统选择器](https://developer.apple.com/documentation/photokit/selecting-photos-and-videos-in-ios) 支持的行为。通知已拒绝时沿用停止调度逻辑。 | 拒绝相册访问后仅获得明确选择的图片，取消不导入。拒绝通知后不收到通知。 |
| A-18 AI 同意 | [弹窗判断](../src/lib/aiConsent.ts)、[账号加载](../src/store/useAuthStore.ts) 与[云端状态](../src/store/authAccountStateCloudStore.ts) 分离了未加载和未决定。取消后台拦截自动唤起。读取出错不写默认值，旧授权快照不作为可发送依据。 | 拒绝后切换全部标签、退出后台重开、同账号重新登录、断网重开均不反复询问。换新账号应独立询问。通过“我的 → AI 数据与同意”主动同意，再撤回，检查状态和实际请求。B-09 涉及的混合植物接口和跨设备同步仍独立跟踪。 |
| A-19 找回密码 | [登录页](../src/features/auth/AuthPage.tsx) 与引导登录共用[找回界面](../src/features/auth/PasswordRecovery.tsx)。[恢复动作](../src/store/passwordRecoveryActions.ts) 仅使用临时会话核对邮箱，重置后返回登录。三语文案按用户授权由 AI 起草，待复核。 | **先核对 Supabase 的 Reset Password 模板含验证码 `{{ .Token }}`。** 只有链接不能完成本流程。[官方模板说明](https://supabase.com/docs/guides/auth/auth-email-templates)。测试账号验证收信、错码、过期、60 秒重发、两次密码不一致、新密码登录、旧密码失效。 |
| A-20 订阅 | 保留已修改的 www 入口。本轮未改支付逻辑。 | 按上节验收，不重复购买。 |
| A-21 会员权益 | [个人页](../src/features/profile/ProfilePage.tsx) 对所有账号展示[权益卡](../src/features/profile/components/MembershipCard.tsx)。Pro 显示已开通和全部权益，隐藏升级操作。 | 依次查看普通和 Pro 账号，确认权益、锁和按钮随账号切换。普通用户原购买入口继续可用。 |

验证记录

- 122 个文件共 928 项单测通过，较上轮新增 22 项，覆盖[原生选图调用](../src/store/imagePickerActions.test.ts)、[授权状态](../src/store/authAiConsentGate.test.ts)、[密码恢复](../src/store/passwordRecoveryActions.test.ts)和[界面渲染](../src/features/profile/deviceReview.test.tsx)。本地浏览器已实际点击“忘记密码 → 返回登录 → 切换注册”，未发信或修改真实账号。
- `npm run lint:all`、`npm run lint:state-consistency`、`npm run build:ios`、Xcode 未签名 Release 编译通过。最终三个位置的入口脚本均为 `index-IEcObVb7.js`，SHA-256 前缀 `31823be47673a457`。原生插件已编入 arm64 目标。以上结果不包含真机、正式签名或 TestFlight 上传。
- 独立检查 `npx tsc --noEmit -p tsconfig.app.json` 仍报 22 条错误，位于本轮未改的提醒、数据映射、画像、队列、报告和测试等模块。仓库默认静态命令通过不能替代该检查。未改线上邮件模板或部署配置。

## 2026-12-16 审核员 A 补审 · A-22 至 A-35

**暂缓送审。** 第一优先级是防止旧账号的私密内容进入另一个账号及其同步请求。第二优先级是保证删除、补录和图片同步结果可靠。本轮只读审查和隔离测试，没有修复业务代码、操作生产账号、上传构建或变更后台。下文甲、乙均指虚构的两个用户，与审核员 A、B 无关。

### 证据与范围

- 按合规安全增补版第 7、8、10、13 节，回查原第 2 节涉及隐私、丢失、串号、支付的异常分支。当前 main 的 HEAD 为 `5aa6b4bda950abfbd850178c878fdd34c39e5355`，包含本地未提交及新增文件的工作区另作快照。测试包内 537 项文件摘要清单的 SHA-256 前缀为 `92de69062e870d39`。Build 61 不代表此版本。
- [Apple 审核指南](https://developer.apple.com/app-store/review/guidelines/) 对照范围为 §1.6、§5.1.1–2（数据安全、删除、第三方 AI）、§4.5.4（通知适用部分）、§3.1.1–2（内购）、§2.1（完整性）。站内等级按计划评定。通知调度、测试设计和 Source Map 建议属于工程检查，不据此断言 Apple 必定拒审。
- Node 24.14.0，在隔离目录复制当前源码，不复制环境文件，使用现有依赖。原有 `npm run test:unit -- src api` 退出 0，122 个文件、928 项通过。新增 4 份临时 Vitest 脚本共 45 项，14 通过、31 未达预期，退出 1。重复执行及重新复制后结果一致。统计包含对照、同一原因的多条断言、风险假设与策略检查，不能当作 31 个独立缺陷。
- 用真实 Zustand、退出动作、作用域切换、重载、业务 Store 和数据映射，模拟会话、时序、服务响应、原生桥接和浏览器存储。切号步骤为甲退出、切到乙的作用域、恢复乙缓存。未跑完整 OAuth、生产数据库权限、真实 WebSocket 时序、邮件、Apple 交易或系统通知。下文“落盘”指写入模拟 localStorage，“提交”指构造并送到模拟接口，不能推断生产已接收或有人查看。
- 可复跑证据包 `Seeday_A_20261216_evidence.zip` 随报告交付。解压至仓库外，在已装依赖的仓库根目录运行 `sh /解压目录/replay.sh`。脚本自动建立临时副本。用例名称 A22 对应 A-22，逐项结果见 results.txt。原始诊断摘要见 diagnostics.txt。修复后保留失败断言作回归，策略类断言根据双方认可的行为调整。

### 账号隔离与同步

| 编号、级别及补测结果 | 实际入口、触发条件和证据 | 最小修复方向及复验标准 |
| --- | --- | --- |
| A-22 · P0 · A05/A06 · 1 败 1 过 | [退出](../src/store/authStoreAccountActions.ts#L227) → [清理](../src/store/authStoreRuntimeHelpers.ts#L87) → [恢复](../src/store/domainPersistHydration.ts#L27) → [队列](../src/store/useOutboxStore.ts#L537) → [报告写入](../src/store/useOutboxStore.ts#L207)。甲有未同步报告，乙没有队列快照时，旧内存条目保留，乙同步提交了甲的报告 ID 和乙的 user_id。乙已有快照时只提交乙自己的记录。原 [A-01 测试](../src/store/useOutboxStore.test.ts#L127) 手动清空队列，验证的是旧任务恢复，未覆盖本例。 | A 保留甲的待同步数据并隔离内存，乙无快照必须从空队列开始。条目入队绑定所有者，执行前核对。复测甲→乙→甲、重启、空及非空快照、同步中换号。B 核对服务端请求归属。不可通过删除未同步内容规避串号。 |
| A-23 · P0 · A05 · 1 败 1 过 | [聊天选日期](../src/features/chat/ChatPage.tsx#L257) → [异步读消息](../src/store/useChatStore.ts#L264) → [按写入时账号存储](../src/store/scopedPersistStorage.ts#L19)。延迟甲的查询至乙登录后返回，甲的消息进入乙的消息列表及持久化缓存。同账号对照正确。历史翻页和静默刷新也需同样保护，未逐个模拟。 | A 在发起请求时记录用户及登录代次，处理心情、视图和缓存前重新核对。切换账号或快速切日期后，不得用过期结果覆盖当前画面。 |
| A-24 · P0 · A05 · 2 败 | [待办](../src/store/useTodoStore.ts#L168) 和 [瓶子](../src/store/useGrowthStore.ts#L408) 各自延迟查询，结果均进入乙的内存和持久化缓存。待办合并还会处理历史记录及孤儿子任务。未证实发生云端误删。 | A 对查询后合并、父子恢复、清理和补传统一核对发起账号。换号后甲的任务及瓶子不得进入乙缓存，旧任务不得触发乙的删除。 |
| A-25 · P0 · A05/A07 · 3 败 | [拉取日报](../src/store/useReportStore.ts#L138) 的旧结果进入乙的缓存。[生成报告](../src/store/useReportStore.ts#L248) 在等待消息时换号，新报告按乙提交。[保存重试](../src/store/reportActions.ts#L210) 无会话时直接返回，测试未发现相应待同步条目。后续拉取可能补传，尚不能断言永久丢失。 | A 从读取原始消息到生成、合并、重试都绑定甲。无会话时保留明确待同步状态。B 核实新增行所有者和重复写。 |
| A-26 · P0 · A05/A06 · 3 败 | [旧待办迁移](../src/store/todoStoreHelpers.ts#L91) 把无归属的 todo-storage 记录带入乙。甲的 [当天植物](../src/store/usePlantStore.ts#L560) 在无快照的乙内存仍存在。[清理](../src/store/storageScope.ts#L106) 后，甲的草稿及待同步画像键仍在。后两键本身按用户隔离，残留不能证明乙可读。另见 [旧草稿复制](../src/features/chat/ChatPage.tsx#L155)、[删号依赖退出事件](../src/store/authAccountDeletion.ts#L33)。 | A 对无归属旧数据隔离待确认，重置植物内存，区分退出保留和删号删除。B 联验可丢弃账号删号后 Storage、业务记录、缓存和凭据。验证未知归属、旧版升级、未收到退出事件等情况。 |
| A-27 · P0 · A05 · 5 败 1 过 | [重连](../src/hooks/useNetworkSync.ts#L18)、[启动刷新](../src/store/authStoreRuntimeHelpers.ts#L227) 与 [前台刷新](../src/hooks/useAppForegroundRefresh.ts#L79)。延迟返回的 [心情备注](../src/store/useMoodStore.ts#L357)、[专注](../src/store/useFocusStore.ts#L158)、[星尘](../src/store/useStardustStore.ts#L318)、[计时](../src/store/useTimingStore.ts#L46) 均进入乙的内存。[批注](../src/store/useAnnotationStore.ts#L845) 对照拦截成功。[实时报告](../src/hooks/useRealtimeSync.ts#L324) 已调用退订，但直接投递已捕获的旧回调仍能写入，真实 SDK 是否会这样投递待证。 | A 参考批注的返回检查，对所有刷新和回调核对账号及登录代次，保留退订。复验双账号、断网重连、退后台、同号重登和已排队事件。B 核对服务器过滤。 |

### 保存、删除与图片

| 编号、级别及补测结果 | 实际入口、触发条件和证据 | 最小修复方向及复验标准 |
| --- | --- | --- |
| A-28 · P0 · A05 · 2 败 1 过 | [确认](../src/features/chat/MagicPenSheet.tsx#L121) → [逐条保存](../src/store/magicPenActions.ts#L46) → [先改本地](../src/store/chatTimelineActions.ts#L234) → [云端插入及更新时间](../src/store/chatActions.ts#L520)。两条草稿之间换号，模拟写入所有者顺序为甲、乙。数据库返回 error 但不抛异常时，成功数 1、失败列表空、无补传。正常插入对照通过。 | A 固定整批归属并在每步复核。检查数据库返回值，失败保留草稿或明确待同步，重试只提交未完成项。级别因跨账号提交上调，单独的失败提示问题按 P1。 |
| A-29 · P1 · A05 · 3 败 | [编辑](../src/store/chatTimelineActions.ts#L297) 返回错误仍保留修改且未排队。[删除](../src/store/chatTimelineActions.ts#L319) 只清心情队列，原 chat.upsert 仍在。重新 [执行队列](../src/store/useOutboxStore.ts#L232) 后对已删除消息发出 upsert。测试覆盖了条目残留及实际重放。 | A 让删除优先于旧写入，取消对应的新增、图片及关联任务，失败可重试。B 联验云端行、图片与关联心情。离线删除后重连、重启和换设备都不得复现旧记录。 |
| A-30 · P0 · A05/A06 · 3 败 1 过 | [裁剪完成](../src/features/chat/components/ImageUploader.tsx#L107) → [压缩和上传](../src/hooks/useImageUpload.ts#L75)。在压缩失败回退期间换号，路径变为乙目录下的甲消息，同号对照正确。[头像](../src/store/authStoreAccountActions.ts#L256) 等待资料保存后按新会话更新了乙的模拟头像。[离线补传](../src/store/useOutboxStore.ts#L274) 只查当前消息，图在其他日期缓存时任务被移除。 | A 从选图到压缩、上传、头像元数据及回填绑定同一账号。区分未加载、已删除和已上传，不能只因切日期丢任务。B 继续按 A-12 核对私人对象的读取权限。 |

### AI、遥测与通知

| 编号、级别及补测结果 | 实际入口、触发条件和证据 | 最小修复方向及复验标准 |
| --- | --- | --- |
| A-31 · P0 · A05/A07 · 2 败 1 过 | [周报画像](../src/store/reportActions.ts#L165) 等待模型时换号，甲的结果调用乙的画像更新动作。[完整日记](../src/store/useReportStore.ts#L320) 返回后，计算历史进入乙的内存及报告缓存，未证实日记全文写入乙。[子待办](../src/store/useTodoStore.ts#L539) 缺少父项时拒绝新增。另查 [通用发送门控](../src/api/client.ts#L424)、[植物自动补生成](../src/store/usePlantStore.ts#L324)、[混合接口](../src/api/client.ts#L713) 和 [云端同意判断](../api/plant-generate.ts#L279)。撤回未成功同步时仍按 B-09 跟踪，未证明真实外发。 | A 对响应、后续请求及落库再查原账号、代次、当前授权状态。B 验证撤回未同步、延迟返回及混合路径的供应商记录。区分请求已发出和新请求发起。 |
| A-32 · P1 · A04 · 2 败 | [分类及纠正](../src/services/input/liveInputTelemetryCloud.ts#L30) 的会话标识同一 WebView 换号后仍相同。[通用事件](../src/services/input/reportTelemetryEvent.ts#L31) 等待会话时换号，甲的待办 ID 与乙的 user_id 一同提交。未据此认定广告追踪或正文外泄。 | A 在退出时轮换会话标识，绑定事件发起人，按事件核对最少字段。B 核验用途、可选分析开关、历史关联、留存和删除。 |
| A-33 · P1 · A06 · 1 败 | [应用内提醒开关](../src/features/profile/components/RoutineSettingsPanel.tsx#L584) 关闭时，[调度器](../src/services/reminder/reminderScheduler.ts#L207) 在取消旧通知前返回。测试确认未调用取消。另有 [后台提醒](../src/hooks/useReminderSystem.ts#L308) 和 [通知确认](../src/hooks/useReminderSystem.ts#L226) 路径，通知载荷未绑定原账号，确认时取当前账号。系统已拒绝权限的历史通过记录仍有效。 | A 关闭提醒、退出、删号时核对待发和已送达通知，旧通知不能作用于新账号。用已授权通知的设备验证关开关、切号、旧通知长按和延迟调度。实际通知送达尚未实测。 |

### 支付、新功能及发布

| 编号、级别及补测结果 | 实际入口、触发条件和证据 | 最小修复方向及复验标准 |
| --- | --- | --- |
| A-34 · P1 · A08 · 3 败 2 过 | [Swift 返回多笔](../ios/App/App/SeedayIAPPlugin.swift#L103) → [自动补单](../src/services/payment/iap/index.ts#L375) → [前台触发](../src/hooks/useAppForegroundRefresh.ts#L19)。单次只处理第一笔，模拟 finish 持续失败，两次均选第一笔。首笔正常移出后第二次可处理下一笔，换号后不会提示成功。单次一笔本身不等于丢单。[会员判定](../src/store/authStoreRuntimeHelpers.ts#L332) 仅收到已过期的 Plus 元数据仍判 Pro。[服务端写入到期时间](../api/subscription.ts#L412)。[手动恢复](../src/services/payment/iap/index.ts#L361) 与自动补单是不同路径。付费页有恢复入口，未找到直接打开系统订阅管理的调用。 | A/B 保证多笔不被首笔长期阻塞，重试幂等，不用过期快照单独决定权益。联查 B-04、B-10，Sandbox 覆盖续费、失效、退款、宽限期、恢复、管理及中断。没有真实扣费或漏单证据。 |
| A-35 · A06/A07/A08 · 6 过 | [密码](../src/store/passwordRecoveryActions.ts#L31) 使用 [独立临时客户端](../src/api/supabase.ts#L68)。无会话、验证限流、发信离线、改密抛错清理均通过。另通过同账号重登丢弃旧 [选图结果](../src/store/imagePickerActions.ts#L10)、[拒绝及撤回后不自动再问](../src/lib/aiConsent.ts#L13)。读 [Swift 权限回调](../ios/App/App/SeedayImagePicker.swift#L54)、[会员卡](../src/features/profile/components/MembershipCard.tsx#L88) 和 [已有渲染测试](../src/features/profile/deviceReview.test.tsx#L39)。本组未新增独立阻断，后续上传与权益判定见 A-30、A-34。 | 12 月 16 日此前已保存并重新核对 Supabase 重置模板包含一个验证码变量，替代 A-19 旧的待核模板状态。A 真机核对邮件到达及新旧密码、选图权限和取消、重启及多账号同意、Pro 与普通入口。未实际更改用户密码。 |
| A-36 · P2 · A02/A09 · 本地产物 | [Vite](../vite.config.ts#L27) 开启源码映射。iOS public 与本地未签名 Release 的 public/assets 各含 8 个 js.map，后者包含 1,167 条非空源内容，其中 318 条路径位于非 node_modules 的 src 下。入口脚本 SHA-256 前缀 31823be47673a457。该证据不代表包含密钥，也未验证上传包。 | A 评估发布包是否需要分发源内容。若仅供排障，将映射单独保存，核对最终 Archive。 |

### 既有项目、分工和修复顺序

1. **先处理跨账号数据。** A-22～A-27、A-28、A-30、A-31 为 9 组 P0，存在共同原因。先统一退出、恢复与请求归属，再检查每个写入点。用合成账号验证乙无快照、已有快照、甲重登、断网恢复、返回顺序倒置，同时保证甲未同步记录仍可找回。A 主验客户端，B 独立复核请求和数据归属。
2. **再处理持久化和其他风险。** A-29、A-32～A-34 为 4 组 P1。先验删除和编辑，再核对分析、通知及交易。B-09 和 [B-13 三语披露](SEEDAY_B_CODE_AUDIT.md#L81) 继续开放，参照 [客户端披露](../src/i18n/locales/zh.extra.ts#L681) 与 [实际路由](../src/server/ai-routing.ts#L16)。[A-12 图片配置](../scripts/setup_seeday_images_storage.sql#L6) 仍为公开设计，生产待 B 核验。A-20 www 地址变更尚未用新包验收。
3. **类型与依赖。** 分别运行 `node_modules/.bin/tsc --noEmit -p tsconfig.app.json` 和 `node_modules/.bin/tsc --noEmit -p tsconfig.node.json`，退出均为 2。以相同本机依赖比较 HEAD 与当前，App 27→22，Node 2→2，忽略行列号对比未新增。当前 App 有 10 条测试、12 条生产诊断，其中 7 条是入队类型不全，另有报告状态、画像字段、提醒映射、消息类型。队列实际初始化失败计数，不能将类型报错直接认定为运行时丢失。Node 为 Vite 插件类型不一致。此对比未重装 HEAD 旧锁。A-10 原列 8 包中，本地 iOS 映射可见 i18next、React Router 和 React Router DOM；未见 OpenAI、Zod、js-yaml、Moment、ws 的同名包路径。仍需按公告核对使用条件与后端，不能据此关闭。
4. **最后集中人工验收。** 修复后双方审查差异并复跑针对性测试，再锁定签名 Archive、Build 与后端版本。A 集中做换号、权限、邮件、AI 拒绝及撤回、删号和 Sandbox。B 取生产部署、隐私标签、实际外发、数据删除和权益证据。未满足条件前不签字。本轮不代表全仓逐行通过。

## 2026-12-16 本地修复与复验

**适用版本**　基于本地 main 5aa6b4b 及已有未提交修改。下表按原编号列出同一批 45 项合成用例的复跑结果。初测 14 过、31 败，修复后 45 过，未修改原断言。A-36 单独按构建产物核验。旧 TestFlight Build 61 未发生变化。

| 编号 | 实际修改及代码入口 | 复验结果与边界 |
| --- | --- | --- |
| A-22 | [恢复前重置 12 个 Store](../src/store/domainPersistHydration.ts#L30)，暂停写盘，按账号恢复队列，新任务记录所有者。 | 2/2。另测甲→乙→甲，乙无甲任务，甲可找回离线删除任务。 |
| A-23 | [分日加载](../src/store/chatDateActions.ts#L37)、[当天与翻页](../src/store/useChatStore.ts) 复核登录代次及选中日期。 | 2/2。另测日期倒序返回、同账号退出重登。 |
| A-24 | [待办](../src/store/useTodoStore.ts)及[瓶子](../src/store/useGrowthStore.ts)在会话、批量推送、查询和合并之间检查归属。 | 2/2。未模拟生产数据库的并发删除。 |
| A-25 | [报告生成与读取](../src/store/useReportStore.ts)拦截旧结果，[无会话保存](../src/store/reportActions.ts#L215)加入重试。 | 3/3。 |
| A-26 | [退出与删号](../src/store/storageScope.ts#L84)分开处理。旧草稿与旧待办无法确认归属时留在原处，不导入当前账号。 | 3/3。未验证线上删号后对象、备份及凭据的保留周期。 |
| A-27 | 心情、专注、星尘、计时、植物、提醒和[实时订阅](../src/hooks/useRealtimeSync.ts)按登录代次检查，已退订回调失效。 | 6/6，含原批注对照。真实断网重连及推送时序待验。 |
| A-28 | [魔法笔整批](../src/store/magicPenActions.ts#L28)绑定账号。[插入失败](../src/store/chatActions.ts#L526)保留失败草稿。插入成功后邻接记录更新失败只重试邻接记录。 | 3/3。弱网下服务器已落库但响应丢失仍需联验。 |
| A-29 | [编辑和删除](../src/store/chatTimelineActions.ts#L273)支持重试。[删除任务](../src/store/useOutboxStore.ts#L348)取代旧消息、图片、心情队列，等待在途写入，待删记录不从查询和实时事件恢复。 | 3/3。另测写入未结束时删除。生产跨设备一致性待验。 |
| A-30 | [上传](../src/hooks/useImageUpload.ts)及[头像](../src/store/authStoreAccountActions.ts#L259)核对发起账号，其他日期图片查缓存，未加载任务保留。 | 4/4。未改变 A-12 存储桶访问策略。 |
| A-31 | [AI 响应](../src/api/client.ts#L424)、[周报画像](../src/store/reportActions.ts#L166)和日记再次校验授权及账号。[植物接口](../api/plant-generate.ts#L279)收到 allowAi=false 时跳过模型，客户端同意不能替代云端授权。 | 3/3。另测请求期间撤回和植物请求参数。须部署新版接口后再验 B-09。 |
| A-32 | [切号轮换遥测会话](../src/store/storageScope.ts)，[通用事件](../src/services/input/reportTelemetryEvent.ts)和采集请求检查归属。 | 2/2。分析用途、留存及删除待 B 核对。 |
| A-33 | [关提醒](../src/services/reminder/reminderScheduler.ts#L209)、退出、切号清理待发和已送达通知，含闲置提醒。旧通知的随机标识失效。 | 1/1。另测失效操作与系统清理调用。待真机验证锁屏长按及前后台时序。 |
| A-34 | [自动补单](../src/services/payment/iap/index.ts#L381)遍历去重后的受支持交易，单笔失败不阻断后续交易。[会员判定](../src/store/authStoreRuntimeHelpers.ts#L270)不单靠过期信息开通 Plus。 | 5/5。真实续费、宽限期、退款、恢复和管理入口待核验。 |
| A-35 | 保留原找回密码、授权和选图保护。 | 6/6。邮件到达、相机权限、实际权益展示待真机验证。 |
| A-36 | [关闭发布源码映射](../vite.config.ts)。检查生成的 iOS public 和 Xcode 未签名 Release。 | 两处 .map 均从 8 个降至 0 个。入口 index-DqMwxTub.js 的 SHA-256 前缀为 a666c21fc61c。最终签名 Archive 需再查。 |

### 复验与下一步

- 项目执行 `npm run test:unit`，123 个文件 935 项通过。新增 7 项覆盖[账号恢复和日期时序](../src/store/accountIsolation.integration.test.ts)、[删除与在途写入](../src/store/useOutboxStore.test.ts)、[撤回授权及植物降级](../src/api/client.test.ts)、[通知失效及清理](../src/services/notifications/localNotificationService.test.ts)。另用原证据包 replay.sh 在隔离副本复跑 45 项，两套计数分开。
- `npm run lint:all`、`npm run lint:state-consistency`、独立 App 和 Node TypeScript 检查、`git diff --check` 均通过。修复队列输入类型、测试替身参数、资料枚举、消息类型导出和 Vite 配置类型。App 与 Node 原 22 和 2 条诊断本次均为零。另用 `npm run lint:secrets -- --all` 扫描 1,454 个文件，未发现匹配项。文件行数检查仍有超过 400 行的提示，没有超过 1,000 行的错误。
- `npm run build:ios` 和 Xcode generic iOS Release 构建通过，关闭代码签名。Vite 仍提示部分脚本块超过 500 kB。没有上传、提审、调整生产数据或发起真实交易。
- **审核员 B**　先核对新版接口部署、数据库和对象归属、A-12 图片访问、B-08 凭据处置、B-09 撤回授权、B-13 三语披露以及支付服务端状态。继续核对 A-20 的 www 地址是否在候选环境生效。
- **审核员 A**　等同一候选包可用后，先用两个可丢弃账号测试断网写入、切号及切回、删除再联网与跨设备同步，再验相机、选图、通知、验证码和 AI 撤回。最后在 Sandbox 验首购、中断恢复、重复恢复、到期和退款。记录构建号、账号代号、时间、预期与实际结果，不保存密码和验证码。
- **放行条件**　A、B 将同一候选包的阻断项、生产配置和真机证据逐条核销。上述本地通过项不替代签名包或线上验证。
