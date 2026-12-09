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

### Changed

- Web UI is now the working local-first app instead of a static preview.
- README/status updated from Week 1 foundation to Phase A.

## [0.1.0] — 2026-12-03

### Added

- pnpm + Turborepo monorepo.
- Framework-free TypeScript domain core with 44 tests.
- Fastify + `node:sqlite` API skeleton (`/api/health`, `/api/version`) with 3 tests.
- React + Vite web preview.
- GitHub Actions CI, Dockerfile, Compose config, MIT license, architecture docs and ADRs.
