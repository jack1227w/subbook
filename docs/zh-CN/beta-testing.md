# Android Beta 测试说明

谢谢你帮忙测试 SubBook。这是早期 Beta：数据默认只存本机，可选自托管同步，暂时不上 Google
Play，APK 从 GitHub Releases 直接安装。

## 安装

1. 从 [GitHub Releases](https://github.com/jack1227w/subbook/releases) 下载最新 Beta APK。
2. 如果你装过 **`v0.1.0-beta.1`**（debug 签名），先卸载。正式签名 Beta 换了密钥，Android 不允许
   覆盖安装旧包。需要保留数据的话先导出。
3. 允许浏览器/文件管理器「安装未知来源应用」。
4. 打开 SubBook；Beta 是本机空库。

要求：Android 8.0+（API 24+），arm64 推荐；APK 包含所有架构。

## 15 分钟验收清单

- [ ] 新增、编辑、暂停、删除一个订阅
- [ ] 切换订阅、统计、设置三个页面
- [ ] 设置 → 语言切换中英文；检查日期、续费状态和表单校验
- [ ] 搜索、排序、切换基础货币
- [ ] 设置 → 续费提醒：允许 **SubBook** 通知，发送测试通知
- [ ] 粘贴收据导入；CSV/JSON 文件导入；检查重复检测
- [ ] 杀掉重开：数据还在
- [ ] 飞行模式：能正常打开、本地增删改
- [ ] 可选同步：同一 Wi-Fi 下运行 `pnpm dev:server:lan` 或 Docker，填
      `http://<电脑局域网IP>:8787` 登录；上传、修改、再同步、看历史、恢复版本
- [ ] 可选冲突：第二个浏览器/设备同时改数据，同步看二选一弹窗

## 反馈方式

在 GitHub 提 issue，选 **Beta feedback** 模板，写清楚：

- 手机型号、Android 版本（例如 Redmi Note 12 / Android 14）
- 安装的版本：`0.1.0`（beta 3，正式签名）或对应 Release tag
- 具体步骤、期望结果、实际结果
- 视觉问题附截图/录屏
- 崩溃：写时间点和操作；能抓 `adb logcat` 更好

**不要**发密码、session token、带个人信息的真实收据邮件或真实支付信息。尽量用测试数据。

## 想了解的问题

1. 安装和打开顺利吗？哪里让你困惑？
2. 通知能用吗？提醒时间合理吗？
3. 导入和同步成功了吗？卡在哪一步？
4. 哪个功能你会每周用？最缺什么？
5. 还会继续用吗？为什么？

## 已知限制

- 只有 Android；iOS 还没做。
- 不上 Google Play；更新要手动装 APK。
- Beta 允许 HTTP 用于局域网自托管；公网必须 HTTPS。
- 同步是手动的；冲突不自动合并。
- 还没有找回密码、邮箱验证。
- 还没有注销账号界面；本机数据在设置里清空，自托管数据库由服务端管理员控制。

## 可直接转发的邀请文案

> 我做了一个本地优先的订阅管理 App（Android + Web），开源、可自托管同步。现在找 5–10 个
> Android 用户花 15 分钟试 Beta 并反馈：https://github.com/jack1227w/subbook/releases
>
> 不装也能看演示：https://jack1227w.github.io/subbook/?demo=1
