<!-- DOC-DEPS: LLM.md -> docs/PROJECT_MAP.md -> api/README.md -> src/api/README.md -->

# AI 服务商与调用清单（唯一事实源）

Last verified: 2026-12-17（代码部署成功，云端变量、服务调用和留存证据待核）

本文是 Seeday **当前 AI 服务商、模型、调用入口和发送数据范围的唯一事实源（SSOT）**。`api/README.md` 负责端点契约，功能 README 负责业务行为；其他文档只引用本清单，不再维护平行的供应商映射。

## 1. 当前结论

- 运行时所有语言、所有 AI 能力均使用 **DeepSeek**。完整日记使用 **`deepseek-v4-pro`**，其余使用 **`deepseek-flash`**，全部显式关闭 thinking。
- 所有 AI 请求均从前端 `src/api/client.ts` 进入 Vercel `api/*`，再由服务端调用对应服务商；前端不持有 AI 密钥。
- 服务端使用原生 fetch。仅允许官方 HTTPS 主机，拒绝重定向。
- 当前没有跨服务商自动兜底；本地解析或静态文案兜底不属于第二 AI 服务商。
- 第三方 AI 调用须有当前版本的账号同意。纯 AI 请求有本地与服务端检查。混合植物生成另见第 5 节。

## 2. AI 调用矩阵

| 功能 | API / 服务端实现 | 服务商与默认模型 | 发送给服务商的主要数据 | 失败处理 |
| --- | --- | --- | --- | --- |
| AI 批注与建议 | `/api/annotation` → `src/server/annotation-handler.ts` | DeepSeek `deepseek-flash`，中/英/意一致 | 用户事件文本、当天活动摘要、近期情绪/批注、待办摘要、所选 AI 人格；启用长期画像时包含画像摘要 | 返回本地默认批注或不展示无效建议 |
| 会员输入分类 | `/api/classify` | DeepSeek `deepseek-flash` | 当前输入文本、语言、可选习惯/目标候选 | API 返回结构化错误；前端保留本地分类路径 |
| 待办拆解 | `/api/todo-decompose` → `/api/classify` 拆解分支 | DeepSeek `deepseek-flash`，中/英/意一致 | 待办标题、语言；批注建议的预拆解也复用此服务 | 返回结构化错误，不跨服务商切换 |
| 完整日记 | `/api/diary` (`mode=full`) | DeepSeek `deepseek-v4-pro` | 当日日报结构、历史上下文、语言、AI 人格 | 不完整时重试一次；仍失败则不持久化草稿 |
| 报告短洞察 | `/api/diary` (`action=insight`) | DeepSeek `deepseek-flash` | 报告卡片所需的简短上下文、语言 | 失败返回空 insight，不保存不完整结果 |
| 用户画像提取 | `/api/extract-profile` | DeepSeek `deepseek-flash` | 最近消息摘要、语言 | 跳过更新或返回错误 |
| 魔法笔解析 | `/api/magic-pen-parse` | DeepSeek `deepseek-flash` | 完整原文、语言、本地日期时间和时区偏移 | 保留完整原文到 `unparsed`，前端运行本地保守解析 |
| 植物观察日记（卡片短文案） | `/api/plant-generate` → `src/server/plant-diary-service.ts` | DeepSeek `deepseek-flash` | 当天统计、候选植物信息、语言、AI 人格 | 使用既有本地化静态观察文案 |

`/api/diary` 的 Free teaser 模式使用本地确定性模板，不调用 AI。

### 请求参数与 Token 预算

默认请求为 `POST {DEEPSEEK_BASE_URL}/chat/completions`，使用 Bearer 服务端密钥；共有 `model`、`messages`、`max_tokens`、`temperature` 和 `thinking: { type: 'disabled' }`。所有请求均为非流式，不启用工具调用。

| 功能/分支 | 单次输出上限 `max_tokens` | `temperature` | 输出格式及额外约束 |
| --- | ---: | ---: | --- |
| 普通批注 | 256 | 1.1 | 文本；沿用既有解析与长度规则 |
| 建议批注 | 512 | 0.7 | `response_format: { type: 'json_object' }` |
| 批注相似度重写 | 256 | 1.2 | 仍为 Flash、关闭 thinking |
| 输入分类 | 384 | 0.2 | prompt 约束 JSON |
| 待办拆解（含建议预拆解） | 768 | 0.5 | `response_format: { type: 'json_object' }` |
| 完整日记 | 1600 | 1.0 | 2–4 段软目标；截断/结尾不完整重试一次，第二次仍为 1600；不按字数硬切正文 |
| 报告短洞察 | 128 | 0.6 | 中文最多 20 字；英/意最多 8 个完整单词 |
| 用户画像 | 4096 | 0.2 | `response_format: { type: 'json_object' }` |
| 魔法笔 | 4096 | 0.2 | `response_format: { type: 'json_object' }`；默认 12 秒请求超时（可由 MAGIC_PEN_TIMEOUT_MS 调整） |
| 植物观察短文案 | 256 | 1.0 | prompt 约束 JSON；中文最多 40 字，英/意最多 22 词且 140 字符；6 秒 + 4 秒两次尝试 |

