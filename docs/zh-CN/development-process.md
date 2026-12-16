# SubBook · 完整开发流程 v1.0（中文版）

> 英文原版：[../development-process.md](../development-process.md)  
> 负责人：单人全栈开发者（全职，每天 6–8 小时）  
> 目标：面向全球用户的开源、可自托管订阅管理 App；先 Android，再 iOS/iPad，最后桌面端。  
> 当前状态：**阶段 D 实现完成（2026-12-13）** —— Expo App 已有订阅增删改、统计、SQLite、本地续费提醒、收据/CSV/JSON 导入；领域核心 48 个测试、导入 16 个、服务端 16 个；Android JS bundle 和网页预览已验证。还差红米/iPad 的通知和文件选择真机验收。下一步：Android beta。

---

## 1. 产品定义（已确定）

- **用户**：同时订了 8 个以上数字服务的人，尤其是开发者、设计师、创作者和跨境工作者。
- **产品**：本地优先的订阅管理工具，带 Web 演示、Android/iOS App，以及可选的同步服务端（可自托管）。
- **为什么做**：无广告、不卖数据、不登录也能用，数据可以放在用户自己的服务器上。
- **v1 不做什么**：银行直连、邮箱 OAuth、家庭/团队版、CRDT 同步、Windows/macOS 桌面端、付费墙、广告。
- **北极星指标**：用户每月确认、取消或改期的续费笔数。
- **辅助指标**：激活率（10 分钟内录入 5 个订阅并开提醒）、30 天留存、通知权限通过率、导入成功率、无崩溃会话比例、安装量、GitHub stars/贡献者数。

---

## 2. 阶段总览

| 阶段 | 时间 | 交付物 | 验收门槛 |
|---|---|---|---|
| **A. 导入第一版 + 本地 Web** | 第 2 周 | Web 真实增删改、本地存储、CSV/JSON + 粘贴收据导入 | 单元测试 + Chrome/Safari 手动验收；不需要手机 |
| **B. 账号 + 同步** | 第 3 周 | 可选账号、带版本的同步、冲突弹窗、历史版本 | API 集成测试 + 双浏览器冲突测试 |
| **C. 手机核心** | 第 4 周 | Expo App：清单、增删改、统计、本地 SQLite、离线 | Android 模拟器 + 红米真机冒烟测试 |
| **D. 通知 + 手机导入** | 第 5 周 | 本地续费提醒、手机端粘贴/CSV 导入 | 红米 + iPad 通知/权限测试 |
| **E. Android Beta + Web Demo** | 第 6 周 | APK/AAB、GitHub Release、Web demo、Docker 自托管文档 | 3 类 Android、5–10 个测试用户、无崩溃 > 99% |
| **F. iOS/iPad + TestFlight** | 第 7 周 | iPad 布局、TestFlight 构建、iPhone 测试用户 | Apple 账号、TestFlight、通知清单 |
| **G. 公开发布 + v1.1** | 第 8–12 周 | 上线、社区、导入 v2、桌面壳 | 公开发布清单、上线后的 issue 处理 |

**规则**：上一阶段的验收门槛没过，不开始下一阶段。延期正常，跳门不正常。

---

## 3. 每天/每个功能的工作流程

### 3.1 Issue → 分支 → PR → 发布

1. **Issue**：写清用户问题、验收标准、测试计划。标签：`area:core`、`area:mobile`、`area:server`、`area:web`、`area:docs`。
2. **分支**：`feat/import-csv`、`fix/notification-timezone`、`docs/testing`。分支生命周期 1–3 天，不要挂太久。
3. **实现**：先做最小可交付切片；同一个 PR 里补测试。
4. **本地检查**：`pnpm format:check && pnpm typecheck && pnpm test && pnpm build`。
5. **PR**：按清单自审；关联 issue；UI 改动附截图或 GIF。
6. **CI**：GitHub Actions 必须通过（格式、类型、测试、构建）。
7. **合并**：squash 进 `main`，提交信息用 Conventional Commits。
8. **发布**：只从打过 tag 的 `main` 发布；见第 6 节。

### 3.2 每个 PR 的「完成」标准

- [ ] 验收标准满足
- [ ] 增加或更新单元/集成测试
- [ ] `pnpm typecheck` 和 `pnpm test` 通过
- [ ] `packages/core` 里没有随便加 `any`（有必须写原因）
- [ ] UI 改动有截图或短录屏
- [ ] 行为变化更新了文档/changelog
- [ ] 没有提交密钥、本地数据库、个人数据

### 3.3 代码约定

