/* 听歌能弹 · 新手两步引导（仅 iOS App 内生效）
   解决「看不懂要听什么」：
   1) 练习区顶部显示明确的两步：① 先听主和弦找 Do → ② 再听一个音选它是谁
   2) 底部只保留本阶可选的大按钮（第 0 阶只有 Do / Mi 两个），不再是一整排小琴键
   3) 大白话提示随示范/作答/对错实时更新，隐藏原版「功能倾向…」等术语 */
(function () {
  'use strict';
  if (!window.__TG_IOS__) return;

  var PRESET_DEGREES = [[0, 4], [0, 4, 7], [0, 2, 4, 5]];
  var PRESET_LABELS = ['Do / Mi', 'Do / Mi / Sol', 'Do / Re / Mi / Fa'];
  var activeDegrees = null;

  function $(id) { return document.getElementById(id); }

  // 在用户点「新手起步」某阶时（捕获阶段，早于 tutor 的 click）记录该阶允许的选项
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-tg-preset]') : null;
    if (t) activeDegrees = PRESET_DEGREES[parseInt(t.dataset.tgPreset, 10) || 0];
    if (e.target && e.target.closest && e.target.closest('#btn-back-hub')) activeDegrees = null;
  }, true);

  function ensureUI() {
    var stage = $('single-note-stage');
    if (!stage || $('tg-guide-bar')) return;

    var bar = document.createElement('div');
    bar.className = 'tg-guide-bar';
    bar.id = 'tg-guide-bar';
    bar.innerHTML =
      '<div class="tg-guide-step" id="tg-step-1"><b>1</b><span>先听主和弦，记住 Do 的声音</span></div>' +
      '<div class="tg-guide-step" id="tg-step-2"><b>2</b><span>再听一个音，点下面按钮选它是谁</span></div>';
    stage.insertBefore(bar, stage.firstChild);

    var tip = document.createElement('div');
    tip.className = 'tg-guide-tip';
    tip.id = 'tg-guide-tip';
    tip.innerHTML = '点「<b>再听一遍</b>」可以重新听这个音';
    stage.appendChild(tip);
  }

  function filterKeys() {
    document.querySelectorAll('.piano-key').forEach(function (k) {
      var raw = parseInt(k.dataset.semitone || '0', 10);
      if (!activeDegrees) { k.classList.remove('tg-hide'); return; }
      // 高八度 Do（semitone=12）在入门二选一/三选一里不显示
      var show = raw < 12 && activeDegrees.indexOf(raw) >= 0;
      k.classList.toggle('tg-hide', !show);
    });
  }

  function sync() {
    var practice = $('screen-practice');
    var isBeginner = !!(practice && !practice.classList.contains('hidden') && activeDegrees);
    document.body.classList.toggle('tg-beginner', isBeginner);
    if (isBeginner) document.body.setAttribute('data-tg-degrees', activeDegrees.join(','));
    else document.body.removeAttribute('data-tg-degrees');
    ensureUI();
    if (isBeginner) {
      filterKeys();
      var replay = $('replay-note-label');
      if (replay) replay.textContent = '再听一遍';
      updateGuide();
    }
  }

  function updateGuide() {
    var s1 = $('tg-step-1'), s2 = $('tg-step-2'), tip = $('tg-guide-tip');
    var main = $('orb-main-label'), sub = $('orb-sub-label');
    if (!s1 || !s2 || !tip) return;
    var m = main ? main.textContent || '' : '';
    var s = sub ? sub.textContent || '' : '';
    var names = activeDegrees ? PRESET_LABELS[PRESET_DEGREES.indexOf(activeDegrees)] || 'Do / Mi' : '';

    s1.className = 'tg-guide-step';
    s2.className = 'tg-guide-step';
    var html = '点「<b>再听一遍</b>」可以重新听这个音';

    if (/主和弦/.test(m)) {
      s1.classList.add('active');
      html = '正在听 <b>Do 的家</b>（主和弦），把 Do 记在心里';
    } else if (/示范/.test(s)) {
      s1.classList.add('done');
      s2.classList.add('active');
      html = '<b>示范</b>：听这个音，再看它怎样回到 Do（不用作答）';
    } else if (/是这样落到|再试一次|听：/.test(s)) {
      s1.classList.add('done');
      s2.classList.add('active');
      html = '听它回到 <b>Do</b> 的感觉，然后再试一次';
    } else if (m === '?') {
      s1.classList.add('done');
      s2.classList.add('active');
      html = '现在听一个音：它是 <b>' + names + '</b> 里的哪一个？';
      var plain = '点下面大按钮，选出你听到的音';
      if (sub && sub.textContent !== plain) { sub.textContent = plain; return; }
    } else if (/答对|正确|✓/.test(s) || /[1-7] ·/.test(m)) {
      s1.classList.add('done');
      s2.classList.add('done');
      html = '这就是 <b>' + m + '</b>，记住它回到 Do 的感觉';
    } else {
      s1.classList.add('active');
    }
    tip.innerHTML = html;
  }

  // 观察页面切换与提示文案变化
  function watch() {
    var practice = $('screen-practice');
    if (practice) {
      new MutationObserver(sync).observe(practice, { attributes: true, attributeFilter: ['class'] });
    }
    var main = $('orb-main-label'), sub = $('orb-sub-label');
    if (main) new MutationObserver(updateGuide).observe(main, { childList: true, characterData: true, subtree: true });
    if (sub) new MutationObserver(updateGuide).observe(sub, { childList: true, characterData: true, subtree: true });
  }

  document.addEventListener('DOMContentLoaded', function () {
    setTimeout(function () { watch(); sync(); }, 100);
    setTimeout(function () { watch(); sync(); }, 600);
  });
})();
