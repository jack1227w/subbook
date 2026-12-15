> 中文版：[development-process](zh-CN/development-process.md)

# SubBook · Complete Development Process v1.0

> Owner: solo full-stack developer (full-time, 6–8 h/day)  
> Goal: open-source, self-hosted subscription tracker for a global audience, shipping Android first, then iOS/iPad, then desktop.  
> Current state: **Phase E in progress (2026-12-13)** — Phase D verified on the Redmi; local JDK 17 + Android SDK installed; standalone release APK installed successfully on the Redmi; Docker Compose built, health check passed, sync upload and restart persistence verified; GitHub Pages demo deployed; signed upload key created outside the repo; signed APK + AAB built; `v0.1.0-beta.2` prerelease published with signed APK, AAB and checksums; tester guide and feedback template are in. Signed APK installed on the Redmi; pinned tester call opened. Next: external testers and feedback triage (iOS deferred). 48 core tests, 16 importer tests, 16 server tests.

---

## 1. Product definition (fixed)

- **Who**: people with 8+ digital subscriptions, especially developers, designers, creators and cross-border workers.
- **What**: local-first subscription tracker with a web demo, Android/iOS apps and an optional self-hosted sync server.
- **Why**: no ads, no data selling, no account required to start, data can stay on the user's own server.
- **Non-goals for v1**: bank integrations, email OAuth, family/team plans, CRDT sync, Windows/macOS desktop, paid tiers, ads.
- **North star**: the number of renewals users confirm, cancel or reschedule per month.
- **Supporting metrics**: activation (5 subscriptions + reminders on within 10 minutes), 30-day retention, notification permission rate, import success rate, crash-free sessions, installs, GitHub stars/contributors.

---

## 2. Phase overview

| Phase | Time | Outcome | Gate to pass |
|---|---|---|---|
| **A. Import v1 + local web app** | Week 2 | Web app with real CRUD, local storage, CSV/JSON + pasted-receipt import | Unit tests + Chrome/Safari manual test; no phone needed |
| **B. Accounts + sync** | Week 3 | Optional accounts, versioned sync, conflict dialog, history | API integration tests + two-browser conflict test |
| **C. Mobile core** | Week 4 | Expo app: list, add/edit, stats, local SQLite, offline | Android emulator + Redmi real device smoke test |
| **D. Notifications + mobile import** | Week 5 | Local renewal reminders, paste/CSV import on phone | Redmi + iPad notification/permission test |
| **E. Android beta + web demo** | Week 6 | APK/AAB, GitHub release, web demo, Docker self-host docs | 3 Android classes, 5–10 testers, crash-free > 99% |
| **F. iOS/iPad + TestFlight** | Week 7 | iPad layout, TestFlight build, iPhone testers | Apple account, TestFlight, notification checklist |
| **G. Public launch + v1.1** | Weeks 8–12 | Launch, community, import v2, desktop shell | Public release checklist, post-launch triage |

**Rule:** do not start the next phase until the previous gate passes. Slipping a gate is normal; skipping it is not.

---

## 3. Working process (every feature)

### 3.1 Issue → branch → PR → release

1. **Issue**: describe the user problem, acceptance criteria, test plan. Label `area:core`, `area:mobile`, `area:server`, `area:web`, `area:docs`.
2. **Branch**: `feat/import-csv`, `fix/notification-timezone`, `docs/testing`. Keep branches short-lived (1–3 days).
3. **Implement**: smallest vertical slice; add tests in the same PR.
4. **Local checks**: `pnpm format:check && pnpm typecheck && pnpm test && pnpm build`.
5. **PR**: self-review against the checklist; link the issue; include screenshots/GIF for UI.
6. **CI**: GitHub Actions must pass (format, typecheck, test, build).
7. **Merge**: squash into `main` with a Conventional Commit subject.
8. **Deploy/release**: only from a tagged `main`; see §7.

### 3.2 Definition of done (every PR)

- [ ] Acceptance criteria met
- [ ] Unit/integration tests added or updated
- [ ] `pnpm typecheck` and `pnpm test` pass
- [ ] No `any` added to `packages/core` without a comment
- [ ] UI change has a screenshot or short recording
- [ ] Docs/changelog updated when behavior changes
- [ ] No secrets, local databases or personal data committed

