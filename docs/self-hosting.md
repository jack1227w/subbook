# Self-hosting with Docker

SubBook's server is a small Fastify + `node:sqlite` API. The mobile app works offline; an account
and this server are optional. Docker Compose is the supported self-host path.

## Tested configuration

- OrbStack 2.2.5 (macOS arm64)
- Docker Engine 29.8.2 / Compose v5.5.0
- Node 24 image, SQLite in the named `subbook-data` volume
- Build, health check, registration, document upload and restart persistence verified on 2026-12-13

## Start

```bash
docker compose -f infra/docker-compose.yml up --build -d
curl http://127.0.0.1:8787/api/health
```

Expected:

```json
{"ok":true,"service":"subbook-server","version":"0.1.0","storage":"sqlite",...}
```

The image is about 1.1 GB because it includes Node and the pnpm workspace; the running server uses
little memory. The container binds `0.0.0.0:8787`.

## Data and backup

SQLite files live in the named volume `subbook-data`, mounted at `/data` in the container.

```bash
docker volume ls | grep subbook
docker run --rm -v subbook-data:/data -v "$PWD":/backup alpine \
  tar czf /backup/subbook-backup.tgz -C /data .
```

Restore into a fresh volume before starting the container:

```bash
docker run --rm -v subbook-data:/data -v "$PWD":/backup alpine \
  tar xzf /backup/subbook-backup.tgz -C /data
```

`docker compose down` stops the container and keeps the volume. `docker compose down -v` deletes
the data; do not use it unless you mean it.

## Upgrade

```bash
git pull
docker compose -f infra/docker-compose.yml up --build -d
```

The server creates the SQLite schema on startup. Back up first if you are upgrading across versions.

## Mobile connection

- Same Wi-Fi: use `http://<Mac-LAN-IP>:8787` (for example `http://192.168.2.15:8787`).
- The Android beta intentionally allows cleartext HTTP for LAN testing. A public deployment should
  sit behind HTTPS; use a reverse proxy such as Caddy and point the app at `https://...`.
- On iOS, App Transport Security blocks plain HTTP by default; use HTTPS for a real device build.

## Public deployment checklist

- Put Caddy/nginx in front and terminate TLS; do not expose port 8787 directly to the internet.
- Restrict CORS to the real web origin if you host the web app separately (`SUBBOOK_CORS_ORIGIN`).
- Put the API behind a firewall or VPN when possible; there is no admin UI.
- Back up the volume on a schedule and test a restore.
- The API has scrypt password hashing, hashed session tokens and login/register rate limiting, but
  this is an early beta; do not store highly sensitive data yet.

## Development without Docker

```bash
pnpm dev:server      # localhost only
pnpm dev:server:lan  # 0.0.0.0:8787, for phone testing
pnpm dev:web         # web app on Vite
```
