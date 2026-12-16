# SubBook · 订阅簿

**开源、可自托管的订阅管理 App，目标平台 Android / iOS / Web。**

无广告、不卖数据、账号可选。可以离线用，也可以自己部署服务端。

> [English README](README.md) · [中文开发文档](docs/zh-CN/README.md)

> 状态：**中英文双语公开 Beta**。签名 APK、Play-ready AAB 和校验和已在
> [GitHub Releases](https://github.com/jack1227w/subbook/releases/tag/v0.1.0-beta.3)，Web 演示在
> GitHub Pages，Docker 自托管已验证。正在找 **5–10 个 Android 测试者**：见置顶
> [招募 Issue](https://github.com/jack1227w/subbook/issues/1)。iOS 暂停。

![SubBook Web App](docs/screenshot-app.png)

## 为什么做

AI 工具、流媒体、云存储、音乐、软件会员……订阅越来越碎。
现有工具大多只做手机、只服务美国银行流水，或者闭源。SubBook 想做的是：

- **本地优先**：不登录也能用，离线也能记。
- **可自托管**：一个容器 + SQLite，数据在自己的服务器上。
- **跨平台**：Android/iOS 共用一套 TypeScript 代码，Web 做演示。
- **诚实**：MIT 协议、无广告、无追踪、没有付费墙。
- **双语**：English + 简体中文；跟随浏览器/手机语言，也能随时切换。

## 现在有什么

| 模块 | 状态 |
|---|---|
| 类型化领域核心（周期/日期/币种/统计/CSV/导入导出） | ✅ 44 个测试 |
| 导入第一版：收据文本 / CSV / JSON、预览编辑去重 | ✅ 16 个测试 |
| Web App：本地增删改、本地存储、导入向导、JSON/CSV 导出 | ✅ Chrome 端到端验证 |
| 账号 + 带版本同步、冲突处理、历史恢复 | ✅ 10 个同步测试 + Chrome 端到端 |
| Fastify + SQLite API、健康检查、自托管配置 | ✅ 16 个测试 |
| Android / iOS App（Expo）：增删改、统计、SQLite、导入、提醒、同步 | ✅ 红米已通过 Expo Go 验证 |
| 独立 Android Beta APK（debug 签名） | ✅ 红米已安装验收 |
| 正式签名 Android Beta APK + AAB（v0.1.0-beta.3） | ✅ 可覆盖 Beta 2 升级；待红米验收 |
| 中英文双语界面 + 自动识别 + 手动切换 | ✅ Web + 手机已验证；8 个 i18n 测试 |
| 手机导入：粘贴收据、CSV/JSON 文件、预览去重 | ✅ 红米已验证 |
| 手机账号 + 自托管同步、冲突/历史 | ✅ 红米已验证 |
| 本地续费提醒：提前 7/3/1/0 天，早上 09:00 | ✅ 红米已验证 |
| 自托管 Docker 镜像 | ✅ 已构建，健康检查 + 持久化实测通过 |
| GitHub Pages Web 演示 | ✅ 已上线（示例数据，只存在浏览器） |
| GitHub Release v0.1.0-beta.3 | ✅ 签名 APK + AAB + 校验和；预发布 |

自动化测试合计 **88** 个（48 领域 + 16 导入 + 16 服务端 + 8 i18n）。

## 语言

Web 和手机 App 都支持 **English** 和 **简体中文**：

- 首次启动跟随浏览器/手机语言：中文系统显示中文，其他显示英文。
- 随时切换：Web 右上角 **EN / 中文** 按钮；手机 **设置 → 语言**。
- 选择会记住；Web demo 支持 `?lang=en` / `?lang=zh`。
- 日期、续费状态（`in 3 days`、`today`）、分类、周期、币种、表单校验、导入提示、同步错误、
  本地通知文案都已本地化。
- Demo 示例数据会本地化；用户自己输入的订阅名称/备注不会机翻。

翻译在 [`packages/i18n`](packages/i18n)，采用 gettext 风格的源字符串对照表。

## 导入订阅

可以粘贴收据邮件、上传 CSV/JSON，或者手动新增。解析、预览、去重都在浏览器里完成，
不需要账号，也不需要服务端。

看 [导入说明](docs/zh-CN/import.md)，或者直接用示例文件 [`samples/subscriptions.sample.csv`](samples/subscriptions.sample.csv)。

## 账号与同步（可选）

只有想多设备共用或备份到服务器时才需要账号；不登录可以一直用。
上传带版本号，旧版本上传会返回冲突，不会悄悄覆盖。每次上传都会归档上一版，历史版本可以恢复成新版本。

看 [同步说明](docs/zh-CN/sync.md) —— 包含 API、自托管和安全边界。

## 手机 App（阶段 D）

Expo App 复用同一套领域核心，数据存在本机 SQLite。已有订阅增删改、搜索、统计、平板布局、
粘贴收据/CSV/JSON 导入、本地续费提醒（提前 7/3/1/0 天，早上 09:00，本机调度）、
可选的自托管同步（冲突二选一、历史恢复）。手机同步前先运行 `pnpm dev:server:lan`，
App 会从 Expo 开发服务器推导 Mac 的局域网地址。

![SubBook 手机版](docs/screenshot-mobile.png)

用 Expo Go 在红米/iPad 上跑：

```bash
pnpm dev:mobile
# 用 Expo Go 扫终端里的二维码
```

看 [手机说明](docs/zh-CN/mobile.md) 里的验收清单和排错；独立 Android 包见 [Android 打包说明](docs/zh-CN/android-build.md)；测试者先看 [Android Beta 测试说明](docs/zh-CN/beta-testing.md)。

签名 Beta 换了新密钥（`CN=SubBook`），装过旧 debug 签名 `v0.1.0-beta.1` 的测试者要先卸载，再装 `v0.1.0-beta.2`。

想帮忙测试？置顶的[测试者招募 Issue](https://github.com/jack1227w/subbook/issues/1) 里有下载链接和 15 分钟清单。


## 快速开始

需要 Node.js 24+、pnpm 11+。

```bash
corepack enable
corepack prepare pnpm@11.28.5 --activate
pnpm install
```

Web App：

```bash
pnpm dev:web
# http://localhost:5173
```

可选 API（账号 + 同步）：

```bash
pnpm dev:server
# http://127.0.0.1:8787/api/health
```

数据存在浏览器里。没有 API 时完全本地可用；启动 API 后可以注册账号，点「立即同步」上传。

手机 App（Expo Go）：

```bash
pnpm dev:mobile
# 用二维码在红米/iPad 打开
```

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
  web/             React + Vite 本地优先 App
  mobile/          Expo App（Android Beta APK，iOS 后续）
packages/
  core/            框架无关的领域逻辑，所有端共享
  importers/       收据 / CSV / JSON 解析与去重
infra/
  docker-compose.yml
docs/
  architecture.md
  adr/
```

领域核心不依赖 React/Fastify/SQLite，所以 Web、手机、服务端都能复用，测试也简单。

## 自托管

```bash
docker compose -f infra/docker-compose.yml up --build -d
curl http://127.0.0.1:8787/api/health
```

SQLite 数据存在命名 volume `subbook-data` 里。已在 OrbStack 2.2.5 / Docker 29.8.2 实测：构建、
健康检查、注册、上传文档、重启后数据保留。备份、升级和 HTTPS 见
[自托管说明](docs/zh-CN/self-hosting.md)。开发时不装 Docker 也能直接跑 Node。

## 路线图

- **第 1 周**：monorepo、类型化核心、API 骨架、CI、Web 预览
- **第 2–3 周**：可选账号、同步、导入导出、真正的仪表盘
- **第 4–5 周**：Expo 手机 App、离线 SQLite、本地提醒
- **第 6 周**：Android Beta APK、Docker 自托管、Web demo、第一个公开版本
- **之后**：iOS TestFlight、CSV/收据导入、Tauri 桌面端

暂无付费计划；如果项目有用，以后可能接受捐赠或提供托管 demo。

## 参与

先读 [CONTRIBUTING.md](CONTRIBUTING.md)。第一个版本发布后会整理 good first issue。
欢迎 bug 报告和设计反馈。

## 安全

见 [SECURITY.md](SECURITY.md)。安全问题请不要开公开 issue。

## 协议

[MIT](LICENSE) © 2026 SubBook contributors。
