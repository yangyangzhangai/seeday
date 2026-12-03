# Seeday 送审 B 角色源码审核记录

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