### 3.3 Code conventions

- TypeScript strict mode; no `any` in domain code.
- Pure business logic in `packages/core`; no React/Fastify/SQLite imports there.
- Server SQL in one place (`apps/server/src/db.ts`), parameterized only.
- UI uses design tokens from the web preview; no hardcoded colors.
- Errors: user-facing messages in the UI, structured logs on the server, no stack traces to users.
- Commits: `feat:`, `fix:`, `docs:`, `test:`, `chore:`, `refactor:`.

---

## 4. Phase details

### Phase A — Import v1 + local web app (Week 2) ✅ complete

**Goal:** a user can open the web app, add subscriptions, import them from CSV/JSON or pasted receipt text, and keep data locally without a server.

Tasks:

1. Add `packages/importers`:
   - `ImportCandidate` type: name, price, currency, cycle?, nextDate?, category, confidence, source.
   - Adapters: `json`, `csv`, `receipt-text` (rule-based).
   - CSV encoding: UTF-8 with/without BOM, GBK/Excel exports, quoted commas.
   - Receipt parsing: provider patterns (Netflix, Spotify, Apple, Google, OpenAI, Adobe, AWS, etc.), amount/currency/date extraction.
   - Dedupe: normalized merchant + amount + date window.
   - Fixtures + tests for every adapter.
2. Web app:
   - Local persistence (IndexedDB/localStorage for now, SQLite on mobile later).
   - Real CRUD: add, edit, delete, pause, undo.
   - Import wizard: paste text / upload file → preview → edit → import.
   - Stats from `packages/core`.
3. Export JSON/CSV; import/export round-trip test.
4. Browser manual test: Chrome + Safari, 320/768/1280 widths.

**Gate:** all importers tested; preview shows confidence; duplicate rows are flagged; no regression in core tests. No phone required.

---

### Phase B — Accounts + sync (Week 3) ✅ complete

**Goal:** optional accounts and multi-device sync; the app still works without an account.

Tasks:

1. Server tables: users, sessions, documents, history, meta (already sketched in `db.ts`).
2. API:
   - `POST /api/register`, `POST /api/login`, `POST /api/logout`
   - `GET /api/me`
   - `GET /api/data`, `PUT /api/data` with `baseVersion`
   - `GET /api/history`, `POST /api/history/restore`
   - Password hashing (scrypt/Argon2), hashed tokens, rate limit, CORS.
3. Versioned snapshot sync; `409` conflict; history archiving; tests.
4. Web: login/register, sync status, conflict dialog, history list.
5. Security: no plaintext passwords; sessions expire; HTTPS docs; `.env` secrets.

**Gate:** API integration tests; two browser profiles editing the same account produce a conflict and both resolve correctly; history restore works.

---

### Phase C — Mobile core (Week 4) 🧪 implemented — device smoke pending

**Goal:** a real Android/iOS app with the same core features, offline.

Tasks:

1. `apps/mobile`: Expo + React Native + TypeScript.
2. Navigation: subscriptions, stats, settings.
3. Local SQLite (`expo-sqlite`) with the same document model.
4. Reuse `packages/core` for cycles, totals, currency, CSV.
5. Add/edit/delete/pause; dark mode; safe areas; font scaling.
6. Optional login/sync; offline queue.
7. Build a development build with EAS; install Android APK on the Redmi.

**Gate:** Redmi real-device smoke test: add 10 subscriptions, kill/relaunch, offline mode, import a CSV, font scale 1.3, dark mode. iPad simulator layout check.

---

### Phase D — Notifications + mobile import + sync (Week 5) ✅ complete

**Goal:** the reason users come back — renewal reminders.

Tasks:

1. `expo-notifications` local scheduling: 7/3/1/0 days before renewal.
2. Android 13+ notification permission; Android 12+ exact alarm permission; iOS permission.
3. Timezone/DST handling; reschedule after timezone change.
4. Open the right subscription from a notification.
5. Mobile paste/CSV import; iPad share sheet; file picker from WeChat/Mail.
6. Notification settings screen: enable/disable per subscription.

**Gate:** Redmi + iPad real-device tests:
- permission granted/denied/revoked
- screen locked
- app killed
- phone rebooted
- battery saver
- timezone change
- 00:00 and 23:59 reminders

