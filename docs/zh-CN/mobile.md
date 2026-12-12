# 手机 App（Expo）—— 阶段 C

Android/iOS 用 Expo SDK 58 + React Native 0.88。领域逻辑和 Web 共用，数据存在本机 SQLite，
不需要账号，也不需要服务端。

![SubBook 手机版](../screenshot-mobile.png)

| 手机 | iPad |
|---|---|
| ![订阅列表](../screenshot-mobile.png) | ![iPad 布局](../screenshot-mobile-ipad.png) |

![新增订阅表单](../screenshot-mobile-form.png)

## 现在能做什么

- 订阅列表、搜索
- 每月/每年支出、7 天内续费数量
- 新增、编辑、删除、暂停/恢复
- 统计页：分类占比、未来 6 个月
- 设置页：本机数据、通过系统分享导出 JSON、清空数据
- 刘海屏/iPad 安全区；平板上内容最大 760px 居中
- 原生用 `expo-sqlite` 存 SQLite；浏览器预览才用 `localStorage`

这一阶段还没有：手机导入、账号/同步界面、本地通知。这些在阶段 D。

## 表单布局

新增/编辑表单正好三张卡片：「基本信息 / 计费方式 / 分类与备注」，暂停开关放在第三张卡片里。
币种和分类用 4 列网格；下次续费日有「今天 / 下个月 / 3 个月后 / 明年」快捷选项，当前选中的会高亮。
打开表单时不会自动弹键盘，先看到完整布局。

## 键盘行为

Android 表单用 `softwareKeyboardLayoutMode: "resize"`。键盘弹出时，点右上角的 **保存**。
底部重复的保存按钮已经删掉，因为红米上会被键盘挡住。

输入框在 Android 上设了 `minHeight: 46`、上下 padding 0、`textAlignVertical: "center"`，
避免 EditText 默认内边距把中文字形顶部裁掉。搜索框也固定了 36px 高度。

键盘弹出时，表单会加与键盘等高的底部留白；三张卡片各自用 `onLayout` 记录 y 坐标，
点某张卡片里的输入框时，会滚到**整张卡片的顶部**，所以栏目标题和该栏内容都能完整看到。
不依赖 Android 原生键盘滚动方法（在 Expo Go 里没生效），也不是滚到表单最底部。
右上角「保存」固定不动。

## 怎么跑

需要：Node 24+、pnpm 11+、手机/平板装 Expo Go、手机和 Mac 在同一个 Wi-Fi。

```bash
cd /Users/jack/Desktop/项目/subbook
corepack enable
corepack prepare pnpm@11.28.5 --activate
pnpm install
pnpm dev:mobile
```

终端会显示二维码。

- **红米（Android）**：安装 **Expo Go**（<https://expo.dev/go>，有 Play 商店就用商店版），
  打开后选「Scan QR code」。
- **iPad**：App Store 装 **Expo Go**，用系统相机扫二维码。

App 会在 Expo Go 里打开。这一阶段不需要 Xcode、Android SDK。

二维码能扫但 bundle 打不开时：

1. 确认 Mac 和手机在同一个 Wi-Fi（访客网络经常隔离设备）。
2. macOS 防火墙弹窗允许 Node 接收入站连接。
3. 试 `pnpm --filter @subbook/mobile exec expo start --lan`。
4. 测试时先关掉手机 VPN。

## 验收清单（红米 + iPad）

- [ ] Expo Go 能打开 App
- [ ] 添加 10 个订阅
- [ ] 改名称/价格/日期，保存后重开
- [ ] 暂停/恢复，统计跟着变
- [ ] 删除一个，列表更新
- [ ] 完全杀掉 Expo Go 再开，数据还在
- [ ] 飞行模式：能打开、能增删改
- [ ] 按名称/分类/备注搜索
- [ ] 统计页有分类和 6 个月
- [ ] 键盘不挡保存按钮
- [ ] 系统字体调大，布局不崩
- [ ] iPad：内容居中，不被拉满
- [ ] iPad 旋转/分屏：不崩

## 技术说明

- Expo SDK 58.1.3、React Native 0.88.2、React 19.3.0。
- `expo-sqlite` 打开 `subbook.db`，整份文档存在一行 JSON 里。
- `db.ts` 是原生 SQLite；`db.web.ts` 只是浏览器预览用的本地存储。
- 根目录用 hoisted 的 pnpm 布局（`.npmrc` 里的 `node-linker=hoisted`），因为 Metro/React Native
  对 pnpm 的符号链接布局不稳定。
- 用 `SafeAreaProvider` 包着；平板内容最大 760px。
- Android JS bundle 已经用 `expo export --platform android` 验证过。原生 APK/AAB 要 Android
  SDK/Java，留到阶段 E。

## 下一步

阶段 D：本地续费通知、手机端粘贴/CSV 导入、可选同步界面。
