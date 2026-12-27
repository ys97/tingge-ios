# 听歌能弹（TingGe）— iOS 练耳 App

给 iPhone（TrollStore 自签）用的未签名 IPA：SwiftUI + WKWebView 壳，训练内容**全部来自 GitHub 现成开源项目**，不自行编写课纲、出题或引导文案。

## 训练主体：`bunny-house/ear_training`
- 源码位置：`vendor/ear_training/`（Vue 3 + Vite，构建产物 `dist/`）
- 起点：Level 0「请选择哪个音更高」（两单音高低辨别）→ Level 1「请选择你听到的音符」（C4 参考音 + C 大调白键单音）→ Level 2/3 双音/三音序列 → Level 9 短旋律听写
- 内置中文歌曲旋律库（《小星星》《两只老虎》《生日快乐》《送别》《茉莉花》等），题目、必要提示与对错反馈全部沿用原项目中文文案
- 许可：**原仓库未声明 License**，本项目仅作本人自用、不对外分发；请知悉并尊重原作者权益
- 仅两处最小适配：
  1. `vendor/ear_training/src/utils/audio.js` 中 `TG_ADAPT`：`playNote` / `playNoteByFreq` 在 App 内改为向 Swift 发送 `freq` 消息，浏览器打开时仍走原 WebAudio 实现；
  2. `EarTrainingGame.vue`、`GameHeader.vue` 汉化了 3 处英文标题（`Ear Training Game` → `听歌能弹`，`Level N` → `第 N 关`）。

## iOS 壳与原生发声
- 外壳：`ios/TingGe/App.swift`（本地 HTTP `127.0.0.1:46123` 提供包内页面、AVAudioSession `.playback`、注册 `tgAudio` 消息处理器）
- 原生音频：`ios/TingGe/NativePiano.swift`（`AVAudioPlayer` 逐个流式播放包内 `samples/*.mp3`，30 个 Salamander Grand Piano 真实钢琴采样，CC BY 3.0 / Alexander Holm；按频率转 midi 选最近采样并微调 rate；音频会话在启动、前台恢复、每次发声时反复激活）
- 外观：`tools/ios-app-v2.css`（仅调大字号、圆角、安全区与窄屏适配，不改原项目的关卡与交互逻辑）
- 打包：`tools/build_ios_web.js` → `ios-build/web/`；`.github/workflows/build-ipa.yml`（`npm ci && npm run build` + XcodeGen + xcodebuild 无签名）→ Release `TingGe-vX.Y.Z-unsigned.ipa`

## 历史
v1.0–v1.3 曾使用 `dengyiyang121/functional-ear-trainer`（GPL-3.0）的 48 关功能听音课纲，但该体系起步即和弦定调，不适合零基础单音听辨；v1.4.0 已彻底移除，连同自写的新手教学层、引导层一并删除。
