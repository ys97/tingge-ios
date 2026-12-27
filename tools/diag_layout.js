// 全页面显示诊断：390x844 逐页截图 + 裁切/溢出检测 + 随机性抽样
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('C:/Users/YU/.workbuddy/skills/playwright-browser-use/node_modules/playwright-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ROOT = path.resolve(__dirname, '..', 'ios-build', 'web');
const SHOTS = path.resolve(__dirname, '..', 'shots');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});

const probe = () => {
  const vw = innerWidth, vh = innerHeight;
  const bad = [];
  document.querySelectorAll('button, .node-name, .note-name, .stats, .status-text, h1, h2, p, .final-score').forEach(el => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const cs = getComputedStyle(el);
    const clippedX = el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== 'visible';
    const clippedY = el.scrollHeight > el.clientHeight + 1 && cs.overflowY !== 'visible';
    const outside = r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1;
    if (clippedX || clippedY || outside) {
      bad.push({ tag: el.tagName, cls: el.className, text: (el.textContent || '').trim().slice(0, 24),
        scroll: [el.scrollWidth, el.clientWidth, el.scrollHeight, el.clientHeight],
        rect: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)],
        clippedX, clippedY, outside });
    }
  });
  return { bad, docScrollW: document.documentElement.scrollWidth, docScrollH: document.documentElement.scrollHeight, vw, vh };
};

(async () => {
  await new Promise(r => server.listen(8796, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'msedge' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.addInitScript(() => {
    window.__TG_IOS__ = true;
    window.__tgMsgs = [];
    window.webkit = { messageHandlers: { tgAudio: { postMessage: m => window.__tgMsgs.push(m) } } };
  });
  await page.goto('http://127.0.0.1:8796/index.html', { waitUntil: 'load' });
  await page.waitForSelector('.level-map');
  await sleep(300);
  console.log('MENU', JSON.stringify(await page.evaluate(probe)));
  await page.screenshot({ path: path.join(SHOTS, 'diag-menu.png') });

  const order = [0, 1, 2, 4, 5, 9];
  for (const lv of order) {
    await page.goto('http://127.0.0.1:8796/index.html', { waitUntil: 'load' });
    await page.waitForSelector('.level-node');
    await page.locator('.level-node').filter({ hasText: 'L' + lv }).click();
    await sleep(150);
    console.log('INTRO-' + lv, JSON.stringify(await page.evaluate(probe)));
    await page.screenshot({ path: path.join(SHOTS, `diag-intro-${lv}.png`) });
    await page.click('.primary-btn');
    await page.waitForFunction(() => {
      const s = document.querySelector('.status-text');
      return s && !/正在播放|准备好/.test(s.textContent);
    }, null, { timeout: 25000 });
    await sleep(150);
    console.log('PLAY-' + lv, JSON.stringify(await page.evaluate(probe)), 'status=', (await page.locator('.status-text').textContent()).trim());
    await page.screenshot({ path: path.join(SHOTS, `diag-play-${lv}.png`) });
  }

  // L5 连续 8 次进入，检查参考音是否变化
  const refs = [];
  for (let i = 0; i < 8; i++) {
    await page.goto('http://127.0.0.1:8796/index.html', { waitUntil: 'load' });
    await page.waitForSelector('.level-node');
    await page.locator('.level-node').filter({ hasText: 'L5' }).click();
    await page.click('.primary-btn');
    await page.waitForFunction(() => /参考音是/.test(document.querySelector('.status-text')?.textContent || ''), null, { timeout: 20000 });
    refs.push((await page.locator('.status-text').textContent()).trim());
  }
  console.log('L5 refs x8:', refs.join(' | '));
  console.log('errors:', errs);
  await browser.close();
  server.close();
})().catch(e => { console.error(e); server.close(); process.exit(1); });
