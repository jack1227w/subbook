# Mobile app (Expo) — Phase D

The Android/iOS app is built with Expo SDK 58 and React Native 0.88. It reuses the same domain
core as the web app and stores data locally in SQLite. No account or server is required.

![SubBook mobile](screenshot-mobile.png)

| Phone | iPad |
|---|---|
| ![Subscriptions](screenshot-mobile.png) | ![iPad layout](screenshot-mobile-ipad.png) |

![Add subscription form](screenshot-mobile-form.png)

## What works

- Subscription list with search
- Monthly/yearly totals and 7-day renewal count
- Add, edit, delete, pause/resume
- Stats tab: category breakdown and 6-month projection
- Settings: local data info, JSON backup via the system share sheet, clear local data
- Local renewal reminders: 7/3/1/0 days before renewal at 09:00, plus a 3-second test notification
- Import: pasted receipt text, CSV/JSON file picker, preview with duplicate detection
- Safe-area layout for notch phones and iPad; content is centered at ≤ 760 px on tablets
- SQLite persistence on native (`expo-sqlite`); a browser `localStorage` fallback is used only for
  the web preview

All of this runs locally; an optional self-hosted sync account is available from Settings.

## Form layout

The add/edit sheet has exactly three cards: basic information, billing, and category/notes (the
pause switch lives in the third card). Currency and category choices use a four-column grid. The
renewal date has 今天 / 下个月 / 3 个月后 / 明年 shortcuts, with the matching value highlighted.
The form does not focus a field automatically, so the whole layout is visible before the keyboard
opens.

## Keyboard behaviour

On Android the form uses `softwareKeyboardLayoutMode: "resize"`. While the keyboard is open, use
the **保存** button in the top-right corner. The duplicate bottom save button was removed because
the keyboard could cover it on the Redmi.

Form inputs use `minHeight: 46`, zero vertical padding and `textAlignVertical: "center"` on
Android. This avoids Android's EditText default padding clipping the top of tall Chinese glyphs.

When the keyboard opens, the form adds bottom padding equal to the keyboard height. Each of the
three cards reports its `onLayout` y position. Focusing any input in a card scrolls to that card's
top, not merely the input, so the entire section stays visible above the keyboard. It does not
rely on Android's native keyboard-scroll helper (which did not work in Expo Go) nor jump to the
form bottom. The top-right **保存** stays fixed.

## Renewal reminders

- Toggle **续费提醒** in Settings. The first time, the app requests system notification permission.
- Reminders are scheduled locally for 7, 3, 1 and 0 days before each active renewal, at 09:00
  device-local time, for the next 120 days (maximum 50 pending notifications).
- Schedule is rebuilt when the app opens and after subscription changes; nothing is sent to a
  server.
- **发送测试通知（3 秒后）** verifies the permission/channel quickly.
- On Android 13+ allow notifications; some OEMs also need “allow background activity” for reliable
  delivery. Expo Go can display local notifications, but a development build is required later for
  production notification behaviour.
- During Expo Go preview, the system permission belongs to **Expo Go**, not SubBook. If the switch
  bounces back or says permission is off, open system settings → Expo Go → Notifications, or use the
  **打开系统通知设置** button in the reminder card.
- **发送测试通知（3 秒后）** is available even when the main switch is off; it re-requests
  permission, so it can distinguish “permission still off” from “scheduling failed”.

## Import

![Import preview](screenshot-mobile-import.png)

- Settings → **打开导入**.
- Paste a receipt email or pick a CSV/JSON file. Parsing and de-duplication happen on the phone.
- Preview rows are selected by default except likely duplicates; the header shows **导入 N**.
- Files must be UTF-8 and under 2 MB. CSV headers are the same as the web importer; JSON accepts a
  SubBook backup or an array of objects.
- Preview does not edit fields inline yet; import first, then edit the subscription in the list.

## Accounts and sync (optional)

![Mobile account and sync](screenshot-mobile-sync.png)

- Run the API on the Mac so the phone can reach it: `pnpm dev:server:lan` (binds `0.0.0.0:8787`).
- The app derives the default server URL from the Expo dev server host (e.g.
  `http://192.168.2.22:8787`) and lets you edit it before login.