- TypeScript 严格模式；领域代码不用 `any`。
- 纯业务逻辑放 `packages/core`，里面不 import React/Fastify/SQLite。
- 服务端 SQL 集中在一个地方（`apps/server/src/db.ts`），只用参数化查询。
- UI 使用现有设计 token，不硬编码颜色。
- 错误：用户看得到的用界面文案；服务端结构化日志；不要把堆栈丢给用户。
- 提交前缀：`feat:`、`fix:`、`docs:`、`test:`、`chore:`、`refactor:`。

---

## 4. 各阶段详情

### 阶段 A —— 导入第一版 + 本地 Web（第 2 周）✅ 已完成

**目标**：用户打开 Web 就能新增订阅，能从 CSV/JSON 或粘贴的收据文本导入，数据存在本地，不需要服务端。

任务：

1. 新建 `packages/importers`：
   - `ImportCandidate` 类型：名称、价格、币种、周期?、下次续费日?、分类、置信度、来源。
   - 适配器：`json`、`csv`、`receipt-text`（规则解析）。
   - CSV 编码：UTF-8（带/不带 BOM）、GBK/Excel 导出、带逗号的引号字段。
   - 收据解析：Netflix、Spotify、Apple、Google、OpenAI、Adobe、AWS 等常见服务商；提取金额/币种/日期。
   - 去重：标准化商家名 + 金额 + 日期窗口。
   - 每个适配器都有样本和测试。
2. Web：
   - 本地持久化（先用 IndexedDB/localStorage，手机端以后用 SQLite）。
   - 真实增删改：新增、编辑、删除、暂停、撤销。
   - 导入向导：粘贴文本/上传文件 → 预览 → 编辑 → 导入。
   - 统计使用 `packages/core`。
3. 导出 JSON/CSV；导入导出往返测试。
4. 浏览器手动验收：Chrome + Safari，320/768/1280 宽度。

**验收**：所有 importers 测试通过；预览显示置信度；重复行有标记；core 测试不回归。**不需要手机。**

---

### 阶段 B —— 账号 + 同步（第 3 周）✅ 已完成

**目标**：可选账号与多设备同步；不登录仍然可用。

任务：

1. 服务端表：users、sessions、documents、history、meta（`db.ts` 里已有草稿）。
2. API：
   - `POST /api/register`、`POST /api/login`、`POST /api/logout`
   - `GET /api/me`
   - `GET /api/data`、`PUT /api/data`（带 `baseVersion`）
   - `GET /api/history`、`POST /api/history/restore`
   - 密码哈希（scrypt/Argon2）、令牌哈希、限流、CORS。
3. 版本化快照同步；`409` 冲突；历史归档；测试。
4. Web：登录/注册、同步状态、冲突弹窗、历史列表。
5. 安全：没有明文密码；会话过期；HTTPS 文档；`.env` 密钥。

**验收**：API 集成测试通过；两个浏览器配置同时改同一账号能触发冲突并正确解决；历史恢复可用。

---

### 阶段 C —— 手机核心（第 4 周）🧪 已实现，待真机验收

**目标**：真正的 Android/iOS App，离线可用，功能与 Web 核心一致。

任务：

1. `apps/mobile`：Expo + React Native + TypeScript。
2. 导航：订阅清单、统计、设置。
3. 本地 SQLite（`expo-sqlite`），沿用同一份数据模型。
4. 复用 `packages/core` 的周期、统计、币种、CSV。
5. 增删改、暂停、深色模式、安全区、字体缩放。
6. 可选登录/同步；离线队列。
7. 用 EAS 打 development build；Android APK 装到红米。

**验收**：红米真机冒烟：加 10 个订阅、杀进程/重启、离线模式、导入 CSV、字体放大 1.3、深色模式。iPad 模拟器检查布局。

---

### 阶段 D —— 通知 + 手机导入 + 同步（第 5 周）✅ 已完成

**目标**：让用户回流的理由——续费提醒。

任务：

1. `expo-notifications` 本地定时：续费前 7/3/1/0 天。
2. Android 13+ 通知权限；Android 12+ 精确闹钟权限；iOS 通知权限。
3. 时区/夏令时处理；时区变化后重排。
4. 点通知打开对应订阅。
5. 手机端粘贴/CSV 导入；iPad 分享菜单；从微信/邮件选文件。
6. 通知设置页：每个订阅可开/关提醒。

**验收**：红米 + iPad 真机：
- 权限允许/拒绝/撤销
- 锁屏
- App 被杀
- 手机重启
- 省电模式
- 改时区
- 00:00 和 23:59 的提醒

---

### 阶段 E —— Android Beta + Web Demo（第 6 周）🧪 签名 Beta 已发布，外部测试用户待做

