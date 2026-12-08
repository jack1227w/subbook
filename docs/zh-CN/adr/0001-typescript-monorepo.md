# ADR 0001：TypeScript monorepo + Expo + Fastify

- 状态：已接受
- 日期：2026-12-03

## 背景

单人开发者要同时交付 Android、iOS、Web，保留自托管服务端，并做出能用于求职的作品集。
旧原型是 macOS WKWebView + Python 本机服务，无法扩展到移动端。

## 决定

使用 pnpm + Turborepo monorepo：

- Expo React Native 做 Android/iOS
- React + Vite 做 Web
- Fastify + TypeScript 做 API
- `packages/core` 放框架无关的领域逻辑
- 以后用 Tauri 做 Windows/macOS

## 考虑过的替代方案

- **Flutter 全包**：一套 UI 跑多端，但 Web/桌面弱，而且除了 TypeScript API 之外还要多学 Dart。
- **原生 Kotlin + Swift**：平台体验最好，但单人工作量大 2–3 倍，很难保持同步。
- **保留 Python 后端**：对旧原型友好，但两种语言、两套依赖，会拖慢单人全栈项目。

## 后果

- 一门语言、一个包管理器、一套 CI。
- 领域逻辑和测试可以跨端复用。
- 手机和 Web 的 UI 仍然分开，但共享数据模型和业务规则。
- 依赖 Expo 的发布工具链；Android 不需要 Apple 账号就能发。
- TypeScript/React 是作者最陡的学习曲线，但对全栈岗位最通用。
