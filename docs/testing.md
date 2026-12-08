> 中文版：[testing](zh-CN/testing.md)

# Testing and device matrix

Real devices are required for anything the operating system owns: notifications, permissions,
file pickers, share sheets, battery behaviour and OEM quirks. Emulators cover layout and API
levels, not those.

## Test levels

| Level | Tool | When |
|---|---|---|
| Unit — domain core, importers | Vitest | Every PR |
| Integration — API + SQLite | Vitest + `app.inject` | Every PR |
| Web E2E | Playwright (planned) | Before web release |
| Mobile E2E | Maestro (planned) | Before mobile beta |
| Manual device checklist | This document | Before every alpha/beta |

## Device matrix for v1

Do not try to support every model. Cover the OS versions, screen sizes and OEM behaviours that
actually differ.

### Android (public target)

| Device class | Why |
|---|---|
| Google Pixel / stock Android | Reference behaviour, latest API |
| Samsung Galaxy (One UI) | Large global share, different notification settings |
| Xiaomi / Redmi (HyperOS) | Aggressive battery optimisation; important for China |
| One low-end device (3–4 GB RAM, 360dp width) | Performance and layout floor |

At minimum: **one stock Android + one Samsung/Xiaomi**. Add the third when the beta starts.

### iOS

| Device class | Why |
|---|---|
| iPhone SE / small screen | Layout floor and safe areas |
| Current iPhone (notch/Dynamic Island) | Safe areas, current iOS |
| Minimum supported iOS version | API compatibility |

TestFlight and App Store need the paid Apple Developer Program. Without it:

- Use the iOS simulator for layout and logic.
- Use Expo Go on a personal iPhone for JS-only features.
- A custom development build with native modules needs signing; plan the Apple account before
  the share extension / notification QA on iOS.

### Web

- Chrome and Safari, 320 px, 768 px and 1280 px widths.
- Mobile Safari for the import/paste flow.

## Must-test cases

### Data and lifecycle

- Add, edit, delete, undo, import, export; relaunch keeps data.
- App update keeps local data.
- Offline/airplane mode; pending sync survives restart.
- Two devices edit the same subscription → conflict dialog.

### Notifications (real device only)

- Permission granted / denied / revoked.
- Android 12+ exact alarm permission; Android 13+ notification permission.
- Battery saver and OEM "kill background apps" settings.
- Screen locked, app killed, phone rebooted.
- Timezone change and DST boundary.
- Reminder at 00:00 and 23:59.
- Tap notification opens the right subscription.

### Import

- CSV: UTF-8 with/without BOM, GBK/Excel exports, CRLF, quoted commas, Chinese filenames.
- Large file (thousands of rows) and duplicate rows.
- Paste a receipt text with amount/currency/date on different lines.
- Share a receipt from Mail/WeChat/Gmail to the app (after share extension).
- Preview → edit → import; dedupe behaves.

### UX

- Font scale 1.0 / 1.3 / 2.0 and dark mode.
- Safe areas on notch/Dynamic Island; small screen 360 dp.
- Keyboard does not cover the save button.
- Android back button and gesture navigation.
- File picker from WeChat/email/Downloads.

## Gates

| Gate | Requirement |
|---|---|
| Import v1 merge | Unit tests + Chrome/Safari manual pass. No phone needed. |
| Mobile internal alpha | 2 Android devices + 1 iPhone; 20-case checklist. |
| Public Android beta | 3 OEM classes, 5–10 external testers, crash-free sessions > 99%. |
| iOS TestFlight | Apple account + 1–2 physical iPhones + notification checklist. |

## If you do not own an Android device

- Buy a cheap used Pixel or Redmi (≈¥500–1500) for notification and file-picker testing.
- Use Firebase Test Lab or BrowserStack for layout/API smoke tests, but not as the only test:
  local notifications and OEM battery behaviour need a real phone.
