// v1.4.0 验收：ear_training 现成关卡 + 原生 freq 桥接 + App 风格大字号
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
  await new Promise(r => server.listen(8793, '127.0.0.1', r));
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

  await page.goto('http://127.0.0.1:8793/index.html', { waitUntil: 'load' });
  await page.waitForSelector('.level-map', { timeout: 15000 });
  await sleep(400);
  await page.screenshot({ path: path.join(SHOTS, '70-v140-menu.png') });
  console.log('menu:', await page.evaluate(() => ({
    title: document.title,
    nodes: [...document.querySelectorAll('.level-node')].map(n => n.textContent.trim().replace(/\s+/g, ' ')),
    nodeFont: getComputedStyle(document.querySelector('.node-name') || document.body).fontSize,
    ac: window.__tgAC
  })));

  // 进入 Level 0
  await page.click('.level-node');
  await sleep(300);
  await page.screenshot({ path: path.join(SHOTS, '71-v140-intro.png') });
  console.log('intro:', await page.evaluate(() => document.querySelector('.intro')?.innerText.replace(/\s+/g, ' ').trim()));

  await page.click('.primary-btn');
  await page.waitForFunction(() => {
    const s = document.querySelector('.status-text');
    return s && !/正在播放|准备好/.test(s.textContent);
  }, null, { timeout: 20000 });
  await sleep(300);
  await page.screenshot({ path: path.join(SHOTS, '72-v140-level0.png') });
  console.log('level0:', await page.evaluate(() => ({
    status: document.querySelector('.status-text')?.textContent,
    statusFont: getComputedStyle(document.querySelector('.status-text')).fontSize,
    buttons: [...document.querySelectorAll('.pitch-btn')].map(b => b.textContent.trim()),
    btnFont: getComputedStyle(document.querySelector('.pitch-btn')).fontSize,
    nativeMsgs: window.__tgMsgs,
    ac: window.__tgAC
  })));

  await page.click('.pitch-btn');
  await sleep(300);
  console.log('after answer:', await page.evaluate(() => document.querySelector('.status-text')?.textContent));
  console.log('errors:', errs);
  await browser.close();
  server.close();
})().catch(e => { console.error(e); server.close(); process.exit(1); });
