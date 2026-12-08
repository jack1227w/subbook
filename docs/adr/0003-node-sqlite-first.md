> 中文版：[zh-CN/adr/0003-node-sqlite-first.md](../zh-CN/adr/0003-node-sqlite-first.md)

# ADR 0003: Start with Node's built-in SQLite, not an ORM

- Status: accepted
- Date: 2026-12-03

## Context

The server needs durable storage for accounts, documents and history. The project targets
easy self-hosting (single container) and a solo maintainer. Adding a native SQLite driver
or an ORM this early increases install and Docker complexity.

## Decision

Use Node 24's built-in `node:sqlite` `DatabaseSync` with hand-written SQL and a small
repository layer. Keep the schema portable so it can move to PostgreSQL later.

## Alternatives considered

- **Drizzle + better-sqlite3**: nice typing and migrations, but a native dependency and an
  extra layer before the data model is stable.
- **Prisma**: excellent DX, heavier install and engine; better once the schema stabilizes.
- **PostgreSQL from day one**: production-like, but two containers and more setup for a
  self-hoster who only wants one file.

## Consequences

- Zero runtime dependencies for storage; Docker image stays small.
- SQL and migrations are explicit and easy to review.
- We will revisit an ORM (likely Drizzle) when accounts, sync and hosted deployments land,
  and when the schema stops changing weekly.
