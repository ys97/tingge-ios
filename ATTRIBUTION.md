# 听歌能弹 — 音源与第三方源码署名

## 钢琴音源（v1.5.0 起）

- **作品**：Splendid Grand Piano（AKAI Steinway 音乐会三角钢琴，4 力度层）
- **录音／发布**：AKAI，2000 年以 Public Domain（公有领域）释出
- **整理与 SFZ 映射**：kinwie，https://github.com/sfzinstruments/SplendidGrandPiano
- **本应用使用的版本**：MF（中强）力度层，MIDI 48–96 共 37 个 FLAC 采样，
  转为 48 kHz / 192 kbps AAC（M4A）并预留 3 dB 峰值余量，文件名与半音映射见 `piano_samples/mapping.json`。
  其中 37 个半音为原音精确播放（零变速），12 个半音做 ±1 半音微调。
- **历史音源（v1.3.x–v1.4.2）**：Salamander Grand Piano（Alexander Holm，CC BY 3.0，
  https://github.com/Tonejs/audio/tree/master/salamander）的 30 个 MP3 子集，已在新版中替换。

## 训练内容与界面源码

- **bunny-house/ear_training**：Level 0–9 全部关卡、出题算法、中文题目与反馈文案、
  《小星星》《两只老虎》《生日快乐》《送别》《茉莉花》等中文歌曲旋律库。
  https://github.com/bunny-house/ear_training（仓库未声明开源许可，仅本人自用，不对外分发）
- **Swift 原生播放桥接、App 风格排版、iOS 打包脚本**：本项目工程适配代码。
