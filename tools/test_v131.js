// v1.3.1 验收：App 风格大字 + 新手两步引导 + 只留 2 个大按钮 + 原生桥接
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('C:/Users/YU/.workbuddy/skills/playwright-browser-use/node_modules/playwright-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ROOT = path.resolve(__dirname, '..', 'ios-build', 'web');
const SHOTS = path.resolve(__dirname, '..', 'shots');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mp3': 'audio/mpeg', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(8792, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.addInitScript(() => {
    window.__TG_IOS__ = true;
    window.__tgMsgs = [];
    window.__tgAC = 0;
    window.webkit = { messageHandlers: { tgAudio: { postMessage: m => window.__tgMsgs.push(m) } } };
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const P = function (...a) { window.__tgAC++; return new AC(...a); };
      P.prototype = AC.prototype;
      window.AudioContext = P; window.webkitAudioContext = P;
    }
  });

  await page.goto('http://127.0.0.1:8792/index.html', { waitUntil: 'load' });
  await page.waitForSelector('#tg-audio-btn', { timeout: 15000 });
  await page.evaluate(() => window.__tgAudioStatus && window.__tgAudioStatus({
    engine: 'running', active: true, samples: 30, deviceVolume: 0.7, error: ''
  }));
  await sleep(400);
  await page.screenshot({ path: path.join(SHOTS, '60-v131-hub.png') });
  console.log('hub font:', await page.evaluate(() => ({
    title: getComputedStyle(document.querySelector('.hub-section-title')).fontSize,
    btn: getComputedStyle(document.querySelector('#tg-audio-btn')).fontSize,
    step: getComputedStyle(document.querySelector('#tg-begin .tg-name')).fontSize,
    status: document.getElementById('tg-audio-status').textContent
  })));

  // 第 0 阶
  await page.click('[data-tg-preset="0"]');
  await page.waitForFunction(() => !document.getElementById('screen-practice').classList.contains('hidden'), null, { timeout: 10000 });
  await sleep(600);
  await page.screenshot({ path: path.join(SHOTS, '61-v131-demo.png') });
  console.log('beginner demo:', await page.evaluate(() => ({
    beginner: document.body.classList.contains('tg-beginner'),
    guide: document.getElementById('tg-guide-tip')?.textContent,
    step1: document.getElementById('tg-step-1')?.className,
    step2: document.getElementById('tg-step-2')?.className,
    visibleKeys: [...document.querySelectorAll('.piano-key')].filter(k => getComputedStyle(k).display !== 'none').map(k => k.dataset.semitone + ':' + k.textContent.trim().replace(/\s+/g, ' ')),
    resolutionNodesHidden: getComputedStyle(document.getElementById('resolution-nodes')).display === 'none',
    mainFont: getComputedStyle(document.getElementById('orb-main-label')).fontSize,
    keyFont: getComputedStyle(document.querySelector('.piano-key:not(.tg-hide) .key-primary-label')).fontSize,
    nativeNotes: window.__tgMsgs.filter(m => m.cmd === 'note').length,
    ac: window.__tgAC
  })));

  // 等进入作答状态
  await page.waitForFunction(() => {
    const a = window.earTrainerApp;
    return a && a.awaitingAnswer === true && a.isBusyPlaying === false && a._tgDemoLeft === 0;
  }, null, { timeout: 60000 });
  await sleep(300);
  await page.screenshot({ path: path.join(SHOTS, '62-v131-answer.png') });
  console.log('answer state:', await page.evaluate(() => ({
    main: document.getElementById('orb-main-label')?.textContent,
    sub: document.getElementById('orb-sub-label')?.textContent,
    tip: document.getElementById('tg-guide-tip')?.textContent
  })));

  console.log('errors:', errs);
  await browser.close();
  server.close();
})().catch(e => { console.error(e); server.close(); process.exit(1); });
