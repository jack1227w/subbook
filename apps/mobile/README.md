# Mobile app (planned)

The Android/iOS client lands in Week 4 of the roadmap.

Planned stack:

- Expo + React Native + TypeScript
- `expo-sqlite` for local-first storage
- `expo-notifications` for local renewal reminders
- Shared domain logic from `@subbook/core`
- Optional sync against `apps/server`

Until then, the web preview in `apps/web` and the domain core in `packages/core` are the working surface.