**目标**：陌生人不用问你，也能装上或在线试用。

任务：

1. Android 发布构建：GitHub 放 APK，Google Play 内测放 AAB。
2. GitHub Release + changelog。
3. Web demo 部署（Vercel/Cloudflare Pages），带示例数据。
4. 实测 Docker Compose 自托管（需要在你 Mac 装 Docker/OrbStack）。
5. README 截图/GIF、自托管指南、隐私政策、服务条款。
6. 找 5–10 个外部测试用户，收崩溃和反馈。
7. 可选：准备 F-Droid 提交材料。

**验收**：3 类 Android（红米 + Firebase Test Lab/模拟器补 Pixel/三星），无崩溃 > 99%，没有阻断性 bug，安装说明能照做。

---

### 阶段 F —— iOS/iPad + TestFlight（第 7 周）

**目标**：iOS 测试版可用；iPad 布局验证。

任务：

1. 第 6–7 周购买 Apple Developer Program（$99/年）。
2. EAS 打 iOS 包；TestFlight 内测/外测。
3. iPad 布局：分屏、键盘、安全区、分享菜单。
4. iPhone 布局：模拟器 + TestFlight 测试用户（**iPad 不是 iPhone**）。
5. 如果以后要上架，准备 App Store 元数据和隐私标签。
6. iPad + 至少一个 iPhone 测试用户跑通知清单。

**验收**：TestFlight 能装；iPad 和 iPhone 测试用户通过通知清单；没有 iPad 专属布局崩坏。

---

### 阶段 G —— 公开发布 + v1.1 🧪 双语已上线（v0.1.0-beta.3），发布/测试用户待做（第 8–12 周）

**目标**：公开曝光，稳定 v1。

任务：

1. 公开发布：GitHub、Show HN、Reddit（`r/selfhosted`、`r/androidapps`、`r/opensource`）、Product Hunt、F-Droid、少数派/V2EX、Hacker News。
2. 文档站、3 分钟 demo 视频、架构博客、「为什么开源」文章。
3. 社区：Discussions、issue 标签、good first issue、每月发版。
4. v1.1：导入 v2（收据转发/可选 IMAP）、Apple/Google 购买记录导出、银行 CSV 适配器。
5. 桌面端 Tauri（可选，复用 Web）。
6. 上线后看指标，决定下一步。

**验收**：公开发布清单完成；5–10 个外部贡献者/issue；没有 P0 bug 挂着。

---

## 5. 测试策略与设备矩阵

| 层级 | 范围 | 工具 | 频率 |
|---|---|---|---|
| 单元 | core、importers、校验 | Vitest | 每个 PR |
| 集成 | API + SQLite、登录、同步冲突 | Vitest + `app.inject` | 每个 PR |
| Web E2E | 导入向导、增删改、同步 | Playwright（阶段 B 加） | 发布前 |
| 手机 E2E | 增删改、通知设置 | Maestro（阶段 C 加） | Beta 前 |
| 手动真机 | 权限、通知、文件选择、分享菜单 | 清单 | 每个阶段门槛 |
| 安全 | 依赖审计、密钥、认证 | `pnpm audit`、人工审查 | 公开发布前 |

### 你现在的设备

- **Android：红米** —— 适合测：
  - HyperOS 后台清理/省电
  - 通知权限与精确闹钟
  - 从微信/下载目录选文件
  - 中文文件名/CSV 编码
  - 它是国内 OEM；全球用户更多是三星/Pixel，所以第 6 周用 Firebase Test Lab 或模拟器补冒烟测试。
- **iOS：iPad** —— 适合测：
  - iPadOS 布局、分屏、键盘
  - 分享菜单、通知、权限
  - 它**不是 iPhone**：刘海/灵动岛、小屏安全区要用 iPhone 模拟器，后期用 TestFlight 测试用户覆盖。
- **以后建议补（不是现在）**：
  - Pixel/三星：云真机补全球 Android 冒烟
  - 二手 iPhone SE/旧 iPhone：上架前做通知 QA
  - Apple Developer Program：TestFlight 前买

### 适配原则

不要逐机型适配。用响应式布局、安全区、标准组件、可缩放字号；只修能复现的 OEM/系统 bug。

全球发布目标：
- Android：最低支持 API + 最新版，Pixel/三星/红米三类，360dp/430dp 宽度。
- iOS：iPad + iPhone 模拟器 + TestFlight 测试用户，最低 iOS + 最新。
- Web：Chrome + Safari，320/768/1280 宽度。

完整清单：[testing.md](testing.md)。

---

