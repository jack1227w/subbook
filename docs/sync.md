# Accounts and sync (optional)

SubBook is local-first. The account and sync server are optional: you can use the app forever
without creating an account. An account only exists to move the same data between devices or to
keep a backup on a server you control.

![Account, sync and history](screenshot-sync.png)

## How it works

1. The browser keeps the working copy in `localStorage`.
2. Click the status chip in the top-right (`仅本机` when logged out) to register or log in.
3. After login:
   - Cloud empty + local data → the local data is uploaded as version 1.
   - Cloud has data + local empty → the cloud data is downloaded.
   - Both have different data → a conflict dialog asks which side to keep.
   - Both have identical data → just connect.
4. Edit locally. The chip changes to `待同步`. Press **立即同步** to upload.
5. Every successful upload creates a new version. The previous version goes to **历史版本**.

There is intentionally **no automatic merge**. A wrong automatic merge is worse than asking.

## Versions and conflicts

- Each document has a server version number: `v1`, `v2`, ...
- The client sends `baseVersion` with every upload.
- If the server has moved on, it returns `409` plus the current server document.
![Sync conflict](screenshot-conflict.png)

- The web app shows both sides (version, subscription count) and lets you choose:
  - **Keep this device** — overwrite the cloud with the local data.
  - **Use cloud** — replace the local data with the cloud data.
- The overwritten version is archived first, so you can restore it from history.

## History

- Every upload archives the previous document, up to 50 versions per account.
- History rows show version, update time and size.
- Restoring an old version creates a **new version** (it does not rewind the counter), so both
  the restored data and the current data remain recoverable.

## API

All endpoints except health/version require `Authorization: Bearer <token>`.

| Method | Path | Purpose |
|---|---|---|
| POST | `/api/register` | Create account, returns token |
| POST | `/api/login` | Log in, returns token |
| POST | `/api/logout` | Invalidate the current token |
| GET | `/api/me` | Current user |
| GET | `/api/data` | Current document + version |
| PUT | `/api/data` | Upload `{ baseVersion, data, device }` |
| GET | `/api/history` | Version metadata |
| POST | `/api/history/restore` | Restore `{ version }` as a new version |

## Self-hosting

Native (no Docker required):

```bash
pnpm dev:server
# http://127.0.0.1:8787/api/health
```

Docker Compose: see `infra/docker-compose.yml`. Docker has not been tested on this machine yet.

Environment variables:

| Variable | Default | Meaning |
|---|---|---|
| `SUBBOOK_HOST` | `127.0.0.1` | Bind address; use `0.0.0.0` inside Docker |
| `SUBBOOK_PORT` | `8787` | API port |
| `SUBBOOK_DB` | `data/subbook.sqlite3` | SQLite file |
| `SUBBOOK_CORS_ORIGIN` | all | Allowed web origin (single string) |

For a public deployment, put it behind HTTPS (Caddy/nginx) and set `SUBBOOK_CORS_ORIGIN` to your
web origin. Never expose a plain-HTTP server to the internet.

## Security

- Passwords are hashed with `scrypt` (random salt, 64-byte key). The plaintext password is never
  stored or synced.
- Session tokens are random 256-bit values; the server stores only their SHA-256 hash.
- Tokens expire after 30 days.
- Auth endpoints have a small in-memory rate limit.
- Documents are isolated per user and validated with the same core normalizer as the client.
- The browser stores the session token in `localStorage`; there are no third-party scripts, but a
  future Content Security Policy and token hardening is planned.

## Not supported yet

- Automatic background sync (the current flow is manual "sync now")
- Automatic merge / CRDT
- Password reset, email verification
- Account deletion from the UI
- End-to-end encryption (the server can read the JSON document)
- Multiple users sharing one subscription list (family/team)
- Hosted public service

The Docker image and hosted demo come after the mobile app.
