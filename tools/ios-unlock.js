// iOS WKWebView 音频解锁补丁：在每次触摸/点击（capture 阶段，手势内）创建/恢复引擎的 AudioContext。
// WKWebView 只允许在用户手势的同步调用链里 resume；主程序自己的 init 可能落在 await 之后的手势外，
// 这里是一道保险：任意手势都同步 init + resume 一次。
(function () {
  function unlock() {
    try {
      var a = window.earTrainerApp && window.earTrainerApp.audio;
      if (a) {
        a.init();
        if (a.ctx && a.ctx.state !== 'running') a.ctx.resume().catch(function () {});
      }
    } catch (e) {}
  }
  ['pointerdown', 'touchstart', 'click'].forEach(function (t) {
    document.addEventListener(t, unlock, true);
  });
  window.addEventListener('load', function () { setTimeout(unlock, 200); });
})();
