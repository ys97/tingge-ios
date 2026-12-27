// v1.4.2 验收：全页面排版无溢出/裁切 + 相邻两局首题随机不重复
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
    if (!r.width || !r.height) return;
    const cs = getComputedStyle(el);
    const outside = r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1;
    const clipped = (el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== 'visible') ||
                    (el.scrollHeight > el.clientHeight + 1 && cs.overflowY !== 'visible');
    if (outside || clipped) bad.push({ cls: el.className, text: el.textContent.trim().slice(0, 20), outside, clipped });
  });
  // 按钮内文字是否越出按钮边框（button overflow 默认 visible，需要显式比对）
  document.querySelectorAll('.level-node, .note-btn, .pitch-btn').forEach(b => {
    const br = b.getBoundingClientRect();
    b.querySelectorAll('.node-name, .note-name, .note-val').forEach(c => {
      const cr = c.getBoundingClientRect();
      if (cr.left < br.left - 1 || cr.right > br.right + 1 || cr.top < br.top - 1 || cr.bottom > br.bottom + 1) {
        bad.push({ cls: 'TEXT-OVERFLOW:' + b.className, text: c.textContent.trim(), child: [cr.left, cr.right], btn: [br.left, br.right] });
      }
    });
  });
  return { bad, docScrollW: document.documentElement.scrollWidth, docScrollH: document.documentElement.scrollHeight, vw, vh };
};

const openLevel = async (page, id) => {
  await page.goto('http://127.0.0.1:8798/index.html', { waitUntil: 'load' });
  await page.waitForSelector('.level-node');
  await page.locator('.level-node').filter({ hasText: 'L' + id }).click();
};

const waitAnswer = async (page) => {
  await page.click('.primary-btn');
  await page.waitForFunction(() => {
    const s = document.querySelector('.status-text');
    return s && !/正在播放|准备好/.test(s.textContent);
  }, null, { timeout: 25000 });
};

(async () => {
  await new Promise(r => server.listen(8798, '127.0.0.1', r));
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

  await page.goto('http://127.0.0.1:8798/index.html', { waitUntil: 'load' });
  await page.waitForSelector('.level-map');
  console.log('MENU', JSON.stringify(await page.evaluate(probe)));
  await page.screenshot({ path: path.join(SHOTS, '80-v142-menu.png') });

  await openLevel(page, 0);
  console.log('INTRO-0', JSON.stringify(await page.evaluate(probe)));
  await page.screenshot({ path: path.join(SHOTS, '81-v142-intro.png') });
  await waitAnswer(page);
  console.log('PLAY-0', JSON.stringify(await page.evaluate(probe)));
  await page.screenshot({ path: path.join(SHOTS, '82-v142-level0.png') });

  // 答题反馈页
  await page.click('.pitch-btn');
  await sleep(200);
  console.log('FEEDBACK-0', JSON.stringify(await page.evaluate(probe)), 'status=', (await page.locator('.status-text').textContent()).trim());
  await page.screenshot({ path: path.join(SHOTS, '83-v142-feedback.png') });

  await openLevel(page, 1);
  await waitAnswer(page);
  console.log('PLAY-1', JSON.stringify(await page.evaluate(probe)));
  await page.screenshot({ path: path.join(SHOTS, '84-v142-level1.png') });

  await openLevel(page, 2);
  await waitAnswer(page);
  await page.click('.note-btn');
  await sleep(150);
  console.log('PLAY-2-SEQ', JSON.stringify(await page.evaluate(probe)));
  await page.screenshot({ path: path.join(SHOTS, '85-v142-level2-seq.png') });

  await openLevel(page, 5);
  await waitAnswer(page);
  console.log('PLAY-5', JSON.stringify(await page.evaluate(probe)));
  await page.screenshot({ path: path.join(SHOTS, '86-v142-level5.png') });

  await openLevel(page, 9);
  await waitAnswer(page);
  console.log('PLAY-9', JSON.stringify(await page.evaluate(probe)));
  await page.screenshot({ path: path.join(SHOTS, '87-v142-level9.png') });

  // 快速跑完 L0 10 轮，检查结算页
  await openLevel(page, 0);
  await page.click('.primary-btn');
  for (let i = 0; i < 10; i++) {
    await page.waitForFunction(() => {
      const s = document.querySelector('.status-text');
      return s && !/正在播放|准备好/.test(s.textContent);
    }, null, { timeout: 25000 });
    await page.click('.pitch-btn');
    await sleep(2150);
  }
  await page.waitForSelector('.game-result', { timeout: 5000 });
  console.log('RESULT', JSON.stringify(await page.evaluate(probe)));
  await page.screenshot({ path: path.join(SHOTS, '88-v142-result.png') });

  // 随机性：连续 6 局 L0 首题两音频率签名不重复
  const sigs = [];
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => { window.__tgMsgs = []; });
    await openLevel(page, 0);
    await page.click('.primary-btn');
    await page.waitForFunction(() => window.__tgMsgs.length >= 2, null, { timeout: 10000 });
    const freqs = (await page.evaluate(() => window.__tgMsgs.slice(0, 2).map(m => m.freq.toFixed(2)))).join('-');
    sigs.push(freqs);
  }
  let dupAdjacent = 0;
  for (let i = 1; i < sigs.length; i++) if (sigs[i] === sigs[i - 1]) dupAdjacent++;
  console.log('L0 first-question sigs:', sigs.join(' | '), '| adjacent dup =', dupAdjacent);
  console.log('errors:', errs);
  await browser.close();
  server.close();
})().catch(e => { console.error(e); server.close(); process.exit(1); });