## 6. 发布工程

### 版本

- alpha 阶段用 `0.x.y`；第一个公开稳定版 `1.0.0`。
- Git tag：`v0.1.0`；每个版本更新 changelog。
- API 和 App 都遵循语义化版本。

### 构建产物

| 目标 | 产物 | 渠道 |
|---|---|---|
| 服务端 | Docker 镜像 + 源码 | GitHub Container Registry / 自托管 |
| Web | 静态构建 | Vercel/Cloudflare Pages + GitHub Pages demo |
| Android | APK/AAB | GitHub Releases、Google Play 内测、F-Droid（以后） |
| iOS | TestFlight 构建 | TestFlight、App Store（以后） |
| 桌面 | dmg/exe（以后） | GitHub Releases |

### 发布清单

- [ ] 测试/类型/构建/格式全过
- [ ] 版本号和 changelog 更新
- [ ] 迁移/备份测试（服务端数据库）
- [ ] Android/iOS 签名正确
- [ ] 商店元数据、截图、隐私标签
- [ ] 自托管升级说明
- [ ] Release notes + 公告
- [ ] 回滚方案：上一版 Docker tag / APK / TestFlight 构建
- [ ] 打 tag 并发布

### 环境

| 环境 | 用途 | 数据 |
|---|---|---|
| 本地 | 开发 | `data/` 下的 SQLite（已 gitignore） |
| CI | 测试/构建 | 临时 |
| Demo | 公开 Web 预览 | 示例数据，无账号 |
| 自托管 | 用户 | 用户自己的 SQLite volume |
| 托管（以后） | 可选付费/社区托管 | 只有需要时才上 PostgreSQL |

密钥：环境变量，绝不提交；`.env.example` 留空值。

---

## 7. 全球化准备

- **语言**：英文优先的 UI 和文档；中文翻译；第一天就用 i18n key。
- **日期/数字**：按 locale 格式化，存储用 ISO；12/24 小时制设置。
- **币种**：先 8 种；手填汇率 + 可选联网更新；标注汇率来源。
- **时区/夏令时**：日期存 `YYYY-MM-DD`，通知按设备时区调度；测夏令时边界。
- **隐私/合规**：隐私政策、服务条款、数据导出/删除；默认无追踪，符合 GDPR/CCPA 精神；有账号就必须提供删号；自托管运营者是数据控制者。
- **商店要求**：Google Play Data Safety、Apple 隐私标签、删号入口、支持链接、内容分级（理财工具，不是投资建议）。
- **分发**：Google Play（$25 一次性）全球；GitHub APK；F-Droid；App Store（$99/年）；Web demo。
- **支持**：公开 GitHub issues + Discussions；不需要邮箱；安全问题走私密渠道。

---

## 8. 安全与运维

- 密码用 memory-hard KDF 哈希；令牌只存哈希；限流。
- 服务端默认只监听 `127.0.0.1`；公网部署走 HTTPS 反向代理。
- SQL 参数化；JSON 请求体限制；测试账号间数据隔离。
- 备份：SQLite `.backup`，文档写清恢复步骤；Docker volume 说明。
- 日志：结构化，不打印密钥/PII；健康检查；可选的自托管指标。
- 依赖更新：Dependabot/Renovate；发布前审计。
- 事故响应：私密安全报告、修复 + release notes，不静默修复。

---

## 9. 开源与曝光

- MIT 协议；README（英文 + 中文）、截图/GIF、demo 链接、快速开始、架构、路线图。
- CONTRIBUTING、SECURITY、CODE_OF_CONDUCT、issue/PR 模板、Changelog。
- good first issue、`help wanted`、Discussions、每月发版。
- 发布顺序：GitHub → Show HN → Reddit → Product Hunt → F-Droid → 少数派/V2EX → Hacker News。
- 内容：3 分钟 demo、「为什么本地优先」、「同步/冲突怎么设计」、「Caddy 后面自托管」。
- 看安装、留存、通知权限通过率、导入成功率、无崩溃、stars/贡献者；不要只盯 stars。

---

## 10. 下一步（第 2 周）

开始阶段 A：

1. 新建 `packages/importers`，做 CSV/JSON/收据文本适配器 + 样本/测试。
2. Web 加本地持久化和真实增删改。
3. 导入向导：粘贴/上传 → 预览 → 编辑 → 去重 → 导入。
4. Web 不依赖 API 也能用。
5. 验收：`pnpm typecheck && pnpm test && pnpm build`，Chrome/Safari 手动通过。

阶段 A **不需要手机**。第一次真机门槛是阶段 C（红米）和阶段 D（红米 + iPad）。
