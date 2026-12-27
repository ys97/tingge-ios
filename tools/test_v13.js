// v1.3 验收：原生发声桥接（WKWebView 消息）、试听按钮、无 AudioContext 创建
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('C:/Users/YU/.workbuddy/skills/playwright-browser-use/node_modules/playwright-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ROOT = path.resolve(__dirname, '..', 'ios-build', 'web');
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
  await new Promise(r => server.listen(8791, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  // 模拟 WKWebView 的原生消息处理器
  await page.addInitScript(() => {
    window.__TG_IOS__ = true;
    window.__tgMsgs = [];
    window.__tgAC = 0;
    window.webkit = { messageHandlers: { tgAudio: { postMessage: m => window.__tgMsgs.push(m) } } };
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const Patched = function (...a) { window.__tgAC++; return new AC(...a); };
      Patched.prototype = AC.prototype;
      window.AudioContext = Patched;
      window.webkitAudioContext = Patched;
    }
  });

  await page.goto('http://127.0.0.1:8791/index.html', { waitUntil: 'load' });
  await page.waitForSelector('#tg-audio-btn', { timeout: 15000 });
  await sleep(600);

  console.log('native bridge:', await page.evaluate(() => ({
    flag: window.__TG_NATIVE_AUDIO__,
    hooks: typeof window.earTrainerApp.audio.playMidiNote,
    statusMsgs: window.__tgMsgs.filter(m => m.cmd === 'status').length,
    audioContextCreated: window.__tgAC,
    btnText: document.getElementById('tg-audio-btn').textContent.trim(),
  })));

  // 模拟 Swift 状态回报
  await page.evaluate(() => window.__tgAudioStatus &&
    window.__tgAudioStatus({ engine: 'running', category: 'AVAudioSessionCategoryPlayback', active: true, samples: 30, voices: 16, deviceVolume: 0.7, error: '' }));
  console.log('status text:', await page.textContent('#tg-audio-status'));

  await page.click('#tg-audio-btn');
  await sleep(200);
  console.log('test click messages:', await page.evaluate(() => window.__tgMsgs.filter(m => m.cmd === 'test')));

  await page.screenshot({ path: path.resolve(__dirname, '..', 'shots', '50-v13-hub.png') });

  // 进入第 0 阶，检查全部发声都转成原生 note 消息
  await page.click('[data-tg-preset="0"]');
  await page.waitForFunction(() => !document.getElementById('screen-practice').classList.contains('hidden'), null, { timeout: 10000 });
  await sleep(2500);
  const notes = await page.evaluate(() => ({
    total: window.__tgMsgs.filter(m => m.cmd === 'note').length,
    first: window.__tgMsgs.filter(m => m.cmd === 'note').slice(0, 8),
    audioContextCreated: window.__tgAC,
  }));
  console.log('native notes:', JSON.stringify(notes));

  console.log('errors:', errs);
  await browser.close();
  server.close();
})().catch(e => { console.error(e); server.close(); process.exit(1); });
