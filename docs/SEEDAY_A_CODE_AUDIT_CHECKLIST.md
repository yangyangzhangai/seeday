# Seeday A 侧源码审核清单与 Apple 官方依据

核对日期为 2026-12-04（北京时间）。对象为 Seeday iOS 客户端、原生桥接、编入 App 的依赖、归档，以及客户端直接调用的鉴权、隐私和订阅接口。首次结论固定在 `main@5aa6b4bda950abfbd850178c878fdd34c39e5355`。本机 Build 61 对应更早的归档，不能用于证明该提交的修复已进入候选包。

按下面的检查项直接读取源码、依赖实现、最终产物和平台证据。每项在 [A 侧审核报告](SEEDAY_A_CODE_AUDIT.md) 中记录入口、调用链、文件与行号、实际观察、影响和验收人。Apple 明文要求与团队的工程验收方法分别记录。安全公告来自依赖供应商或官方审计服务，不计作 Apple 条款。

## A01 公开 API 与原生符号

| 子项 | 直接检查 | 官方规范 |
| --- | --- | --- |
| A01.1 自有 Swift 与 Objective-C | 读 App 入口、桥接插件及其初始化、选择器、系统框架。动态查找要追到实际类名和调用路径。 | [App Review Guidelines §2.5.1](https://developer.apple.com/app-store/review/guidelines/#software-requirements) |
| A01.2 依赖 SDK 原生行为 | 读锁定版本的插件、第三方模块初始化和配置，逐个检查实际注册的模块。对 App 和嵌入 Framework 检查链接库和导入符号。 | [App Review Guidelines §2.5.1](https://developer.apple.com/app-store/review/guidelines/#software-requirements) |

## A02 隐藏入口、远程代码和 Release 开关

| 子项 | 直接检查 | 官方规范 |
| --- | --- | --- |
| A02.1 可达功能和调试入口 | 枚举路由、深链、管理员页、环境开关和条件编译。判断普通账号、管理员和审核账号各自能访问什么。核对最终 bundle。 | [App Review Guidelines §2.3、§2.5.19](https://developer.apple.com/app-store/review/guidelines/#software-requirements) |
| A02.2 发布包动态行为 | 查 Capacitor 配置、WebView 导航、运行时脚本、外部域名与远程配置。验证实际 JS 来自包内资源，记录远程配置可改变的行为。 | [App Review Guidelines §2.5.2、§2.5.19](https://developer.apple.com/app-store/review/guidelines/#software-requirements) · [Apple Developer Program License Agreement](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/) |

## A03 SDK 供应链与隐私清单

| 子项 | 直接检查 | 官方规范 |
| --- | --- | --- |
| A03.1 依赖、公告和许可 | 对 npm 锁、SwiftPM 锁及实际原生插件按版本交叉核对。检查风险公告和许可证，对风险记录使用路径、是否打入包及需要的回归。 | [App Review Guidelines §1.6、§2.5.1、§5.2](https://developer.apple.com/app-store/review/guidelines/) · [第三方 SDK 要求](https://developer.apple.com/support/third-party-SDK-requirements/) |
| A03.2 Required Reason API 和签名 | 枚举 App 及 SDK API 使用和所有清单，核对理由代码和用途。检查 Apple 名单所列 SDK 的适用清单与签名要求，用最终 Archive 的 Xcode Privacy Report 核对。 | [隐私清单结构](https://developer.apple.com/documentation/bundleresources/privacy-manifest-files) · [Required Reason API](https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api) · [第三方 SDK 要求](https://developer.apple.com/support/third-party-SDK-requirements/) |

## A04 埋点、用户关联与追踪

| 子项 | 直接检查 | 官方规范 |
| --- | --- | --- |
| A04.1 每类事件的字段和目的地 | 从调用点追到请求体、收集时点、会话标识、普通使用和拒绝／撤回路径。确认正文、心情、照片、凭据、设备标识是否进入日志或遥测。 | [App Review Guidelines §2.5.14、§5.1.1–2](https://developer.apple.com/app-store/review/guidelines/#privacy) · [App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/) |
| A04.2 身份关联及 ATT 适用性 | 分别核对第一方产品分析、广告或数据共享、追踪或设备指纹。按实际接收方、归属和目的判断是否需 ATT，并与生产留存及 ASC 申报对照。 | [用户隐私与数据使用](https://developer.apple.com/app-store/user-privacy-and-data-use/) · [App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/) |

## A05 本地数据、账号隔离与网络

| 子项 | 直接检查 | 官方规范 |
| --- | --- | --- |
| A05.1 本地持久化与异步隔离 | 检查认证材料、数据库缓存、图片、备份、日志和队列。跟踪退出、账号切换、删号及旧请求完结后的写入对象。 | [App Review Guidelines §1.6、§5.1.1](https://developer.apple.com/app-store/review/guidelines/#privacy) · [Apple：UserDefaults 与敏感数据](https://developer.apple.com/documentation/foundation/userdefaults) |
| A05.2 网络与 WebView 边界 | 核对 API 和外部域名、HTTPS/ATS、证书校验、WebView 导航及桥接，查看是否有宽泛例外。IPv6 在设备或可靠网络环境验证。 | [App Review Guidelines §2.5.5–6](https://developer.apple.com/app-store/review/guidelines/#software-requirements) · [Apple ATS 安全连接](https://developer.apple.com/documentation/security/preventing-insecure-network-connections) |

## A06 登录、系统权限与删号

| 子项 | 直接检查 | 官方规范 |
| --- | --- | --- |
| A06.1 登录与回调 | 找出邮箱、Apple、Google 的真实入口，核对 OAuth 回调、取消、重放和会话恢复。评估第三方登录的等效登录选项。 | [App Review Guidelines §4.8、§5.1.1(v)](https://developer.apple.com/app-store/review/guidelines/#login-services) · [Sign in with Apple](https://developer.apple.com/documentation/signinwithapple) |
| A06.2 权限与后台 | 核对 Info.plist、entitlements、相机／相册／通知入口、拒绝时降级和后台用途。 | [App Review Guidelines §2.5.4、§2.5.14、§4.5.4、§5.1.1](https://developer.apple.com/app-store/review/guidelines/) |
| A06.3 App 内删除账号 | 从设置页追到 API、Apple 重新授权、撤销、错误结果和本地清理。邮箱与 Apple 测试账号分开验证。 | [App 内账号删除 §5.1.1(v)](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion) · [Apple 技术说明 TN3194](https://developer.apple.com/documentation/technotes/tn3194-handling-account-deletions-and-revoking-tokens-for-sign-in-with-apple) |

## A07 第三方 AI 明示同意

| 子项 | 直接检查 | 官方规范 |
| --- | --- | --- |
| A07.1 触发、同意、撤回 | 枚举自动调用、用户点击、重试和降级路径。分别验证未同意、拒绝、撤回、版本过期和同意读库失败的请求边界。 | [App Review Guidelines §5.1.1、§5.1.2(i)](https://developer.apple.com/app-store/review/guidelines/#privacy) |
| A07.2 实际供应商与披露 | 将客户端文案、API 数据类别和实际生产供应商逐一比对。核对默认与备用配置、用途和留存声明、App 隐私标签。 | [App Review Guidelines §5.1.1、§5.1.2(i)](https://developer.apple.com/app-store/review/guidelines/#privacy) · [App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/) |

## A08 StoreKit 与会员状态

| 子项 | 直接检查 | 官方规范 |
| --- | --- | --- |
| A08.1 购买方式、展示和续费 | 枚举付费入口，确认 StoreKit 与 Stripe 按实际客户端及地区分流。比对 Apple 商品价格、周期、续费、试用说明和条款入口。 | [App Review Guidelines §3.1.1–2](https://developer.apple.com/app-store/review/guidelines/#payments) · [Apple Program Agreement 及 Schedule 2](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/) · [StoreKit 本地化价格](https://developer.apple.com/documentation/storekit/product/displayprice) |
| A08.2 恢复、待批准与权益交付 | 检查用户能否恢复、交易归属、历史交易、取消、pending、失败重试及交易监听。确认权益成功交付后才结束交易。 | [App Review Guidelines §3.1.1–2](https://developer.apple.com/app-store/review/guidelines/#payments) · [AppStore.sync()](https://developer.apple.com/documentation/storekit/appstore/sync%28%29) · [Transaction.finish()](https://developer.apple.com/documentation/storekit/transaction/finish%28%29) |

## A09 候选归档与 App Store Connect

| 子项 | 直接检查 | 官方规范 |
| --- | --- | --- |
| A09.1 最终产物 | 关联 SHA、归档、上传 Build 及生产部署，核对签名、最低系统、SDK、权限、实际链接和设备族。按要求核对实际送审日期。 | [Apple 上传要求](https://developer.apple.com/support/upcoming-requirements/) · [选择要送审的构建](https://developer.apple.com/help/app-store-connect/manage-builds/choose-a-build-to-submit/) |
| A09.2 审核可操作性和申报 | 用拟提交的账号验证冷启动可登录、主功能和商品可审。核对外部服务、审核备注、支持链接、截图、年龄分级和隐私申报。 | [App Review Guidelines §2.1、§2.3、§4.2](https://developer.apple.com/app-store/review/guidelines/) · [提供完整审核资料](https://developer.apple.com/help/app-review/before-submitting-for-review/complete-review/) · [提交内购审核](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase) |

## 如何记录结论

- 有明确不符合的源码或可复现的行为时，写缺陷编号和风险等级。仅定位到入口、有历史包证据或缺少产品配置时，注明具体待验证项。
- 用源码证明实现，用 Mock 验证错误及并发路径，用 Archive 证明实际打包内容，用真机／Sandbox 证明系统行为，用生产与 ASC 证据证明部署或申报。混合证据要注明对应的 Build 和 SHA。
- 在 [A 侧审核报告](SEEDAY_A_CODE_AUDIT.md) 逐子项填写结论。集中保留需要人工完成的真机、Sandbox、生产和 App Store Connect 验证。修复后更新结果和回归证据。
