# 听歌能弹（TingGe）— iOS 练耳 App

给 iPhone（TrollStore 自签）用的未签名 IPA：SwiftUI + WKWebView 壳，内嵌
[functional-ear-trainer](https://github.com/dengyiyang121/functional-ear-trainer) 的完整前端作为训练内容。

- 外壳：`ios/TingGe/App.swift`（本地 HTTP 服务 `127.0.0.1:46123` 提供包内页面、AVAudioSession `.playback`、WKWebView）
- 训练内容：`vendor/fet/functional-ear-trainer-main/app/`（拷贝后仅两处改动：加 `tools/ios-patch.css` 修手机竖屏溢出；`audio-engine.js` 修 `_playSampleNote` 先 `stop()` 后 `start()` 导致采样音色不发声的 bug，另记 `_tgSampleCount` 供验收）
- **原生发声（v1.3.0）**：`ios/TingGe/NativePiano.swift` + `tools/ios-native-audio.js`。发声彻底绕开 WKWebView 的 WebAudio：JS 侧接管 `FunctionalAudioEngine.prototype.playMidiNote / stopAll / setVolume`，通过 `webkit.messageHandlers.tgAudio` 把 midi、时长、力度、延时发给 Swift；Swift 用 `AVAudioEngine` + 16 组 `AVAudioPlayerNode/AVAudioUnitTimePitch` 直接播放包内 `samples/*.mp3`（30 个 Salamander 真实钢琴采样，按最近采样半音内移调，采样缺失时合成兜底）。首页「🔊 点我试听声音（C·E·G）」用于自检并显示引擎/采样/音量状态。
- 历史 WebAudio 修复：`tools/ios-unlock.js`（页面内 `navigator.audioSession.type='playback'` + 静音循环 `<audio>` + 手势同步 resume；原生模式下已不再创建 AudioContext，仅保留会话顶通道）
- 中文汉化：`tools/ios-zh.js`（运行时 DOM 翻译，覆盖全部界面、课纲、动态反馈与属性；不动逻辑常量）
- 新手教学层：`tools/ios-tutor.js`（在 `app.js` 之后注入：首页「新手起步」三阶入口 Do↔Mi / Do·Mi·Sol / Do–Fa；每关开头 3 题示范；答错自动重播正确音的解决；第 1 章与新手关默认定调只弹主和弦；默认音色 = 真实录音钢琴采样并记住选择）
- 打包资源：`tools/build_ios_web.js` → `ios-build/web/`（CI 里自动执行）
- 构建：`.github/workflows/build-ipa.yml`（macos-latest + XcodeGen + xcodebuild，无签名）→ Release 里的 `TingGe-vX.Y.Z-unsigned.ipa`

## 许可

- `functional-ear-trainer` 前端：GPL-3.0（见 `vendor/fet/functional-ear-trainer-main/LICENSE`，随包附带 `LICENSE-fet.txt`）
- 钢琴采样：Salamander Grand Piano v3（CC BY 3.0，Alexander Holm）；FluidR3 GM（MIT）
- 本仓库其余代码：随 GPL-3.0 兼容分发
