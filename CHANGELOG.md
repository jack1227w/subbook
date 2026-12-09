# Changelog

All notable changes to SubBook are documented here.

## [Unreleased]

### Added

- **Import v1** (`@subbook/importers`): receipt text, CSV and JSON parsers with preview-friendly
  candidates, warnings, confidence scores and de-duplication against existing subscriptions.
- **Local web app**: real add/edit/delete/pause, search and sort, browser-local persistence,
  category breakdown and 6-month projection.
- **Import wizard**: paste or upload → preview/edit → de-duplicate → bulk import.
- **JSON and CSV export**, plus a reset-local-data action.
- 16 importer tests covering CSV encodings, Chinese/English headers, receipt parsing, round-trips
  with SubBook exports and de-duplication.
- Sample receipt/CSV files, import guide (EN/ZH) and app screenshots.

### Added — Phase B (accounts + sync)

- Optional accounts: register, login, logout, `GET /api/me`.
- Versioned document sync with `baseVersion`; stale uploads return `409` with the server document.
- Conflict dialog in the web app: keep local or use cloud, never automatic merge.
- Server history (last 50 versions) and restore-as-new-version.
- scrypt password hashing, hashed 30-day session tokens, per-user data isolation, in-memory auth
  rate limiting, `no-store` API responses and a 2 MB body limit.
- 10 sync/auth API tests + 2 credential/security tests; Chrome end-to-end test for register, upload, pending state, conflict and
  history restore.
- Account/sync guide (EN/ZH) and sync screenshot.

### Changed

- Web UI is now the working local-first app instead of a static preview.
- README/status updated from Week 1 foundation to Phase B.
- Architecture/data-flow docs reflect the implemented sync path.

## [0.1.0] — 2026-12-03

### Added

- pnpm + Turborepo monorepo.
- Framework-free TypeScript domain core with 44 tests.
- Fastify + `node:sqlite` API skeleton (`/api/health`, `/api/version`) with 3 tests.
- React + Vite web preview.
- GitHub Actions CI, Dockerfile, Compose config, MIT license, architecture docs and ADRs.
