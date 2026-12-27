/* 听歌能弹 · 新手教学层（运行在 functional-ear-trainer 之上，不改供应商文件）
   1) 首页「新手起步」三阶入口：Do↔Mi（二选一）→ Do·Mi·Sol（三选一）→ Do Re Mi Fa（四选一）
   2) 每关开头 3 题自动示范：亮出答案 + 播「解决到 Do」，让你先听熟再作答
   3) 答错后自动把「正确音如何解决到 Do」再播一遍，闭合「错 → 听对 → 再答」
   4) 第 1 章与新手关默认定调 = 只弹主和弦（tonic-only），不再 I–IV–V–I 一遍过
   5) 默认音色 = 三角钢琴（真实录音采样），选择持久化到 localStorage
*/
(function () {
  'use strict';

  var PRESETS = [
    { no: '第 0 阶', name: '只认两个音：Do ↔ Mi', desc: '二选一 · 只弹主和弦定调 · 15 题', degrees: [0, 4], demo: 3 },
    { no: '第 0.5 阶', name: '主和弦三音：Do · Mi · Sol', desc: '三选一 · 只弹主和弦定调 · 15 题', degrees: [0, 4, 7], demo: 3 },
    { no: '第 1 阶', name: '下四音列：Do Re Mi Fa', desc: '四选一 · 只弹主和弦定调 · 15 题', degrees: [0, 2, 4, 5], demo: 3 }
  ];

  var CSS = [
    '#tg-begin{margin:0 0 18px;padding:14px 16px;border-radius:14px;background:var(--bg-surface,#1b1b1e);border:1px solid var(--border-hairline,#2c2c31);border-left:3px solid var(--accent,#e07a3c);}',
    '#tg-begin .tg-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;margin-bottom:10px;}',
    '#tg-begin .tg-kicker{font-size:12px;letter-spacing:.14em;font-weight:700;color:var(--accent,#e07a3c);}',
    '#tg-begin .tg-sub{font-size:12px;line-height:1.5;color:var(--text-secondary,#9d9b96);}',
    '#tg-begin .tg-steps{display:flex;flex-direction:column;gap:8px;}',
    '#tg-begin .tg-step{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:10px 12px;border-radius:10px;cursor:pointer;background:var(--bg-elevated,#232327);border:1px solid var(--border-hairline,#2c2c31);color:var(--text-primary,#f2f0eb);font:inherit;}',
    '#tg-begin .tg-step:active{transform:scale(.99);}',
    '#tg-begin .tg-no{flex:none;font-size:11px;font-weight:700;white-space:nowrap;padding:3px 7px;border-radius:6px;color:var(--accent,#e07a3c);background:var(--accent-subtle,rgba(224,122,60,.14));}',
    '#tg-begin .tg-txt{display:flex;flex-direction:column;gap:2px;min-width:0;}',
    '#tg-begin .tg-name{font-size:14px;font-weight:700;line-height:1.3;}',
    '#tg-begin .tg-desc{font-size:11px;line-height:1.35;color:var(--text-secondary,#9d9b96);}',
    '#tg-begin .tg-foot{margin-top:10px;font-size:11px;line-height:1.55;color:var(--text-muted,#666560);}'
  ].join('\n');

  function setSelect(id, value) {
    var el = document.getElementById(id);
    if (el) el.value = value;
  }

  function buildBeginCard() {
    if (document.getElementById('tg-begin')) return;
    var section = document.getElementById('hub-curriculum-section');
    var list = document.getElementById('curriculum-list');
    if (!section || !list) return;

    var style = document.createElement('style');
    style.id = 'tg-begin-css';
    style.textContent = CSS;
    document.head.appendChild(style);

    var box = document.createElement('div');
    box.id = 'tg-begin';
    var steps = PRESETS.map(function (p, i) {
      return (
        '<button type="button" class="tg-step" data-tg-preset="' + i + '">' +
        '<span class="tg-no">' + p.no + '</span>' +
        '<span class="tg-txt"><span class="tg-name">' + p.name + '</span>' +
        '<span class="tg-desc">' + p.desc + '</span></span>' +
        '</button>'
      );
    }).join('');

    box.innerHTML =
      '<div class="tg-head">' +
      '<span class="tg-kicker">新手起步</span>' +
      '<span class="tg-sub">先在 C 调里把 Do / Mi 认熟；第 2 章起每题换调，等第 1 章稳定 ≥ 85% 再去。</span>' +
      '</div>' +
      '<div class="tg-steps">' + steps + '</div>' +
      '<div class="tg-foot">每关前 3 题先示范（直接亮答案、播它怎么解决到 Do），再让你答；答错会把正确音的解决再播一遍。</div>';

    list.parentNode.insertBefore(box, list);

    box.querySelectorAll('.tg-step').forEach(function (btn) {
      btn.addEventListener('click', function () {
        startPreset(parseInt(btn.dataset.tgPreset, 10) || 0);
      });
    });
  }

  function startPreset(index) {
    var app = window.earTrainerApp;
    var p = PRESETS[index];
    if (!app || !p) return;

    setSelect('cust-exercise-type', 'single');
    setSelect('cust-mode', 'major');
    setSelect('cust-key-mode', 'fixed');
    setSelect('cust-fixed-key', '0');
    setSelect('cust-octaves', '1');
    setSelect('cust-questions', '15');
    setSelect('cust-cadence-type', 'tonic-only');
    app.customSelectedDegrees = new Set(p.degrees);
    try { app.renderCustomDegreeToggles(); } catch (e) {}

    window.__TG_NEXT_TUTOR = p.demo;
    app.launchCustomSession();
  }

  function installInstrumentDefault(app) {
    var sel = document.getElementById('instrument-select');
    if (!sel) return;
    var KEY = 'tg_instrument_v1';
    function apply(v) {
      try {
        if (sel.value !== v) sel.value = v;
        app.audio.setInstrument(v);
      } catch (e) {}
    }
    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (e) {}
    apply(saved || 'piano-samples');
    sel.addEventListener('change', function () {
      try { localStorage.setItem(KEY, sel.value); } catch (e) {}
    });
  }

  function install() {
    var app = window.earTrainerApp;
    if (!app || app._tgTutorInstalled) return;
    app._tgTutorInstalled = true;

    /* ---- 默认音色 + 记住选择 ---- */
    installInstrumentDefault(app);

    /* ---- 首页新手起步卡片 ---- */
    buildBeginCard();
    var origSwitch = app.switchHubTab.bind(app);
    app.switchHubTab = function (mode) {
      var r = origSwitch(mode);
      try {
        var box = document.getElementById('tg-begin');
        if (box) box.style.display = mode === 'single' ? '' : 'none';
      } catch (e) {}
      return r;
    };

    /* ---- 定调：第 1 章 / 新手关只弹主和弦；HUD 文字跟着改 ---- */
    var origSelect = app.selectLevel.bind(app);
    app.selectLevel = function (levelObj, modeType) {
      var r = origSelect(levelObj, modeType);
      try {
        var id = levelObj && levelObj.id ? String(levelObj.id) : '';
        if (/^sn-1-/.test(id)) {
          this.cadenceType = 'tonic-only';
        } else if (id && id !== 'custom-studio-session') {
          this.cadenceType = 'full';
        }
        if (id === 'sn-1-1') {
          var rec = this.stats && this.stats.levelRecords ? this.stats.levelRecords['sn-1-1'] : null;
          levelObj.tgTutorDemo = rec && rec.stars > 0 ? 0 : 3;
        }
      } catch (e) {}
      return r;
    };

    var origCadence = app.audio.playCadence.bind(app.audio);
    app.audio.playCadence = function (keyRoot, mode, cadenceType) {
      try {
        if (app.els && app.els.orbMain && !app.handsFreeEnabled) {
          app.els.orbMain.textContent = cadenceType === 'tonic-only' ? '主和弦 I' : 'I–IV–V–I';
        }
      } catch (e) {}
      return origCadence(keyRoot, mode, cadenceType);
    };

    /* ---- 每关开头 3 题示范 ---- */
    var origOpen = app.openPracticeRoom.bind(app);
    app.openPracticeRoom = function (levelObj, modeType) {
      var tutorN = window.__TG_NEXT_TUTOR || 0;
      window.__TG_NEXT_TUTOR = 0;
      var r = origOpen(levelObj, modeType);
      try {
        if (tutorN && this.activeLevel) this.activeLevel.tgTutorDemo = tutorN;
        this._tgDemoLeft = 0;
      } catch (e) {}
      return r;
    };

    var origStartNext = app.startOrNextQuestion.bind(app);
    app.startOrNextQuestion = async function () {
      if (!this.sessionActive) {
        this._tgDemoLeft = (this.activeLevel && this.activeLevel.tgTutorDemo) || 0;
      }
      return origStartNext();
    };

    var origPrompt = app.playCurrentPrompt.bind(app);
    app.playCurrentPrompt = async function (includeCadence) {
      await origPrompt(includeCadence);
      if (!(this._tgDemoLeft > 0)) return;
      if (this.exerciseMode !== 'single' || !this.sessionActive || !this.awaitingAnswer || !this.targetNote) return;

      this._tgDemoLeft--;
      this.isBusyPlaying = true;
      this.awaitingAnswer = false;
      try {
        var meta = this.getDegreeMeta(this.targetNote.degreeSemitone);
        this.els.statusReadout.className = 'status-readout correct';
        this.els.orbMain.textContent = meta.degree + ' · ' + meta.solfege;
        this.els.orbSub.textContent = '示范 ' + (3 - this._tgDemoLeft) + ' / 3 —— 听它怎样解决到 Do';
        await this.playVisualizedResolution(this.targetNote.midi, this.targetNote.degreeSemitone);
        await this.audio._wait(560);
      } catch (e) {}
      this.isBusyPlaying = false;
      this.awaitingAnswer = false;
      await this.startOrNextQuestion();
    };

    /* ---- 答错 → 自动把正确音的解决再播一遍 ---- */
    var origSingleGuess = app.handleSingleNoteGuess.bind(app);
    app.handleSingleNoteGuess = async function (guessedSemitone) {
      var wasAwaiting = this.awaitingAnswer;
      await origSingleGuess(guessedSemitone);
      if (!wasAwaiting || this.exerciseMode !== 'single') return;
      if (!this.awaitingAnswer || this.isBusyPlaying || !this.targetNote) return;
      // 答错分支：awaitingAnswer 仍为 true
      try {
        await this.audio._wait(430);
        if (!this.awaitingAnswer || this.isBusyPlaying || !this.targetNote) return;
        this.isBusyPlaying = true;
        var meta = this.getDegreeMeta(this.targetNote.degreeSemitone);
        this.els.statusReadout.className = 'status-readout correct';
        this.els.orbMain.textContent = meta.degree + ' · ' + meta.solfege;
        this.els.orbSub.textContent = '听：' + meta.degree + '（' + meta.solfege + '）是这样落到 Do 的';
        await this.playVisualizedResolution(this.targetNote.midi, this.targetNote.degreeSemitone);
        await this.audio._wait(650);
        if (this.awaitingAnswer && this.targetNote) {
          this.els.statusReadout.className = 'status-readout listening';
          this.els.orbMain.textContent = '?';
          this.els.orbSub.textContent = '再试一次：按出刚才听到的那个音';
        }
      } catch (e) {}
      this.isBusyPlaying = false;
    };
  }

  function boot() {
    if (!window.earTrainerApp) {
      setTimeout(boot, 60);
      return;
    }
    install();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 0); });
  } else {
    boot();
  }
})();
