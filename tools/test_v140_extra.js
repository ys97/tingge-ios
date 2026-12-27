// v1.4.0 补充验收：Level 1 单音辨认、Level 9 中文歌曲旋律听写
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('C:/Users/YU/.workbuddy/skills/playwright-browser-use/node_modules/playwright-core');
const ROOT = path.resolve(__dirname, '..', 'ios-build', 'web');
const SHOTS = path.resolve(__dirname, '..', 'shots');
const M = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mp3': 'audio/mpeg' };
const s = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.join(ROOT, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': M[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(r);
});
(async () => {
  await new Promise(r => s.listen(8794, '127.0.0.1', r));
  const b = await chromium.launch({ channel: 'msedge' });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await p.addInitScript(() => {
    window.__TG_IOS__ = true; window.__tgMsgs = [];
    window.webkit = { messageHandlers: { tgAudio: { postMessage: m => window.__tgMsgs.push(m) } } };
    localStorage.setItem('ear_training_completed_levels', JSON.stringify([0,1,2,3,4,5,6,7,8]));
  });
  await p.goto('http://127.0.0.1:8794/index.html', { waitUntil: 'load' });
  await p.waitForSelector('.level-node');

  await p.locator('.level-node').nth(1).click();
  await p.click('.primary-btn');
  await p.waitForFunction(() => /请选择你听到的音符/.test(document.querySelector('.status-text')?.textContent || ''), null, { timeout: 20000 });
  await p.screenshot({ path: path.join(SHOTS, '73-v140-level1.png') });
  console.log('L1:', await p.evaluate(() => ({
    status: document.querySelector('.status-text').textContent,
    notes: [...document.querySelectorAll('.note-btn')].map(n => n.textContent.trim().replace(/\s+/g, ' ')),
    msgs: window.__tgMsgs
  })));

  await p.click('.back-link');
  await p.locator('.level-node').nth(4).click();
  await p.click('.primary-btn');
  await new Promise(r => setTimeout(r, 400));
  await p.screenshot({ path: path.join(SHOTS, '74-v140-level9.png') });
  console.log('L9 intro:', await p.evaluate(() => document.querySelector('.intro')?.innerText.replace(/\s+/g, ' ').trim()));
  await b.close(); s.close();
})().catch(e => { console.error(e); s.close(); process.exit(1); });
