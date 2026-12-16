# Seeday 送审 B 角色源码审核记录

2026-12-11 更新。本轮按增补版 B01–B10 核对源码，B-06 和 B-07 已本地修复，放行仍暂缓。见[本轮结果](#2026-12-11-b-角色源码复审)和[账号绑定修复](#2026-12-11-账号绑定修复与复验)。12 月 3 日部分保留为历史基线。

2026-12-03: Local fixes implement B-01 through B-03; deployment, native build and Sandbox validation are pending.

2026-12-03，GitHub `main@3dc6725df7a2e28508caaad66bae9d2fc07dff3b`。以下以该提交的 Git 对象为源码证据。候选 Archive、生产部署 SHA 和 Supabase schema 尚待取证。优先级采用双人计划的内部标准。

## 发现与修复验收

| 编号 | 证据与影响 | 建议与验收 |
| --- | --- | --- |
| B-01 · P0 · 源码确认 | [共享管理员判定](../src/server/supabase-request-auth.ts#L154) 接受用户可编辑的 `user_metadata` 中的角色。三个遥测及用户分析报表在通过该判定后用高权限客户端读取数据。影响包括用户关联统计、账号查询及可能已存储的输入片段。实际生产暴露和访问历史待核。 | 仅以受控角色或服务端管理名单授权。B 验证普通账号的用户资料变化无法获得三个报表权限，授权管理员仍能访问。 |
| B-02 · P0 · 源码确认 | [批注状态写入](../src/store/useAnnotationStore.ts#L532) 在生成回包后写当前 Store，并在之后重新取会话来确定 [数据库写入归属](../src/store/useAnnotationStore.ts#L565)。旧账号的迟到结果可能进入新账号状态及写入链。云端批注拉取也有 [无账号复核的写回](../src/store/useAnnotationStore.ts#L835)。 | 绑定请求发起时的账号及会话代次，校验所有异步写回、云端同步和队列归属。A/B 用两个合成账号及延迟 Mock 核对状态、缓存、云端和队列。 |
| B-03 · P0 · 交易归属待关闭 | [IAP 验证与持久化](../api/subscription.ts#L644) 核对 Apple 交易、商品和有效性，随后写当前 Seeday 用户。可见链路未发现服务端把已验证交易绑定到唯一 Seeday 账号，或拒绝归属不同的交易。原生 [StoreKit 购买入口](../ios/App/App/SeedayIAPPlugin.swift#L43) 未传 `appAccountToken`。目前无生产交易测试证据。 | 确定首次购买与存量恢复的归属规则，服务端原子绑定并保证同账号恢复幂等。A/B 用授权的 Sandbox 和隔离测试验证购买、恢复、重复到达及跨账号拒绝。 |
| B-04 · P1 · 源码确认 | [分类会员判定](../api/classify.ts#L151) 与 [植物 AI 会员判定](../api/plant-generate.ts#L271) 都把用户可编辑资料纳入授权依据，部分账号状态下可影响付费能力判定。AI 同意校验另外生效。 | 从服务端控制且检查有效期的权益快照授权。B 验证用户资料变化不会改变权益，覆盖免费、付费、试用与到期。 |
| B-05 · P1 · 源码确认 | [客户端遥测](../src/services/input/liveInputTelemetryCloud.ts#L64) 会把原始输入作为分类事件发送给 Seeday API。[服务端开关](../api/live-input-telemetry.ts#L115) 控制原文字段是否落库，无法阻止客户端发送。后台对已存原文会生成片段。生产开关、历史数据及隐私披露待证。 | 仅需长度和分类时就地计算，去掉上传原文的依赖。B 验证请求字段、已有数据处置、报表和隐私申报。 |

Supabase 对用户可编辑元数据的说明见 [RLS 与 Auth 元数据](https://supabase.com/docs/guides/database/postgres/row-level-security#authjwt)。

## 测试证据

用 `git archive 3dc6725` 导出隔离源码，以本地安装依赖运行 Vitest。退出码 0，六个文件 34 个测试通过。覆盖 AI 同意、路由、请求契约、Apple 撤销、删号数据操作和订阅的 Apple 请求签名与沙盒回退。上述发现来自源码审查，现有测试结果不能关闭这些发现。未访问生产或真实用户数据。

## API 与外发清单

以下为候选源码入口，生产可达性统一待 Vercel 部署记录确认。

| 入口 | 首轮确认 |
| --- | --- |
| POST annotation | 登录与当前版本 AI 同意后生成批注。AI 路由可在默认 DeepSeek 和 legacy 路线间切换。 |
| POST classify / todo-decompose | 登录、会员和同意门控。兼容入口由 Vercel 重写，拆解在 classify 内分支。 |
| POST diary | Teaser 本地模板，完整日记及短洞察有第三方 AI 同意校验。 |
| POST magic-pen-parse / extract-profile | 登录和同意后进入供应商处理路径。 |
| POST plant-generate | 植物账号鉴权。仅 Plus 且当前同意有效进入 AI 观察文本，另有本地模板。 |
| GET plant-history | 获取已认证账号自己的植物记录。 |
| POST live-input-telemetry / plant-asset-telemetry | 登录后以认证用户 ID 写入。植物素材路径为兼容别名。 |
| GET live-input-telemetry | 节假日分支计算日期。默认、用户分析和设置报表用同一个管理员判定，见 B-01。 |
| POST delete-account | 登录及高权限云端客户端。Apple 撤销 → 图片 → 业务表 → Auth。 |
| POST subscription | 登录及高权限云端客户端。IAP、Stripe、试用及状态更新分支。见 B-03。 |

## 数据与生产检查

| 分类 | 源码已确认 | 待补证 |
| --- | --- | --- |
| AI 同意 | 批注、分类/拆解、完整日记/洞察、魔法笔和画像显式校验，植物生成按会员与同意状态选择路径。 | 撤回落库与重试时序、每类有效负向断言、生产实际外发。 |
| 埋点 | 输入分类/纠正事件可能携带正文、分类、语言、长度、会话标识等。另有植物素材和通用事件。删除清单覆盖 `live_input_events`、`plant_asset_events`、`telemetry_events`。 | 逐事件字段、历史保留数据、管理员访问范围、生产 schema。 |
| 配置 | `AI_PROVIDER_MODE` 精确识别 legacy，缺省及未知值使用 DeepSeek。仅 `LIVE_INPUT_TELEMETRY_STORE_RAW_TEXT=true` 允许相关正文落库。IAP 校验绕过开关在生产标识下会报错。 | 实际生产值、候选部署与 SHA、Preview 环境是否可连接生产数据。 |
| 删号 | 有递归图片删除和 20 张表的按用户删除。任何中途错误会停止后续步骤，之前成功的步骤已经生效。 | 生产对象清单、部分失败后的重试、并发写入、旧会话及第三方留存。 |
| RLS、密钥、部署、ASC | 已定位入口及高权限边界。参见 [官方条款矩阵](APPLE_REVIEW_CLAUSE_MATRIX.md)。 | 全量表/函数/Storage 策略，依赖与密钥扫描，Archive、地区与 ASC、生产 ESM 和监控证据。 |

## 2026-12-11 B 角色源码复审

**暂缓送审。** 本轮发现的批注与删号账号绑定问题随后完成本地修复，见本文末尾复验记录。历史 Gemini 形态凭据需核对撤销记录。已存在的付费门控与公开图片问题仍须关闭。

本轮基线为本地 `main@5aa6b4bda950abfbd850178c878fdd34c39e5355` 加审核开始时的 39 个已修改文件和 8 个未跟踪文件。对 Git 索引和工作区中的 568 个源码、测试、SQL、原生和配置文件做完整文件扫描，共 108,209 行。内容指纹为 `c671c90af64c098ce66eb12c69ff6dc235085ef90f3a9abef41e8b22cfefa96a`，按路径排序累积文件名、NUL 和文件内容 SHA-256。人工逐链覆盖 10 个 Serverless 入口、兼容路由、客户端发起点、关键服务和写入边界，以及 17 份 SQL 的对象、授权与删号关联。展示层普遍纳入全仓扫描，人工重点为涉及 B 职责的功能和边界。构建证据为本地 Web 资源，签名 Archive、生产部署 SHA 和线上 schema 待取证。

### 已有问题与沿用证据

| 编号 | 当前状态 | 复核与后续证据 |
| --- | --- | --- |
| B-01 | 已有三个服务端报表修复，源码复核通过 | 角色来自 app metadata 或服务端名单，三个处理器各自检查。反馈页绕过这三个 API 直接查表，另列 B02 待验证。[角色函数](../src/server/supabase-request-auth.ts#L154)、[反馈页](../src/features/telemetry/FeedbackTelemetryPage.tsx#L39) |
| B-02 / A-13 | 沿用客户端通过 | 客户端请求绑定账号和作用域代次，批注回包和队列写入查发起账号。12 月 10 日同一源码路径的本地证据继续有效，本轮重跑相应单测。服务端单独发现 B-06。[客户端](../src/api/client.ts#L426)、[批注 Store](../src/store/useAnnotationStore.ts#L493) |
| B-03 / A-14 / A-15 | 权益归属代码及客户端复验通过，生产待证 | 原始交易按 Apple 环境唯一绑定，tokenless 交易依赖已有归属，客户端仅对明确冲突试下一笔并按 Plus 判定成功。本轮重新检查后端和 SQL，沿用客户端回归，另记 B-10。真机、Sandbox、存量交易及生产迁移仍待证。[服务端](../api/subscription.ts#L288)、[归属 SQL](../scripts/iap_subscription_owners.sql#L4)、[适配器](../src/services/payment/iap/index.ts#L361) |
| B-04 | 未关闭，P1 | 分类、待办拆解和植物 AI 仍读取用户可编辑的会员字段，也没有统一校验有效期。账户状态表对本人开放整行写入，权益列当前也不适合直接作为可信替代。把权益和试用写入收口到服务端，并覆盖到期、试用及修改本人资料的权限边界。B 复验。[分类](../api/classify.ts#L151)、[植物](../api/plant-generate.ts#L270)、[当前表权限](../scripts/fix_web_supabase_rls_and_schema.sql#L411) |
| B-05 | 当期最小化代码已修复，存量待证 | 现行客户端只发长度与分类信息，写入将原文和提取的心情字段置空。旧客户端字段仍可到达 API 用于算长度，管理页仍查询历史原文并返回片段。检查生产存量、旧包流量、披露和保留期限。B 复验。[发送](../src/services/input/liveInputTelemetryCloud.ts#L77)、[入库](../api/live-input-telemetry.ts#L159)、[历史预览](../src/server/live-input-dashboard-handler.ts#L626) |
| A-12 | 未关闭，生产范围待证 | 日记图片、离线上传和头像用同一个公开 bucket 的 URL。迁移 SQL 允许公开读取。此项继续使用 A-12，先核对生产对象类型与权限，再验收受控读取及历史链接处置。[图片 SQL](../scripts/setup_seeday_images_storage.sql#L6)、[日记图片](../src/hooks/useImageUpload.ts#L97)、[头像](../src/lib/avatarStorage.ts#L83) |
| A-01 / A-16 | 沿用本地通过 | Outbox 的账号代次保护与 iOS Keychain 迁移补清理已有同一工作区证据，本轮全量测试再次通过。真机退出、重进和旧版升级仍待验收。[A 复审记录](SEEDAY_A_CODE_AUDIT.md#2026-12-10-复审修复与验证) |

### 本轮新发现

| 编号 / 状态 | 实际源码与影响 | 修复方向、验收人与规范 |
| --- | --- | --- |
| **B-06 · P0 · 源码确认，生产待证** | 批注接口完成登录和同意检查后丢弃返回的 auth 对象。服务端改用请求体中的用户标识索引叙事缓存、联想状态和遥测。配置 AI key 和 service role 时，代码会将该标识用于高权限 Auth 读取、更新调用和遥测写入。元数据清洗会剔除两类缓存键，实际 Auth 持久化影响依赖数据库配置。进程缓存及遥测归属仍存在越界风险。该链路独立于 B-02 的客户端回包。[入口](../src/server/annotation-handler.ts#L325)、[服务调用](../src/server/annotation-handler.ts#L424)、[Auth 写入](../src/server/narrative-density-state.ts#L110)、[元数据清理](../src/lib/authMetadataSanitizer.ts#L1)、[遥测写入](../src/server/narrative-density-telemetry.ts#L13) | 只用已验证会话的账号派生服务端读写对象，覆盖缓存和遥测一致性。B 核对授权单元边界，A 复核客户端跨账号回包。§1.6、§5.1。 |
| **B-07 · P0 · 源码确认时序缺口，待真机** | 删除确认保留初始用户并可能等待 Apple 原生授权。删除客户端随后重新取当前会话，未校验仍为发起账号。服务端按收到的会话用户执行不可逆删除，非 Apple 账号跳过 Apple 校验。会话在等待期间发生变化时，删除目标可能随会话变化。成功后的通用退出也可能作用于另一会话。[发起](../src/store/authStoreAccountActions.ts#L184)、[客户端](../src/api/client.ts#L832)、[执行](../api/delete-account.ts#L34)、[Apple 分支](../src/server/apple-account-revoke.ts#L140) | 绑定发起账号和会话代次，发送与响应后分别复核。A/B 用模拟删除服务和真机可丢弃账号验收。§1.6、§5.1.1(v)。 |
| **B-08 · P0 · 历史疑似凭据，撤销待证** | 本地历史 `592b1ed` 是当前 HEAD 的祖先。该提交的旧 Gemini 客户端 API 文件及历史安全说明中有供应商格式、非占位特征的明文值。当前工作树扫描通过，历史线索仍须查证其发行者和撤销状态。报告仅记录提交和文件位置。 | 在对应供应商控制台核对撤销、替换及用量，并保存脱敏证据。B 负责。§1.6。 |
| **B-09 · P1 · 源码确认** | 同意更新写云后直接回写当前 Store，延迟期间换号时可把旧同意快照写到新 Store。待同步账号状态重试整行 upsert，包含同意和付款字段，缺少服务端按同意版本/时序拒绝过期写入的边界。植物混合调用不读取本地撤回状态，服务端继续依赖云端同意。因此本地已撤回但云端写入未成功时，该入口仍有走 AI 的条件。[同意写入](../src/store/authStoreAccountActions.ts#L512)、[队列](../src/store/authAccountStateCloudStore.ts#L176)、[植物客户端](../src/api/client.ts#L715)、[植物服务端](../api/plant-generate.ts#L278) | 以发起账号保护状态回写，单独保存版本化的同意变更并防止旧快照覆盖，混合路径在本地撤回未同步时使用非 AI 分支。A/B 验证延迟、断网撤回、重连及多端顺序。§5.1.2(i)。 |
| **B-10 · P1 · 源码确认，生产生命周期待证** | IAP 通过 Apple 服务器读取单笔交易并按撤销标记和过期时间判断。验过的旧交易仍可覆盖较新的有效权益。Sandbox 与生产交易在归属表分环境，但服务端把两者都写入同一套会员字段。仓库入口未找到订阅状态对账、通知或宽限期同步。App Review/Sandbox 与生产的实际边界待 ASC 和部署记录证明。[状态](../api/subscription.ts#L103)、[回退](../api/subscription.ts#L263)、[写入](../api/subscription.ts#L680)、[前台回收](../src/hooks/useAppForegroundRefresh.ts) | 按当前服务状态和有序事件更新权益，建立可信的环境边界，保留 Apple 审核测试能力。B 复核续费、旧交易、退款、宽限、漏通知和部分写失败，A 跑 Sandbox。§3.1.1–2。 |
| **B-11 · P1 · 条件性，Stripe 可达性待证** | Stripe finalize 在会话缺少绑定字段时依旧允许写入，未严格校验当前账号、价格与用途都匹配。Checkout 回跳 origin 使用转发请求头，源码未见固定站点允许名单。实际是否能走到 Stripe 取决于密钥、部署代理和 Web 支付配置。[回跳](../api/subscription.ts#L161)、[finalize](../api/subscription.ts#L604)、[Stripe 适配](../src/server/stripe-subscription.ts#L127) | 强制绑定当前账号和允许的订阅价格，限定回跳来源，明确 iOS 和 Web 各自的服务端配置。B 在 Stripe 测试环境验证。§1.6、§3.1。 |
| **B-12 · P1 · 源码确认** | 批注调试回包可由客户端请求布尔值开启，包含组装后的提示词。复查确认批注的 `logAnnotationDebug` 当前为空实现，传入完整提示词的调用点不会通过该函数写日志。部分订单请求及 AI 错误仍将上游错误信息带入响应或日志。[批注调试](../src/server/annotation-handler.ts#L332)、[组装](../src/server/annotation-handler-utils.ts#L80)、[空实现](../src/server/annotation-handler.ts#L73)、[分类上游错误](../api/classify.ts#L484) | 移除发布环境的客户端调试控制，响应和日志仅留稳定代码和请求关联信息。B 核对本地脱敏输出和部署开关。§1.6、§5.1。 |
| **B-13 · P1 · 源码与三语披露不一致** | 默认路由把完整日记交给 DeepSeek Pro，其余功能交给 DeepSeek Flash。应用内三语隐私政策仍描述旧的语言和功能分工。生产是否显式选 legacy，以及实际供应商留存设置，仍需证据。[路由](../src/server/ai-routing.ts#L16)、[中文](../src/i18n/locales/zh.extra.ts#L681)、[英语](../src/i18n/locales/en.extra.ts#L678)、[意大利语](../src/i18n/locales/it.extra.ts#L679) | 按实际发布环境更新披露，核对同意版本是否需重授，统一应用内、公开政策、ASC 标签和 Review Notes。文案由团队确认。A/B 联验。§5.1.1、§5.1.2(i)。 |
| **B-14 · P1 · 依赖告警，部署可达性待定** | 官方 npm 审计报告了 5 项高危、3 项中危依赖告警。Router 在 App 入口使用，OpenAI SDK 在服务端默认 DeepSeek 路由也作为兼容客户端，Zod 有服务端解析调用。其余传递依赖的公告适用条件需对照实际用途。[依赖](../package.json#L50)、[Router 入口](../src/App.tsx#L436)、[AI SDK](../src/server/ai-routing.ts#L55)、[Zod](../src/server/annotation-suggestion.ts#L2) | B 评估固定版本、逐组更新并复跑兼容测试。参考 [Router 公告](https://github.com/advisories/GHSA-jjmj-jmhj-qwj2)、[Zod 公告](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5)。§1.6。 |
| **B-15 · P1 · 源码确认** | 删号依次执行 Apple 撤销、文件、业务表和 Auth 删除。部分动作成功后后续动作可失败，源码没有持久化进度、失败任务重试或阻止并发写入的状态。Apple 授权码一次性，重试从重新授权开始。历史或缺失表、文件分页期间并发增加都需要覆盖。[删除顺序](../api/delete-account.ts#L47)、[表与文件](../src/server/account-deletion-data.ts#L30)、[Apple 授权](../src/server/apple-account-revoke.ts#L114) | 持久化任务进度，以可幂等方式续跑，确认删除范围、失效会话与保留依据。B 验阶段失败、A 验用户反馈及再次登录。§5.1.1(v)。 |
| **B-16 · P1 · 源码确认校验缺口，运行阈值待证** | 分类入口对可选数组执行转换前没有验证类型，植物的无效时区可直接进入日期转换。多条 AI 路由虽有输出上限，缺少一致的输入大小、账号配额、速率限制和明确的上游超时。Vercel 的部署级限制与告警待核。[分类参数](../api/classify.ts#L438)、[植物日期](../api/plant-generate.ts#L121)、[时区实现](../src/server/plant-shared.ts#L58)、[魔法笔超时示例](../api/magic-pen-parse.ts#L118) | 统一输入校验、错误契约、超时与配额，验收 400/401/403/429/503 及前端降级。B 用普通无效输入和模拟上游故障验收。§1.6、§2.1。 |
| **B-17 · P2 · 本地资源产物确认** | 植物公开资源树含开发工具配置文件，本地 `dist` 和复制后的 iOS 资源包含该文件。最终签名 Archive 待核。路径为 `public/assets/plants/.claude/settings.local.json`，本报告不转录内容。 | 从发行资源移除开发配置，并检查归档实际资源清单。A/B 联验。§2.1。 |

### 增补版 B01–B10 覆盖与条款

下列十项分别记录源码、复验和生产证据。条款编号见 [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)，通用适用性见[共同条款矩阵](APPLE_REVIEW_CLAUSE_MATRIX.md)。

| 检查项 | 实际审核与结论 | 待证及责任 |
| --- | --- | --- |
| **B01 全量 API**，§1.6、§5.1 | 校验全部导出入口、两个重写、公开模板与节日分支、Bearer 和管理端角色。三个报表 B-01 源码复核通过。批注请求身份与高权限数据对象之间仍有 B-06。未发现本仓部署清单中独立 webhook、cron 或删号回调。[部署路由](../vercel.json#L21)、[共享认证](../src/server/supabase-request-auth.ts#L97) | B 核对候选 Vercel 函数与旧部署的可达性、未登录/过期会话、普通账号后台边界。 |
| **B02 数据权限**，§1.6、§5.1 | 21 个源码表名对应 19 个仓内 SQL 对象，17 份 SQL 核对对象及策略。消息、心情、报告、待办、瓶子、专注等 CRUD 的主体策略按用户约束。IAP 表及 RPC 权限单独收口。当前 `user_account_state` 自身整行写入，公开图片为 A-12。反馈与通用遥测未找到仓内策略定义，反馈后台直接查表，界面管理员检查无法证明 RLS。[业务表授权](../scripts/fix_web_supabase_rls_and_schema.sql#L398)、[Storage](../scripts/setup_seeday_images_storage.sql#L21)、[反馈页](../src/features/telemetry/FeedbackTelemetryPage.tsx#L39)、[Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) | B 从生产导出只读 schema、函数 owner 和 grants、表及 Storage policy，按匿名、普通双账号、管理员分别验收 CRUD 与跨租户隔离。 |
| **B03 密钥和漏洞**，§1.6 | 工作树密钥扫描通过。历史模式初扫和定点复核发现 B-08。生产依赖版本扫描完成，见 B-14。检查到 Supabase 结构化查询与固定 Apple/Stripe 上游，并核对 HTML 渲染、跳转、图片上传。命中的 React HTML 插入是常量样式。Stripe 回跳见 B-11，参数校验见 B-16，CORS 放开原点且常规接口仍用 Bearer。[HTTP](../src/server/http.ts#L6)、[图片上传](../src/hooks/useImageUpload.ts#L67)、[路由跳转](../api/subscription.ts#L161) | B 补全历史扫描、依赖公告适用性及 CI 扫描证据，核对生产 CORS、上传限制与密钥撤销。 |
| **B04 AI 数据流**，§5.1.1、§5.1.2(i) | 按下表八种 AI 功能逐条核对。纯 AI 在服务端检查会话及云端同意，拒绝 403，读库异常 503。植物按云端同意回落本地。客户端代次检查沿用 A-13。同意更新、排队及混合路径的时序问题见 B-09。[同意门](../src/server/ai-consent.ts#L11)、[客户端](../src/api/client.ts#L426) | B 用授权的合成数据核对实际接收方、开关和 payload，A/B 联验拒绝、撤回、换号及自动请求。 |
| **B05 旧 API 与切换**，§2.5.2、§2.5.19、§5.1.2 | 默认及未知值统一走 DeepSeek，显式 legacy 恢复按功能和语言分配，Gemini 拆解只在对应 legacy 路线中选用。Vercel 仍保留两个兼容入口，客户端有编译期开发预览，发布代码中保留管理页面。不以客户端隐藏与否推断服务端保护。[路由](../src/server/ai-routing.ts#L16)、[部署](../vercel.json#L21)、[App 守卫](../src/App.tsx#L126) | B 核对旧部署域名、Preview 和 Production 实际开关、旧凭据，以及最终 Release 管理页面与审核备注。 |
| **B06 埋点和留存**，§5.1.1、§5.1.2 | 当前分类与纠正不发送新正文，历史预览仍在。埋点附账号或会话标识，应按可关联数据核对。叙事遥测、提示词日志和可控调试见 B-06、B-12。可回收记录和表见下面清单。[现行写入](../api/live-input-telemetry.ts#L159)、[直接遥测](../src/services/input/reportTelemetryEvent.ts#L31)、[Apple 隐私标签](https://developer.apple.com/app-store/app-privacy-details/)、[Apple 数据使用](https://developer.apple.com/support/user-privacy-and-data-use/) | B 核对保留周期、历史正文处置、可选分析控制、生产诊断权限和第三方留存。 |
| **B07 删除账号**，§5.1.1(v) | Auth 确认、Apple 身份、Storage 分页与 20 表删除、最后删除 Auth 均已沿链检查。购买归属表定义级联删除。错账号及中断问题分别记 B-07、B-15。[删除 API](../api/delete-account.ts#L29)、[删除清单](../src/server/account-deletion-data.ts#L7)、[Apple 删除要求](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion)、[TN3194](https://developer.apple.com/documentation/technotes/tn3194-handling-account-deletions-and-revoking-tokens-for-sign-in-with-apple) | A/B 用邮箱和 Apple 专用测试账号分别验证、核对旧会话失效和留存例外。 |
| **B08 交易和权益**，§3.1.1–2 | 通过固定 Apple 服务端获取响应并解码 JWS payload，验证交易 ID、bundle、product 和归属。代码没有独立验证返回的 JWS 签名与证书链，当前真实性边界为 Apple HTTPS 查询。交易归属 SQL、状态更新、Stripe、试用及客户端完成顺序已核对。续期、退款、通知、对账及环境隔离见 B-10、B-11，B-04 检查权益消费端。[Apple 校验](../api/subscription.ts#L232)、[通知规范](https://developer.apple.com/documentation/appstoreservernotifications)、[订阅状态](https://developer.apple.com/documentation/appstoreserverapi/get-all-subscription-statuses) | B 核对当前生产订单来源、服务端通知配置和账本，A 跑恢复及购买。 |
| **B09 滥用和部署**，§1.6、§2.1 | ESM 服务端类型检查通过，App/Node 独立诊断仍有既有错误。核对主要鉴权回包、API 不合法输入、超时、限制和降级。B-04、B-09、B-12、B-16 需关闭。Supabase 服务端存在默认项目地址回退，Preview 与 Production 的实际变量和权限隔离要查部署证据。[环境选择](../src/server/supabase-request-auth.ts#L15)、[CI](../.github/workflows/quality.yml#L25) | B 验证候选部署日志、限流、配置失败、脱敏监控、备份恢复和回滚路径。 |
| **B10 申报及账号**，§1.5、§2.3、§5.1、§5.2、§5.6 | 源码中已定位 AI 及分析实际字段、用户反馈、地区/天气、订阅和管理入口，三语披露差异见 B-13。隐私清单已定位。仓库无法确认 ASC 标签、审核账号、协议签署、税务银行、版权、出口合规、年龄问卷及目标地区。AI 地区专项根据实际发行设置核对。[隐私清单](../ios/App/App/PrivacyInfo.xcprivacy)、[完整审核资料](https://developer.apple.com/help/app-review/before-submitting-for-review/complete-review/)、[内购提交](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase)、[年龄分级](https://developer.apple.com/help/app-store-connect/manage-app-information/set-an-app-age-rating)、[开发者协议](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/) | A/B 用最终签名 Build 对照 ASC、审核账号、订阅及实际地区，保留共同签字证据。 |

原计划 B1–B5 对照顺序为 B04/B05、B07、B08、B02/B03/B06、B01/B09。原计划 B 的隐私与送审工作在 B10 继续跟踪。

### API 与外发源码清单

10 个 Serverless 文件。所有 `OPTIONS` 是预检，两个兼容重写沿用目标入口校验。表中所列为本地可追踪的接收方。实际部署、接收方合同与留存设置由 B 补证。

| 入口或来源 | 请求数据、鉴权与接收方 | 本轮结果 |
| --- | --- | --- |
| POST `annotation` | 事件/正文摘要、活动心情、待办、画像、当前地区及语言。会话和同意后选择 DeepSeek / legacy OpenAI；联想与叙事写 Supabase。配置地区时调用 Open-Meteo 天气与空气质量。[入口](../src/server/annotation-handler.ts#L325)、[天气](../src/server/annotation-handler.ts#L409) | B-06、B-12。部分建议可串联待办拆解。 |
| POST `classify` 和 `todo-decompose` 重写 | 输入与相关分类参考，拆解用待办标题及语言。会话、会员和 AI 同意。分类 DeepSeek，拆解默认 DeepSeek / legacy 的英语意大利语 Gemini。[入口](../api/classify.ts#L381) | B-04、B-16。 |
| POST `diary` 的三种模式 | 完整日记传结构化日记、可选原文、历史与名称；短洞察传摘要。两者要求会话与同意，默认 Pro / Flash 分别执行，legacy OpenAI。Teaser 可匿名调用 Seeday 自有 API，从结构化内容或原文生成本地模板。[入口](../api/diary.ts#L221)、[Teaser 分支](../api/diary.ts#L305) | 模板分支无模型外发，仍需纳入自有服务数据流及请求限制。 |
| POST `magic-pen-parse` | 会话与同意，原文和上下文日期进入 DeepSeek，可由专用凭据或基础地址接管。有显式超时及规则降级。[入口](../api/magic-pen-parse.ts#L369) | 复核门控，B-16 记录输入边界。 |
| POST `extract-profile` | 会话与同意，近期消息、活动和已有画像摘要转成画像输入。默认 DeepSeek，legacy OpenAI，响应经过解析。[入口](../api/extract-profile.ts#L32)、[生成](../src/server/extract-profile-service.ts#L289) | 核对自动更新时间、撤回和最大消息量。 |
| POST `plant-generate` | 会话，按认证账号和日期从 Supabase 读取消息与植物上下文。可回填已有快照。有效云端同意且被判定为 Plus 时发生成上下文给 DeepSeek 或 legacy OpenAI，其余走模板。[鉴权与数据](../api/plant-generate.ts#L118)、[模型分支](../api/plant-generate.ts#L270) | B-04、B-09、B-16。 |
| GET `plant-history` | 会话，查询当前账号的日期范围植物记录，接收方 Supabase。[入口](../api/plant-history.ts#L20) | 实体查询限制认证用户；日期范围和无效时区同 B-16。 |
| GET/POST `live-input-telemetry` 与 `plant-asset-telemetry` 重写 | 节假日公开分支只做日期查询。三个管理 GET 各有管理员检查。POST 认证后写 Supabase，详见埋点表。[路由](../api/live-input-telemetry.ts#L84) | B-01 源码复核，B-05 待生产存量。 |
| POST `delete-account` | 会话、账号类型、Apple 一次性授权码，调用 Apple 交换/撤销再执行 Supabase 文件、业务表和 Auth 清理。[入口](../api/delete-account.ts#L29) | B-07、B-15。 |
| POST `subscription` | IAP 交易和商品标识发 Apple，Stripe Web 可提交 checkout、邮箱及会话标识，试用及权益写 Supabase。服务端校验会话。[入口](../api/subscription.ts#L474) | B-03 源码复核，B-04、B-10、B-11 待修。 |
| 客户端直连 | Supabase Auth、业务数据、Storage、反馈及通用埋点。地区设置把用户输入的地名和语言发 Open-Meteo geocoding。反向 geocoding 函数本轮未找到运行调用方。[Supabase 设置](../src/api/supabase.ts#L6)、[地区设置](../src/features/profile/components/RegionSettingsPanel.tsx#L64)、[外部请求](../src/services/location/geocode.ts#L72) | B02、B06、B10 按用途核对。 |

### 埋点与留存源码清单

| 分类与事件 | 触发、发送字段与接收方 | 身份、同意及留存 |
| --- | --- | --- |
| `classification`、`correction` | 分类与纠正写长度、类别/置信度、原因、可选关联 ID、语言、版本及平台到 `live_input_events`。会员分类另记录计划、分类路径、是否调 AI、结果类别及瓶子匹配来源。[发送](../src/services/input/liveInputTelemetryCloud.ts#L63)、[会员分支](../src/services/input/liveInputTelemetryCloud.ts#L126)、[入库](../api/live-input-telemetry.ts#L159) | 认证账号和会话标识可关联。独立分析控制、历史原文期限待证。 |
| 植物素材事件 | 素材解析时报告请求素材 ID、命中资源 URL、fallback 等级、根系、阶段和语言，进入 `plant_asset_events`。[入库](../api/live-input-telemetry.ts#L117) | 认证账号可关联，SQL 有本人选择/插入策略，生产留存待证。 |
| 根系设置 `root_direction_*` | 设置入口与保存/失败等记录来源、根系顺序和操作变化，客户端直写 `telemetry_events`。[设置事件](../src/features/profile/components/DirectionSettingsPanel.tsx#L50) | 以客户端写入时的会话关联，生产策略及留存待查。 |
| 待办拆解 `todo_decompose_*` | 请求、重生成、结果、空值、解析失败或失败事件记录请求 ID、待办 ID、语言、入口、模型、结果计数和时长，客户端直写 `telemetry_events`。[拆解入口](../src/features/growth/SubTodoList.tsx#L49) | 待办标题进 AI 入口，现行拆解埋点使用标识和结果摘要。 |
| `bottle_linked`、`plant_generate_*`、`event_condensed` | 瓶子关联记录对象 ID 及来源，植物生成记录日期、入口及状态，接受建议时记录叙事事件类型和 ID，客户端直写 `telemetry_events`。[瓶子](../src/store/useChatStore.ts#L757)、[植物](../src/store/usePlantStore.ts#L324)、[叙事接受](../src/store/useAnnotationStore.ts#L698) | 以客户端写入时的会话关联，过期清理、换号与可选分析控制待查。 |
| `diary_sticker_deleted`、`diary_sticker_reordered`、`diary_sticker_restored` | 通用上报类型保留这三个历史事件，本轮未定位当前触发点。[事件枚举](../src/services/input/reportTelemetryEvent.ts#L4) | 旧版本和已存历史行待查。 |
| `density_scored`、`trigger_blocked`、`event_triggered`、`lateral_sampled` | 批注中生成的评分、原因、触发及角色属性，以 service role 写 `telemetry_events`。[触发](../src/server/annotation-handler.ts#L259)、[写入](../src/server/narrative-density-telemetry.ts#L13) | 受 AI 同意入口保护，用户 ID 来源待 B-06 修复。生产 TTL、管理员访问范围及账号删除结果待证。 |
| 用户反馈与诊断 | 反馈表有邮箱、主题、类型、说明。诊断记录错误、请求关联、上下文，有条件包含提示词或上游文本。[反馈](../src/services/feedback/submitFeedback.ts#L12)、[诊断](../src/lib/diagnostics.ts#L235)、[B-12 调试入口](../src/server/annotation-handler.ts#L332) | 反馈和遥测表均纳入删号清单。平台日志、第三方监控、旧包数据与供应商留存需要线上证据。 |

### 环境变量与默认分支

扫描从当前源码提取 61 个运行时名称，以下按控制边界归组。此表只记录名称、默认行为和风险。

| 控制点 | 取值、默认或失败行为 | 生产核对 |
| --- | --- | --- |
| AI 路由 | `AI_PROVIDER_MODE` 经 trim 和小写后仅 `legacy` 启用旧路由，缺省/未知用 DeepSeek。`DEEPSEEK_PRO_MODEL`、`DEEPSEEK_FLASH_MODEL` 控制默认模型。legacy 另有 `CLASSIFY_MODEL`、`MAGIC_PEN_MODEL`、`TODO_DECOMPOSE_MODEL_ZH`、`TODO_DECOMPOSE_MODEL`、`TODO_DECOMPOSE_GEMINI_FALLBACK_MODEL`、`PROFILE_EXTRACT_MODEL`。[路由](../src/server/ai-routing.ts#L16) | 核对 Production、Preview 及旧部署，不同取值下的数据接收方及隐私口径。 |
| AI 凭据和上游 | `DEEPSEEK_API_KEY`、`OPENAI_API_KEY`、`GEMINI_API_KEY`、`MAGIC_PEN_DEEPSEEK_API_KEY`。域名由 `DEEPSEEK_BASE_URL`、`OPENAI_BASE_URL`、`GEMINI_BASE_URL`、`ANNOTATION_DEEPSEEK_BASE_URL`、`MAGIC_PEN_DEEPSEEK_BASE_URL`、`TODO_DECOMPOSE_GEMINI_BASE_URL` 配置，缺省走各适配器默认域名或共享配置。缺 key 各功能分别降级或报错。[DeepSeek](../src/server/deepseek-runtime.ts)、[Gemini](../src/server/todo-decompose-service.ts#L254) | 核对 Vercel 配置、实际域名、凭据分环境、历史撤销与供应商数据留存。 |
| 调试、构建状态和时序 | `ANNOTATION_PROMPT_DEBUG`、`ANNOTATION_VERBOSE_LOGS`、`TODO_DECOMPOSE_VERBOSE_LOGS`、`SUBSCRIPTION_VERBOSE_LOGS` 默认需显式打开。魔法笔 `MAGIC_PEN_DEBUG` 或非 production 会开启诊断，`MAGIC_PEN_TIMEOUT_MS` 控制超时。服务端 `ANNOTATION_CHARACTER_STATE_ENABLED` 默认开，客户端 `VITE_ANNOTATION_CHARACTER_STATE_ENABLED` 默认开。编译器另有 `DEV`、`VITEST`。[批注](../src/server/annotation-handler.ts#L66)、[魔法笔](../api/magic-pen-parse.ts#L77) | 核对调试功能在 Release 的实际可达性和日志保留。 |
| Supabase、管理员及身份 | `SUPABASE_URL`、`SUPABASE_ANON_KEY` 可退到对应的 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`，服务端存在默认地址；缺 `SUPABASE_SERVICE_ROLE_KEY` 时部分接口拒绝或退回用户客户端。`LIVE_INPUT_ADMIN_EMAILS`、`LIVE_INPUT_ADMIN_USER_IDS` 未设则角色判定只依赖服务端 app metadata。[服务端配置](../src/server/supabase-request-auth.ts#L15) | 确认 Preview 不继承生产高权限配置、JWT 项目边界、管理员名单及 schema。 |
| Apple 交易与 Apple 登录 | `APPLE_IAP_ISSUER_ID`、`APPLE_IAP_KEY_ID`、`APPLE_IAP_PRIVATE_KEY` 必需。bundle、年/月商品可用 `APPLE_IAP_BUNDLE_ID`、`APPLE_IAP_BUNDLE_ID_ALIASES`、`APPLE_IAP_PRODUCT_MONTHLY`、`APPLE_IAP_PRODUCT_MONTHLY_INTRO`、`APPLE_IAP_PRODUCT_ANNUAL`、`APPLE_IAP_PRODUCT_MONTHLY_ALIASES`、`APPLE_IAP_PRODUCT_ANNUAL_ALIASES` 覆盖默认。撤销使用 `APPLE_SIGN_IN_TEAM_ID`、`APPLE_SIGN_IN_KEY_ID`、`APPLE_SIGN_IN_PRIVATE_KEY`、`APPLE_SIGN_IN_CLIENT_ID`，client ID 可回退到 IAP bundle。[设置](../api/subscription.ts#L110)、[删除](../src/server/apple-account-revoke.ts#L57) | 核对实际 App、商品、旧别名、Apple 环境、审核账号和私钥轮换。 |
| 客户端和 Stripe | `VITE_PAYMENT_MODE` 缺省 IAP，`VITE_IAP_PRODUCT_MONTHLY`、`VITE_IAP_PRODUCT_ANNUAL` 可覆盖商品。`VITE_API_BASE` Web 可退相对路径，iOS 构建要求绝对 URL。`VITE_IOS_OAUTH_REDIRECT_URL`、`VITE_MULTI_ACCOUNT_ISOLATION_V2`、`VITE_APP_VERSION` 分别控制回调、隔离和遥测版本。Web 的 `STRIPE_SECRET_KEY`、`STRIPE_PRICE_MONTHLY`、`STRIPE_PRICE_ANNUAL` 缺值时请求失败。[别名](../vite.config.ts#L6)、[iOS 构建](../scripts/build-ios.mjs#L5)、[Stripe](../api/subscription.ts#L151) | 从最终构建确认目标、订阅和允许的入口，核对 Stripe 后端实际可达性。 |

### 自动验证与限制

| 操作 | 结果 |
| --- | --- |
| `npm run test:unit -- --silent` | 116 个文件、893 条通过。覆盖现有 AI 路由与同意、A-13 发起账号、批注回包、删号清理与 Apple 撤销、IAP 归属/交付、Keychain、Outbox 和当前遥测最小化。新增发现按源码证据标记。 |
| `npm run lint:all`、`npm run lint:state-consistency`、`npm run lint:secrets -- --all`、`git diff --check` | 均退出 0。仓库扫描器对当前文件给出 1,439 个扫描文件且无命中。NodeNext 服务端类型检查通过。 |
| 独立 `tsc --project tsconfig.app.json --noEmit` 和 `tsc --project tsconfig.node.json --noEmit` | App 26 条、Node 2 条，数量与 A 的上一轮记录一致。退出 2，见 A 报告中的基线。 |
| `npm run build:ios` | Vite 和 Capacitor 资源复制成功，含已有的较大 chunk 告警。对比本地 Web 和复制产物，均见 B-17 资源。最终签名 Archive 与产物清单待证。 |
| `npm audit --omit=dev --json --fetch-retries=0` | npm 官方查询成功，命中后退出 1。高危包记录 `openai@5.23.2`（由传递依赖带入）、`zod@3.25.67`、`react-router@6.30.4`、`js-yaml@4.1.1`、`ws@8.19.0`，中危记录 `react-router-dom@6.30.4`、`i18next@23.16.8`、`moment@2.30.1`。该统计按报告包记录计数，修复评估时以各公告和实际路径为准。 |
| Git 历史扫描 | 692 个本地可见提交扫描了常见供应商及私钥格式，只输出匹配提交和文件位置。5 个提交有格式变更，复核后确认 B-08 的历史候选。Gitleaks 与 Semgrep 当时不在 PATH，历史全规则与开发依赖公告检查留待补齐。 |

### 联合验收待办

1. B-06、B-07 已本地修复，A/B 用部署和候选包复验两条身份链。B 核对 B-08 的撤销。
2. B 以生产只读证据核实部署 SHA、Supabase 表与 Storage 策略、服务端调试开关、AI 接收方与留存、现有历史数据和监控。A-12、反馈 RLS、B-05 历史正文及 B-09 的云端同步为重点。
3. 待 B-04、支付生命周期和删号流程修复后，集中使用签名候选包验证账号切换与撤回、邮箱和 Apple 删号、Sandbox 购买/恢复/续费/退款，以及审核账号可登录。核对 Build 与后端一致，补齐 ASC 隐私、订阅与地区资料。
4. 双方按原计划确认放行条件和签字。当前记录为本地源码、Mock 与构建证据，生产、签名 Archive、Sandbox 和 ASC 记录保留待验收。

## 2026-12-11 账号绑定修复与复验

| 编号 | 本地修复与自动复验 | 待验收 |
| --- | --- | --- |
| B-06 | 批注服务使用通过鉴权和 AI 同意校验的账号 ID 驱动叙事缓存、联想状态及遥测。客户端移除正文中的账号标识。隔离测试确认没有传入账号字段时，遥测仍正确归属于经过鉴权的账号。现有批注与账号隔离测试一起通过。[服务端](../src/server/annotation-handler.ts#L325)、[测试](../src/server/annotation-handler.test.ts) | B 对照部署版本，用专用测试账号验证批注状态和遥测归属。 |
| B-07 | 确认页绑定打开时的账号与本地作用域代次。Apple 授权返回后、取认证头前后均复核。服务端在产生副作用前校验新客户端声明的发起账号，删除始终以认证身份为准。回包后仅在账号和当前会话仍匹配时退出，不跳转仍登录的其他账号。历史待删除入口共用绑定。单测覆盖换号、切回、迟到响应、服务端拒绝和旧 API 请求格式。[删除动作](../src/store/authAccountDeletion.ts#L28)、[客户端](../src/api/client.ts#L832)、[服务端](../api/delete-account.ts#L35)、[测试](../src/store/authAccountDeletion.test.ts) | A/B 用更新后的 iOS 构建、部署和可丢弃的邮箱及 Apple 测试账号验证。旧客户端仍可使用旧请求格式，确认页及会话复核需新客户端。 |
| B-08 | 历史凭据撤销证据待补。 | B 核对供应商控制台的已撤销与替换记录。 |

全量单测 118 个文件、906 条通过，比审核基线新增 13 条。综合 lint、状态同步、全仓密钥扫描、iOS Web 资源构建和 `git diff --check` 均通过。独立 App 和 Node TypeScript 检查分别仍报 26 和 2 条，诊断与审核前的本地基线逐字一致。

本次修复保留 B-15 的删号分阶段重试待办。候选签名包及后端联验、B-08 凭据撤销和其余未关闭项继续按本报告跟踪。
