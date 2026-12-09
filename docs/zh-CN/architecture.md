# 架构（中文版）

> 英文原版：[../architecture.md](../architecture.md)

SubBook 是一个本地优先的订阅管理工具，同步服务端是可选的，并且可以自托管。

```mermaid
flowchart LR
  subgraph clients[客户端]
    Web[Web / PWA]
    Mobile[Android / iOS<br/>Expo React Native]
  end
  Core[packages/core<br/>框架无关的领域逻辑]
  Server[apps/server<br/>Fastify + SQLite]
  DB[(SQLite)]

  Web --> Core
  Mobile --> Core
  Web -. 可选同步 .-> Server
  Mobile -. 可选同步 .-> Server
  Server --> DB
```

## 原则

1. **本地优先**：不注册、不跑服务端，也能安装、记录、收到提醒。
2. **同步可选**：账号只用于多设备搬数据；自托管是一等选项，不是退路。
3. **一个核心，多个客户端**：日期、周期、币种、统计、CSV 都在 `packages/core`，所有端共用。
4. **不监控用户**：无广告、无第三方追踪、默认无遥测。
5. **小范围**：同步先用版本化快照 + 显式冲突解决；没有真实团队需求之前不上 CRDT。

## 模块

| 包 | 职责 | 运行环境 |
|---|---|---|
| `packages/core` | 类型化领域逻辑，无框架依赖 | Node、浏览器、React Native |
| `packages/importers` | 收据/CSV/JSON 解析与去重 | Node、浏览器 |
| `apps/web` | Web 预览，以后做 PWA | React + Vite |
| `apps/mobile`（计划） | Android/iOS、本地 SQLite、本地通知 | Expo React Native |
| `apps/server` | 可选同步 API、账号、历史 | Fastify、Node 24、SQLite |
| `infra/docker-compose.yml` | 自托管部署 | Docker |

## 数据流

现在（第 1 周）：

- Web 预览从 `packages/core` 取示例数据。
- API 只有 `GET /api/health` 和 `GET /api/version`。

计划（第 2–3 周）：

1. 客户端把文档存在本地（手机用 SQLite）。
2. 本地改动标记为 dirty，并安排同步。
3. 客户端把 `{ data, baseVersion }` 发给 `PUT /api/data`。
4. 服务端版本号 +1，把上一版存进 `history`，返回新版本。
5. 遇到 `409 Conflict`，客户端弹窗：用服务器版本，或覆盖服务器。
6. 历史版本可以恢复成新版本，两边的数据都能找回。

## 安全模型

- 默认自托管；服务端监听 `127.0.0.1`。
- 密码用 memory-hard KDF 哈希；会话令牌只存哈希。
- 同步的是 JSON 文档；永远不同步明文密码。
- 公网部署必须放在 HTTPS 反向代理后面。
- 客户端无遥测，Web 不加载第三方脚本。

## v1 不做

- 银行/信用卡直连
- 扫描邮箱
- 家庭/团队共享
- CRDT 多写同步
- Windows/macOS 桌面
- 付费、付费墙、广告

## 待定问题

- 服务端 SQLite 对自托管够用；等托管版或团队需求再上 PostgreSQL。
- Web 是做成离线 PWA，还是只做演示？手机 App 上线后再定。
- Web 和手机能共享多少 UI，而不牺牲任何一端的体验？
