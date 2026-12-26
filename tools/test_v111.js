// 验收 v1.1.1：中文界面 + 音频会话修复
const path = require('path');
const { chromium } = require('C:/Users/YU/.workbuddy/skills/playwright-browser-use/node_modules/playwright-core');
const SHOT = n => path.resolve(__dirname, '..', 'shots', n);
const URL = 'http://127.0.0.1:8781/index.html';

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', args: ['--autoplay-policy=user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  page.on('response', r => { if (r.status() >= 400) errs.push('http ' + r.status() + ' ' + r.url()); });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(800);

  const visibleEnglish = async () => page.evaluate(() => {
    const skip = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT']);
    const out = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = w.nextNode())) {
      const p = n.parentElement;
      if (!p || skip.has(p.tagName)) continue;
      const st = getComputedStyle(p);
      const r = p.getBoundingClientRect();
      if (st.display === 'none' || st.visibility === 'hidden' || r.width === 0 || r.height === 0) continue;
      let t = n.nodeValue.replace(/\s+/g, ' ').trim();
      if (!t) continue;
      const cleaned = t.replace(/\b(Do|Re|Me|Mi|Fa|Sol|Le|La|Ti|Ra|Fi|Te|Alain Benbassat|Rhodes|FluidR3|JCLive|BPM|CUST)\b/g, '')
        .replace(/I–IV–V7?–I|I–IV–V–I/g, '').replace(/[A-G][♭♯]?\b/g, '').replace(/M\d+\.\d+/g, '');
      if (/[A-Za-z]{2,}/.test(cleaned)) out.push(t.slice(0, 80));
    }
    return Array.from(new Set(out));
  });

  console.log('title:', await page.title(), '| brand:', await page.locator('.brand-name').textContent());
  console.log('hub leftover EN:', JSON.stringify(await visibleEnglish()));
  await page.screenshot({ path: SHOT('30-zh-hub.png') });
  console.log('patched AC:', await page.evaluate(() => !!(window.AudioContext && window.AudioContext.__tgPatched)));

  await page.click('#btn-resume-active-level');
  await page.waitForTimeout(400);
  console.log('practice title:', await page.locator('#active-level-title').textContent());

  await page.click('#btn-start-next');
  await page.waitForFunction(() => window.earTrainerApp && window.earTrainerApp.awaitingAnswer && !window.earTrainerApp.isBusyPlaying, null, { timeout: 15000 });
  const audioState = await page.evaluate(() => {
    const a = window.earTrainerApp.audio;
    const s = document.getElementById('tg-silent-session');
    return {
      ctx: a.ctx ? a.ctx.state : 'none',
      time: a.ctx ? +a.ctx.currentTime.toFixed(2) : -1,
      silent: s ? { paused: s.paused, loop: s.loop, t: +s.currentTime.toFixed(2), ready: s.readyState } : null,
      audioSession: navigator.audioSession ? navigator.audioSession.type : 'no-api',
      btn: document.getElementById('btn-start-next').textContent
    };
  });
  console.log('audio waiting answer:', JSON.stringify(audioState));
  await page.screenshot({ path: SHOT('32-zh-answering.png') });

  const target = await page.evaluate(() => window.earTrainerApp.targetNote.degreeSemitone);
  const wrong = (target + 2) % 12;
  await page.click(`.piano-key[data-semitone="${wrong}"]`);
  await page.waitForTimeout(500);
  console.log('wrong sub:', await page.locator('#orb-sub-label').textContent());
  await page.screenshot({ path: SHOT('33-zh-wrong.png') });

  await page.click(`.piano-key[data-semitone="${target}"]`);
  await page.waitForTimeout(450);
  console.log('correct sub:', await page.locator('#orb-sub-label').textContent());
  await page.screenshot({ path: SHOT('34-zh-correct.png') });

  // 等自动进入下一题
  await page.waitForFunction(() => window.earTrainerApp && window.earTrainerApp.awaitingAnswer && !window.earTrainerApp.isBusyPlaying, null, { timeout: 15000 });
  console.log('next question btn:', await page.locator('#btn-start-next').textContent(), '| metricKey:', await page.locator('#metric-key').textContent());

  await page.click('#btn-back-hub');
  await page.waitForTimeout(400);
  await page.click('#tab-melodic');
  await page.waitForTimeout(400);
  console.log('melodic leftover EN:', JSON.stringify(await visibleEnglish()));
  await page.screenshot({ path: SHOT('35-zh-melodic-hub.png') });

  await page.click('#btn-resume-active-level');
  await page.waitForTimeout(300);
  await page.click('#btn-start-next');
  await page.waitForFunction(() => window.earTrainerApp && window.earTrainerApp.awaitingAnswer && !window.earTrainerApp.isBusyPlaying, null, { timeout: 15000 });
  await page.screenshot({ path: SHOT('36-zh-melodic-practice.png') });
  console.log('melodic status:', await page.locator('#melodic-prompt-status').textContent());

  await page.click('#btn-back-hub');
  await page.waitForTimeout(300);
  await page.click('#tab-custom');
  await page.waitForTimeout(400);
  await page.screenshot({ path: SHOT('37-zh-custom.png') });
  console.log('custom leftover EN:', JSON.stringify(await visibleEnglish()));

  await page.click('#tab-stats');
  await page.waitForTimeout(400);
  await page.screenshot({ path: SHOT('38-zh-stats.png') });
  console.log('stats leftover EN:', JSON.stringify(await visibleEnglish()));

  console.log('errors:', JSON.stringify(errs));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
