// 验证 iOS 包内资源（file:// 加载 + 内联采样）
const path = require('path');
const { chromium } = require('C:/Users/YU/.workbuddy/skills/playwright-browser-use/node_modules/playwright-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let browser = null;
  for (const channel of ['msedge', 'chrome']) {
    try { browser = await chromium.launch({ channel, headless: true, args: ['--autoplay-policy=no-user-gesture-required'] }); break; } catch (e) {}
  }
  if (!browser) throw new Error('no browser channel');
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  const fileUrl = 'file:///' + path.resolve(__dirname, '..', 'ios-build', 'web', 'index.html').replace(/\\/g, '/');
  await page.goto(fileUrl);
  await page.waitForFunction(() => window.__tgdn && document.querySelector('#lvName') && document.querySelector('#lvName').textContent.length > 3, null, { timeout: 30000 });
  console.log('file:// loaded, samples =', await page.evaluate(() => Object.keys(window.__TG_SAMPLES__ || {}).length));
  await page.click('#ctaStart').catch(() => {});
  await sleep(600);
  const st = await page.evaluate(() => {
    const A = window.__tgdn.Audio;
    return { hasBuffers: !!(A && A.buffers), n: A && A.buffers ? A.buffers.length : 0, loading: !!(A && A.loading) };
  });
  console.log('audio=', JSON.stringify(st));
  await page.screenshot({ path: path.resolve(__dirname, '..', 'shots', '10-ios-bundle-home.png') });
  console.log('errors:', JSON.stringify(errs));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
