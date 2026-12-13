# Android 打包（Beta）

第一个独立 Android APK 已经在本机用 Android 命令行 SDK 打出来。这个包**不再依赖 Expo Go**：
JS 已打进 APK，通知权限属于 **SubBook**，不是 Expo Go。

## 这台 Mac 的工具链

Homebrew 识别不了当前 macOS 版本，所以是手动装的：

| 工具 | 路径 |
|---|---|
| JDK 17（Amazon Corretto） | `~/.local/share/corretto17/amazon-corretto-17.jdk/Contents/Home` |
| Android SDK | `~/Library/Android/sdk` |
| SDK 包 | platform-tools、platforms;android-36、build-tools;36.0.0、ndk;27.1.12297006、cmake;3.22.1 |

Gradle 可能会自动补装更新的 build-tools/platform（例如 37）。

## 打包

```bash
export JAVA_HOME="$HOME/.local/share/corretto17/amazon-corretto-17.jdk/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH"

cd apps/mobile
pnpm exec expo prebuild --platform android --clean --no-install
cd android
./gradlew assembleRelease
```

产物：`apps/mobile/android/app/build/outputs/apk/release/app-release.apk`。

当前 release 用 **debug keystore** 签名，只是内部 Beta。上 Google Play 或公开发布前，要生成
正式 keystore 和 signing config。APK 约 72MB，包含所有架构；正式版应该用正确签名的 AAB。

## HTTP 明文（仅 Beta）

App 要连自托管的 `http://192.168.2.15:8787`。Android release 默认禁止 HTTP，所以
`plugins/withCleartextTraffic.js` 打开了 `android:usesCleartextTraffic="true"`。
**上架前删掉这个插件或改用 HTTPS**，不要把它当成公网安全方案。

## 安装

把 APK 传到手机（微信文件传输助手、USB、网盘），允许「安装未知来源应用」。或者打开 USB 调试：

```bash
adb devices
adb install -r /Users/jack/Desktop/SubBook-0.1.0-beta.apk
```

包名 `app.subbook.mobile`，可以和 Expo Go 共存。Expo Go 里的数据不会带过来，Beta 是本机空库。

## Beta 要验

- 不依赖 Metro/Expo Go，能独立打开
- 通知权限属于 SubBook，测试通知能出现
- 收据导入、CSV/JSON 文件导入
- 运行 `pnpm dev:server:lan` 后，登录/同步 `http://<电脑局域网IP>:8787`
- 杀掉重开，SQLite 数据还在
