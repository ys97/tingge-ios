// 中文汉化补丁（运行时）：把 functional-ear-trainer 前端的英文界面文案翻成简体中文。
// 只改 DOM 文本与 placeholder/title/aria-label，不动逻辑常量（.value / 数据键名保持英文）。
// 注入在 <head>，DOMContentLoaded 后立即全量翻译，并用 MutationObserver 跟踪后续动态渲染。
(function () {
  'use strict';

  var DICT = {
    // 品牌 / 导航
    'Functional Ear Trainer': '听歌能弹',
    'Alain Benbassat Method · Tonal Context & Melodic Dictation': 'Alain Benbassat 功能听音法 · 调性语境 + 旋律听写',
    'Single-Note Training': '单音听辨',
    'Melodic Dictation': '旋律听写',
    'Custom Session': '自定义练习',
    'Statistics': '统计',
    'Single-Note Curriculum': '单音听辨课程',

    // 首页
    'Select a level to enter the full-screen practice room.': '选一关，进入全屏练习室。',
    'Select a level to open the full-screen practice room.': '选一关，进入全屏练习室。',
    'Select a dictation stage to open the full-screen practice room.': '选一个阶段，进入全屏练习室。',
    'Select a dictation stage to enter the full-screen practice room.': '选一个阶段，进入全屏练习室。',
    'Open Practice Room →': '进入练习室 →',
    'Toggle Light/Dark Appearance': '切换亮色 / 暗色外观',

    // 自定义练习
    'Custom Practice Session': '自定义练习',
    'Configure scale degrees, tonal center behavior, octave span, and dictation phrase length.': '自己选音级、调性、八度和旋律句长。',
    'Start Custom Session →': '开始自定义练习 →',
    'Saved Sessions': '已保存方案',
    'Name this setup (e.g. Minor 3rds, Roving)': '给这个方案起名（如：小调三度、随机调）',
    'Save Current Setup': '保存当前方案',
    '01 / Exercise & Tonality': '01 / 练习类型与调性',
    'Exercise Mode': '练习类型',
    'Single-Note Functional': '单音功能听辨',
    'Melodic Dictation (Note Sequence)': '旋律听写（按顺序听出音符）',
    'Scale Tonality': '调式',
    'Major (I – IV – V7 – I)': '大调（I – IV – V7 – I）',
    'Minor (i – iv – V7 – i)': '小调（i – iv – V7 – i）',
    'Key Center': '调性中心',
    'Fixed Key': '固定调',
    'Roving Key (Changes Every Question)': '随机调（每题换调）',
    'Root Key': '主音（调）',
    'Octave Range': '八度范围',
    '1 Octave (Middle Register)': '1 个八度（中音区）',
    '2 Octaves': '2 个八度',
    '3 Octaves (Wide Range)': '3 个八度（宽音域）',
    'Session Length': '题量',
    '15 Questions': '15 题',
    '25 Questions': '25 题',
    '40 Questions': '40 题',
    'Endless (∞)': '无限（∞）',
    '02 / Melodic Dictation & Timing': '02 / 旋律听写与节奏',
    'Phrase Length:': '句子长度：',
    '4 Notes': '4 个音',
    'Dictation Tempo:': '听写速度：',
    '110 BPM': '110 BPM',
    'Max Interval Leap': '最大音程跳进',
    'Stepwise & Thirds (≤ 4 semitones)': '级进与三度（≤ 4 个半音）',
    'Musical Phrases (≤ Perfect 5th)': '乐句常用跳进（≤ 纯五度）',
    'Wide Leaps (≤ 1 Octave)': '大跳（≤ 1 个八度）',
    'Cadence Voicing': '定调方式',
    'Full I – IV – V7 – I Cadence': '完整 I – IV – V7 – I 进行',
    'Single Tonic Chord Only': '只弹主和弦',
    '03 / Active Scale Degrees': '03 / 参与的调内音级',
    'Lower (1–4)': '下四音列（1–4）',
    'Upper (5–1)': '上四音列（5–1）',
    'Triad (1,3,5)': '主三和弦（1,3,5）',
    'Pentatonic': '五声音阶',
    'All 7 Major': '大调全部 7 级',
    'Minor': '小调',
    'All 12 Chromatic': '全部 12 个半音',
    'Custom Functional Session': '自定义单音练习',
    'No saved sessions yet. Configure a setup and click Save Current Setup.': '还没有保存的方案。先在上面选好，再点「保存当前方案」。',
    'Load': '读取',
    'Delete': '删除',
    'Type a name first...': '先起个名字…',
    'Single-Note': '单音',
    'Melodic': '旋律',
    'Major': '大调',
    'Roving keys': '随机调',

    // 统计
    'Statistics & Per-Degree Mastery': '统计与各音级掌握情况',
    'Track which scale degrees are locked into your intuition and which need work.': '看看哪些音级已经听进直觉，哪些还要多练。',
    'Export Detailed Log': '导出详细记录',
    'Total Questions': '总题数',
    'Overall Accuracy': '总正确率',
    'Best Streak': '最高连对',
    'Stars Earned': '获得星星',
    'Accuracy by Scale Degree': '各音级正确率',
    'Recent Sessions': '最近练习',
    'Date': '时间',
    'Mode': '类型',
    'Level': '关卡',
    'Questions': '题数',
    'Accuracy': '正确率',
    'Stars': '星星',
    'Clearing removes all statistics, session history, and the detailed log.': '清空会删除全部统计、练习历史和详细记录。',
    'Clear All Statistics': '清空全部统计',
    'Click again to confirm': '再点一次确认清空',
    'No detailed log entries yet - complete some questions first.': '还没有详细记录——先做几道题再来导出。',
    'No completed sessions yet — start a level to track your progress!': '还没有完成的练习——选一关开始，这里就会记录你的进度！',

    // 练习室
    'Levels': '关卡',
    'Lower Tetrachord': '下四音列',
    'Key': '调',
    'C Major': 'C 大调',
    'Progress': '进度',
    'Streak': '连对',
    'Hands-Free': '自动模式',
    'Hands-Free On': '自动模式已开',
    'Settings': '设置',
    'Audio & Display Settings': '音频与显示设置',
    'Instrument': '音色',
    'Concert Grand Piano (Synth)': '音乐会用大钢琴（合成）',
    'WebAudioFont Grand (FluidR3)': '钢琴（FluidR3 波表）',
    'WebAudioFont Grand (JCLive)': '钢琴（JCLive 波表）',
    'Recorded Grand Piano (Samples)': '三角钢琴（真实录音采样）',
    'Warm Rhodes EP': '电钢琴（Rhodes）',
    'Concert Harp / Guitar': '竖琴 / 吉他',
    'Warm Strings Pad': '温暖弦乐',
    'Key Labels': '琴键标注',
    '1 / Do (Both)': '数字 / 唱名（都显示）',
    'Scale Degrees (1, 2, 3…)': '音级数字（1、2、3…）',
    'Solfège (Do, Re, Mi…)': '唱名（Do、Re、Mi…）',
    'Note Names (C, D, E…)': '音名（C、D、E…）',
    'Volume': '音量',
    'Cadence Speed': '定调和弦速度',
    'Resolution Speed': '解决音速度',
    'Gap After Note': '目标音后停顿',
    'Hands-Free Pause': '自动模式思考时间',
    'Auto-Advance Delay': '自动下一题延迟',
    'Auto-advance to next question': '答对后自动进入下一题',
    'Play resolution on correct answer': '答对后播放解决音',
    'Play cadence every question': '每题都先播定调和弦',
    'Ready': '准备好了',
    'Press Start or Enter': '点「开始」或按回车',
    'Functional Gravity · Lower half (1–4) resolves DOWN to Do · Upper half (5–7) resolves UP to Do': '功能倾向：下半音列（1–4）向下解决到 Do · 上半音列（5–7）向上解决到 Do',
    'Listen to the cadence and melodic string, then identify each note in order.': '先听定调和弦和这串旋律，再按顺序听出每一个音。',
    '4 Notes · 110 BPM': '4 个音 · 110 BPM',
    '▶ Start': '▶ 开始',
    'Repeat Note': '再听目标音',
    'Space': '空格',
    'Cadence + Note': '定调 + 目标音',
    'Resolution Hint': '解决提示',
    'Reset': '重来',
    'Replay Melody': '重播旋律',
    'Playing...': '播放中…',
    'Establishing Tonal Center...': '正在建立调性…',
    'Listen to Target Note...': '仔细听目标音…',
    'Listening to melodic phrase...': '听这串旋律…',
    'Select Scale Degree Function': '这是第几级？在琴键上作答',
    'Skip / Next': '跳过 / 下一题',
    '▶ Next Question': '▶ 下一题',
    'Phrase Complete! Replaying full melodic dictation...': '整句答对！正在重播整句旋律…',

    // 结算
    'Level Complete!': '过关！',
    'Level Mastered!': '过关！',
    'Session Complete!': '本轮完成！',
    'Practice Session Complete': '练习完成',
    'Great tonal focus on this level.': '这一关听得不错。',
    '↺ Retry Level': '↺ 重练本关',
    'Next Level →': '下一关 →',

    // 其他动态
    'Unknown': '未知',

    // 课纲：单音 第 1–4 章
    'Chapter 1: C Major Scale': '第 1 章：C 大调音阶',
    'Internalize the 7 diatonic scale degrees in a fixed key': '在固定调里把 7 个调内音级听进直觉',
    'Lower Tetrachord (Do–Fa)': '下四音列（Do–Fa）',
    'Downward resolving notes: Do (1), Re (2), Mi (3), Fa (4) in C Major, 1 octave.': 'C 大调一个八度内向下解决的音：Do(1)、Re(2)、Mi(3)、Fa(4)。',
    'Upper Tetrachord (Sol–Do)': '上四音列（Sol–Do）',
    'Upward resolving notes: Sol (5), La (6), Ti (7), Do (1) in C Major, 1 octave.': 'C 大调一个八度内向上解决的音：Sol(5)、La(6)、Ti(7)、Do(1)。',
    'Full C Major Octave': 'C 大调完整八度',
    'All 7 diatonic degrees (1–7) within a single octave in C Major.': 'C 大调一个八度内的全部 7 个调内音级（1–7）。',
    'C Major Multi-Octave': 'C 大调跨八度',
    'All 7 diatonic degrees across 3 octaves in C Major—listen for chroma, not pitch height.': 'C 大调横跨 3 个八度的 7 个调内音级——听音级色彩，别听高低。',

    'Chapter 2: Roving Major Keys': '第 2 章：随机大调',
    'True relative pitch: the key changes every question': '真正的相对音高：每一题的调都在变',
    'Roving Lower Half (1–4)': '随机调·下半音列（1–4）',
    'Do, Re, Mi, Fa across all 12 Major keys (changing every question).': '12 个大调轮流换（每题都变）的 Do、Re、Mi、Fa。',
    'Roving Upper Half (5–1)': '随机调·上半音列（5–1）',
    'Sol, La, Ti, Do across all 12 Major keys (changing every question).': '12 个大调轮流换（每题都变）的 Sol、La、Ti、Do。',
    'Roving Full Octave (1–7)': '随机调·完整八度（1–7）',
    'All 7 scale degrees in random Major keys within 1 octave.': '随机大调、一个八度内的全部 7 个音级。',
    'Roving Multi-Octave Master': '随机调·跨八度精通',
    'All 7 scale degrees across multiple octaves in random Major keys.': '随机大调、跨多个八度的全部 7 个音级。',

    'Chapter 3: Minor Keys': '第 3 章：小调',
    'Master the dark, expressive functions of Minor tonality': '掌握小调幽暗、富有表情的功能色彩',
    'Minor Lower Half (1, 2, ♭3, 4)': '小调下半音列（1, 2, ♭3, 4）',
    'Do, Re, Me (♭3), Fa in C Minor.': 'C 小调里的 Do、Re、Me(♭3)、Fa。',
    'Harmonic Upper Half (5, ♭6, 7, 1)': '小调上半音列（5, ♭6, 7, 1）',
    'Sol, Le (♭6), Ti (7), Do in C Minor.': 'C 小调里的 Sol、Le(♭6)、Ti(7)、Do。',
    'Full Minor Scale (Fixed + Melodic ♭7)': '完整小调音阶（含 ♭7）',
    '1, 2, ♭3, 4, 5, ♭6, ♭7, 7 in C Minor.': 'C 小调里的 1、2、♭3、4、5、♭6、♭7、7。',
    'Roving Minor Keys (Multi-Octave)': '随机小调·跨八度',
    'Full minor scale degrees across all 12 Minor keys.': '12 个小调轮流换的完整小调音级。',

    'Chapter 4: Chromatic Scale Degrees': '第 4 章：变化音级',
    'Recognize all 12 chromatic tones within a tonal center': '在一个调性中心里认出全部 12 个半音',
    'Lower Chromatics (1 to ♯4)': '下半变化音（1 到 ♯4）',
    'Diatonic 1–4 plus ♭2 (Ra), ♭3 (Me), and ♯4 (Fi) in C Major.': 'C 大调里的调内 1–4，加上 ♭2(Ra)、♭3(Me)、♯4(Fi)。',
    'Upper Chromatics (5 to 1)': '上半变化音（5 到 1）',
    'Diatonic 5–7 plus ♭6 (Le) and ♭7 (Te) in C Major.': 'C 大调里的调内 5–7，加上 ♭6(Le)、♭7(Te)。',
    'All 12 Chromatic Notes (C Major)': 'C 大调全部 12 个半音',
    'Every chromatic note in C Major across 2 octaves.': 'C 大调两个八度内的全部 12 个半音。',
    'Roving 12-Tone Chromatic Master': '随机调·12 半音精通',
    'All 12 chromatic degrees in random roving Major keys across 3 octaves.': '随机大调、跨 3 个八度的全部 12 个半音。',

    // 课纲：旋律听写 第 1–5 阶段
    'Stage 1: Tonic Triad (Do–Mi–Sol)': '阶段 1：主三和弦（Do–Mi–Sol）',
    '3- and 4-note melodies built on the Major Triad (1, 3, 5)': '用大三和弦（1、3、5）构成的 3–4 音短旋律',
    'Tonic Triad - 3 Notes (C Major)': '主三和弦·3 个音（C 大调）',
    'Identify a string of 3 notes using Do (1), Mi (3), and Sol (5) in C Major.': 'C 大调里用 Do(1)、Mi(3)、Sol(5) 组成的 3 音旋律。',
    'Tonic Triad - 4 Notes (C Major)': '主三和弦·4 个音（C 大调）',
    'Classic 4-note melodic dictation using Do (1), Mi (3), and Sol (5).': '经典 4 音旋律听写，只用到 Do(1)、Mi(3)、Sol(5)。',
    'Tonic Triad - 4 Notes (Roving Keys)': '主三和弦·4 个音（随机调）',
    '4-note Do–Mi–Sol strings in random roving Major keys across 2 octaves.': '随机大调、跨 2 个八度的 4 音 Do–Mi–Sol 旋律。',

    'Stage 2: Major Pentatonic (1, 2, 3, 5, 6)': '阶段 2：大调五声音阶（1, 2, 3, 5, 6）',
    'Expand your melodic memory to the 5 most common song degrees': '把旋律记忆扩展到歌曲里最常用的 5 个音级',
    'Pentatonic - 3 Notes (C Major)': '五声音阶·3 个音（C 大调）',
    '3-note melodies using Do, Re, Mi, Sol, La (1, 2, 3, 5, 6).': '用 Do、Re、Mi、Sol、La（1、2、3、5、6）组成的 3 音旋律。',
    'Pentatonic - 4 Notes (C Major)': '五声音阶·4 个音（C 大调）',
    '4-note pentatonic phrases in C Major.': 'C 大调里的 4 音五声旋律。',
    'Pentatonic - 4 Notes (Roving Keys)': '五声音阶·4 个音（随机调）',
    '4-note pentatonic phrases in random Major keys.': '随机大调里的 4 音五声旋律。',

    'Stage 3: Lower & Upper Tetrachords': '阶段 3：上、下四音列',
    'Stepwise and small-leap 4-note melodies in each half of the scale': '在音阶的上下两半里听级进和小跳的 4 音旋律',
    'Lower Tetrachord (1–4) - 4 Notes': '下四音列（1–4）·4 个音',
    '4-note melodies using Do, Re, Mi, Fa in roving Major keys.': '随机大调里用 Do、Re、Mi、Fa 组成的 4 音旋律。',
    'Upper Tetrachord (5–1) - 4 Notes': '上四音列（5–1）·4 个音',
    '4-note melodies using Sol, La, Ti, Do in roving Major keys.': '随机大调里用 Sol、La、Ti、Do 组成的 4 音旋律。',

    'Stage 4: Full Major Scale Dictation': '阶段 4：完整大调音阶听写',
    'Transcribe 4, 5, and 6-note melodies using all 7 diatonic degrees': '用全部 7 个调内音级听写 4、5、6 音旋律',
    'Full C Major - 4 Notes': 'C 大调完整音阶·4 个音',
    '4-note melodies using all 7 degrees (1–7) in C Major.': 'C 大调里用全部 7 个音级（1–7）组成的 4 音旋律。',
    'Roving Major - 4 Notes': '随机大调·4 个音',
    '4-note melodies using all 7 degrees in random roving Major keys.': '随机大调里用全部 7 个音级组成的 4 音旋律。',
    'Roving Major - 5 Notes': '随机大调·5 个音',
    '5-note melodic phrases in random roving Major keys.': '随机大调里的 5 音旋律。',
    'Roving Major - 6 Notes Master': '随机大调·6 个音精通',
    '6-note extended melodic phrases in random Major keys.': '随机大调里的 6 音长旋律。',

    'Stage 5: Minor & Chromatic Dictation': '阶段 5：小调与变化音听写',
    'Transcribe minor melodies and chromatic neighbor/passing tones': '听写小调旋律，以及带变化音（邻音、经过音）的旋律',
    'Minor Triad (1, ♭3, 5) - 4 Notes': '小调三和弦（1, ♭3, 5）·4 个音',
    '4-note minor triad melodies in roving Minor keys.': '随机小调里的小三和弦 4 音旋律。',
    'Minor Pentatonic (1, ♭3, 4, 5, ♭7) - 4 Notes': '小调五声（1, ♭3, 4, 5, ♭7）·4 个音',
    '4-note minor pentatonic phrases in roving Minor keys.': '随机小调里的 4 音小调五声旋律。',
    'Full Minor Scale - 4 Notes': '完整小调音阶·4 个音',
    '4-note phrases using 1, 2, ♭3, 4, 5, ♭6, 7 in roving Minor keys.': '随机小调里用 1、2、♭3、4、5、♭6、7 组成的 4 音旋律。',
    'Chromatic Melodic Dictation - 4 Notes': '变化音旋律听写·4 个音',
    '4-note phrases including chromatic tones in roving Major keys.': '随机大调里带变化音的 4 音旋律。'
  };

  var RULES = [
    [/^Hands-Free: Thinking pause \(([\d.]+)s\)\.\.\.$/, function (m) { return '自动模式：思考时间（' + m[1] + ' 秒）…'; }],
    [/^Hands-Free Answer: (.+)$/, function (m) { return '自动作答：' + m[1]; }],
    [/^Identify Note #(\d+) of (\d+):$/, function (m) { return '听出第 ' + m[1] + ' 个音（共 ' + m[2] + ' 个）：'; }],
    [/^Great! Now identify Note #(\d+) of (\d+):$/, function (m) { return '答对了！接着第 ' + m[1] + ' 个音（共 ' + m[2] + ' 个）：'; }],
    [/^Note #(\d+) is not (.+) — Try again or press Space$/, function (m) { return '第 ' + m[1] + ' 个音不是 ' + m[2] + ' —— 再听一次再作答'; }],
    [/^Not (.+) — Try again or press Space$/, function (m) { return '不是 ' + m[1] + ' —— 再听一次再作答'; }],
    [/^Correct! \((.+?) in (.+)\)$/, function (m) { return '答对了！这个音是 ' + m[1] + '（' + (DICT[m[2]] || m[2]) + '）'; }],
    [/^Play (.+) \((.+)\)$/, function (m) { return '播放 ' + m[1] + '（' + m[2] + '）'; }],
    [/^Best: (\d+)%$/, function (m) { return '最佳：' + m[1] + '%'; }],
    [/^(\d+) Notes · (\d+) BPM$/, function (m) { return m[1] + ' 个音 · ' + m[2] + ' BPM'; }],
    [/^(\d+) Notes$/, function (m) { return m[1] + ' 个音'; }],
    [/^Note (\d+)$/, function (m) { return '第 ' + m[1] + ' 音'; }],
    [/^Roving \((Major|Minor)\)$/, function (m) { return '随机调（' + (m[1] === 'Minor' ? '小调' : '大调') + '）'; }],
    [/^([A-G][♭♯]?) (Major|Minor)$/, function (m) { return m[1] + (m[2] === 'Minor' ? ' 小调' : ' 大调'); }],
    [/^Custom (\d+)-Note Dictation$/, function (m) { return '自定义 ' + m[1] + ' 音听写'; }],
    [/^(\d+) Active Degrees · Roving Keys (Major|Minor) · (\d+) Oct$/, function (m) { return m[1] + ' 个音级 · 随机调（' + (m[2] === 'Minor' ? '小调' : '大调') + '）· ' + m[3] + ' 个八度'; }],
    [/^(\d+) Active Degrees · ([A-G][♭♯]?) (Major|Minor) · (\d+) Oct$/, function (m) { return m[1] + ' 个音级 · ' + m[2] + (m[3] === 'Minor' ? ' 小调' : ' 大调') + ' · ' + m[4] + ' 个八度'; }],
    [/^(\d+) deg$/, function (m) { return m[1] + ' 个音级'; }],
    [/^(\d+) notes @ (\d+) BPM$/, function (m) { return m[1] + ' 个音 @ ' + m[2] + ' BPM'; }],
    [/^Saved (\d+) entries to (.+)$/, function (m) { return '已保存 ' + m[1] + ' 条记录到 ' + m[2]; }],
    [/^Download started \((\d+) entries\)\.$/, function (m) { return '开始下载（' + m[1] + ' 条记录）。'; }],
    [/^(.+?) · (.+) — not recorded$/, function (m) { var t = DICT[m[2]] || m[2]; return m[1] + ' · ' + t + '（未记录）'; }],
    [/^(.+?) — (.+)$/, function (m) { var t = DICT[m[2]]; return t ? (m[1] + ' — ' + t) : null; }],
    [/^(\d+\.\d+|M\d+\.\d+|CUST) (.+)$/, function (m) { var t = DICT[m[2]] || m[2]; return m[1] + ' ' + t; }]
  ];

  function translateCore(core) {
    if (!core) return null;
    if (Object.prototype.hasOwnProperty.call(DICT, core)) return DICT[core];
    for (var i = 0; i < RULES.length; i++) {
      var m = core.match(RULES[i][0]);
      if (m) {
        var r = RULES[i][1](m);
        if (r && r !== core) return r;
      }
    }
    return null;
  }

  function translateString(raw) {
    if (!raw) return null;
    var leadM = raw.match(/^\s*/);
    var trailM = raw.match(/\s*$/);
    var lead = leadM ? leadM[0] : '';
    var trail = trailM ? trailM[0] : '';
    var body = raw.slice(lead.length, raw.length - trail.length);
    if (!body) return null;
    var core = body.replace(/\s+/g, ' ');
    var zh = translateCore(core);
    if (zh === null || zh === core) return null;
    // 保留原始首尾空白（如按钮/标签里的缩进换行）
    return lead + zh + trail;
  }

  var SKIP = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, CODE: 1 };

  function translateTextNode(t) {
    try {
      var v = t.nodeValue;
      if (!v || !/[A-Za-z]{2,}/.test(v)) return;
      var p = t.parentNode;
      if (p && p.nodeType === 1 && SKIP[p.tagName]) return;
      var zh = translateString(v);
      if (zh !== null) t.nodeValue = zh;
    } catch (e) {}
  }

  function translateAttr(el, name) {
    try {
      var v = el.getAttribute(name);
      if (!v || !/[A-Za-z]{2,}/.test(v)) return;
      var zh = translateString(v);
      if (zh !== null) el.setAttribute(name, zh);
    } catch (e) {}
  }

  function walk(root) {
    try {
      if (!root) return;
      if (root.nodeType === 3) { translateTextNode(root); return; }
      if (root.nodeType !== 1) return;
      if (SKIP[root.tagName]) return;
      translateAttr(root, 'placeholder');
      translateAttr(root, 'title');
      translateAttr(root, 'aria-label');
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
      var n;
      while ((n = walker.nextNode())) translateTextNode(n);
      var all = root.querySelectorAll('[placeholder],[title],[aria-label]');
      for (var i = 0; i < all.length; i++) {
        translateAttr(all[i], 'placeholder');
        translateAttr(all[i], 'title');
        translateAttr(all[i], 'aria-label');
      }
    } catch (e) {}
  }

  function start() {
    try {
      document.documentElement.lang = 'zh-CN';
      document.title = '听歌能弹';
      walk(document.body);
      var obs = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var mu = muts[i];
          if (mu.type === 'childList') {
            for (var j = 0; j < mu.addedNodes.length; j++) walk(mu.addedNodes[j]);
          } else if (mu.type === 'characterData') {
            translateTextNode(mu.target);
          } else if (mu.type === 'attributes') {
            translateAttr(mu.target, mu.attributeName);
          }
        }
      });
      obs.observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['placeholder', 'title', 'aria-label']
      });
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
