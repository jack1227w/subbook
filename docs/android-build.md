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

# Local upload key; never commit this file. Keep an offline backup.
source "/Users/jack/Desktop/SubBook-签名密钥/keystore.properties"

./gradlew assembleRelease bundleRelease --no-daemon \
  -Pandroid.injected.signing.store.file="$storeFile" \
  -Pandroid.injected.signing.store.password="$storePassword" \
  -Pandroid.injected.signing.key.alias="$keyAlias" \
  -Pandroid.injected.signing.key.password="$keyPassword"
```

Outputs:

- `app/build/outputs/apk/release/app-release.apk` — installable signed APK (~72 MB, all ABIs).
- `app/build/outputs/bundle/release/app-release.aab` — Play-ready app bundle (~48 MB); cannot be
  installed directly on a phone.

`app.json` sets `android.versionCode: 3` for this signed beta. The key is
`CN=SubBook, OU=Android, O=SubBook` (SHA-256 `dc98620d...c5fa31`), generated with `keytool` and
kept **outside the repository** under `/Users/jack/Desktop/SubBook-签名密钥`. Back up the `.jks` file
and `keystore.properties`; losing them means you cannot update the app with the same signature
(unless Play App Signing lets you reset an upload key).

For an open-source contributor, generate your own key with `keytool` and use the same injected
signing flags; no secrets are committed.

The signed beta (`v0.1.0-beta.4`) uses a different key from the debug-signed `v0.1.0-beta.1`, so
Android requires uninstalling the debug build first. Signed Betas 2, 3 and 4 share the same upload
key and can update in place.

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
adb install -r /Users/jack/Desktop/SubBook-0.1.0-beta.4-signed.apk
```

The app installs alongside Expo Go under package `app.subbook.mobile`. Data from Expo Go does not
carry over; it starts with an empty local database. If you installed the earlier debug-signed beta,
uninstall it first — signatures differ.

## What to verify on the beta

- Install and open without Metro/Expo Go.
- Notification permission belongs to SubBook; test notification appears.
- Import a receipt and a CSV/JSON file.
- Login/sync against `http://<Mac-LAN-IP>:8787` with `pnpm dev:server:lan` running.
- Kill/relaunch; local SQLite data persists.
