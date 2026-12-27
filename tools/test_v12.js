// v1.2 验收：新手起步三阶入口 + 示范 3 题 + 答错自动示范 + 默认采样音色
const path = require('path');
const { chromium } = require('C:/Users/YU/.workbuddy/skills/playwright-browser-use/node_modules/playwright-core');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOTS = path.resolve(__dirname, '..', 'shots');

(async () => {
  const browser = await chromium.launch({ channel: 'msedge', args: ['--autoplay-policy=user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });

  await page.goto('http://127.0.0.1:8785/index.html', { waitUntil: 'load' });
  await page.waitForSelector('#tg-begin', { timeout: 15000 });
  await sleep(600);

  // 默认音色应为真实录音采样 + 记住到 localStorage
  const inst = await page.evaluate(() => ({
    sel: document.getElementById('instrument-select').value,
    inst: window.earTrainerApp.audio.instrument,
    saved: null,
  }));
  console.log('default instrument:', JSON.stringify(inst));
  console.log('steps:', await page.evaluate(() => [...document.querySelectorAll('#tg-begin .tg-step')].map(b => b.innerText.replace(/\s+/g, ' ').trim())));

  await page.screenshot({ path: path.join(SHOTS, '40-v12-hub.png') });

  // 点「第 0 阶 Do ↔ Mi」
  await page.click('[data-tg-preset="0"]');
  await page.waitForFunction(() => {
    const p = document.getElementById('screen-practice');
    return p && !p.classList.contains('hidden');
  }, null, { timeout: 10000 });
  await sleep(500);
  const started = await page.evaluate(() => ({
    title: document.getElementById('active-level-title')?.textContent,
    cadenceType: window.earTrainerApp.cadenceType,
    degrees: window.earTrainerApp.activeLevel.degrees,
    questions: window.earTrainerApp.totalQuestions,
    keys: [...document.querySelectorAll('.piano-key')].map(k => k.dataset.semitone),
    tutor: window.earTrainerApp.activeLevel.tgTutorDemo,
  }));
  console.log('preset started:', JSON.stringify(started));

  // 等第一次示范出现（orbSub 含「示范」）
  await page.waitForFunction(() => {
    const s = document.getElementById('orb-sub') || document.getElementById('orb-sub-label');
    return s && /示范/.test(s.textContent);
  }, null, { timeout: 20000 });
  await sleep(300);
  await page.screenshot({ path: path.join(SHOTS, '41-v12-demo.png') });
  const demoState = await page.evaluate(() => ({
    sub: document.getElementById('orb-sub-label')?.textContent,
    main: document.getElementById('orb-main-label')?.textContent,
    demoLeft: window.earTrainerApp._tgDemoLeft,
    questionIndex: window.earTrainerApp.questionIndex,
    samplesPlayed: window.earTrainerApp.audio._tgSampleCount || 0,
    lastSample: window.earTrainerApp.audio._tgLastSample || null,
  }));
  console.log('during demo:', JSON.stringify(demoState));

  // 等 3 次示范结束，进入真正等待作答
  await page.waitForFunction(() => {
    const a = window.earTrainerApp;
    return a && a.awaitingAnswer === true && a.isBusyPlaying === false && a._tgDemoLeft === 0;
  }, null, { timeout: 60000 });
  await sleep(200);
  const answerState = await page.evaluate(() => ({
    questionIndex: window.earTrainerApp.questionIndex,
    q: window.earTrainerApp.questionIndex,
    target: window.earTrainerApp.targetNote,
    sub: document.getElementById('orb-sub-label')?.textContent,
  }));
  console.log('answer phase:', JSON.stringify(answerState));
  await page.screenshot({ path: path.join(SHOTS, '42-v12-answer.png') });

  // 故意按错：选另一个音
  const target = answerState.target.degreeSemitone;
  const wrong = target === 0 ? 4 : 0;
  await page.click(`.piano-key[data-semitone="${wrong}"]`);
  await sleep(900);
  const wrongState = await page.evaluate(() => ({
    sub: document.getElementById('orb-sub-label')?.textContent,
    busy: window.earTrainerApp.isBusyPlaying,
    awaiting: window.earTrainerApp.awaitingAnswer,
    activeSteps: document.querySelectorAll('.res-node.active-step').length,
  }));
  console.log('after wrong:', JSON.stringify(wrongState));
  await page.screenshot({ path: path.join(SHOTS, '43-v12-wrong-demo.png') });

  // 等示范完，再按正确
  await sleep(1800);
  await page.waitForFunction(() => window.earTrainerApp.isBusyPlaying === false, null, { timeout: 15000 });
  await page.waitForFunction(() => window.earTrainerApp.awaitingAnswer === true, null, { timeout: 8000 });
  const target2 = await page.evaluate(() => window.earTrainerApp.targetNote.degreeSemitone);
  await page.click(`.piano-key[data-semitone="${target2}"]`);
  await sleep(700);
  const rightState = await page.evaluate(() => ({
    main: document.getElementById('orb-main-label')?.textContent,
    sub: document.getElementById('orb-sub-label')?.textContent,
    q: window.earTrainerApp.questionIndex,
    stats: window.earTrainerApp.stats.totalQuestions,
  }));
  console.log('after right:', JSON.stringify(rightState));

  // 回首页 → 进标准 1.1 关：应默认只弹主和弦 + 首轮 3 题示范
  await page.click('#btn-back-hub');
  await sleep(400);
  await page.click('.level-item[data-level-id="sn-1-1"]');
  await sleep(400);
  const lvl11 = await page.evaluate(() => ({
    id: window.earTrainerApp.activeLevel.id,
    cadence: window.earTrainerApp.cadenceType,
    demo: window.earTrainerApp.activeLevel.tgTutorDemo,
  }));
  console.log('level 1.1:', JSON.stringify(lvl11));
  await page.click('#btn-start-next');
  await page.waitForFunction(() => /示范/.test((document.getElementById('orb-sub-label') || {}).textContent || ''), null, { timeout: 25000 });
  console.log('1.1 demo:', await page.evaluate(() => document.getElementById('orb-sub-label').textContent));
  await page.screenshot({ path: path.join(SHOTS, '44-v12-11-demo.png') });

  const totalSamples = await page.evaluate(() => window.earTrainerApp.audio._tgSampleCount || 0);
  console.log('total sample notes started:', totalSamples);
  console.log('errors:', errs.length, JSON.stringify(errs.slice(0, 3)));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
