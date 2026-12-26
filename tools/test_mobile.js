// 移动端验收脚本：node tools/test_mobile.js
const path = require('path');
const fs = require('fs');
const { chromium } = require('C:/Users/YU/.workbuddy/skills/playwright-browser-use/node_modules/playwright-core');

const BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const OUT = path.resolve(__dirname, '..', 'shots');
fs.mkdirSync(OUT, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let browser;
  for (const channel of ['msedge', 'chrome']) {
    try { browser = await chromium.launch({ channel, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] }); break; } catch (e) {}
  }
  if (!browser) throw new Error('no chromium browser found');

  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    locale: 'zh-CN',
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('requestfailed', r => errors.push('reqfail: ' + r.url() + ' ' + (r.failure() || {}).errorText));

  const shot = async name => { await page.screenshot({ path: path.join(OUT, name) }); console.log('shot', name); };
  const log = [];

  await page.goto(BASE, { waitUntil: 'networkidle' });
  await sleep(700);
  await shot('01-home.png');

  // 开始今日练习
  await page.click('#ctaStart');
  await page.waitForFunction(() => window.__tgdn && window.__tgdn.Audio.ready, null, { timeout: 20000 });
  log.push('audio ready, buffers=' + await page.evaluate(() => __tgdn.Audio.buffers.length));
  log.push('ctx state=' + await page.evaluate(() => __tgdn.Audio.ctx.state));

  // Q1：等答题态
  await page.waitForFunction(() => __tgdn.session && __tgdn.session.stage === 'answering', null, { timeout: 12000 });
  await sleep(150);
  await shot('02-train-answering.png');

  // 故意答错
  const q1 = await page.evaluate(() => ({ ...__tgdn.session.q }));
  const wrongIdx = (q1.deg % 7); // 0..6 index of a different degree
  await page.click(`.key[data-i="${wrongIdx}"]`);
  await sleep(260);
  await shot('03-train-wrong.png');
  log.push('wrong feedback prompt="' + await page.textContent('#prompt') + '" verdict="' + await page.textContent('#verdict') + '"');

  // 等 Q2 答题态
  await page.waitForFunction(() => __tgdn.session && __tgdn.session.idx === 1 && __tgdn.session.stage === 'answering', null, { timeout: 12000 });
  // 答对
  const q2 = await page.evaluate(() => ({ ...__tgdn.session.q }));
  await page.click(`.key[data-i="${q2.deg - 1}"]`);
  await sleep(120);
  log.push('right feedback prompt="' + await page.textContent('#prompt') + '" class="' + await page.getAttribute('#prompt', 'class') + '"');
  await shot('04-train-right.png');

  // 剩余题目：全答对
  let guard = 0;
  while (guard++ < 300) {
    const st = await page.evaluate(() => __tgdn.session ? { stage: __tgdn.session.stage, idx: __tgdn.session.idx } : null);
    if (!st || st.stage === 'done') break;
    if (st.stage === 'answering') {
      const q = await page.evaluate(() => ({ ...__tgdn.session.q }));
      await page.click(`.key[data-i="${q.deg - 1}"]`);
    }
    await sleep(220);
  }
  await page.waitForFunction(() => __tgdn.session && __tgdn.session.stage === 'done', null, { timeout: 15000 });
  await sleep(450);
  await shot('05-summary.png');
  log.push('summary text: ' + (await page.textContent('#overlayBody')).replace(/\s+/g, ' ').slice(0, 160));
  log.push('after round state: ' + JSON.stringify(await page.evaluate(() => ({ level: __tgdn.state.level, unlocked: __tgdn.state.unlocked, today: __tgdn.state.days[Object.keys(__tgdn.state.days)[0]] }))));

  // 回今日
  await page.click('#overlay [data-act="home"]');
  await sleep(500);
  await shot('06-home-after.png');

  // 我的
  await page.click('#tabbar [data-tab="me"]');
  await sleep(450);
  await shot('07-me.png');

  // 训练起手页 + 解锁情况
  await page.click('#tabbar [data-tab="train"]');
  await sleep(400);
  await shot('08-train-start.png');

  // 滚动检查（我的页底部）
  await page.click('#tabbar [data-tab="me"]');
  await sleep(300);
  await page.evaluate(() => { document.querySelector('#main').scrollTop = 9999; });
  await sleep(300);
  await shot('09-me-bottom.png');

  // PWA / Service Worker 检查
  const sw = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return 'no-sw';
    const reg = await navigator.serviceWorker.ready;
    const keys = await caches.keys();
    let n = 0;
    for (const k of keys) { const c = await caches.open(k); n += (await c.keys()).length; }
    return { active: !!(reg && reg.active), keys, cached: n };
  });
  log.push('sw: ' + JSON.stringify(sw));

  console.log(JSON.stringify({ log, errors }, null, 2));
  await browser.close();
})().catch(e => { console.error('TEST FAILED', e); process.exit(1); });
