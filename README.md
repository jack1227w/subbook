# SubBook

**An open-source, self-hosted subscription tracker for Android, iOS and the web.**

No ads. No data selling. Accounts are optional. Self-host it, or use it offline on your phone.

> [中文 README](README.zh-CN.md) · [中文开发文档](docs/zh-CN/README.md)
>
> [![CI](https://github.com/jack1227w/subbook/actions/workflows/ci.yml/badge.svg)](https://github.com/jack1227w/subbook/actions/workflows/ci.yml)
> [![Release](https://img.shields.io/github/v/release/jack1227w/subbook?include_prereleases&label=beta)](https://github.com/jack1227w/subbook/releases)
>
> **Live demo (English, sample data, local-only):** <https://jack1227w.github.io/subbook/?demo=1> · [中文演示](https://jack1227w.github.io/subbook/?demo=1&lang=zh) · [Source](https://github.com/jack1227w/subbook) · [Android beta](https://github.com/jack1227w/subbook/releases/tag/v0.1.0-beta.3)
>
> ![SubBook web demo](docs/screenshot-web-demo.png)

> Status: **Bilingual public beta (English + 简体中文).** Signed Android APK, Play-ready AAB and
> checksums are on [GitHub Releases](https://github.com/jack1227w/subbook/releases/tag/v0.1.0-beta.3);
> the web demo is on GitHub Pages and Docker self-host is verified. Looking for **5–10 Android
> testers**: see the pinned [tester issue](https://github.com/jack1227w/subbook/issues/1). iOS is deferred.

![SubBook web app](docs/screenshot-app.png)

## Why

Subscription fatigue is real: AI tools, streaming, cloud storage, music, software, memberships.
Most trackers are mobile-only, US-bank-first, or closed source. SubBook aims to be:

- **Local-first** — the app works offline and does not require an account.
- **Self-hostable** — one container, SQLite, your data stays on your server.
- **Cross-platform** — Android and iOS from one TypeScript codebase, web for the demo.
- **Honest** — MIT licensed, no ads, no trackers, no paid tier.
- **Bilingual** — English and 简体中文; follows the browser / device language and can be switched at any time.

## Current state

| Area | Status |
|---|---|
| Typed domain core (cycles, dates, currencies, totals, CSV, import/export) | ✅ 44 tests |
| Import v1: receipt text, CSV, JSON, preview/edit/dedupe | ✅ 16 tests |
| Web app: local CRUD, local storage, import wizard, JSON/CSV export | ✅ Chrome end-to-end verified |
| Accounts + versioned sync, conflict handling, history restore | ✅ 10 sync tests + Chrome E2E |
| Fastify API with SQLite, health check and self-host config | ✅ 16 tests |
| Android / iOS app (Expo): CRUD, stats, SQLite, import, reminders, sync | ✅ Redmi tested via Expo Go |
| Standalone Android beta APK (debug-signed) | ✅ installed and tested on Redmi |
| Signed Android beta APK + AAB (v0.1.0-beta.3) | ✅ signed update over Beta 2; Redmi check pending |
| Bilingual UI (English / 简体中文) + auto-detect + switch | ✅ web + mobile verified; 8 i18n tests |
| Mobile import: pasted receipt, CSV/JSON file, preview/dedupe | ✅ Redmi tested |
| Mobile accounts + self-hosted sync, conflict/history | ✅ Redmi tested |
| Local renewal reminders: 7/3/1/0 days at 09:00 | ✅ Redmi tested |
| Self-host Docker image | ✅ built, health + persistence tested |
| GitHub Pages web demo | ✅ live (sample data, local-only) |
| GitHub Release v0.1.0-beta.3 | ✅ signed APK + AAB + checksums; prerelease |

All automated tests: **88** (48 domain + 16 importers + 16 server + 8 i18n).

## Languages

The web app and mobile app ship in **English** and **简体中文**:

- On first launch they follow the browser / device language (Chinese systems get Chinese; everything
  else gets English).
- Switch at any time: the **EN / 中文** button in the web header, or **Settings → Language** on mobile.
- The choice is remembered. Web demo accepts `?lang=en` or `?lang=zh`; mobile web preview accepts the same.
- Dates, renewal badges (`in 3 days`, `due today`), categories, cycles, currency names, validation
  errors, import warnings, sync errors and local notification text are localized too.
- The demo sample data is localized; user-entered subscriptions are never machine-translated.

Translations use a gettext-style source-string catalog in [`packages/i18n`](packages/i18n).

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

## Mobile app (Phase D)

The Expo app reuses the same domain core and stores data in SQLite. It has subscription CRUD,
search, stats, a centered tablet layout, pasted-receipt/CSV/JSON import and local renewal reminders
(7/3/1/0 days before renewal at 09:00, scheduled on the device), plus optional self-hosted sync
with conflict handling and history. For mobile sync, run the API with `pnpm dev:server:lan` and the
app derives the Mac's LAN address from the Expo dev server.

![SubBook mobile](docs/screenshot-mobile.png)

Run it with Expo Go on the Redmi/iPad:

```bash
pnpm dev:mobile
# scan the QR code with Expo Go
```

Read the [mobile guide](docs/mobile.md) for the device checklist and troubleshooting. The signed
Android beta is built with the [Android build guide](docs/android-build.md); testers should start
with the [beta testing guide](docs/beta-testing.md).

The signed beta uses a new upload key (`CN=SubBook`), so testers who installed the earlier
debug-signed `v0.1.0-beta.1` must uninstall it before installing `v0.1.0-beta.2`.

Want to help test? The pinned [tester call](https://github.com/jack1227w/subbook/issues/1) has the
download link and 15-minute checklist.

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
  mobile/          Expo app (Android beta APK, iOS later)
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
docker compose -f infra/docker-compose.yml up --build -d
curl http://127.0.0.1:8787/api/health
```

The container stores SQLite data in the named `subbook-data` volume. Tested on OrbStack 2.2.5 /
Docker 29.8.2: build, health check, account registration, document upload and data after a restart.
See the [self-hosting guide](docs/self-hosting.md) for backup, upgrade and HTTPS notes.
Docker is not required for development; the server can run directly with Node.js.

## Roadmap

- **Week 1** — monorepo, typed core, API skeleton, CI, web preview (this commit)
- **Week 2–3** — accounts (optional), sync, import/export, real dashboard
- **Week 4–5** — Expo mobile app, offline SQLite, local notifications
- **Week 6** — Android beta APK, Docker self-host, web demo, first public release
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
