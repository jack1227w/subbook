> 中文版：[zh-CN/adr/0001-typescript-monorepo.md](../zh-CN/adr/0001-typescript-monorepo.md)

# ADR 0001: TypeScript monorepo with Expo and Fastify

- Status: accepted
- Date: 2026-12-03

## Context

A solo developer wants to ship Android, iOS and web from one codebase, keep a self-hosted
server, and produce a portfolio-quality project. The previous prototype was a macOS
WKWebView app with a Python local server; it cannot be extended to mobile.

## Decision

Use a pnpm + Turborepo monorepo:

- Expo React Native for Android/iOS
- React + Vite for web
- Fastify + TypeScript for the API
- `packages/core` for framework-free domain logic
- Tauri later for Windows/macOS

## Alternatives considered

- **Flutter for everything**: one UI codebase, but weaker web/desktop story and a second
  language (Dart) next to the TypeScript API.
- **Native Kotlin + Swift**: best platform fidelity, but 2–3× the work for a solo project
  and hard to keep in sync.
- **Keep Python backend**: good for the existing prototype, but two languages and two
  dependency ecosystems slow down a solo full-stack project.

## Consequences

- One language, one dependency manager, one CI.
- Shared domain logic and tests across clients.
- Mobile and web UIs remain separate, but share data models and business rules.
- We depend on Expo's release tooling; Android can ship without an Apple account.
- TypeScript/React is the steepest learning curve for the author, but also the most
  transferable to full-stack roles.