---

### Phase E — Android beta + web demo (Week 6) 🧪 signed beta shipped — external testers pending

**Goal:** a stranger can install or try it without you.

Tasks:

1. Android release build: APK for GitHub, AAB for Google Play internal testing.
2. GitHub Release + changelog.
3. Web demo deployed (Vercel/Cloudflare Pages) with sample data.
4. Docker Compose self-host tested (install Docker/OrbStack on your Mac).
5. README screenshots/GIF, self-host guide, privacy policy, terms.
6. 5–10 external testers; collect crashes/feedback.
7. Optional: F-Droid submission preparation.

**Gate:** 3 Android classes (Redmi + Pixel/Samsung via Firebase Test Lab/emulator), crash-free > 99%, no blocker bugs, install instructions verified.

---

### Phase F — iOS/iPad + TestFlight (Week 7)

**Goal:** iOS build available to testers; iPad layout verified.

Tasks:

1. Buy Apple Developer Program ($99/year) around Week 6–7.
2. EAS iOS build; TestFlight internal/external testers.
3. iPad layout: split view, keyboard, safe areas, share sheet.
4. iPhone layout via simulator + TestFlight testers (your iPad is not an iPhone).
5. App Store metadata/privacy labels if going to review later.
6. Notification QA on iPad and at least one iPhone tester.

**Gate:** TestFlight build installs; iPad and iPhone testers pass the notification checklist; no iPad-only layout breakage.

---

### Phase G — Public launch + v1.1 (Weeks 8–12)

**Goal:** public visibility and a stable v1.

Tasks:

1. Public launch: GitHub, Show HN, Reddit (`r/selfhosted`, `r/androidapps`, `r/opensource`), Product Hunt, F-Droid, 少数派/V2EX, Hacker News.
2. Docs site, demo video (3 minutes), architecture blog, "why open source" post.
3. Community: Discussions, issue labels, good first issues, monthly release.
4. v1.1: import v2 (receipt forwarding / optional IMAP), Apple/Google purchase exports, bank CSV adapters.
5. Desktop via Tauri (optional, reuse web).
6. Post-launch metrics review; decide next bets.

**Gate:** public release checklist; 5–10 external contributors/issues; no P0 bugs open.

---

## 5. Testing strategy and device matrix

| Level | Scope | Tool | Frequency |
|---|---|---|---|
| Unit | core, importers, validation | Vitest | Every PR |
| Integration | API + SQLite, auth, sync conflict | Vitest + `app.inject` | Every PR |
| Web E2E | import wizard, CRUD, sync | Playwright (add in Phase B) | Before release |
| Mobile E2E | add/edit, notifications settings | Maestro (add in Phase C) | Before beta |
| Manual device | permissions, notifications, file picker, share sheet | Checklist | Each phase gate |
| Security | dependency audit, secrets, auth | `pnpm audit`, review | Before public release |

### Your current devices

- **Android: Redmi** — good for real-device testing of:
  - HyperOS battery optimisation / background killing
  - notification permission and exact alarm
  - file picker from WeChat/Downloads
  - Chinese filenames/CSV encodings
  - This is a China OEM; for a global audience, also smoke-test Pixel/Samsung via emulator or Firebase Test Lab.
- **iOS: iPad** — good for:
  - iPadOS layout, split view, keyboard
  - share sheet, notifications, permissions
  - It is **not an iPhone**: phone safe areas, Dynamic Island and small-screen layout need an iPhone simulator and later TestFlight testers.
- **Recommended additions (not now):**
  - Pixel/Samsung via cloud device farm for global smoke tests.
  - A used iPhone SE/older iPhone before App Store submission for notification QA.
  - Apple Developer Program before TestFlight.

### Device coverage rule

Do not adapt per model. Use responsive layout, safe areas, standard components and accessible font scaling. Fix only reproducible OEM/OS bugs found in testing.

For global launch, target:
- Android: minimum supported API + latest, Pixel/Samsung/Redmi classes, 360dp and 430dp widths.
- iOS: iPad + iPhone simulator + TestFlight testers, minimum iOS + latest.
- Web: Chrome + Safari, 320/768/1280 widths.

