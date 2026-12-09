# syntax=docker/dockerfile:1
FROM node:24-bookworm-slim

WORKDIR /app
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json turbo.json ./
COPY packages/core/package.json packages/core/
COPY packages/importers/package.json packages/importers/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/

RUN corepack pnpm install --frozen-lockfile

COPY packages/core packages/core
COPY apps/server apps/server

RUN corepack pnpm --filter @subbook/core build \
  && corepack pnpm --filter @subbook/server build

ENV NODE_ENV=production \
    SUBBOOK_HOST=0.0.0.0 \
    SUBBOOK_PORT=8787 \
    SUBBOOK_DB=/data/subbook.sqlite3

EXPOSE 8787
VOLUME ["/data"]

CMD ["node", "apps/server/dist/index.js"]
