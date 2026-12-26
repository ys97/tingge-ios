const { chromium } = require('C:/Users/YU/.workbuddy/skills/playwright-browser-use/node_modules/playwright-core');
(async () => {
  let browser = null;
  for (const channel of ['msedge', 'chrome']) { try { browser = await chromium.launch({ channel, headless: true }); break; } catch (e) {} }
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto('http://127.0.0.1:8778/index.html', { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  const wide = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('*').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > innerWidth + 1) out.push(el.tagName + '.' + (el.className && el.className.baseVal !== undefined ? '' : String(el.className).slice(0, 40)) + '#' + el.id + ' right=' + Math.round(r.right));
    });
    return out.slice(0, 15);
  });
  console.log(wide.join('\n'));
  await browser.close();
})();
