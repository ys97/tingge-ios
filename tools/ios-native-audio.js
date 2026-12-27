/* 听歌能弹 · iOS 原生发声桥接（v1.3.0）
   把 FunctionalAudioEngine 的全部发声入口接管到 Swift NativePiano：
   playMidiNote(midi,dur,vel,offset) -> WKScriptMessageHandler(tgAudio) -> AVAudioEngine
   彻底绕开 WKWebView 的 WebAudio 音频通道（该通道在部分 TrollStore/未签名环境下无声）。
   仅运行于 App 内；浏览器打开同一份网页时自动保持原 WebAudio 行为。 */
(function () {
  'use strict';
  if (!window.__TG_IOS__ || !window.webkit || !window.webkit.messageHandlers ||
      !window.webkit.messageHandlers.tgAudio) return;

  window.__TG_NATIVE_AUDIO__ = true;

  function send(obj) {
    try { window.webkit.messageHandlers.tgAudio.postMessage(obj); } catch (e) {}
  }

  // ---- 拦截 FunctionalAudioEngine 构造，第一时间接管发声 ----
  var hooked = false;
  function patchEngine(Ctor) {
    if (!Ctor || !Ctor.prototype || hooked) return;
    hooked = true;
    var p = Ctor.prototype;

    // 原生模式下不再创建任何 AudioContext，避免 WebView 音频栈产生干扰
    p.init = function () {};
    p.setInstrument = function () {};

    p.playMidiNote = function (midi, duration, velocity, startTimeOffset) {
      send({
        cmd: 'note',
        midi: Math.round(Number(midi) || 60),
        dur: Number(duration) || 0.8,
        vel: velocity == null ? 0.85 : Number(velocity),
        delay: Number(startTimeOffset) || 0
      });
    };

    var origStopAll = p.stopAll;
    p.stopAll = function () {
      try {
        if (this.activeScheduledTimers) {
          this.activeScheduledTimers.forEach(function (id) { clearTimeout(id); });
          this.activeScheduledTimers = [];
        }
        if (origStopAll) origStopAll.call(this);
      } catch (e) {}
      send({ cmd: 'stop' });
    };

    p.setVolume = function (v) {
      send({ cmd: 'volume', v: Number(v) });
    };
  }

  var _FAE;
  Object.defineProperty(window, 'FunctionalAudioEngine', {
    configurable: true,
    enumerable: true,
    get: function () { return _FAE; },
    set: function (v) { _FAE = v; patchEngine(v); }
  });

  // 兜底：若其它方式定义了类，DOMContentLoaded 后再尝试一次
  document.addEventListener('DOMContentLoaded', function () {
    patchEngine(window.FunctionalAudioEngine);
    setTimeout(function () { patchEngine(window.FunctionalAudioEngine); }, 200);
  });

  // ---- 首页「试听声音」自检按钮 + 状态回报 ----
  var CSS = [
    '#tg-audio-test{margin:0 0 12px;padding:14px 16px;border-radius:14px;background:var(--bg-surface,#1b1b1e);border:1px solid var(--border-hairline,#2c2c31);border-left:3px solid #4caf7d;}',
    '#tg-audio-test .tg-audio-btn{width:100%;padding:12px 14px;border-radius:10px;border:0;cursor:pointer;background:#2f7d5b;color:#fff;font:700 15px/1.3 "Microsoft YaHei",system-ui,sans-serif;letter-spacing:.02em;}',
    '#tg-audio-test .tg-audio-btn:active{transform:scale(.985);background:#27694c;}',
    '#tg-audio-test .tg-audio-status{margin-top:8px;font-size:12px;line-height:1.45;color:var(--text-secondary,#9d9b96);}',
    '#tg-audio-test .tg-audio-status.ok{color:#7bdcb0;}',
    '#tg-audio-test .tg-audio-status.bad{color:#f08a7a;}'
  ].join('\n');

  window.__tgAudioStatus = function (s) {
    var el = document.getElementById('tg-audio-status');
    if (!el) return;
    var ok = s.active && Number(s.samples) > 0;
    el.className = 'tg-audio-status ' + (ok ? 'ok' : 'bad');
    if (ok) {
      el.textContent = '声音已就绪 · ' + s.samples + ' 个真实钢琴采样 · 手机音量 ' +
        Math.round((Number(s.deviceVolume) || 0) * 100) + '%';
    } else {
      el.textContent = '声音通道未就绪（采样 ' + Number(s.samples || 0) +
        ' 个，手机音量 ' + Math.round((Number(s.deviceVolume) || 0) * 100) + '%）。' +
        (s.error ? '原因：' + s.error : '请再点一次试听按钮。');
    }
  };

  function injectTestCard() {
    var host = document.getElementById('tg-begin') || document.getElementById('curriculum-list');
    if (!host || document.getElementById('tg-audio-test')) return;
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    var box = document.createElement('div');
    box.id = 'tg-audio-test';
    box.innerHTML =
      '<button type="button" class="tg-audio-btn" id="tg-audio-btn">🔊 点我试听声音（C · E · G）</button>' +
      '<div class="tg-audio-status" id="tg-audio-status">如果听不到，先按音量键调大媒体音量，再点本按钮。</div>';
    host.parentNode.insertBefore(box, host);
    document.getElementById('tg-audio-btn').addEventListener('click', function () {
      var st = document.getElementById('tg-audio-status');
      if (st) { st.className = 'tg-audio-status'; st.textContent = '正在播放 C · E · G…'; }
      send({ cmd: 'test' });
    });
    send({ cmd: 'status' });
  }

  document.addEventListener('DOMContentLoaded', function () {
    injectTestCard();
    setTimeout(injectTestCard, 400);
    var obs = new MutationObserver(function () { injectTestCard(); });
    obs.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { obs.disconnect(); }, 6000);
  });
})();
