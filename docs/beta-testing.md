# Android beta testing guide

Thanks for helping test SubBook. This is an early beta: it stores data locally, has optional
self-hosted sync, and does **not** use Google Play yet. The APK is installed directly from GitHub
Releases.

## Install

1. Download the latest beta APK from
   [GitHub Releases](https://github.com/jack1227w/subbook/releases).
2. If you previously installed **`v0.1.0-beta.1`** (debug-signed), uninstall it first. The signed
   beta uses a different key; Android will refuse to update over the old build. Export your data
   first if needed.
3. Allow “install unknown apps” for the browser/file manager you use.
4. Open SubBook. It starts with an empty local database.

Requirements: Android 8.0+ (API 24+), arm64 recommended; the APK includes all ABIs.

## 15-minute checklist

- [ ] Add a subscription, edit it, pause it, delete it.
- [ ] Switch tabs: subscriptions, stats, settings.
- [ ] Switch language (Settings → Language); check dates, renewal badges and validation messages.
- [ ] Search and sort; change the base currency.
- [ ] Settings → Renewal reminders: allow notifications for **SubBook**, send a test notification.
- [ ] Import a pasted receipt, and import a CSV or JSON file. Check duplicate detection.
- [ ] Close and reopen the app: data should still be there.
- [ ] Airplane mode: the app still opens and edits locally.
- [ ] Optional sync: run the API (`pnpm dev:server:lan` or Docker) on the same Wi-Fi, log in with
      `http://<your-LAN-IP>:8787`, upload, edit, sync again, open History, restore a version.
- [ ] Optional conflict: log in on a second browser/device, change data on both sides, sync and see
      the two-choice conflict dialog.

## What to report

Open a GitHub issue with the **Beta feedback** template:

- Device model and Android version (for example Redmi Note 12 / Android 14).
- Build: `0.1.0` (beta 2, signed) or the release tag you installed.
- Exact steps, what you expected, and what happened.
- Screenshots or screen recording if the problem is visual.
- Crash? Include the time and what you were doing; if you can, capture `adb logcat` around the crash.

Please do **not** send passwords, session tokens, real receipt emails with personal data, or real
payment details. Use fake test data where possible.

## Feedback questions

Short answers are fine:

1. Could you install and open it without help? What was confusing?
2. Did notifications work? Did the reminder timing make sense?
3. Did import and sync work? Which step broke?
4. What is the one thing you would use weekly? What is missing?
5. Would you keep using it? Why or why not?

## Known limitations

- Android only; iOS is not available yet.
- No Google Play listing; updates are manual APK installs.
- The beta APK allows HTTP for local self-hosting. A public server needs HTTPS.
- Sync is manual; conflicts are not auto-merged.
- No password reset / email verification yet.
- No account deletion UI yet; local data can be cleared in Settings and the self-hosted database is
  controlled by whoever runs the server.

## Share message

If you want to invite someone, you can send:

> I built SubBook, a local-first subscription tracker for Android + web. It is open source and can
> self-host sync. I am looking for 5–10 Android testers to try the beta APK for 15 minutes and send
> feedback: https://github.com/jack1227w/subbook/releases
>
> Demo (no install): https://jack1227w.github.io/subbook/?demo=1
