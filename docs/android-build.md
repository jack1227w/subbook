# Android build (beta)

The first standalone Android APK is built locally with the Android command-line SDK. Expo Go is no
longer needed for this build: the JS bundle is embedded and the app asks for notification
permission as **SubBook** (not Expo Go).

## Toolchain on this Mac

Homebrew could not run on this macOS version, so the tools are installed manually:

| Tool | Path |
|---|---|
| JDK 17 (Amazon Corretto) | `~/.local/share/corretto17/amazon-corretto-17.jdk/Contents/Home` |
| Android SDK | `~/Library/Android/sdk` |
| SDK packages | platform-tools, platforms;android-36, build-tools;36.0.0, ndk;27.1.12297006, cmake;3.22.1 |

Gradle may install newer build-tools/platform packages (for example 37) automatically.

## Build

```bash
export JAVA_HOME="$HOME/.local/share/corretto17/amazon-corretto-17.jdk/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"

cd apps/mobile
pnpm exec expo prebuild --platform android --clean --no-install
cd android
./gradlew assembleRelease
```

Output: `apps/mobile/android/app/build/outputs/apk/release/app-release.apk`.

The current release build is signed with the **debug keystore** because this is an internal beta.
Generate a real keystore and signing config before Google Play or public distribution. The APK is
around 72 MB and contains all architectures; a production AAB should be built with proper signing.

## Cleartext HTTP (beta only)

The Android app talks to a self-hosted API such as `http://192.168.2.15:8787`. Release manifests
block cleartext HTTP by default, so `plugins/withCleartextTraffic.js` sets
`android:usesCleartextTraffic="true"` for this beta. **Remove this plugin or use HTTPS before a
store release.** It is not a security model for public deployments.

## Install

Transfer the APK to the phone (WeChat file transfer, USB, cloud drive) and allow “install unknown
apps”. Or with USB debugging enabled:

```bash
adb devices
adb install -r /Users/jack/Desktop/SubBook-0.1.0-beta.apk
```

The app installs alongside Expo Go under package `app.subbook.mobile`. Data from Expo Go does not
carry over; it starts with an empty local database.

## What to verify on the beta

- Install and open without Metro/Expo Go.
- Notification permission belongs to SubBook; test notification appears.
- Import a receipt and a CSV/JSON file.
- Login/sync against `http://<Mac-LAN-IP>:8787` with `pnpm dev:server:lan` running.
- Kill/relaunch; local SQLite data persists.
