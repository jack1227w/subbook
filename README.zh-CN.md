# SubBook · 订阅簿

**开源、可自托管的订阅管理 App，目标平台 Android / iOS / Web。**

无广告、不卖数据、账号可选。可以离线用，也可以自己部署服务端。

> [English README](README.md) · [中文开发文档](docs/zh-CN/README.md)

> 状态：**第 1 周地基**。领域逻辑、API 骨架和 Web 预览已经跑通，Android/iOS 在下一步。
> 这是早期公开版本，不是完成品。

![SubBook Web 预览](docs/screenshot-web.png)

## 为什么做

AI 工具、流媒体、云存储、音乐、软件会员……订阅越来越碎。
现有工具大多只做手机、只服务美国银行流水，或者闭源。SubBook 想做的是：

- **本地优先**：不登录也能用，离线也能记。
- **可自托管**：一个容器 + SQLite，数据在自己的服务器上。
- **跨平台**：Android/iOS 共用一套 TypeScript 代码，Web 做演示。
- **诚实**：MIT 协议、无广告、无追踪、没有付费墙。

## 现在有什么

| 模块 | 状态 |
|---|---|
| 类型化领域核心（周期/日期/币种/统计/CSV/导入导出） | ✅ 44 个测试 |
| Fastify + SQLite API 骨架、健康检查 | ✅ 3 个测试 |
| React Web 预览 | ✅ |
| Android / iOS App | ⏳ 第 4 周 |
| 可选账号与同步 | ⏳ 第 2–3 周 |
| 本地续费提醒 | ⏳ 第 4 周 |
| 自托管 Docker 镜像 | 🧪 配置已写，尚未发布 |

## 快速开始

需要 Node.js 24+、pnpm 11+。

```bash
corepack enable
corepack prepare pnpm@11.28.5 --activate
pnpm install
```

终端 1：API

```bash
pnpm dev:server
# http://127.0.0.1:8787/api/health
```

终端 2：Web 预览

```bash
pnpm dev:web
# http://localhost:5173
```

API 没启动时，Web 会用示例数据展示界面。

### 测试

```bash
pnpm typecheck
pnpm test
pnpm build
```

## 目录

```
apps/
  server/          Fastify + node:sqlite API
  web/             React + Vite 预览
  mobile/          Expo App（即将加入）
packages/
  core/            框架无关的领域逻辑，所有端共享
infra/
  docker-compose.yml
docs/
  architecture.md
  adr/
```

领域核心不依赖 React/Fastify/SQLite，所以 Web、手机、服务端都能复用，测试也简单。

## 自托管

```bash
docker compose -f infra/docker-compose.yml up --build
# http://127.0.0.1:8787/api/health
```

SQLite 数据存在 `subbook-data` volume 里。开发时不装 Docker 也能直接跑 Node。

## 路线图

- **第 1 周**：monorepo、类型化核心、API 骨架、CI、Web 预览
- **第 2–3 周**：可选账号、同步、导入导出、真正的仪表盘
- **第 4–5 周**：Expo 手机 App、离线 SQLite、本地提醒
- **第 6 周**：Android APK、Web demo、第一个公开版本
- **之后**：iOS TestFlight、CSV/收据导入、Tauri 桌面端

暂无付费计划；如果项目有用，以后可能接受捐赠或提供托管 demo。

## 参与

先读 [CONTRIBUTING.md](CONTRIBUTING.md)。第一个版本发布后会整理 good first issue。
欢迎 bug 报告和设计反馈。

## 安全

见 [SECURITY.md](SECURITY.md)。安全问题请不要开公开 issue。

## 协议

[MIT](LICENSE) © 2026 SubBook contributors。