Full checklist: [testing.md](testing.md).

---

## 6. Release engineering

### Versioning

- `0.x.y` during alpha; `1.0.0` first public stable.
- Git tag: `v0.1.0`; changelog entry per release.
- Semantic versioning for API and app.

### Build artifacts

| Target | Artifact | Channel |
|---|---|---|
| Server | Docker image + source | GitHub Container Registry / self-host |
| Web | static build | Vercel/Cloudflare Pages + GitHub Pages demo |
| Android | APK/AAB | GitHub Releases, Google Play internal, F-Droid (later) |
| iOS | TestFlight build | TestFlight, App Store (later) |
| Desktop | dmg/exe (later) | GitHub Releases |

### Release checklist

- [ ] All tests/typecheck/build/format pass
- [ ] Version + changelog updated
- [ ] Migration/backup tested (server DB)
- [ ] Android/iOS build signed correctly
- [ ] Store metadata, screenshots, privacy labels
- [ ] Self-host upgrade notes written
- [ ] Release notes + announcement
- [ ] Rollback plan: previous Docker tag / APK / TestFlight build
- [ ] Tag and publish

### Environments

| Environment | Purpose | Data |
|---|---|---|
| Local | development | SQLite in `data/` (gitignored) |
| CI | tests/builds | ephemeral |
| Demo | public web preview | seeded sample data, no accounts |
| Self-host | users | their SQLite volume |
| Hosted (future) | optional paid/community hosting | PostgreSQL (only if needed) |

Secrets: environment variables, never committed; `.env.example` with empty values.

---

## 7. Global readiness

- **Language**: English-first UI and docs; Chinese translation; `i18n` keys from day one.
- **Dates/numbers**: locale-aware formatting, ISO storage, 12/24-hour settings.
- **Currencies**: 8 currencies initially; manual rates + optional online update; attribution to the rate provider.
- **Time zones/DST**: store local dates (YYYY-MM-DD) and schedule notifications in the device time zone; test DST boundaries.
- **Privacy/legal**: privacy policy, terms, data export/delete; GDPR/CCPA-friendly (no tracking by default); account deletion if accounts exist; self-host operators are data controllers.
- **Store requirements**: Google Play Data Safety, Apple privacy nutrition labels, account deletion, support URL, content rating (finance utility, not advice).
- **Distribution**: Google Play ($25 one-time) global; GitHub APK; F-Droid; App Store ($99/year); web demo.
- **Support**: public GitHub issues + Discussions; no email required; security policy for private reports.

---

## 8. Security and operations

- Password hashing with a memory-hard KDF; tokens stored hashed; rate limiting.
- Server binds `127.0.0.1` by default; public deployment via HTTPS reverse proxy.
- SQL parameterized; JSON body limits; per-user data isolation tests.
- Backups: SQLite `.backup`, documented restore procedure; Docker volume notes.
- Logs: structured, no secrets/PII; health endpoint; optional self-host metrics.
- Dependency updates: Dependabot/Renovate; audit before releases.
- Incident response: private security reports, patch + release notes, no silent fixes.

---

## 9. Open source and visibility

- MIT license; README (EN + ZH), screenshots/GIF, demo link, quickstart, architecture, roadmap.
- CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, issue/PR templates, Changelog.
- Good first issues, `help wanted`, Discussions, monthly release cadence.
- Launch sequence: GitHub → Show HN → Reddit → Product Hunt → F-Droid → 少数派/V2EX → Hacker News.
- Content: 3-minute demo, "why local-first", "how sync/conflict works", "self-hosting behind Caddy".
- Measure installs, retention, notification permission rate, import success, crash-free, stars/contributors. Do not optimize stars alone.

---

## 10. Immediate next action (Week 2)

Start Phase A:

1. Create `packages/importers` with CSV/JSON/receipt-text adapters + fixtures/tests.
2. Add local persistence + real CRUD to `apps/web`.
3. Build the import wizard: paste/upload → preview → edit → dedupe → import.
4. Keep the web app usable without the API.
5. Gate: `pnpm typecheck && pnpm test && pnpm build`, Chrome/Safari manual pass.

No phone testing is required for Phase A. The first real-device gate is Phase C (Redmi) and Phase D (Redmi + iPad).
