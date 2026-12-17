# 部署指南（Vercel Serverless）

2026-12-17 · 上线前执行 [B-10 迁移和环境检查](docs/MEMBERSHIP_SPEC.md)。未完成时新版购买和恢复无法正常发放权益。

## 架构

```text
Browser (Vite/React)
  -> /api/* (Vercel Serverless)
  -> DeepSeek
```

## 必要环境变量

```bash
DEEPSEEK_API_KEY=...
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
VITE_SUPABASE_URL=...
VITE_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
APPLE_SIGN_IN_TEAM_ID=...
APPLE_SIGN_IN_KEY_ID=...
APPLE_SIGN_IN_PRIVATE_KEY=...
APPLE_SIGN_IN_CLIENT_ID=com.seeday.app
```

说明：
- `DEEPSEEK_API_KEY` 用于全部语言及八类 AI 能力。只允许官方地址，禁止第三方代理及跳转。
- 完整供应商与数据范围口径只在 `docs/AI_USAGE_INVENTORY.md` 维护。
- `APPLE_SIGN_IN_*` 是账号删除时 Apple token revoke 使用的独立凭据，不能用 App Store Connect IAP issuer/key 替代。

## iOS 发布 bundle

```bash
npm run build:ios
```

此命令读取 `.env.ios` 的 `VITE_API_BASE`，构建后自动执行 `cap copy ios`。提审前应在 `ios/App/App/public/assets/*.js` 中确认生产 API base 已编入，再从 Xcode Archive。

## 本地开发

```bash
npm install
cp .env.example .env
npm run dev
```

Windows PowerShell:

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

说明：当前 `npm run dev` / `npm run dev:vite` 都只启动 Vite 前端；本仓库没有额外封装本地 serverless 调试脚本。

## 部署到 Vercel

### 方式 A：Vercel CLI

```bash
npx vercel login
npx vercel --prod
```

### 方式 B：Git 集成

1. 推送到 GitHub/GitLab/Bitbucket
2. 在 Vercel 导入仓库
3. 配置环境变量
4. 自动部署

## API 端点（当前实现）

- `POST /api/annotation`
- `POST /api/classify`
- `POST /api/diary`
- `POST /api/magic-pen-parse`
- `POST /api/plant-generate`
- `GET /api/plant-history`
- `POST /api/live-input-telemetry`
- `GET /api/live-input-dashboard`

## Live Input Telemetry

To enable the new live input telemetry dashboard in production:

- Run `scripts/live_input_telemetry_schema.sql` in Supabase SQL Editor.
- Set `SUPABASE_SERVICE_ROLE_KEY` in Vercel.
- Set `LIVE_INPUT_ADMIN_EMAILS` to the comma-separated admin email list that can open `/telemetry/live-input`.
- Input telemetry excludes raw text.

## 运行时模型（当前实现）

- 三语完整日记使用 DeepSeek Pro，其余 AI 能力使用 Flash。可选配置为 `DEEPSEEK_PRO_MODEL` 和 `DEEPSEEK_FLASH_MODEL`。
- `/api/report` 已删除；报告 AI 文本统一由 `/api/diary` 承担。
- 模型配置与发送数据范围见 `docs/AI_USAGE_INVENTORY.md`。

## 安全注意事项

- 永远不要提交 `.env`
- 密钥只放在 Vercel 环境变量
- 前端只保留公开配置（`VITE_*`）
