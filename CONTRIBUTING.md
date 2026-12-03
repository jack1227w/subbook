# Contributing

Thanks for taking a look. SubBook is an early-stage open-source project; small, focused contributions are the most useful right now.

## Setup

```bash
corepack enable
corepack prepare pnpm@11.28.5 --activate
pnpm install
pnpm typecheck
pnpm test
```

## Before opening a PR

- Keep changes focused; one concern per PR.
- Add or update tests for behavior changes.
- Run `pnpm typecheck`, `pnpm test` and `pnpm build`.
- Do not commit secrets, tokens, personal data or local databases.
- Follow the existing TypeScript style and the design language in `apps/web/src/styles.css`.

## Commit style

Short imperative subject, e.g.:

```
feat(core): keep anchor day across month-end renewals
fix(server): return 409 for stale sync versions
docs: explain self-hosting behind Caddy
```

## Reporting issues

Use the issue templates. For security issues, read [SECURITY.md](SECURITY.md) instead of opening a public issue.

## Code of conduct

Be kind and assume good intent. Harassment and personal attacks are not welcome.