这些数值是应用输出预算，不是模型上下文窗口，也不是输入截断上限。现有输入规则保留：日记 rawInput 最多 800 字符（structuredData/historyContext 未加统一 Token 计数截断）；画像先保留最近 120 条有效消息，prompt 摘要最多 80 条、每条内容 120 字符；魔法笔保留完整原文。仓库未新增统一输入 Token 配额。

2026-10-21 核对[官方模型表](https://api-docs.deepseek.com/quick_start/pricing/)：Flash 与 Pro 均列出 1M 上下文、最高 384K 输出；应用仍采用上表较小预算。官方默认启用 thinking，故代码必须按[Chat Completions 文档](https://api-docs.deepseek.com/api/create-chat-completion/)显式发送 `thinking.type=disabled`。模型别名/平台容量以后可能变化，以官方页面为准。

真实服务延迟和生成质量需部署后用合成数据复测。

## 3. 服务端配置

| 环境变量 | 用途 | 默认值 |
| --- | --- | --- |
| `DEEPSEEK_PRO_MODEL` | 完整日记模型 | `deepseek-v4-pro` |
| `DEEPSEEK_FLASH_MODEL` | 除完整日记外的全部 AI 模型 | `deepseek-flash` |
| `DEEPSEEK_API_KEY` | DeepSeek 服务端密钥 | 无，相关生产路径必填 |
| `DEEPSEEK_BASE_URL` | 官方地址，仅允许根路径或 /v1 | `https://api.deepseek.com/v1` |

可选的功能级配置遵守相同地址限制。

- `ANNOTATION_DEEPSEEK_BASE_URL`
- `MAGIC_PEN_DEEPSEEK_API_KEY`
- `MAGIC_PEN_DEEPSEEK_BASE_URL`

模型由 `src/server/ai-routing.ts` 选择，密钥和地址由 `src/server/deepseek-runtime.ts` 解析。没有供应商切换开关。清除部署各环境旧配置后重新部署并复测。回滚到多供应商历史版本前，必须重新审查隐私披露和授权范围。

## 4. 数据留存与日志边界

- 2026-07-31 控制台证据确认：Supabase 生产项目位于 Free 组织，无 scheduled backups、PITR 或 Log Drains；Free 套餐自身日志保留按官方套餐边界为 1 天。此结论只覆盖客户可见的 Supabase 平台能力，不推定供应商内部灾备处理。
- DeepSeek 仍没有固定留存期限、训练开关或 DPA 的账号级证据；App Store 材料中不得写“零留存”“仅会话期间保存”或“绝不训练”，需以 DeepSeek Open Platform 的书面回复或合同条款为准。
- Vercel 函数日志与 AI 服务商侧留存是两件不同的事，真实期限应在独立的数据留存文档中分别记录。
- 批注的完整提示词日志和调试响应已移除。生产日志仍需用合成数据抽检。
- 魔法笔诊断只在开发进程显式启用。2026-12-17 移除待办拆解供应商失败正文及旧日志开关。[模拟失败测试](../src/server/ai-request-contract.test.ts)覆盖 DeepSeek，实际部署日志仍需抽查。
- 三语同意与隐私说明均仅列出 DeepSeek。

## 5. 明示同意与撤回边界

2026-12-17 [植物生成入口测试](../src/server/plant-consent.test.ts)按真实生成分支执行。7 种缺少许可、资格或无法确认的情况均调用 AI 服务 0 次，有效许可正例 1 次。测试使用模拟数据库和服务函数。仍需真实部署复测。

- 当前同意版本为 `2026-12-16.v2`；账号状态记录 `ai_consent_status`、版本、同意/更新时间及撤回时间。版本不匹配时必须重新同意。
- `AIConsentGate` 提供未预选的独立勾选框、明确启用按钮和“拒绝并继续非 AI 功能”按钮；不同意不是注册、登录或基础功能的前置条件。
- `src/api/client.ts` 在所有纯 AI 调用前统一检查；`src/server/ai-consent.ts` 在 Vercel 端再次查库核验，防止旧客户端或直接请求绕过。
- `/api/plant-generate` 用 `allowAi` 传递本地许可。服务端另查当前云端选择与 Plus，任一条件不满足走静态文案。旧客户端未传标记时也走静态。
- 拒绝及撤回先本机停用，云端失败保留待同步状态。普通状态写入不覆盖同意，重试只重放拒绝或撤回。其他设备在同步完成前可能仍有旧授权，已经发出的请求无法撤回。见 [B-09](SEEDAY_B_CODE_AUDIT.md)。
- 上线依赖：生产 Supabase 必须先执行最新 `scripts/user_account_state_schema.sql`，再部署服务端与 iOS 新包；查不到 consent 字段时 AI 校验按失败关闭处理。

## 6. 变更规则

任何 AI 服务商、模型、base URL、发送数据范围或日志策略变更，必须同步更新：

1. 本文；
2. `.env.example`；
3. `api/README.md` 与 `src/api/README.md` 的相关端点契约；
4. `docs/CURRENT_TASK.md` 与 `docs/CHANGELOG.md`；
5. App 隐私政策与 App Store Connect 材料（涉及用户可见三语文案时，先按 `AGENTS.md` 完成文案来源确认）。
