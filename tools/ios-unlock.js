// iOS WebAudio 发声修复（注入在 <head> 最先执行）
// 背景：
// 1) iOS 上 WebAudio 默认走 "ambient" 会话，跟静音键走；而且 WKWebView 在独立 WebContent 进程里，
//    宿主 App 里设的 AVAudioSession.playback 传不进去（WebKit bug 167788）。
//    → 页面里自己声明 navigator.audioSession.type = 'playback'（iOS 16.4+/17+），
//      并用一个静音循环 <audio> 把 WKWebView 的会话顶到 playback 媒体通道（老系统也有效，经典解法）。
// 2) AudioContext 只能在用户手势的同步调用栈里 resume。
//    → 每个触摸/点击/按键的 capture 阶段同步 resume 所有 context + 播 1 个静音 buffer。
(function () {
  'use strict';
  var SILENT_URI = '__SILENT_URI__';
  var contexts = [];

  // 捕获所有 AudioContext（含程序稍后创建的）
  try {
    var OrigAC = window.AudioContext || window.webkitAudioContext;
    if (OrigAC && !OrigAC.__tgPatched) {
      var Patched = function (opts) {
        var c = new OrigAC(opts);
        try { contexts.push(c); } catch (e) {}
        return c;
      };
      Patched.prototype = OrigAC.prototype;
      try { Object.setPrototypeOf(Patched, OrigAC); } catch (e) {}
      Patched.__tgPatched = true;
      window.AudioContext = Patched;
      window.webkitAudioContext = Patched;
    }
  } catch (e) {}

  function setPlaybackSession() {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback';
    } catch (e) {}
  }

  var silentEl = null;
  var silentTried = false;
  function ensureSilentElement() {
    try {
      if (!silentEl) {
        if (!document.body) return null;
        silentEl = document.createElement('audio');
        silentEl.id = 'tg-silent-session';
        silentEl.setAttribute('playsinline', '');
        silentEl.setAttribute('webkit-playsinline', '');
        silentEl.preload = 'auto';
        silentEl.loop = true;
        silentEl.volume = 1; // 文件本身是全静音，不发声
        silentEl.src = SILENT_URI;
        silentEl.style.position = 'absolute';
        silentEl.style.width = '1px';
        silentEl.style.height = '1px';
        silentEl.style.opacity = '0';
        silentEl.style.pointerEvents = 'none';
        document.body.appendChild(silentEl);
      }
      var p = silentEl.play();
      if (p && p.catch) p.catch(function () {});
      silentTried = true;
    } catch (e) {}
    return silentEl;
  }

  function resumeContext(c) {
    try {
      if (!c) return;
      if (c.state !== 'running') {
        var r = c.resume();
        if (r && r.catch) r.catch(function () {});
      }
      // 手势内真正播一个 1 帧静音 buffer，强制音频线程启动
      var buf = c.createBuffer(1, 1, c.sampleRate);
      var src = c.createBufferSource();
      src.buffer = buf;
      src.connect(c.destination);
      src.start(0);
    } catch (e) {}
  }

  // 必须在手势同步调用链里执行
  window.__tgUnlockAudio = function () {
    setPlaybackSession();
    ensureSilentElement();
    // 先让训练器自己的引擎 init（首次会在手势内创建 AudioContext）
    try {
      var a = window.earTrainerApp && window.earTrainerApp.audio;
      if (a && typeof a.init === 'function') a.init();
    } catch (e) {}
    for (var i = 0; i < contexts.length; i++) resumeContext(contexts[i]);
  };

  var events = ['pointerdown', 'touchstart', 'touchend', 'mousedown', 'click', 'keydown'];
  events.forEach(function (t) {
    window.addEventListener(t, window.__tgUnlockAudio, { capture: true, passive: true });
  });

  // 页面可见性变化 / 回到前台：重新声明会话并恢复静音播放与所有 context
  function revive() {
    setPlaybackSession();
    try {
      if (silentEl && silentEl.paused) {
        var p = silentEl.play();
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) {}
    for (var i = 0; i < contexts.length; i++) resumeContext(contexts[i]);
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) setTimeout(revive, 120);
  });
  window.addEventListener('pageshow', function () { setTimeout(revive, 120); });
  window.addEventListener('focus', function () { setTimeout(revive, 120); });

  // 其他 API 可能把会话切回 auto；持续声明 playback（iOS 16.4+ 无副作用）
  setInterval(setPlaybackSession, 800);
  document.addEventListener('DOMContentLoaded', setPlaybackSession);
})();
