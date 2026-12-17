# Seeday 送审 B 角色源码审核记录

## 2026-12-17 · 复测与新增修复

**当前版本仍建议暂缓送审。** [GitHub main](https://github.com/yangyangzhangai/seeday/commit/5aa6b4bda950abfbd850178c878fdd34c39e5355) 与本地 HEAD 均为 5aa6b4b，以下为本地未发布改动。12 月 16 日的问题编号和操作步骤继续有效。本节更新验证结果。商店地区、线上权限、Swift 编译与真实交易仍未确认。

| 问题和职责 | 本次补修 | 取得的本地证据 | 仍需执行 |
| --- | --- | --- | --- |
| B-01、12 · B01/B02、A07 | [反馈看板](../src/features/telemetry/FeedbackTelemetryPage.tsx)原先直接查含邮箱和正文的表。现经 [GET module=feedback](../api/live-input-telemetry.ts) 验证服务端角色或名单，邮箱须已验证，最多返回 200 条，禁止缓存。切号重置页面并丢弃迟到的结果。 | [接口测试](../src/server/feedback-dashboard.test.ts)覆盖普通人、自填角色、未验证邮箱、缺失服务端凭据、授权成功、读库异常。SQL 演练验证匿名不能提交、本人能提交、不能冒用他人、普通客户端不能读取。 | 先核实现有表结构和客服工具。新后端、看板上线后再应用[反馈权限](../scripts/user_feedback_access.sql)。验证管理员能处理真实格式的测试举报，匿名与普通用户均不可查看他人内容。 |
| B-02、07 · B02、A05 | [资料写入队列](../src/store/authMetadataQueue.ts)绑定发起账号，移除跨请求资料副本。离线补传在每项操作前后核对会话，拆分队列处理函数，同一任务同时只交付一次。 | [资料测试](../src/store/authMetadataQueue.test.ts)验证换号、退出后重登及晚到响应。[补传测试](../src/store/useOutboxStore.test.ts)验证第二张照片、并发重试、换号、删除和替换。 | A 在双账号真机检查缓存与回显，B 查 Storage 历史链接、失败重试和上传成功但未绑定的孤立文件。中止回写不能撤销已完成的上传。 |
| B-04 · B08 | 历史账号日期原本直接转成数据库时间。一条非法记录会中断整批回填。现用[临时时间转换函数](../scripts/user_account_state_schema.sql)跳过格式或日期无效的值，既有账号保持原值。 | 先复现 PostgreSQL 22007，修改后验证有效订阅、试用、非法日期和重跑保留撤回。 | 部署前核实旧时间字段是否带时区。缺失或无效的历史订阅须查验交易记录。 |
| B-09 · B04、A07 | [同意校验](../src/server/ai-consent.ts)将数据库返回错误及抛出异常都视为无法授权。 | [植物入口测试](../src/server/plant-consent.test.ts)使用真实处理函数、合成活动和模拟数据库。未传许可、明确拒绝、非 Plus、云端撤回、旧版授权、返回错误和断网 7 种场景均生成静态文字，AI 服务调用 0 次。有效授权调用 1 次，不携带活动原句。 | A/B 实测断网撤回、重试、其他设备同步及线上供应商调用计数。 |
| B-11 · B03/B05 | [待办拆解](../src/server/todo-decompose-service.ts)去掉供应商失败响应全文、截断预览及旧开关。 | [模拟上游失败](../src/server/ai-request-contract.test.ts)覆盖 DeepSeek 和 Gemini，异常不再拼接正文。 | 检查实际部署日志、历史日志保护与留存。 |

### 本地复测结果与复现方法

- `npm run test:unit -- --maxWorkers=3 --minWorkers=1` 通过 119 个文件、911 项，0 失败、0 跳过。此前构建并发运行时中文批注用例曾超时一次。未调整超时，单跑该文件 16 项通过，本轮全量也通过。
- 前端、Node 和服务端分别按对应 tsconfig 检查通过。Web 与 iOS 网页资源构建通过，iOS public 内 0 个 .map。storyboard 能解析到 SeedayBridgeViewController。仍需 Xcode 检查实际原生注册和交易。
- [隔离 SQL 检查](../scripts/verify-review-sql.mjs)使用内存 PostgreSQL。用合成的 auth.users、Storage 表、目录函数与角色模拟项目环境，先查空环境，再对归属、反馈、统计、私有桶、账号状态各执行两次迁移，最后再查。27 项断言通过，包含不同账号、匿名和服务角色。没有访问远端数据库、对象存储、CDN 或 PostgREST。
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
- **证据与验收**　[模拟原生桥测试](../src/services/payment/iap/index.test.ts)覆盖失败后恢复、顺序、异账号、待批准、取消、过期、重复回调和商品缺失。A 在 Xcode 编译并检查 storyboard 正确加载桥接器。沙盒分别测扣款后离线、杀进程重开、延迟批准、重装、跨设备和换 Seeday 账号。B 对每笔核对 Apple 验证环境、唯一归属、有效期、重复交付和结束时机。需单独核实退款、撤销、宽限期与应用关闭期间续订，当前没有独立服务端通知或定时对账闭环。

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
- 三语 `src/i18n/locales/{zh,en,it}.extra.ts` 的 `privacy_s3_body` 仍描述旧的语言分流。[路由](https://github.com/yangyangzhangai/seeday/blob/5aa6b4bda950abfbd850178c878fdd34c39e5355/src/server/ai-routing.ts#L38) 默认三语均用 DeepSeek，仅 legacy 启用旧分流。B 核对部署与供应商留存证据，A 再对齐弹窗、隐私政策及商店标签。尚未改用户可见文案。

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
