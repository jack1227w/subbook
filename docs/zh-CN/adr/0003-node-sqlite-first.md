# ADR 0003：先用 Node 内置 SQLite，不急着上 ORM

- 状态：已接受
- 日期：2026-12-03

## 背景

服务端需要持久化账号、文档和历史。项目目标是自托管简单（单容器），且由单人维护。
过早引入原生 SQLite 驱动或 ORM，会增加安装和 Docker 复杂度。

## 决定

用 Node 24 内置的 `node:sqlite` `DatabaseSync`，手写 SQL 和一层小型 repository。
Schema 保持可移植，以后能迁到 PostgreSQL。

## 考虑过的替代方案

- **Drizzle + better-sqlite3**：类型和迁移不错，但在数据模型稳定前多一层原生依赖。
- **Prisma**：开发体验好，但安装和引擎更重；schema 稳定后再考虑。
- **第一天就上 PostgreSQL**：更接近生产，但自托管用户只想要一个文件时，多一个容器和配置。

## 后果

- 存储零运行时依赖；Docker 镜像更小。
- SQL 和迁移显式、容易 review。
- 等账号、同步、托管部署落地、schema 不再每周变化时，再评估 ORM（大概率 Drizzle）和 PostgreSQL。
