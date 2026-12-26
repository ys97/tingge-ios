// 手机视口下验收 ios-build/web（functional-ear-trainer + 补丁）
const path = require('path');
const { chromium } = require('C:/Users/YU/.workbuddy/skills/playwright-browser-use/node_modules/playwright-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function measure(page) {
  return await page.evaluate(() => {
    const bad = [];
    document.querySelectorAll('body *').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > innerWidth + 1) bad.push((el.id || el.className || el.tagName).toString().slice(0, 30) + ':' + Math.round(r.right));
    });
    return { scrollW: document.documentElement.scrollWidth, winW: innerWidth, bad: bad.slice(0, 8) };
  });
}

(async () => {
  let browser = null;
  for (const channel of ['msedge', 'chrome']) {
    try { browser = await chromium.launch({ channel, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] }); break; } catch (e) {}
  }
  if (!browser) throw new Error('no browser');
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 150)); });
  await page.goto('http://127.0.0.1:8779/index.html', { waitUntil: 'load' });
  await sleep(1200);
  console.log('hub:', JSON.stringify(await measure(page)));
  await page.screenshot({ path: path.resolve(__dirname, '..', 'shots', '21-hub-patched.png') });

  // 进第一个关卡
  const first = page.locator('.level-item').first();
  await first.click();
  await sleep(500);
  console.log('practice:', JSON.stringify(await measure(page)));
  await page.screenshot({ path: path.resolve(__dirname, '..', 'shots', '22-practice.png') });

  // 点开始播放
  const start = page.locator('#btn-start-next');
  if (await start.count()) {
    await start.click().catch(() => {});
    await sleep(2600);
    await page.screenshot({ path: path.resolve(__dirname, '..', 'shots', '23-practice-playing.png') });
    console.log('after play:', JSON.stringify(await measure(page)));
  }
  console.log('errs:', JSON.stringify(errs.slice(0, 8)));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
