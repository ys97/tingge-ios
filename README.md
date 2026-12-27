# 听歌能弹（TingGe）— iOS 练耳 App

给 iPhone（TrollStore 自签）用的未签名 IPA：SwiftUI + WKWebView 壳，内嵌
[functional-ear-trainer](https://github.com/dengyiyang121/functional-ear-trainer) 的完整前端作为训练内容。

- 外壳：`ios/TingGe/App.swift`（本地 HTTP 服务 `127.0.0.1:46123` 提供包内页面、AVAudioSession `.playback`、WKWebView）
- 训练内容：`vendor/fet/functional-ear-trainer-main/app/`（拷贝后仅两处改动：加 `tools/ios-patch.css` 修手机竖屏溢出；`audio-engine.js` 修 `_playSampleNote` 先 `stop()` 后 `start()` 导致采样音色不发声的 bug，另记 `_tgSampleCount` 供验收）
- 发声修复：`tools/ios-unlock.js`（在 `<head>` 最先注入：页面内 `navigator.audioSession.type='playback'` + 静音循环 `<audio>` 把 WKWebView 会话切到 playback + 所有手势内同步 resume AudioContext）
- 中文汉化：`tools/ios-zh.js`（运行时 DOM 翻译，覆盖全部界面、课纲、动态反馈与属性；不动逻辑常量）
- 新手教学层：`tools/ios-tutor.js`（在 `app.js` 之后注入：首页「新手起步」三阶入口 Do↔Mi / Do·Mi·Sol / Do–Fa；每关开头 3 题示范；答错自动重播正确音的解决；第 1 章与新手关默认定调只弹主和弦；默认音色 = 真实录音钢琴采样并记住选择）
- 打包资源：`tools/build_ios_web.js` → `ios-build/web/`（CI 里自动执行）
- 构建：`.github/workflows/build-ipa.yml`（macos-latest + XcodeGen + xcodebuild，无签名）→ Release 里的 `TingGe-vX.Y.Z-unsigned.ipa`

## 许可

- `functional-ear-trainer` 前端：GPL-3.0（见 `vendor/fet/functional-ear-trainer-main/LICENSE`，随包附带 `LICENSE-fet.txt`）
- 钢琴采样：Salamander Grand Piano v3（CC BY 3.0，Alexander Holm）；FluidR3 GM（MIT）
- 本仓库其余代码：随 GPL-3.0 兼容分发
