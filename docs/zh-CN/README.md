# 中文开发文档

英文原版在 [docs](../)。

## 先看这几份

1. [完整开发流程](development-process.md) —— 7 个阶段、每阶段交付和验收门槛、发布清单、全球化准备
2. [导入订阅（v1）](import.md) —— 收据/CSV/JSON 怎么导入、支持什么、隐私边界
3. [账号与同步](sync.md) —— 可选账号、版本冲突、历史恢复、API 和安全
4. [手机 App（阶段 D）](mobile.md) —— Expo Go 怎么跑、通知/导入、红米/iPad 验收清单
5. [Docker 自托管](self-hosting.md) —— 构建、启动、备份、升级、HTTPS 和公网清单
6. [Android 打包（阶段 E）](android-build.md) —— 本机工具链、签名、APK/AAB 构建、Beta 安装
7. [Android Beta 测试说明](beta-testing.md) —— 测试者安装步骤、15 分钟清单、反馈方式
8. [测试与设备矩阵](testing.md) —— 什么必须真机测、红米/iPad 怎么用、验收清单
9. [架构](architecture.md) —— 模块边界、本地优先、同步和安全模型

## 架构决策记录（ADR）

- [0001 TypeScript monorepo + Expo + Fastify](adr/0001-typescript-monorepo.md)
- [0002 本地优先、同步可选、本地通知](adr/0002-local-first.md)
- [0003 先用 Node 内置 SQLite，不急着上 ORM](adr/0003-node-sqlite-first.md)

## 其他中文文档

- [中文 README](../../README.zh-CN.md)
- [贡献指南](../../CONTRIBUTING.md)（英文）
- [安全策略](../../SECURITY.md)（英文）
