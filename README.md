# SubBook

**An open-source, self-hosted subscription tracker for Android, iOS and the web.**

No ads. No data selling. Accounts are optional. Self-host it, or use it offline on your phone.

> [中文 README](README.zh-CN.md) · [中文开发文档](docs/zh-CN/README.md)

> Status: **Phase C — mobile core.** The Expo app now has subscription CRUD, stats, local SQLite
> and a tablet layout. Real-device smoke testing on the Redmi/iPad is the remaining gate. Early public build.

![SubBook web app](docs/screenshot-app.png)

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
| Import v1: receipt text, CSV, JSON, preview/edit/dedupe | ✅ 16 tests |
| Web app: local CRUD, local storage, import wizard, JSON/CSV export | ✅ Chrome end-to-end verified |
| Accounts + versioned sync, conflict handling, history restore | ✅ 10 sync tests + Chrome E2E |
| Fastify API with SQLite, health check and self-host config | ✅ 15 tests |
| Android / iOS app (Expo): CRUD, stats, SQLite, offline | 🧪 built; Redmi/iPad smoke test pending |
| Local renewal notifications | ⏳ Phase D, Week 5 |
| Self-host Docker image | 🧪 config included, not tested yet |

All automated tests: **75** (44 domain + 16 importers + 15 server).

## Import subscriptions

Paste a receipt email, upload a CSV/JSON file, or add subscriptions manually. Everything is parsed
in the browser, previewed and de-duplicated before it is saved. No account or server is required.

Read the [import guide](docs/import.md) and try [`samples/subscriptions.sample.csv`](samples/subscriptions.sample.csv).

## Accounts and sync (optional)

Create an account only if you want the same data on multiple devices or a server backup. The app
still works entirely offline without one. Uploads are versioned; a stale upload returns a conflict
instead of silently overwriting. Every upload archives the previous version, and history can be
restored as a new version.

Read the [sync guide](docs/sync.md) — includes the API, self-hosting and security notes.

## Mobile app (Phase C)

The Expo app reuses the same domain core and stores data in SQLite. It has subscription CRUD,
search, stats, a settings tab, and a centered tablet layout. Import, sync UI and notifications
land in Phase D.

![SubBook mobile](docs/screenshot-mobile.png)

Run it with Expo Go on the Redmi/iPad:

```bash
pnpm dev:mobile
# scan the QR code with Expo Go
```

Read the [mobile guide](docs/mobile.md) for the device checklist and troubleshooting.

## Quickstart

Requirements: Node.js 24+, pnpm 11+.

```bash
corepack enable
corepack prepare pnpm@11.28.5 --activate
pnpm install
```

Web app:

```bash
pnpm dev:web
# http://localhost:5173
```

Optional API for accounts + sync:

```bash
pnpm dev:server
# http://127.0.0.1:8787/api/health
```

The web app stores data in the browser. Without the API it is fully local; with the API you can
register an account and press **立即同步**.

Mobile app (Expo Go):

```bash
pnpm dev:mobile
# QR code opens the app on the Redmi/iPad
```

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
  web/             React + Vite local-first app
  mobile/          Expo app (coming)
packages/
  core/            Framework-free domain logic, shared by all clients
  importers/       Receipt / CSV / JSON parsers and de-duplication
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
