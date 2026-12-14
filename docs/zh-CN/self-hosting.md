# Docker 自托管

SubBook 服务端是一个很小的 Fastify + `node:sqlite` API。手机 App 可以完全离线使用；账号和
这个服务端都是可选的。Docker Compose 是官方支持的自托管方式。

## 已验证环境

- OrbStack 2.2.5（macOS arm64）
- Docker Engine 29.8.2 / Compose v5.5.0
- Node 24 镜像，SQLite 存在命名 volume `subbook-data`
- 2026-12-13 实测：构建、健康检查、注册、上传文档、重启后数据保留

## 启动

```bash
docker compose -f infra/docker-compose.yml up --build -d
curl http://127.0.0.1:8787/api/health
```

预期：

```json
{"ok":true,"service":"subbook-server","version":"0.1.0","storage":"sqlite",...}
```

镜像约 1.1GB（包含 Node 和 pnpm workspace），运行时占用很小。容器监听 `0.0.0.0:8787`。

## 数据与备份

SQLite 文件在命名 volume `subbook-data` 里，挂载到容器的 `/data`。

```bash
docker volume ls | grep subbook
docker run --rm -v subbook-data:/data -v "$PWD":/backup alpine \
  tar czf /backup/subbook-backup.tgz -C /data .
```

恢复到一个新的 volume，再启动容器：

```bash
docker run --rm -v subbook-data:/data -v "$PWD":/backup alpine \
  tar xzf /backup/subbook-backup.tgz -C /data
```

`docker compose down` 会停止容器但保留 volume；`docker compose down -v` 会删数据，别误用。

## 升级

```bash
git pull
docker compose -f infra/docker-compose.yml up --build -d
```

服务端启动时自动建表。跨版本升级前先备份。

## 手机连接

- 同一 Wi-Fi：用 `http://<电脑局域网IP>:8787`（例如 `http://192.168.2.15:8787`）。
- Android Beta 为了局域网测试故意允许 HTTP 明文；公网部署必须放在 HTTPS 后面，例如 Caddy，
  App 里填 `https://...`。
- iOS 的 ATS 默认禁止明文 HTTP；真机版请用 HTTPS。

## 公网部署清单

- 用 Caddy/nginx 终止 TLS，不要把 8787 直接暴露到公网。
- 如果 Web 单独部署，把 CORS 限制到真实域名（`SUBBOOK_CORS_ORIGIN`）。
- 尽量放在防火墙/VPN 后面；目前没有管理后台。
- 定期备份 volume，并实际演练一次恢复。
- API 已有 scrypt 密码哈希、哈希 session token、登录/注册限流，但仍是早期 Beta，
  不要存高敏感数据。

## 不装 Docker 的开发方式

```bash
pnpm dev:server      # 只监听 localhost
pnpm dev:server:lan  # 0.0.0.0:8787，手机测试用
pnpm dev:web         # Vite Web App
```
