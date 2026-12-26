/* 听歌能弹 v0.1 — 功能听音练耳 PWA（纯前端，无依赖） */
(() => {
  'use strict';

  // ==================== 常量 ====================
  const SOLFEGE = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Ti'];
  const KEY_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

  // Salamander Grand Piano（Yamaha C5, CC BY 3.0）采样：小三度间隔，30 个文件
  const SAMPLES = [
    ['A0', 21], ['C1', 24], ['Ds1', 27], ['Fs1', 30], ['A1', 33],
    ['C2', 36], ['Ds2', 39], ['Fs2', 42], ['A2', 45], ['C3', 48],
    ['Ds3', 51], ['Fs3', 54], ['A3', 57], ['C4', 60], ['Ds4', 63],
    ['Fs4', 66], ['A4', 69], ['C5', 72], ['Ds5', 75], ['Fs5', 78],
    ['A5', 81], ['C6', 84], ['Ds6', 87], ['Fs6', 90], ['A6', 93],
    ['C7', 96], ['Ds7', 99], ['Fs7', 102], ['A7', 105], ['C8', 108],
  ];

  const ROUND_SIZE = 12;
  const PASS = 10;
  const DAILY_GOAL = 12;

  const LEVELS = [
    { id: 1, tag: 'L1', name: 'C 大调 · 1–5 级', desc: '固定 C 调，先把 do 到 sol 听成条件反射。', keyMode: 'C', degrees: [1, 2, 3, 4, 5], spread: 0 },
    { id: 2, tag: 'L2', name: 'C 大调 · 1–7 级', desc: '七个音级全部上场，fa 和 ti 要熟。', keyMode: 'C', degrees: [1, 2, 3, 4, 5, 6, 7], spread: 0 },
    { id: 3, tag: 'L3', name: '随机调 · 1–7 级', desc: '主音 do 的位置会变，先听出调。', keyMode: 'rand', degrees: [1, 2, 3, 4, 5, 6, 7], spread: 0 },
    { id: 4, tag: 'L4', name: '倾向音 · fa 与 ti', desc: '重点听 fa→mi、ti→do 那种“想回家”的拉扯感。', keyMode: 'rand', degrees: [1, 2, 3, 4, 5, 6, 7], spread: 0, weights: { 1: .08, 2: .07, 3: .1, 4: .26, 5: .07, 6: .06, 7: .36 } },
    { id: 5, tag: 'L5', name: '跨八度 · 1–7 级', desc: '同一个音级可能高八度出现，别被音区骗了。', keyMode: 'rand', degrees: [1, 2, 3, 4, 5, 6, 7], spread: 1 },
  ];

  // ==================== 小工具 ====================
  const $ = (s, r = document) => r.querySelector(s);
  const pad2 = n => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // 采样读取：iOS 包内用 samples-inline.js（base64 内联，file:// 下也能取），网页版走 fetch
  function b64ToBuffer(dataUri) {
    const b64 = dataUri.slice(dataUri.indexOf(',') + 1);
    const bin = atob(b64);
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return u8.buffer;
  }
  async function loadSample(name) {
    const inline = window.__TG_SAMPLES__ && window.__TG_SAMPLES__[name];
    if (inline) return b64ToBuffer(inline);
    const res = await fetch('samples/' + name + '.mp3');
    if (!res.ok) throw new Error('sample ' + name);
    return res.arrayBuffer();
  }

  // ==================== 持久化 ====================
  const STORE_KEY = 'tgdn_state_v1';
  function defaultState() {
    return {
      unlocked: 1,
      level: 1,
      total: { answered: 0, correct: 0 },
      deg: {},   // deg -> { t, c }
      days: {},  // 'YYYY-MM-DD' -> { a, c }
      settings: { speed: 'normal', tail: 'short', volume: 88 },
    };
  }
  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      if (!raw) return defaultState();
      const d = defaultState();
      return {
        ...d,
        ...raw,
        total: { ...d.total, ...(raw.total || {}) },
        deg: raw.deg || {},
        days: raw.days || {},
        settings: { ...d.settings, ...(raw.settings || {}) },
      };
    } catch (e) { return defaultState(); }
  }
  let state = loadState();
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {} }

  // ==================== 音频引擎 ====================
  const Audio = {
    ctx: null, master: null, buffers: [], ready: false, loading: null, onProgress: null,

    init() {
      if (this.ctx) return this.ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.master = this.ctx.createGain();
      this.master.gain.value = clamp((state.settings.volume ?? 88) / 100, 0, 1);
      this.master.connect(this.ctx.destination);
      return this.ctx;
    },
    setVolume(v) {
      state.settings.volume = v;
      if (this.master) this.master.gain.value = clamp(v / 100, 0, 1);
      save();
    },
    resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); },

    // iOS/WKWebView 专用：在用户手势里播一个 0 增益静音帧，把音频会话真正顶起来
    unlock() {
      try {
        const c = this.init();
        if (!this._unlocked) {
          this._unlocked = true;
          const b = c.createBuffer(1, 1, 22050);
          const s = c.createBufferSource();
          s.buffer = b;
          s.connect(c.destination);
          s.start(0);
        }
        this.resume();
      } catch (e) {}
    },

    load() {
      if (this.loading) return this.loading;
      this.loading = (async () => {
        const ctx = this.init();
        let done = 0; const total = SAMPLES.length;
        const items = await Promise.all(SAMPLES.map(async ([name, midi]) => {
          const ab = await loadSample(name);
          const buffer = await new Promise((ok, bad) => ctx.decodeAudioData(ab, ok, bad));
          done++;
          if (this.onProgress) this.onProgress(done, total);
          return { name, midi, buffer };
        }));
        this.buffers = items.map(({ name, midi, buffer }) => {
          const data = buffer.getChannelData(0);
          const sr = buffer.sampleRate;
          // RMS 归一化：让每个键音量一致
          const n = Math.min(data.length, Math.floor(sr * 0.9));
          let sum = 0;
          for (let i = 0; i < n; i++) sum += data[i] * data[i];
          const rms = Math.sqrt(sum / n) || 0.08;
          // 起音位置
          let onset = 0; const thr = 0.008;
          for (let i = 0; i < data.length; i++) {
            if (Math.abs(data[i]) > thr) { onset = Math.max(0, i / sr - 0.003); break; }
          }
          return { name, midi, buffer, gain: clamp(0.11 / rms, 0.35, 2.4), onset };
        }).sort((a, b) => a.midi - b.midi);
        this.ready = true;
      })();
      this.loading.catch(() => { this.loading = null; });
      return this.loading;
    },

    async ensure() {
      this.init();
      this.resume();
      if (!this.ready) await this.load();
      this.resume();
    },

    nearest(midi) {
      const arr = this.buffers; let best = arr[0]; let bd = 1e9;
      for (const b of arr) {
        const d = Math.abs(b.midi - midi);
        if (d < bd) { bd = d; best = b; }
      }
      return best;
    },

    // 播一个音：from 为相对 AudioContext 的延迟秒数
    note(midi, { at = 0, vel = 1, dur = null, fade = 0.25, roll = 0 } = {}) {
      if (!this.ready) return;
      if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
      const s = this.nearest(midi);
      const ctx = this.ctx;
      const t0 = ctx.currentTime + Math.max(0, at) + roll;
      const rate = Math.pow(2, (midi - s.midi) / 12);
      const src = ctx.createBufferSource();
      src.buffer = s.buffer;
      src.playbackRate.value = rate;
      const g = ctx.createGain();
      const peak = Math.max(0.001, s.gain * vel * 0.82);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 0.008);
      if (dur != null) {
        const rel = Math.min(fade, dur * 0.45);
        const holdEnd = Math.max(t0 + 0.02, t0 + dur - rel);
        g.gain.setValueAtTime(peak, holdEnd);
        g.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
      }
      src.connect(g);
      g.connect(this.master);
      src.start(t0, Math.min(s.onset, Math.max(0, s.buffer.duration - 0.05)));
      if (dur != null) { try { src.stop(t0 + dur + 0.06); } catch (e) {} }
    },
  };

  // 主和弦节奏
  function cadTiming(speed) {
    return speed === 'slow'
      ? { gap: 0.92, last: 1.2, pause: 0.55 }
      : { gap: 0.58, last: 0.9, pause: 0.4 };
  }

  // I – V – I 主和弦，返回目标音应开始的时间（秒）
  function playCadence(keyRoot, at = 0.06) {
    const sp = cadTiming(state.settings.speed);
    const base = 48 + keyRoot;            // 第 3 八度
    const I = [base, base + 4, base + 7];
    const V = [base + 7, base + 11, base + 14];
    const seq = [
      { chord: I, t: at, dur: sp.gap * 0.95, vel: 0.5 },
      { chord: V, t: at + sp.gap, dur: sp.gap * 0.95, vel: 0.46 },
      { chord: I, t: at + sp.gap * 2, dur: sp.last, vel: 0.58 },
    ];
    seq.forEach(({ chord, t, dur, vel }) => {
      chord.forEach((m, i) => Audio.note(m, { at: t, vel, dur: dur * 0.98, fade: 0.28, roll: i * 0.012 }));
    });
    return at + sp.gap * 2 + sp.last + sp.pause;
  }

  // 目标音：短尾音（默认，干净）或自然延音
  function playTarget(midi, at = 0.03) {
    if (state.settings.tail === 'full') Audio.note(midi, { at, vel: 0.82 });
    else Audio.note(midi, { at, vel: 0.82, dur: 2.1, fade: 0.45 });
  }

  // ==================== 训练 ====================
  let session = null;   // { level, idx, correct, combo, bestCombo, results, q, stage, extra, lastKey }

  function pickDeg(lv) {
    if (lv.weights) {
      const r = Math.random(); let acc = 0;
      for (const d of lv.degrees) { acc += lv.weights[d] || 0; if (r <= acc) return d; }
      return lv.degrees[lv.degrees.length - 1];
    }
    return lv.degrees[Math.floor(Math.random() * lv.degrees.length)];
  }

  const T = {
    timers: [],
    later(fn, ms) { const id = setTimeout(fn, ms); this.timers.push(id); return id; },
    clear() { this.timers.forEach(clearTimeout); this.timers = []; },

    async start(levelId) {
      const lv = LEVELS.find(l => l.id === levelId) || LEVELS[0];
      this.clear();
      hideOverlay();
      state.level = lv.id; save();
      session = { level: lv, idx: 0, correct: 0, combo: 0, bestCombo: 0, results: [], lastKey: -1, q: null, extra: null, stage: 'loading' };
      showTrainPlay();
      renderPlay();
      Audio.onProgress = (d, t) => {
        if (session && session.stage === 'loading') {
          const p = $('#prompt');
          if (p) p.textContent = `加载钢琴音源 ${Math.round(d / t * 100)}%`;
        }
      };
      try {
        await Audio.ensure();
      } catch (e) {
        if (session && session.stage === 'loading') { session.stage = 'error'; renderPlay(); }
        return;
      }
      if (!session || session.stage !== 'loading') return;
      this.next();
    },

    next() {
      const s = session; if (!s) return;
      const lv = s.level;
      let keyRoot = 0;
      if (lv.keyMode === 'rand') {
        let n = 0;
        do { keyRoot = Math.floor(Math.random() * 12); } while (keyRoot === s.lastKey && ++n < 12);
      }
      s.lastKey = keyRoot;
      const deg = pickDeg(lv);
      const oct = lv.spread && Math.random() < 0.55 ? 1 : 0;
      const midi = 48 + keyRoot + 12 + (deg - 1) + 12 * oct;
      s.q = { deg, midi, keyRoot, oct };
      s.extra = null;
      this.playQuestion();
    },

    playQuestion() {
      const s = session; if (!s) return;
      this.clear();
      s.stage = 'playing';
      Audio.unlock();
      renderPlay();
      const tTarget = playCadence(s.q.keyRoot, 0.16);
      playTarget(s.q.midi, tTarget);
      this.later(() => {
        if (session !== s || s.stage !== 'playing') return;
        s.stage = 'answering';
        renderPlay();
      }, Math.max(150, (tTarget - 0.02) * 1000));
    },

    canReplay() {
      const s = session;
      return s && s.q && ['answering', 'right', 'wrong'].includes(s.stage);
    },
    replay() { if (this.canReplay()) playTarget(session.q.midi, 0.03); },
    recadence() { if (this.canReplay()) playCadence(session.q.keyRoot, 0.04); },

    answer(deg, keyIndex) {
      const s = session;
      if (!s || s.stage !== 'answering') return;
      const q = s.q;
      const ok = deg === q.deg;
      s.stage = ok ? 'right' : 'wrong';
      s.extra = { picked: deg, pickedIdx: keyIndex, correctDeg: q.deg, ok };
      s.results.push({ deg: q.deg, picked: deg, ok });

      // 统计
      state.total.answered++;
      const dk = dayKey();
      const day = state.days[dk] || (state.days[dk] = { a: 0, c: 0 });
      day.a++;
      const ds = state.deg[q.deg] || (state.deg[q.deg] = { t: 0, c: 0 });
      ds.t++;
      if (ok) {
        state.total.correct++; day.c++; ds.c++;
        s.correct++; s.combo++;
        s.bestCombo = Math.max(s.bestCombo, s.combo);
      } else {
        s.combo = 0;
      }
      save();

      // 按下的键发出它自己的音（固定第 4 八度）
      Audio.note(48 + q.keyRoot + 12 + (deg - 1), { at: 0.01, vel: 0.8, dur: 1.5, fade: 0.4 });
      renderPlay();

      if (ok) {
        this.later(() => { if (session === s) this.advance(); }, 780);
      } else {
        this.later(() => playTarget(q.midi, 0.02), 470);
        this.later(() => { if (session === s) this.advance(); }, 2100);
      }
    },

    advance() {
      const s = session; if (!s) return;
      this.clear();
      s.idx++;
      if (s.idx >= ROUND_SIZE) { this.finish(); return; }
      this.next();
    },

    finish() {
      const s = session; if (!s) return;
      s.stage = 'done';
      const acc = s.correct / ROUND_SIZE;
      const passed = s.correct >= PASS;
      let unlockedNew = false;
      if (passed && s.level.id === state.unlocked && state.unlocked < LEVELS.length) {
        state.unlocked++;
        state.level = state.unlocked;
        unlockedNew = true;
        save();
      }
      renderPlay();
      renderSummary(s, { acc, passed, unlockedNew });
      renderHome();
    },
  };

  // ==================== 渲染：训练页 ====================
  const KEY_DEFS = [1, 2, 3, 4, 5, 6, 7, 1]; // 最后一键为高八度 do

  function buildKeys() {
    const box = $('#keys');
    box.innerHTML = KEY_DEFS.map((deg, i) =>
      `<button class="key" data-deg="${deg}" data-i="${i}" type="button"><span class="sol">${SOLFEGE[deg - 1]}</span><span class="num">${i === 7 ? '8' : deg}</span></button>`
    ).join('');
    box.addEventListener('click', e => {
      const k = e.target.closest('.key');
      if (!k) return;
      ensureAudio();
      T.answer(Number(k.dataset.deg), Number(k.dataset.i));
    });
  }

  function showTrainPlay() {
    const s = $('#trStart'), p = $('#trPlay');
    if (s) s.classList.add('hidden');
    if (p) p.classList.remove('hidden');
  }
  function showTrainStart() {
    const s = $('#trStart'), p = $('#trPlay');
    if (s) s.classList.remove('hidden');
    if (p) p.classList.add('hidden');
    renderTrainStart();
  }

  let pickLevel = 0;
  function renderTrainStart() {
    if (!pickLevel || pickLevel > state.unlocked) pickLevel = clamp(state.level, 1, state.unlocked);
    const box = $('#lvChips');
    box.innerHTML = LEVELS.map(l => {
      const locked = l.id > state.unlocked;
      return `<button class="chip ${l.id === pickLevel ? 'on' : ''} ${locked ? 'locked' : ''}" data-lv="${l.id}" ${locked ? 'disabled' : ''} type="button">${l.tag}${locked ? '<span class="lk">锁</span>' : ''}</button>`;
    }).join('');
    const lv = LEVELS.find(l => l.id === pickLevel);
    $('#lvInfo').innerHTML =
      `<div class="lvinfo-top"><span class="tag">${lv.tag}</span><span class="lvname">${esc(lv.name)}</span></div>
       <p class="lvdesc">${esc(lv.desc)}</p>
       <p class="lvtip">一轮 ${ROUND_SIZE} 题 · 答对 ${PASS} 题过关${pickLevel < state.unlocked ? ' · 已解锁' : ''}</p>`;
  }

  function renderPlay() {
    const s = session;
    if (!s) return;
    const stage = s.stage;
    const prompt = $('#prompt'), verdict = $('#verdict'), pulse = $('#pulse'), keys = $('#keys');
    if (!prompt) return;

    $('#trProg').textContent = `第 ${Math.min(s.idx + 1, ROUND_SIZE)} / ${ROUND_SIZE} 题`;
    $('#trLevelTag').textContent = `${s.level.tag} · ${s.level.keyMode === 'C' ? 'C 大调' : '随机调'}`;
    $('#trCombo').textContent = s.combo >= 2 ? `连对 ${s.combo}` : '';

    keys.classList.toggle('locked', stage !== 'answering');
    keys.querySelectorAll('.key').forEach(k => k.classList.remove('ok', 'bad', 'hint'));
    const replayable = ['answering', 'right', 'wrong'].includes(stage);
    ['#btnReplay', '#btnCadence'].forEach(sel => { $(sel).disabled = !replayable; });
    $('#btnNext').classList.toggle('hidden', stage !== 'wrong');
    pulse.style.display = stage === 'playing' ? 'flex' : 'none';
    prompt.className = 'prompt';
    verdict.textContent = '';

    if (stage === 'loading') {
      prompt.textContent = '加载钢琴音源…';
      verdict.textContent = 'Salamander 真实钢琴采样，首次进入需几秒';
    } else if (stage === 'error') {
      prompt.textContent = '音源加载失败';
      verdict.textContent = '检查网络后刷新页面，点「训练」重新开始';
      $('#btnReplay').disabled = true;
      $('#btnCadence').disabled = true;
    } else if (stage === 'playing') {
      prompt.textContent = '听…';
      verdict.textContent = '主和弦 I–V–I 建立调性，然后听目标音';
    } else if (stage === 'answering') {
      prompt.textContent = '这是第几级？';
      const kn = s.level.keyMode === 'C' ? 'C 大调' : KEY_NAMES[s.q.keyRoot] + ' 大调';
      verdict.textContent = `${kn} · 在琴键上按出你的答案`;
    } else if (stage === 'right') {
      const d = s.q.deg;
      prompt.textContent = `${SOLFEGE[d - 1]}（${d}）`;
      prompt.classList.add('good');
      verdict.textContent = '对了，就是这个感觉';
      const el = keys.querySelector(`.key[data-i="${d - 1}"]`);
      if (el) el.classList.add('ok');
    } else if (stage === 'wrong') {
      const d = s.q.deg;
      const ex = s.extra || {};
      prompt.textContent = `应是 ${SOLFEGE[d - 1]}（${d}）`;
      prompt.classList.add('bad');
      verdict.innerHTML = `你按的是 <b>${SOLFEGE[(ex.picked || d) - 1]}（${ex.picked || d}）</b> · 对比着再听一遍`;
      const pickedEl = ex.pickedIdx != null ? keys.querySelector(`.key[data-i="${ex.pickedIdx}"]`) : null;
      if (pickedEl) pickedEl.classList.add('bad');
      const rightEl = keys.querySelector(`.key[data-i="${d - 1}"]`);
      if (rightEl && rightEl !== pickedEl) rightEl.classList.add('hint');
    }
  }

  // ==================== 渲染：今日 ====================
  function todayStats() {
    const d = state.days[dayKey()];
    return d ? { a: d.a, c: d.c } : { a: 0, c: 0 };
  }
  function calcStreak() {
    let n = 0; const d = new Date();
    if ((state.days[dayKey(d)] || {}).a < DAILY_GOAL) d.setDate(d.getDate() - 1);
    for (let i = 0; i < 3650; i++) {
      const k = dayKey(d);
      if ((state.days[k] || {}).a >= DAILY_GOAL) { n++; d.setDate(d.getDate() - 1); } else break;
    }
    return n;
  }

  function renderHome() {
    const t = todayStats();
    const pct = clamp(t.a / DAILY_GOAL, 0, 1);
    const C = 2 * Math.PI * 50;
    const ring = $('#ringFg');
    ring.style.strokeDasharray = String(C);
    ring.style.strokeDashoffset = String(C * (1 - pct));
    $('#todayNum').textContent = String(t.a);
    $('#todayAcc').textContent = t.a ? Math.round(t.c / t.a * 100) + '%' : '—';
    $('#totalNum').textContent = state.total.answered + ' 题';
    $('#homeStreak').textContent = `连续 ${calcStreak()} 天`;

    const d = new Date();
    $('#homeDate').textContent = `${d.getMonth() + 1} 月 ${d.getDate()} 日 · 周${'日一二三四五六'[d.getDay()]}`;

    const lv = LEVELS.find(l => l.id === state.level) || LEVELS[0];
    $('#lvName').textContent = `${lv.tag} · ${lv.name}`;
    $('#lvDesc').textContent = lv.desc;
    $('#lvProgressText').textContent = `${state.unlocked} / ${LEVELS.length}`;
    $('#lvDots').innerHTML = LEVELS.map(l => `<i class="${l.id <= state.unlocked ? 'on' : ''}"></i>`).join('');

    const cta = $('#ctaStart');
    if (t.a >= DAILY_GOAL) cta.textContent = '今日已完成 · 加练一轮';
    else if (t.a > 0) cta.textContent = `继续今日练习（还差 ${DAILY_GOAL - t.a} 题）`;
    else cta.textContent = '开始今日练习';
  }

  // ==================== 渲染：我的 ====================
  function renderMe() {
    const rows = [];
    for (let d = 1; d <= 7; d++) {
      const s = state.deg[d] || { t: 0, c: 0 };
      const acc = s.t ? Math.round(s.c / s.t * 100) : 0;
      rows.push(
        `<div class="ds-row"><span class="ds-name"><b>${SOLFEGE[d - 1]}</b><em>${d}</em></span>` +
        `<div class="ds-bar"><i style="width:${s.t ? Math.max(acc, 2) : 0}%"></i></div>` +
        `<span class="ds-val">${s.t ? acc + '%' : '—'}</span><span class="ds-cnt">${s.t} 题</span></div>`
      );
    }
    $('#degStats').innerHTML = rows.join('');

    const days = []; const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const dd = new Date(now); dd.setDate(now.getDate() - i);
      const k = dayKey(dd);
      days.push({ k, a: (state.days[k] || {}).a || 0 });
    }
    const max = Math.max(DAILY_GOAL, ...days.map(x => x.a));
    $('#daysChart').innerHTML = days.map((x, i) => {
      const h = Math.round(clamp(x.a / max, 0, 1) * 54);
      const label = i === 0 ? '13天前' : i === 13 ? '今天' : '';
      return `<div class="dc-col"><div class="dc-bar ${x.a >= DAILY_GOAL ? 'on' : ''}" style="height:${Math.max(h, 3)}px"></div><span class="dc-lb">${label}</span></div>`;
    }).join('');

    renderMeSettings();
  }

  function renderMeSettings() {
    const sp = state.settings.speed, tl = state.settings.tail;
    document.querySelectorAll('#segSpeed button').forEach(b => b.classList.toggle('on', b.dataset.v === sp));
    document.querySelectorAll('#segTail button').forEach(b => b.classList.toggle('on', b.dataset.v === tl));
    const rng = $('#rngVol');
    if (rng) rng.value = String(state.settings.volume ?? 88);
  }

  // ==================== 结算浮层 ====================
  function renderSummary(s, { acc, passed, unlockedNew }) {
    const miss = {};
    s.results.filter(r => !r.ok).forEach(r => { miss[r.deg] = (miss[r.deg] || 0) + 1; });
    const missKeys = Object.keys(miss);
    const missTxt = missKeys.length
      ? '错过的音级：' + missKeys.map(d => `${SOLFEGE[d - 1]} ×${miss[d]}`).join('、')
      : '全对，零失误';
    const nextLv = LEVELS.find(l => l.id === state.level);
    let title;
    if (passed && unlockedNew && nextLv) title = `过关！解锁 ${nextLv.tag} · ${nextLv.name.split('·').pop().trim()}`;
    else if (passed) title = '过关！';
    else title = `差一点 · 答对 ${PASS} 题过关`;
    const canNext = passed && state.level > s.level.id && nextLv;

    $('#overlayBody').innerHTML =
      `<div class="ov-kicker">${s.level.tag} · ${esc(s.level.name)}</div>
       <div class="ov-score"><b>${s.correct}</b><span>/ ${ROUND_SIZE}</span></div>
       <div class="ov-title">${esc(title)}</div>
       <div class="ov-sub">正确率 ${Math.round(acc * 100)}%${s.bestCombo >= 3 ? ` · 最长连对 ${s.bestCombo}` : ''}</div>
       <div class="ov-miss">${missTxt}</div>
       <div class="ov-btns">
         ${canNext ? `<button class="cta" data-act="next" type="button">去练 ${nextLv.tag}</button>` : ''}
         <button class="cta ${canNext ? 'second' : ''}" data-act="again" type="button">${passed ? '再练一轮' : '再来一轮'}</button>
         <button class="ghost wide" data-act="home" type="button">回今日</button>
       </div>`;
    const ov = $('#overlay');
    ov.classList.remove('hidden');
  }
  function hideOverlay() { const ov = $('#overlay'); if (ov) ov.classList.add('hidden'); }

  // ==================== 视图切换 ====================
  function showView(name) {
    document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
    document.querySelectorAll('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
    const main = $('#main');
    if (main) main.scrollTop = 0;
    if (name === 'home') renderHome();
    if (name === 'me') renderMe();
    if (name === 'train') {
      if (session && session.stage !== 'done') { showTrainPlay(); renderPlay(); }
      else showTrainStart();
    }
  }

  // ==================== 音频唤醒 ====================
  function ensureAudio() {
    try {
      Audio.unlock();
      if (!Audio.ready && !Audio.loading) Audio.load().catch(() => {});
    } catch (e) {}
  }

  // ==================== 绑定 ====================
  function bindSeg(sel, key) {
    const box = $(sel);
    box.addEventListener('click', e => {
      const b = e.target.closest('button[data-v]');
      if (!b) return;
      state.settings[key] = b.dataset.v;
      save();
      renderMeSettings();
    });
  }

  function init() {
    buildKeys();

    // 全局：任意一次触摸/点击都唤醒音频并预加载（iOS 只为“手势内”的 resume 放行）
    document.addEventListener('pointerdown', ensureAudio, { capture: true });
    document.addEventListener('touchstart', ensureAudio, { capture: true, passive: true });
    document.addEventListener('click', ensureAudio, { capture: true });

    // 导航
    $('#tabbar').addEventListener('click', e => {
      const b = e.target.closest('button[data-tab]');
      if (b) showView(b.dataset.tab);
    });

    // 今日 CTA
    $('#ctaStart').addEventListener('click', () => {
      ensureAudio();
      showView('train');
      T.start(clamp(state.level, 1, state.unlocked));
    });

    // 训练起手
    $('#lvChips').addEventListener('click', e => {
      const c = e.target.closest('.chip');
      if (!c || c.disabled) return;
      pickLevel = Number(c.dataset.lv);
      renderTrainStart();
    });
    $('#btnStartRound').addEventListener('click', () => {
      ensureAudio();
      T.start(pickLevel || clamp(state.level, 1, state.unlocked));
    });

    // 训练操作
    $('#btnReplay').addEventListener('click', () => T.replay());
    $('#btnCadence').addEventListener('click', () => T.recadence());
    $('#btnNext').addEventListener('click', () => {
      if (session && session.stage === 'wrong') T.advance();
    });

    // 结算按钮
    $('#overlay').addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const act = b.dataset.act;
      hideOverlay();
      if (act === 'next') {
        T.start(clamp(state.level, 1, state.unlocked));
      } else if (act === 'again') {
        T.start(session ? session.level.id : state.level);
      } else if (act === 'home') {
        if (session) session.stage = 'done';
        showView('home');
      }
    });

    // 设置
    bindSeg('#segSpeed', 'speed');
    bindSeg('#segTail', 'tail');
    $('#rngVol').addEventListener('input', e => {
      Audio.setVolume(Number(e.target.value));
    });

    showView('home');
    renderMe();

    // Service Worker
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(() => {});
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // 调试钩子（自动化验收用，不影响正常使用）
  window.__tgdn = { get state() { return state; }, get session() { return session; }, T, Audio };
})();
