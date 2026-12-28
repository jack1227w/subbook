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

### Added — Phase D (mobile notifications + import)

- Core reminder planner (`buildReminderPlan`) for the next 120 days, 7/3/1/0 days before renewal at
  09:00 local time, capped at 50 notifications; 4 new core tests (48 total).
- `expo-notifications` local scheduling, Android channel, permission flow, settings toggle, scheduled
  count and a 3-second test notification.
- Notification permission UX: alerts name **Expo Go** (the preview host), offer a direct
  “open system notification settings” action, retry `requestPermissionsAsync` when the OS toggle was
  changed outside the app, and keep a **send test notification** action visible even if the main
  switch has not stayed on. Channel setup failures no longer turn a real permission grant into a
  false negative, and scheduling errors are surfaced instead of silently rejecting. Returning to
  the app refreshes permission state.
- Mobile import sheet: paste a receipt or pick CSV/JSON with `expo-document-picker` +
  `expo-file-system`, preview candidates, detect duplicates, bulk import.
- Settings cards for renewal reminders and import; notification/import run entirely on-device.
- Mobile account/sync sheet: server URL derived from the Expo dev host, login/register, manual
  upload, conflict choice and history restore; session stored in local SQLite settings.
- Server CORS now allows `PUT`/`PATCH`/`DELETE`, fixing cross-origin mobile sync; added a preflight
  test (16 server tests).

### Added — Phase C (mobile core)

- Expo SDK 58 / React Native 0.88 app (`apps/mobile`) with subscription CRUD, search, pause/delete,
  monthly/yearly totals, category breakdown, 6-month projection and a settings screen.
- Native SQLite persistence via `expo-sqlite` (a `localStorage` fallback is used only for the web
  preview), safe-area layout and a centered tablet layout.
- Expo Go run guide and Redmi/iPad acceptance checklist.
- Android JS bundle exported successfully with Metro; native APK/AAB builds deferred to Phase E.

### Fixed

- Android keyboard no longer covers the save action: the duplicate bottom save button was removed;
  the top-right **保存** button stays visible while typing.
- Android TextInput vertical alignment: form inputs use `minHeight: 46`, zero vertical padding and
  `textAlignVertical: center`, so tall Chinese glyphs are not clipped. The search field is 36 px.
- Lower fields no longer stay under the keyboard: the form tracks keyboard height, adds that much
  bottom padding to the scroll content, measures the renewal-date/notes wrapper with `onLayout`,
  and scrolls that field's own y position near the top (not a jump to the bottom and not reliant
  on Android's native keyboard-scroll helper). Root config uses `softwareKeyboardLayoutMode:
  "resize"` for native builds.

### Changed

- Mobile add/edit form: exactly three cards — **基本信息 / 计费方式 / 分类与备注** — with 4-column
  currency/category grids, lighter inputs and no automatic keyboard on open. The pause switch is
  part of the third card.
- Renewal date shortcuts: **今天 / 下个月 / 3 个月后 / 明年**; the matching value is highlighted.
- Focused inputs scroll to the **top of their whole section** (card), not just the input, so the
  section header and all its controls stay visible above the keyboard.
- Web UI is now the working local-first app instead of a static preview.
- README/status updated from Week 1 foundation to Phase D.
- Architecture/data-flow docs reflect the implemented sync/mobile path.
- Root uses a hoisted pnpm layout for Metro/React Native compatibility; web/deps aligned to React 19.3.0.

### Verified

- Phase D checked on the Redmi: renewal reminders, receipt/file import, self-hosted login/sync,
  conflict handling and history all pass. Phase E (Android beta) starts next.

### Added — Phase E (Android beta build)

- Local JDK 17 (Corretto) + Android command-line SDK (platform 36/37, build-tools, NDK, CMake).
- Expo prebuild + Gradle `assembleRelease`; standalone APK (~72 MB, debug-signed) with embedded JS.
- Beta-only cleartext HTTP config plugin so the app can sync to `http://<Mac-LAN-IP>:8787`.
- Android build guide (EN/ZH); generated native project stays out of git.
- Beta APK installed and opened successfully on the Redmi (standalone, no Expo Go).
- Docker Compose self-host verified on OrbStack/Docker 29.8.2: image build, health check, account
  registration, document upload, CORS PUT and SQLite persistence across a container restart.
