> 中文版：[zh-CN/adr/0002-local-first.md](../zh-CN/adr/0002-local-first.md)

# ADR 0002: Local-first, optional sync, local notifications

- Status: accepted
- Date: 2026-12-03

## Context

A subscription tracker is used sporadically. Forcing an account and a server before the
first subscription creates friction and makes self-hosting mandatory. Users also expect
renewal reminders even when offline.

## Decision

- The client owns its data. It works without an account.
- An account/server is only needed to sync between devices.
- Renewal reminders use local notifications scheduled on the device; no push service in v1.
- Sync is versioned snapshots with an explicit conflict dialog.
- History lives on the server, so a bad conflict choice is recoverable.

## Consequences

- Zero backend required for a single-device user.
- Easier onboarding and a clear privacy story.
- Mobile notifications require handling permissions, time zones and schedule limits.
- Conflicts are manual (acceptable for a single user with 2–3 devices).
- Push notifications and email digests are deferred.