- Settings → **登录 / 注册**: after auth, an empty cloud is initialised with local data; if both sides
  have different data you choose which one to keep.
- Sync is manual: edit locally, then Settings → **立即同步**. Conflicts are never auto-merged.
- History lists previous versions; restoring creates a new version.
- The session token is stored in the app's local SQLite settings, not sent anywhere except the
  configured server.

## Run it

Prerequisites: Node 24+, pnpm 11+, Expo Go on the phone/tablet, and the phone on the same Wi-Fi
as the Mac.

```bash
cd /Users/jack/Desktop/项目/subbook
corepack enable
corepack prepare pnpm@11.28.5 --activate
pnpm install
pnpm dev:mobile
```

The terminal prints a QR code.

- **Android (Redmi)**: install **Expo Go** from <https://expo.dev/go> (or the Play Store where
  available), open it, choose “Scan QR code”.
- **iPad**: install **Expo Go** from the App Store, then scan the QR code with the Camera app.

The app opens inside Expo Go. No Xcode or Android SDK is needed for this phase.

If the QR opens but the bundle does not load:

1. Confirm Mac and phone are on the same Wi-Fi (guest networks often block device-to-device).
2. Allow incoming connections for Node in the macOS firewall prompt.
3. Try `pnpm --filter @subbook/mobile exec expo start --lan`.
4. Turn off VPN on the phone while testing.

## Acceptance checklist (Redmi + iPad)

- [ ] App opens in Expo Go
- [ ] Add 10 subscriptions
- [ ] Edit a name/price/date, save, reopen
- [ ] Pause and resume; total changes
- [ ] Delete one; list updates
- [ ] Kill Expo Go completely, reopen: data still there
- [ ] Airplane mode: app still opens, adds, edits, deletes
- [ ] Search by name/category/notes
- [ ] Stats tab shows categories and 6 months
- [ ] Keyboard does not cover the save button; focusing a field shows its whole card
- [ ] Settings → 续费提醒 asks for permission
- [ ] Test notification appears after 3 seconds
- [ ] Add a subscription with a near renewal date, then check the scheduled count / notification
- [ ] Import a pasted receipt; preview shows it; import adds it
- [ ] Import a CSV or JSON file through the system picker
- [ ] Import the same receipt twice: the duplicate is unselected by default
- [ ] Run `pnpm dev:server:lan`, log in/register from Settings
- [ ] Sync local data to an empty cloud (v1), edit, sync again (v2)
- [ ] Create a conflict with another client, check the two-choice dialog
- [ ] Restore a history version and verify it becomes a new version
- [ ] Font size enlarged in system settings: layout does not break
- [ ] iPad: content is centered, not stretched edge-to-edge
- [ ] iPad rotation/multitasking: no crash

## Technical notes

- Expo SDK 58.1.3, React Native 0.88.2, React 19.3.0.
- `expo-sqlite` opens `subbook.db`; one row stores the whole document as JSON.
- `db.ts` is native SQLite; `db.web.ts` is the browser-only preview fallback.
- The root uses a hoisted pnpm node_modules layout (`node.link` config in `.npmrc`) because
  Metro/React Native do not resolve pnpm's symlinked layout reliably.
- The app is wrapped in `SafeAreaProvider`; the tablet layout is capped at 760 px.
- `expo-notifications` schedules local DATE triggers; `buildReminderPlan` lives in
  `packages/core` and is unit-tested (48 core tests total).
- `expo-document-picker` + `expo-file-system/legacy` read CSV/JSON files; the web preview uses a
  browser file picker.
- Mobile sync uses `expo-constants` to derive the LAN server URL, stores the session in SQLite
  settings, and calls the same `/api/*` endpoints as the web app.
- The server CORS policy allows `PUT` so a cross-origin phone/web client can upload documents.
- Android JS bundle: `expo export --platform android` succeeds. Native APK/AAB builds need
  Android SDK/Java and are deferred to Phase E.

## Next

The Android beta: APK/AAB, web demo, self-host Docker and external testers.
