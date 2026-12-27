# 听歌能弹（TingGe）— iOS 练耳 App

给 iPhone（TrollStore 自签）用的未签名 IPA：SwiftUI + WKWebView 壳，内嵌
[functional-ear-trainer](https://github.com/dengyiyang121/functional-ear-trainer) 的完整前端作为训练内容。

- 外壳：`ios/TingGe/App.swift`（本地 HTTP 服务 `127.0.0.1:46123` 提供包内页面、AVAudioSession `.playback`、WKWebView）
- 训练内容：`vendor/fet/functional-ear-trainer-main/app/`（拷贝后仅两处改动：加 `tools/ios-patch.css` 修手机竖屏溢出；`audio-engine.js` 修 `_playSampleNote` 先 `stop()` 后 `start()` 导致采样音色不发声的 bug，另记 `_tgSampleCount` 供验收）
- **原生发声（v1.3.1）**：`ios/TingGe/NativePiano.swift` + `tools/ios-native-audio.js`。发声彻底绕开 WKWebView 的 WebAudio：JS 侧接管 `FunctionalAudioEngine.prototype.playMidiNote / stopAll / setVolume`，通过 `webkit.messageHandlers.tgAudio` 把 midi、时长、力度、延时发给 Swift；Swift 用 `AVAudioPlayer` 直接流式播放包内 `samples/*.mp3`（30 个 Salamander 真实钢琴采样，按最近采样微调 rate，不建节点图、不预解码内存，避免闪退）。音频会话在启动、前台恢复、每次发声时反复激活并回报真实错误；首页「🔊 点我试听声音（C·E·G）」用于自检。
- **App 风格与新手引导（v1.3.1）**：`tools/ios-app.css`（大字号、大圆角卡片、大按钮、安全区）+ `tools/ios-guide.js`（两步引导「① 先听主和弦记 Do → ② 再听目标音选它是谁」、新手阶底部只保留 2/3/4 个大按钮、大白话提示替代术语）。
- 历史 WebAudio 修复：`tools/ios-unlock.js`（页面内 `navigator.audioSession.type='playback'` + 静音循环 `<audio>` + 手势同步 resume；原生模式下已不再创建 AudioContext，仅保留会话顶通道）
- 中文汉化：`tools/ios-zh.js`（运行时 DOM 翻译，覆盖全部界面、课纲、动态反馈与属性；不动逻辑常量）
- 新手教学层：`tools/ios-tutor.js`（在 `app.js` 之后注入：首页「新手起步」三阶入口 Do↔Mi / Do·Mi·Sol / Do–Fa；每关开头 3 题示范；答错自动重播正确音的解决；第 1 章与新手关默认定调只弹主和弦；默认音色 = 真实录音钢琴采样并记住选择）
- 打包资源：`tools/build_ios_web.js` → `ios-build/web/`（CI 里自动执行）
- 构建：`.github/workflows/build-ipa.yml`（macos-latest + XcodeGen + xcodebuild，无签名）→ Release 里的 `TingGe-vX.Y.Z-unsigned.ipa`

## 许可

- `functional-ear-trainer` 前端：GPL-3.0（见 `vendor/fet/functional-ear-trainer-main/LICENSE`，随包附带 `LICENSE-fet.txt`）
- 钢琴采样：Salamander Grand Piano v3（CC BY 3.0，Alexander Holm）；FluidR3 GM（MIT）
- 本仓库其余代码：随 GPL-3.0 兼容分发