- Named `subbook-data` volume; `.dockerignore` excludes Android/web build output.
- GitHub Pages workflow: Vite base `/subbook/`, SPA fallback, demo mode (`?demo=1`) with sample data,
  local-only banner and reset; sync hidden in demo mode.
- GitHub repo `jack1227w/subbook`, live demo at `https://jack1227w.github.io/subbook/?demo=1`.
- `v0.1.0-beta.1` GitHub Release published (prerelease) with the Android APK and release notes:
  <https://github.com/jack1227w/subbook/releases/tag/v0.1.0-beta.1>.
- Proper upload key (`CN=SubBook`, SHA-256 `dc98620d...c5fa31`) generated with `keytool`; keystore
  kept outside the repo. Signed release APK and Play-ready AAB built via Gradle injected signing,
  versionCode 2.
- `v0.1.0-beta.2` prerelease with signed APK, AAB and SHA-256 checksums; beta testers must uninstall
  the debug-signed beta.1 first.
- Beta tester guide and feedback issue template (EN/ZH).
- `v0.1.0-beta.2` prerelease published with signed APK, AAB and SHA-256 checksums:
  <https://github.com/jack1227w/subbook/releases/tag/v0.1.0-beta.2>.
- Signed APK installed successfully on the Redmi.
- Pinned beta-tester call: <https://github.com/jack1227w/subbook/issues/1>.

### Added — English / 中文 bilingual UI (v0.1.0-beta.3)

- New shared `@subbook/i18n` package with an English catalog, gettext-style source strings,
  `setLocale`/`t`, domain label helpers and English plural templates; 8 unit tests (88 total).
- Auto-detects browser/device language (Chinese → 中文, everything else → English) and remembers the
  user's choice. Web header has an **EN / 中文** switch; mobile has **Settings → Language**; the web
  demo accepts `?lang=en` / `?lang=zh`.
- Localized web and mobile UI, forms, import wizard, sync/conflict panels, validation errors,
  importer warnings, server error messages, local renewal notifications, categories, cycles,
  currency names, dates, renewal badges and compact money.
- Localized demo sample data (names and notes) and an English sample CSV download.
- Verified English and Chinese web/mobile flows; English rendered text has no Chinese except the
  explicit language toggle.
- `v0.1.0-beta.3` signed APK + AAB built with the same upload key (versionCode 3) and published on GitHub Releases:
  <https://github.com/jack1227w/subbook/releases/tag/v0.1.0-beta.3>.
- Live demo redeployed with English and Chinese screenshots (`screenshot-web-demo*.png`).

### Fixed — Android launch crash (v0.1.0-beta.4)

- Beta 3 crashed on Android startup: locale detection read `window.location.search` for the web
  `?lang=` override, but React Native defines `window` without `location`. The query read is now
  guarded by `Platform.OS === 'web'`; native uses the saved setting / device language only.
- `v0.1.0-beta.4` signed APK + AAB (versionCode 4, same upload key) published as a hotfix:
  <https://github.com/jack1227w/subbook/releases/tag/v0.1.0-beta.4>.
- Updating from Beta 3 keeps data; beta 1 still needs a one-time uninstall.

## [0.1.0] — 2026-12-03

### Added

- pnpm + Turborepo monorepo.
- Framework-free TypeScript domain core with 44 tests.
- Fastify + `node:sqlite` API skeleton (`/api/health`, `/api/version`) with 3 tests.
- React + Vite web preview.
- GitHub Actions CI, Dockerfile, Compose config, MIT license, architecture docs and ADRs.
