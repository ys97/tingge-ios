# 听歌能弹 — 音源与署名

## 钢琴音源

- **作品**：Salamander Grand Piano v3（Yamaha C5，48 kHz / 24-bit，16 力度层）
- **录音**：Alexander Holm
- **许可**：Creative Commons Attribution 3.0 Unported（CC BY 3.0）
  https://creativecommons.org/licenses/by/3.0/
- **来源**：https://github.com/sfzinstruments/SalamanderGrandPiano
- **本应用使用的版本**：Tone.js 托管的 MP3 采样子集（30 个音，按小三度间隔，A0–C8，单力度层）：
  https://tonejs.github.io/audio/salamander/
- **改动**：仅截取 A0–C8 小三度间隔的 30 个音；播放时对相邻键位做 ±1 半音以内的微调；应用内对每个采样做音量归一化（RMS）。

## 程序

- 应用界面、音频调度与训练逻辑为本项目原创（HTML / CSS / JavaScript，无第三方运行时依赖）。
