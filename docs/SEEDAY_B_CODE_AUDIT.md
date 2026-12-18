# Seeday 送审 B 角色源码审核记录

## 2026-12-17 · 复测与新增修复

**暂缓送审。** 基于 5aa6b4b 的审核改动已提交。B-10 包含订阅展示与服务端生命周期。见[上线依赖、两条通知 URL 与 A/B 实测分工](MEMBERSHIP_SPEC.md)。

2026-12-17 · [326c8ea](https://github.com/yangyangzhangai/seeday/commit/326c8eae514933f9d5db0cfd4001335d120b55e3) 已推送，[GitHub Quality](https://github.com/yangyangzhangai/seeday/actions/runs/50076450680) 与两个 Vercel 项目均报成功。生产、沙盒路径空 POST 各返回 400，普通订阅接口无令牌返回 401。仅证实路由已上线。尚未核实云端变量、Supabase 迁移、Apple 签名投递、真实交易及 iOS 真机。

| 问题和职责 | 本次补修 | 取得的本地证据 | 仍需执行 |
| --- | --- | --- | --- |
| B-01、12 · B01/B02、A07 | [反馈看板](../src/features/telemetry/FeedbackTelemetryPage.tsx)原先直接查含邮箱和正文的表。现经 [GET module=feedback](../api/live-input-telemetry.ts) 验证服务端角色或名单，邮箱须已验证，最多返回 200 条，禁止缓存。切号重置页面并丢弃迟到的结果。 | [接口测试](../src/server/feedback-dashboard.test.ts)覆盖普通人、自填角色、未验证邮箱、缺失服务端凭据、授权成功、读库异常。SQL 演练验证匿名不能提交、本人能提交、不能冒用他人、普通客户端不能读取。 | 先核实现有表结构和客服工具。新后端、看板上线后再应用[反馈权限](../scripts/user_feedback_access.sql)。验证管理员能处理真实格式的测试举报，匿名与普通用户均不可查看他人内容。 |
| B-02、07 · B02、A05 | [资料写入队列](../src/store/authMetadataQueue.ts)绑定发起账号，移除跨请求资料副本。离线补传在每项操作前后核对会话，拆分队列处理函数，同一任务同时只交付一次。 | [资料测试](../src/store/authMetadataQueue.test.ts)验证换号、退出后重登及晚到响应。[补传测试](../src/store/useOutboxStore.test.ts)验证第二张照片、并发重试、换号、删除和替换。 | A 在双账号真机检查缓存与回显，B 查 Storage 历史链接、失败重试和上传成功但未绑定的孤立文件。中止回写不能撤销已完成的上传。 |
| B-04 · B08 | 历史账号日期原本直接转成数据库时间。一条非法记录会中断整批回填。现用[临时时间转换函数](../scripts/user_account_state_schema.sql)跳过格式或日期无效的值，既有账号保持原值。 | 先复现 PostgreSQL 22007，修改后验证有效订阅、试用、非法日期和重跑保留撤回。 | 部署前核实旧时间字段是否带时区。缺失或无效的历史订阅须查验交易记录。 |
| B-09 · B04、A07 | [同意校验](../src/server/ai-consent.ts)将数据库返回错误及抛出异常都视为无法授权。 | [植物入口测试](../src/server/plant-consent.test.ts)使用真实处理函数、合成活动和模拟数据库。未传许可、明确拒绝、非 Plus、云端撤回、旧版授权、返回错误和断网 7 种场景均生成静态文字，AI 服务调用 0 次。有效授权调用 1 次，不携带活动原句。 | A/B 实测断网撤回、重试、其他设备同步及线上供应商调用计数。 |
| B-11 · B03/B05 | [待办拆解](../src/server/todo-decompose-service.ts)去掉供应商失败响应全文、截断预览及旧开关。 | [模拟上游失败](../src/server/ai-request-contract.test.ts)覆盖 DeepSeek，异常不再拼接正文。 | 检查实际部署日志、历史日志保护与留存。 |

### 本地复测结果与复现方法

- npm run test:unit 通过 120 个文件、921 项，包含 16 项 V2 测试与 4 项订阅接口测试。
- 前端、Node 和服务端分别按对应 tsconfig 检查通过。Web 与 iOS 网页资源构建通过，iOS public 内 0 个 .map。storyboard 能解析到 SeedayBridgeViewController。仍需 Xcode 检查实际原生注册和交易。
- [隔离 SQL 检查](../scripts/verify-review-sql.mjs)使用内存 PostgreSQL。用合成的 auth.users、Storage 表、目录函数与角色模拟项目环境，先查空环境，再对归属、反馈、统计、私有桶、账号状态及订阅生命周期各执行两次迁移，最后再查。49 项断言通过，包含不同账号、匿名和服务角色。没有访问远端数据库、对象存储、CDN 或 PostgREST。
- 本地复跑可在仓库根目录执行下列命令。只在被忽略的独立缓存安装验证依赖，不改变应用依赖和锁文件。

```powershell
npm.cmd install --prefix ./node_modules/.cache/seeday-sql-check-1217 --ignore-scripts --no-audit --no-fund --no-save --package-lock=false @electric-sql/pglite@0.6.3
node scripts/verify-review-sql.mjs
```

### 下一步的发布条件

1. B 先运行[只读盘点](../scripts/seeday_review_preflight.sql)，记录表、约束、权限、历史标记及部署版本。对已有表的字段、序列、授权和自定义约束逐项比对。新建表脚本不会自动修复所有旧表差异。
2. B 在隔离项目验证脚本与服务端兼容，尤其是私有图片、交易归属、反馈读取及旧版客户端。反馈权限脚本将撤销客户端直接读写管理权限，须核实旧管理工具。出错应暂停发布，保持数据保护。
3. A 用 Xcode Archive 和沙盒测试购买、补交、换号、重装、删除、举报及 AI 拒绝。B 记录服务端和数据库结果。账号负责人核准实际发行区、三语政策、EULA、公开支持渠道和隐私标签。
4. 仍需确定并验证闭 App 后的订阅状态更新、退款和撤销处理，及 AI 内容过滤与举报响应流程。以上缺少真实证据的项目继续保留在[条款矩阵](APPLE_REVIEW_CLAUSE_MATRIX.md)。

## 2026-12-16 · 本地修复与验收记录

**建议暂缓送审。** 以 [main@5aa6b4b](https://github.com/yangyangzhangai/seeday/commit/5aa6b4bda950abfbd850178c878fdd34c39e5355) 为基线。B-01 至 B-03 已在基线，B-04 至 B-12 在本地修改。本节是当前结论。后两节保留修复前的复现与固定版本链接。以下“通过”只指相应本地检查，尚未核实线上版本、数据库、归档或商店地区。参见[条款与历史案例](APPLE_REVIEW_CLAUSE_MATRIX.md)。

### 一、先验收四个可能阻止发布的问题

#### B-06 · 登录不应删除账号 · B07 / A05、A06

- **原因与修改**　旧定时删除把非法日期当成到期，且直接操作当时登录的账号。已从 [登录和会话恢复](../src/store/useAuthStore.ts) 移除旧删除逻辑，历史标记不再触发动作。[主动删除](../src/store/authStoreAccountActions.ts) 仍经过确认、所需的 Apple 重新授权、[发出请求前身份校验](../src/api/client.ts)及[服务端撤销与删除](../api/delete-account.ts)。切号后不登出后来登录者。显示管理订阅入口，避免用户以为删号会自动停扣。
- **证据与验收**　[源码防回归](../src/store/accountLifecycle.test.ts)检查登录模块不引用删除 API，[模拟测试](../src/api/privacyGuards.test.ts)验证账号不符或会话改变时不发送。A 用无日期、未来、过期、无效值四种测试资料登录并切号，网络记录应无删除请求。再用可销毁的邮箱、Apple、混合测试账号验取消、重新授权拒绝、部分失败重试、文件和业务表清除。B 单独盘点历史申请，核实本人意愿及处理记录，禁止仅按时间批量删除。

#### B-07 · 聊天照片与头像的读取范围 · B02、B07 / A05

- **原因与修改**　原建桶脚本设为公开，新 [Storage 脚本](../scripts/setup_seeday_images_storage.sql) 设为私有并按首层账号目录约束读写。上传、头像和断网补传保存对象引用。[路径校验](../src/lib/chatImageStorage.ts) 兼容旧链接且校验所属目录。[读取](../src/api/storedImage.ts)通过登录态下载，[显示](../src/hooks/useStoredImage.ts)使用临时 Blob URL 并在卸载时释放。第三方账号的外部头像不属于本桶。
- **证据与验收**　[图片路径测试](../src/lib/chatImageStorage.test.ts)和[补传测试](../src/store/useOutboxStore.test.ts)覆盖部分逻辑。A 分别上传两张照片和头像，离线替换后切号，重启再联网。B 验证本人可读、其他账号及匿名不可读、旧直链和缓存行为、删除后无残留。先处理旧版客户端及不在账号目录中的历史对象。未执行线上迁移，无法断言旧链接已失效或曾被泄露。

#### B-08 · 已付款但权益未到账 · B08 / A08

- **原因与修改**　原生代码此前在验单前结束交易。现在[原生桥](../ios/App/App/SeedayIAPPlugin.swift)在 Capacitor 加载时注册，监听更新并枚举未完成交易及当前权益。[交付逻辑](../src/services/payment/iap/index.ts)按账号和交易号合并并发请求。后端核验归属且保存成功才请求结束交易。取消不发货，待批准等更新，网络失败留待登录、回前台或联网补交。升级页和设置支持主动恢复，设置及删号确认可前往 Apple 管理续订。
- **证据与验收**　[模拟原生桥测试](../src/services/payment/iap/index.test.ts)覆盖失败后恢复、顺序、异账号、待批准、取消、过期、重复回调和商品缺失。A 在 Xcode 编译并检查 storyboard 正确加载桥接器。沙盒分别测扣款后离线、杀进程重开、延迟批准、重装、跨设备和换 Seeday 账号。B 对每笔核对 Apple 验证环境、唯一归属、有效期、重复交付和结束时机。需单独核实退款、撤销、宽限期与应用关闭期间续订，已实现 V2 通知，尚未实测或接入定时对账。

#### B-09 · 拒绝或撤回后仍可能调用 AI · B04 / A07

- **原因与修改**　过去植物混合接口单看云端，同意写失败会产生时间差。现将版本升级为 `2026-12-16.v2`。[请求层](../src/api/client.ts)在取登录令牌前后核对账号及同意。[植物服务](../api/plant-generate.ts)还要求明确传入 allowAi、Plus 和[云端当前版本](../src/server/ai-consent.ts)。不满足时使用静态文案。纯 AI 请求保留服务端校验。[账号状态写入](../src/store/authAccountStateCloudStore.ts)按账号串行，常规写入不能重放授权。拒绝或撤回本机立即生效，失败保留待同步，授予必须等待云端成功。
- **证据与验收**　[本地请求测试](../src/api/privacyGuards.test.ts)检查状态和取令牌过程发生变化时的请求体。[普通写入测试](../src/store/accountLifecycle.test.ts)检查不会覆盖同意。B 用合成的有效 Plus 账号和当天新活动，排除已有植物和快照命中，模拟撤回写失败、恢复网络先点生成、重试与云端读取失败。记录供应商调用次数，禁用时应为零，有效授权应有正例。按 [AI 清单](AI_USAGE_INVENTORY.md)逐入口重复。其他设备在同步前可能仍有旧许可，已发请求无法追回。

### 二、其他逐项处理

| 问题及任务 | 处理和证据 | 剩余验收 |
| --- | --- | --- |
| B-01 管理员 B01 / A02 | 保留[服务端受控角色](../src/server/supabase-request-auth.ts)，用户可修改资料不作为授权。 | B 用普通及管理账号逐个核对三类报表和查询，A 查 Release 七条路由。 |
| B-02 批注隔离 B02 / A05 | 保留[批注隔离](../src/store/useAnnotationStore.ts)。新增[会话代次](../src/store/accountSession.ts)，对资料、图片、删除等迟到回包增加核对。 | A 执行甲→乙→甲、弱网退出、补传及重启，B 对照云端账号、队列及本地缓存。 |
| B-03 苹果交易归属 B08 / A08 | 保留[唯一归属函数](../scripts/iap_subscription_owners.sql)与 appAccountToken 校验。无已知正式历史付费用户，旧无标识沙盒单重新测试购买。 | 核实生产 RPC。原账号删除后重注册不自动转移，需支持渠道人工核对。 |
| B-04 会员不一致 B08 / A08 | [统一判定](../src/lib/membership.ts)只信 app_metadata。有效订阅须到期日在未来，否则查可信 7 天试用。客户端、分类、植物及分析共用。到期重算偏好与额度。[测试](../src/store/useAuthStore.test.ts)覆盖标记、到期、试用和限额。 | 按 [会员规格](MEMBERSHIP_SPEC.md)验到期边界、同日试用、退款、并发旧单和升降级。历史缺到期日者先核交易。 |
| B-05 输入统计 B06 / A04 | [本机开关](../src/lib/inputMetrics.ts)按账号区分，默认关。分类及纠正不传原文、具体心情、消息和会话标识。仍关联账号。服务端跳过未选择的旧请求，过滤枚举，看板移除原文预览。[服务端测试](../src/server/input-metrics.test.ts)断言实际交给模拟数据库的字段。 | 分开检查关、开、关、切号。核对历史数据保存和清除安排。该开关不涵盖 AI 功能请求、植物素材和其他事件。 |
| B-10 订阅展示 B08 / A08 | [弹窗](../src/components/membership/MembershipPurchaseModal.tsx)按当前渠道取价，缺价禁止购买。增加续订、隐私和条款，移除未验证优惠、年报预告。更正初审误判，weekly、monthly 翻译键实际是魔法笔、待办拆解，保留两项。[网页价格测试](../src/server/stripe-price.test.ts)检查币种及周期。 | A 在实际发行区对照 StoreKit 购买确认价格、币种、周期及 ASC 商品、EULA 和截图。测试无商品、不同试用历史、条款链接以及重复点击。 |
| B-11 诊断泄露 B03、B05 / A02 | [批注](../src/server/annotation-handler.ts)移除调试响应和详细提示词记录，[订阅](../api/subscription.ts)移除账号和异常栈。分类、画像、魔法笔、日记及数据库异常收敛。关闭生产客户端详细诊断和源码映射。[批注测试](../src/server/annotation-handler.test.ts)仍核人格并断言调试字段缺失。 | 合成内容走成功与失败路径，查实际网络、Vercel 日志和留存，查 Archive 无 map。其他 SDK 日志另核。 |
| B-12 AI 举报 B04 / A07、A09 | [批注](../src/components/feedback/AIAnnotationBubble.tsx)及[日记](../src/features/report/ReportDetailModal.tsx)可打开[反馈表单](../src/features/profile/components/FeedbackPanel.tsx)。记录引用加手填说明，不自动复制正文。邮箱可空，仍有账号标识。 | 验空邮箱、新分类、管理员可见、他人不可见及删号清除。需验证内容过滤有效性、举报响应时限、处理责任人和公开联系方式，尚不能关闭 §1.2。 |

### 三、清理与文案复核

- 清理 20 个源码文件。旧聊天、引导、个人资料及会员辅助包括 MessageItem、OnboardingTimePicker、LongTermProfileToggle、UserProfileInsightsCard、membershipTrialEligibility、membershipSync。旧报告图表与动画包括 ActivityCategoryDonut、ActivityPieChart、ActivityRecordsView、MoodPieChart、ReportStatsView、BookRevealAnimation、PlantRevealAnimation。其余为 StardustEmoji、constants/emoji、useNightReminder、classifierRawInput、device、imageCompressor、todoHelpers。移除失效价格和优惠翻译。保留 Web Stripe、管理页、旧数据兼容和仍被调用的路由。
- 用户已确认沿用三语 i18n 并允许起草。逐一复核 [中文](../src/i18n/locales/zh.extra.ts)、[英文](../src/i18n/locales/en.extra.ts)、[意大利文](../src/i18n/locales/it.extra.ts) 的 ai_consent、privacy、input_metrics、terms、upgrade、feedback 和对应主语言文件。重点检查供应商、用途、邮箱选填、记录标识、续订和删除关系。确认实际配置、地区和留存证据后再同步公开政策、隐私标签及审核备注。

### 四、部署和回退顺序

1. **B 只读盘点**　在有授权的测试项目先执行[检查脚本](../scripts/seeday_review_preflight.sql)，再对照生产配置。报告只保留统计和策略名称。查表、列、约束、RLS、旧删号标记和缺失到期日。归属函数应只允许 service_role，匿名和登录用户不能直接执行。策略存在不能代替实际访问验证。
2. **B 准备兼容变更**　保存策略和 schema 快照。核对 [IAP 归属](../scripts/iap_subscription_owners.sql)、[账号状态](../scripts/user_account_state_schema.sql)及反馈表。后端先兼容精简事件，再应用[输入统计约束](../scripts/live_input_telemetry_schema.sql)。NOT VALID 仍限制新写入，不删除旧行。确认 v2 客户端可用再协调切换前后端，旧版同意将不再通过。
3. **A/B 联调**　先在隔离项目部署私有图片客户端和桶策略，验证历史映射，再安排同步切换。旧客户端可能无法显示私有图片。核实缓存、旧包升级路径、部署 SHA、商品配置及管理员权限。A 提供 Archive、沙盒录屏和地区，B 核对请求、日志及云端结果。
4. **出现异常**　停止扩大发布。保留原始交易归属、未完成交易和撤回记录。修复读取兼容或降级静态内容，不重新开放图片桶、不恢复登录删除、不重放同意。数据库脚本须逐项审查后实施，禁止直接批量执行。把日期、地区、版本、复核人及证据编号写回[矩阵](APPLE_REVIEW_CLAUSE_MATRIX.md)。

### 五、验证边界

| 2026-12-16 本地检查 | 结果和范围 |
| --- | --- |
| `npm run test:unit -- --maxWorkers=3 --minWorkers=1` | 116 个测试文件、886 项通过。包括模拟账号、数据库写入和支付桥。基线 111 文件、866 项。 |
| `npm run lint:all`、`npm run lint:state-consistency`、`git diff --check` | 通过。仍有超过 400 行的文件警告，没有超过脚本硬限的错误。 |
| `tsc -p tsconfig.app.json --noEmit`、`tsc -p tsconfig.node.json --noEmit`、`npm run lint:server` | 分别通过，修复基线独立检查中的前端与 Node 类型诊断。 |
| `npm run build`、`npm run build:ios` | Web 及 Capacitor 资源复制通过。iOS public 的 .map 文件从 8 个降到 0 个，未编译 Swift。 |
| `npm run lint:secrets -- --all` | 规则扫描通过。范围是脚本纳入的文件，未查生产值及历史版本。 |

没有运行 Xcode Archive、真实交易、生产部署或数据库写入。Vercel CLI 凭据无效，生产环境变量、部署和迁移状态待核。

## 历史快照 · 2026-12-16 本轮修复前

**暂缓送审。** 北京时间 12 月 16 日查 [GitHub main](https://github.com/yangyangzhangai/seeday/commit/5aa6b4bda950abfbd850178c878fdd34c39e5355)，与本地 HEAD 一致。最后提交于 12 月 3 日 19:02，其他四条分支的头提交更早，无更新的 PR、标签或 Release。[质量检查](https://github.com/yangyangzhangai/seeday/actions/runs/47092032878) 和两个 Vercel 部署状态成功。Vercel CLI 登录凭据无效，未核实生产域名对应部署、环境变量和 Supabase 迁移。尚无 Archive、商店地区和沙盒交易证据。

双人计划任务用 B01–B10，具体问题用 B-01 等。P0 表示内部建议先阻止发布，含严重后果尚需排除的情形。P1 在送审前修复或举证，P2 做独立清理。以下均针对 `5aa6b4b`。参见[条款与历史案例](APPLE_REVIEW_CLAUSE_MATRIX.md)。

### 先处理这四项

**B-06 · P0 · 登录时可能误触发旧删号流程（B07/A05/A06，§1.6、5.1.1(v)）**

- [登录后台任务](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/store/useAuthStore.ts#L355) 仍运行[旧定时删除判断](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/store/useAuthStore.ts#L93)。日期解析失败得到 NaN，未被“尚未到期”分支拦下。它会直接调用[当前会话的删号 API](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/api/client.ts#L816)，不经过新的确认弹窗。当前业务源码未找到新写入此旧标记的入口。历史标记是否存在尚不清楚。
- 隔离实测：提取该函数原文，TypeScript 转译后在 Node VM 中只注入模拟删除与登出。无日期、未来日期均为 0 次请求，过去日期、无效日期均为 1 次删除和 1 次登出。**确认的是客户端发起请求**。对关联 Apple 的用户，[缺少重新授权码会中止](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/server/apple-account-revoke.ts#L145)。没有实际删除任何账号。
- B 先停用登录自动硬删除，盘点历史有效申请并通过可信记录处理，不能仅凭日期决定。A 复测上述四类账号及切号都不会意外删除。保留用户主动确认的入口，验收本人重新授权、拒绝、重试和数据清理。

**B-07 · P0 · 日记照片的访问范围（B02/B07/A05，§1.6、5.1.1）**

- [建桶 SQL](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/scripts/setup_seeday_images_storage.sql#L6) 在新建和更新时都设置公开，读取策略覆盖整个桶。[聊天上传](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/hooks/useImageUpload.ts#L97)、[断网补传](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/store/useOutboxStore.ts#L271) 和[头像](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/lib/avatarStorage.ts#L83) 都生成公开链接。按 [Supabase 公开桶规则](https://supabase.com/docs/guides/storage/buckets/fundamentals#public-buckets)，若线上同样配置，拿到链接的人可以读取。未验证生产桶，不能据此断言发生过泄漏。
- B 只读核验实际桶、读权限和旧链接范围。私密图片改为按账号授权的对象路径，使用登录态读取或短期签名链接，先准备历史映射与客户端兼容，再迁移并停用公开链接。头像单独决定可见性。A 用两组自建测试数据验证本人可读、其他账号及未登录不可读、旧链接失效、补传和删号后无残留。

**B-08 · P0 · 付款之后可能没收到权益（B08/A08，§2.1(b)、3.1.1、3.1.2）**

- 上次 B-03 修了归属。[原生购买](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/ios/App/App/SeedayIAPPlugin.swift#L53) 在 JS [请求后端](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/services/payment/iap/index.ts#L379) 前就执行 finish。[异步更新](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/ios/App/App/SeedayIAPPlugin.swift#L123) 也先 finish 再通知，未找到 JS 消费该事件或启动时补交未完成交易的路径。断网、杀进程、延迟批准需要实测。
- [恢复函数](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/services/payment/iap/index.ts#L417) 存在。购买失败后有一次自动查询，但 [升级页](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/features/profile/UpgradePage.tsx#L84) 与[个人页](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/features/profile/components/MembershipCard.tsx#L66) 只接购买。未找到用户可主动发起的恢复入口。上次将底层能力视为可直接操作，现更正。
- A 接通恢复、交易更新和重启补交，区分取消与待批准。B 确认[归属迁移](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/scripts/iap_subscription_owners.sql)已安装，同账号可重复验证并且只发放一次，交付确认后再 finish。沙盒覆盖断网重启、延迟批准、重装恢复、切换 Seeday 账号拒绝、过期退款以及原账号删除后重注册。最后一种情况需有支持流程，不能直接转移权益。

**B-09 · P0 待排除 · 网络波动时 AI 撤回可能不同步（B04/A07，§5.1.1(ii)、5.1.2(i)）**

- [撤回操作](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/store/authStoreAccountActions.ts#L512) 先改本地，再写云端。写失败时留下待同步状态。[纯 AI 调用](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/api/client.ts#L419) 有本地判断，[生成植物按钮](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/features/report/plant/PlantRootSection.tsx#L322) → [Store](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/store/usePlantStore.ts#L425) → [混合接口](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/api/client.ts#L699) 没传本地禁用要求。若云端仍为同意，符合条件的 Plus 新生成请求[可能进入 AI 文案分支](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/api/plant-generate.ts#L271)，涉及活动分类、时长等。已有植物、快照和空记录不能作为验证该分支的样本。尚未复现实际外发。
- A/B 让本地拒绝、撤回或待同步时强制仅生成静态文案，服务端继续独立核验云端同意。异步成功和回滚时重新确认账号与会话。隔离测试中模拟撤回写失败、网络恢复先生成、重试、跨账号迟到回包、旧版本同意，断言供应商调用为零。另做有效授权正例。
- 三语隐私声明与同意均只列 DeepSeek，B 仍需核对部署与留存证据。

### 其他送审前问题

| 问题 | 代码与验证 | 修改和验收 |
| --- | --- | --- |
| B-04 · P1 · Plus 不一致 | [订阅写到期日](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/api/subscription.ts#L399)，但[客户端](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/store/authStoreRuntimeHelpers.ts#L337)、[分类](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/api/classify.ts#L151)、[植物](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/api/plant-generate.ts#L271) 仍混读用户资料和服务端字段。隔离运行三段原始判定，按上述顺序，空账号为否/否/否，有效 Plus 为是/是/是，已过期但残留 Plus 标记为是/是/是，只有一小时前开始的试用为是/是/否。这里只测判定函数。 | B08 统一服务端权益计算，区分试用、有效期、取消续订、宽限期、退款和撤销。A08 按同一批合成账号复测实际功能，确认试用范围与展示一致。 |
| B-05 · P1 · 输入遥测 | [客户端](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/services/input/liveInputTelemetryCloud.ts#L64) 发送正文、情绪、会话等。[接口](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/api/live-input-telemetry.ts#L160) 的分类分支要求正文，开关只管是否存 raw_input，情绪字段独立。传给 Seeday 与外发 AI 分开计。 | B06/A04 先让接口兼容只传长度和必要分类，再移除客户端正文，核对纠正事件、报表、关联 ID、历史留存及删除。用合成短句对照请求和存储，核实用途与授权。 |
| B-10 · P1 · 订阅展示 | [购买弹窗](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/components/membership/MembershipPurchaseModal.tsx#L26) 写死 $7.99、$99.99，部分月付显示 $0。[资格](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/features/profile/membershipTrialEligibility.ts#L92) 取应用账号记录。[引导试用](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/features/onboarding/OnboardingFlow.tsx#L417) 是另一条请求。初审曾按翻译键误判权益，实际为魔法笔与待办拆解。[报告页](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/features/report/ReportPage.tsx#L318) 仍提示开发中。 | A08/B08 使用 StoreKit 本地化价格和实际优惠资格。分清应用试用与苹果首购优惠。核实每一项权益、续订价、周期、条款和隐私链接。用不同地区和试用历史的沙盒账号核对两个购买入口。 |
| B-11 · P1 · 日志与调试 | [订阅](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/api/subscription.ts#L497) 第 497、687、698 行常规日志包含用户 ID，异常含错误与栈片段。[批注](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/server/annotation-handler.ts#L333) 仍有提示词调试响应分支，[日记](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/api/diary.ts#L370) 异常信息也需收敛。 | B03/B05 生产禁用调试内容，使用请求编号、阶段和错误分类，合成数据走正常及异常路径，复核响应、日志与保留期。 |
| B-12 · P1 · AI 输出反馈 | [通用反馈](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/features/profile/components/FeedbackPanel.tsx#L12) 存在，但尚无充分证据证明能定位单条 AI 输出、处理举报及防止重复问题。 | A07/B04 按 §1.2 实测批注和日记的过滤、报告、响应与联系方式。确认私密日记内是否存在其他用户可交互场景，记录处理滥用账号的措施。 |

### 基线任务进度和当时待取证项

| 计划 | 当前已核 | 尚未完成 |
| --- | --- | --- |
| B01 API | 入口、重写、管理员判定。B-01 已修改，见[服务端权限](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/server/supabase-request-auth.ts#L154) | 逐分支身份、请求约束和错误响应回归，三种报表正反例 |
| B02 数据 | 批注跨账号保护 B-02 已修改，查了图片脚本、归属表及账号状态 | A05 双账号切换实机，生产表、视图、函数、授权、RLS、Storage 全量比对 |
| B03 依赖与日志 | 仓库规则扫描，B-11 | 完整依赖与 SDK 清单、历史记录、生产日志抽样与留存 |
| B04 AI | 供应商路由、同意、植物分支与政策差异 | 八类功能逐项拒绝、撤回、失败降级及内容反馈实测 |
| B05 旧功能 | 七条管理路由、DEV 预览、原生 DEBUG、旧删号。本地 iOS Web 资源含 IAP 适配器与管理页路径，未检出 Stripe 适配器、CodePush、dev_preview 或 forceOnboarding。 | 最终包中可达性、调试输出与审核说明。字符串检查不能替代真机验证。 |
| B06 遥测 | 分类原文和情绪、落库开关、报表 | 全事件目的、保存时长、清除验证和 ASC 对照 |
| B07 删号 | 主流程先撤销 Apple，再清图片、20 张业务表和 Auth。归属表设计为随 Auth 级联。登录旧流程另见 B-06 | 邮箱、Apple、混合身份，中途失败重试、并发补传、旧会话、云端残留与管理订阅入口 |
| B08 订阅 | B-03 已合并。无历史正式付费订单，旧无标识沙盒单重新购买。[cancel 分支](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/api/subscription.ts#L639)仅清 Seeday 权益，不会关闭苹果或 Stripe 续费。未见支付界面主动调用该分支。 | 生产迁移、商品状态、实际管理订阅入口、续期与退款来源、沙盒整套交易。见 B-04、B-08、B-10。 |
| B09 部署 | GitHub 质量检查与两条部署状态成功 | 线上版本映射、Preview 隔离、限流、请求上限、超时、成本与故障监控 |
| B10 商店 | [五章矩阵与案例](APPLE_REVIEW_CLAUSE_MATRIX.md) | A09 提供归档、发行地区、账号主体、年龄问卷、审核账号、支持与隐私网址、付费截图和备注 |

### 清理建议与测试边界

- P2 静态导入检查：以 `src/main.tsx` 和 `api/` 为入口，用 TypeScript 解析 Git 跟踪的 384 个非测试、非声明 TS/TSX 文件，按 iOS 默认 IAP 别名追踪到 363 个。21 个未连接候选含另一个 Stripe 构建，不能全部删除。先查 `MessageItem.tsx`、`OnboardingTimePicker.tsx`、`LongTermProfileToggle.tsx`、`UserProfileInsightsCard.tsx`、`useNightReminder.ts`，再查旧报告图表。这五个文件也未出现在本次 iOS Web 构建的源码映射中。逐个复核动态加载、其他构建和测试，分模块删除。优先消除三份会员判断的差异。
- `vite.config.ts:27` 开启 sourcemap，本次复制到 iOS public 的 8 个 map 共 8,157,242 字节。建议发布构建单独保存符号映射，核对最终包是否需要分发。不要把打包冗余直接定性为隐藏功能。
- 111 文件、866 单测通过，`lint:all`、`build:ios` 和 `lint:secrets -- --all` 通过（脚本扫描 549 文件）。独立 `tsc -p tsconfig.app.json --noEmit` 仍有 26 条诊断，node 配置 2 条。构建仅生成并复制网页资源，未运行 Xcode。上文两组隔离模拟为额外检查，不计入 866 项，也未添加永久测试。无生产写入、无真实交易。

## 历史快照 · 2026-12-03 修复前

下文仅保留当时的发现与测试。B-01 至 B-03 在 5aa6b4b 已做源码修复，B-04、B-05 延续至本轮。历史行号按 [3dc6725 源码树](https://github.com/yangyangzhangai/seeday/tree/3dc6725df7a2e28508caaad66bae9d2fc07dff3b) 定位。

2026-12-03，GitHub `main@3dc6725df7a2e28508caaad66bae9d2fc07dff3b`。以下以该提交的 Git 对象为源码证据。候选 Archive、生产部署 SHA 和 Supabase schema 尚待取证。优先级采用双人计划的内部标准。

## 发现与修复验收

| 编号 | 证据与影响 | 建议与验收 |
| --- | --- | --- |
| B-01 · P0 · 源码确认 | [共享管理员判定](https://github.com/yangyangzhangai/seeday/blob/3dc6725df7a2e28508caaad66bae9d2fc07dff3b/src/server/supabase-request-auth.ts#L154) 接受用户可编辑的 `user_metadata` 中的角色。三个遥测及用户分析报表在通过该判定后用高权限客户端读取数据。影响包括用户关联统计、账号查询及可能已存储的输入片段。实际生产暴露和访问历史待核。 | 仅以受控角色或服务端管理名单授权。B 验证普通账号的用户资料变化无法获得三个报表权限，授权管理员仍能访问。 |
| B-02 · P0 · 源码确认 | [批注状态写入](https://github.com/yangyangzhangai/seeday/blob/3dc6725df7a2e28508caaad66bae9d2fc07dff3b/src/store/useAnnotationStore.ts#L532) 在生成回包后写当前 Store，并在之后重新取会话来确定 [数据库写入归属](https://github.com/yangyangzhangai/seeday/blob/3dc6725df7a2e28508caaad66bae9d2fc07dff3b/src/store/useAnnotationStore.ts#L565)。旧账号的迟到结果可能进入新账号状态及写入链。云端批注拉取也有 [无账号复核的写回](https://github.com/yangyangzhangai/seeday/blob/3dc6725df7a2e28508caaad66bae9d2fc07dff3b/src/store/useAnnotationStore.ts#L835)。 | 绑定请求发起时的账号及会话代次，校验所有异步写回、云端同步和队列归属。A/B 用两个合成账号及延迟 Mock 核对状态、缓存、云端和队列。 |
| B-03 · P0 · 交易归属待关闭 | [IAP 验证与持久化](https://github.com/yangyangzhangai/seeday/blob/3dc6725df7a2e28508caaad66bae9d2fc07dff3b/api/subscription.ts#L644) 核对 Apple 交易、商品和有效性，随后写当前 Seeday 用户。可见链路未发现服务端把已验证交易绑定到唯一 Seeday 账号，或拒绝归属不同的交易。原生 [StoreKit 购买入口](https://github.com/yangyangzhangai/seeday/blob/3dc6725df7a2e28508caaad66bae9d2fc07dff3b/ios/App/App/SeedayIAPPlugin.swift#L43) 未传 `appAccountToken`。目前无生产交易测试证据。 | 确定首次购买与存量恢复的归属规则，服务端原子绑定并保证同账号恢复幂等。A/B 用授权的 Sandbox 和隔离测试验证购买、恢复、重复到达及跨账号拒绝。 |
| B-04 · P1 · 源码确认 | [分类会员判定](https://github.com/yangyangzhangai/seeday/blob/3dc6725df7a2e28508caaad66bae9d2fc07dff3b/api/classify.ts#L151) 与 [植物 AI 会员判定](https://github.com/yangyangzhangai/seeday/blob/3dc6725df7a2e28508caaad66bae9d2fc07dff3b/api/plant-generate.ts#L271) 都把用户可编辑资料纳入授权依据，部分账号状态下可影响付费能力判定。AI 同意校验另外生效。 | 从服务端控制且检查有效期的权益快照授权。B 验证用户资料变化不会改变权益，覆盖免费、付费、试用与到期。 |
| B-05 · P1 · 源码确认 | [客户端遥测](https://github.com/yangyangzhangai/seeday/blob/3dc6725df7a2e28508caaad66bae9d2fc07dff3b/src/services/input/liveInputTelemetryCloud.ts#L64) 会把原始输入作为分类事件发送给 Seeday API。[服务端开关](https://github.com/yangyangzhangai/seeday/blob/3dc6725df7a2e28508caaad66bae9d2fc07dff3b/api/live-input-telemetry.ts#L115) 控制原文字段是否落库，无法阻止客户端发送。后台对已存原文会生成片段。生产开关、历史数据及隐私披露待证。 | 仅需长度和分类时就地计算，去掉上传原文的依赖。B 验证请求字段、已有数据处置、报表和隐私申报。 |

Supabase 对用户可编辑元数据的说明见 [RLS 与 Auth 元数据](https://supabase.com/docs/guides/database/postgres/row-level-security#authjwt)。

## 测试证据

用 `git archive 3dc6725` 导出隔离源码，以本地安装依赖运行 Vitest。退出码 0，六个文件 34 个测试通过。覆盖 AI 同意、路由、请求契约、Apple 撤销、删号数据操作和订阅的 Apple 请求签名与沙盒回退。上述发现来自源码审查，现有测试结果不能关闭这些发现。未访问生产或真实用户数据。

## API 与外发清单

以下为候选源码入口，生产可达性统一待 Vercel 部署记录确认。

| 入口 | 首轮确认 |
| --- | --- |
| POST annotation | 登录与当前版本 AI 同意后生成批注。仅使用 DeepSeek。 |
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
| 配置 | 仅 DeepSeek，移除供应商开关。输入统计不保留正文。 | 实际生产值、候选部署与 SHA、Preview 环境是否可连接生产数据。 |
| 删号 | 有递归图片删除和 20 张表的按用户删除。任何中途错误会停止后续步骤，之前成功的步骤已经生效。 | 生产对象清单、部分失败后的重试、并发写入、旧会话及第三方留存。 |
| RLS、密钥、部署、ASC | 已定位入口及高权限边界。参见 [官方条款矩阵](APPLE_REVIEW_CLAUSE_MATRIX.md)。 | 全量表/函数/Storage 策略，依赖与密钥扫描，Archive、地区与 ASC、生产 ESM 和监控证据。 |

## 历史快照 · 2026-12-11 B 角色源码复审

下列供应商、开关和 SDK 描述仅用于追溯当时的审核结果。现行 AI 配置见 [DeepSeek 清单](AI_USAGE_INVENTORY.md)。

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
