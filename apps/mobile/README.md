# @subbook/mobile

Expo app for Android/iOS (Phase D). It shares `@subbook/core` with the web app, stores local data
in SQLite, and supports local renewal reminders plus receipt/CSV/JSON import.

```bash
# from the repository root
pnpm dev:mobile
```

Then scan the Expo QR code with Expo Go on the Redmi/iPad. See
[`docs/zh-CN/mobile.md`](../../docs/zh-CN/mobile.md) for the full run guide and acceptance checklist.

Current scope: subscription CRUD, search, stats, settings, local SQLite, local renewal reminders
and receipt/CSV/JSON import. Account/sync UI is next.
