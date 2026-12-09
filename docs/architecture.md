> 中文版：[architecture](zh-CN/architecture.md)

# Architecture

SubBook is a local-first subscription tracker with an optional self-hosted sync server.

```mermaid
flowchart LR
  subgraph clients[Clients]
    Web[Web / PWA]
    Mobile[Android / iOS<br/>Expo React Native]
  end
  Core[packages/core<br/>framework-free domain logic]
  Server[apps/server<br/>Fastify + SQLite]
  DB[(SQLite)]

  Web --> Core
  Mobile --> Core
  Web -. optional sync .-> Server
  Mobile -. optional sync .-> Server
  Server --> DB
```

## Principles

1. **Local-first.** A user can install the app, add subscriptions and receive reminders without creating an account or running a server.
2. **Optional sync.** An account only exists to move data between devices. Self-hosting is a first-class option, not a fallback.
3. **One core, many clients.** Date math, renewal cycles, currency conversion, totals and CSV import/export live in `packages/core` and are shared by every client.
4. **No surveillance.** No ads, no third-party trackers, no telemetry by default.
5. **Small surface area.** Sync uses versioned snapshots and explicit conflict resolution; no CRDT until there is a real team use case.

## Components

| Package | Responsibility | Runtime |
|---|---|---|
| `packages/core` | Typed domain logic, no framework dependencies | Node, browser, React Native |
| `packages/importers` | Receipt/CSV/JSON parsing and de-duplication | Node, browser |
| `apps/web` | Web preview and future PWA | React + Vite |
| `apps/mobile` (planned) | Android/iOS app, local SQLite, local notifications | Expo React Native |
| `apps/server` | Optional sync API, accounts, history | Fastify, Node 24, SQLite |
| `infra/docker-compose.yml` | Self-hosted deployment | Docker |

## Data flow

Today (Week 1):

- The web preview imports sample data from `packages/core`.
- The API exposes only `GET /api/health` and `GET /api/version`.

Planned (Week 2–3):

1. The client stores the document in local storage (SQLite on mobile).
2. A local change marks the document dirty and schedules a sync.
3. The client sends `{ data, baseVersion }` to `PUT /api/data`.
4. The server increments the version, archives the previous version in `history`, and returns the new version.
5. On `409 Conflict`, the client shows a diff-like dialog: use server version or overwrite it.
6. History can be restored into a new version, so both sides remain recoverable.

## Security model

- Self-hosted by default; the server binds to `127.0.0.1`.
- Passwords hashed with a memory-hard KDF; session tokens stored hashed.
- Sync payloads are JSON documents; no plaintext passwords ever synced.
- Public deployments must use HTTPS behind a reverse proxy.
- No telemetry in the client, no third-party scripts in the web app.

## Non-goals for v1

- Bank or card integrations
- Email inbox scanning
- Family/team sharing
- CRDT multi-writer sync
- Windows/macOS desktop builds
- Payments, paid tiers or ads

## Open questions

- SQLite on the server is enough for self-host; move to PostgreSQL when a hosted version or teams need it.
- Should the web app be a PWA with offline support, or a thin demo? Decide after the mobile app ships.
- How much of the UI can be shared between web and mobile without hurting either experience?
