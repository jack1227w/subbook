# SubBook

**An open-source, self-hosted subscription tracker for Android, iOS and the web.**

No ads. No data selling. Accounts are optional. Self-host it, or use it offline on your phone.

> [中文 README](README.zh-CN.md) · [中文开发文档](docs/zh-CN/README.md)

> Status: **Week 1 foundation.** The typed domain core, API skeleton and a web preview are in place.
> Android/iOS are next. This is an early public build, not a finished product.

![SubBook web preview](docs/screenshot-web.png)

## Why

Subscription fatigue is real: AI tools, streaming, cloud storage, music, software, memberships.
Most trackers are mobile-only, US-bank-first, or closed source. SubBook aims to be:

- **Local-first** — the app works offline and does not require an account.
- **Self-hostable** — one container, SQLite, your data stays on your server.
- **Cross-platform** — Android and iOS from one TypeScript codebase, web for the demo.
- **Honest** — MIT licensed, no ads, no trackers, no paid tier.

## Current state

| Area | Status |
|---|---|
| Typed domain core (cycles, dates, currencies, totals, CSV, import/export) | ✅ 44 tests |
| Fastify API skeleton with SQLite + health check | ✅ 3 tests |
| React web preview | ✅ |
| Android / iOS app | ⏳ Week 4 |
| Optional accounts + sync | ⏳ Week 2–3 |
| Local renewal notifications | ⏳ Week 4 |
| Self-host Docker image | 🧪 config included, not released yet |

## Quickstart

Requirements: Node.js 24+, pnpm 11+.

```bash
corepack enable
corepack prepare pnpm@11.28.5 --activate
pnpm install
```

Terminal 1 — API:

```bash
pnpm dev:server
# http://127.0.0.1:8787/api/health
```

Terminal 2 — Web preview:

```bash
pnpm dev:web
# http://localhost:5173
```

The web app falls back to sample data if the API is not running.

### Tests

```bash
pnpm typecheck
pnpm test
pnpm build
```

## Repository layout

```
apps/
  server/          Fastify + node:sqlite API
  web/             React + Vite preview
  mobile/          Expo app (coming)
packages/
  core/            Framework-free domain logic, shared by all clients
infra/
  docker-compose.yml
docs/
  architecture.md
  adr/
```

The domain core is intentionally framework-free: it has no React, no Fastify, no SQLite.
That makes it shared by the web app, the mobile app and the server, and easy to test.

## Self-host

```bash
docker compose -f infra/docker-compose.yml up --build
# http://127.0.0.1:8787/api/health
```

The container stores SQLite data in the `subbook-data` volume.
Docker is not required for development; the server can run directly with Node.js.

## Roadmap

- **Week 1** — monorepo, typed core, API skeleton, CI, web preview (this commit)
- **Week 2–3** — accounts (optional), sync, import/export, real dashboard
- **Week 4–5** — Expo mobile app, offline SQLite, local notifications
- **Week 6** — Android APK, web demo, first public release
- **Next** — iOS TestFlight, import from CSV/receipts, desktop via Tauri

No paid tier is planned. If the project becomes useful, donations or a hosted demo may follow.

## Development process

See [docs/development-process.md](docs/development-process.md) for the full phase plan, definition of done,
release checklist and device gates.

## Testing

See [docs/testing.md](docs/testing.md) for the device matrix and the manual checklist.
The import v1 can be verified in a browser; notifications and share sheets require real phones.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md). Good first issues will be published after the first release.
Bug reports and design feedback are welcome.

## Security

See [SECURITY.md](SECURITY.md). Please do not open a public issue for a vulnerability.

## License

[MIT](LICENSE) © 2026 SubBook contributors.
