// Plays the real page at the size of a Redmi A5 with the processor slowed down.
// Run: node test/browser.mjs [folder for screenshots]   (needs Playwright)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url);
const shots = process.argv[2];
const look = process.env.LOOK || 'echo'; // which look to measure
const types = { html: 'text/html', js: 'text/javascript' };
const server = http.createServer(async (q, a) => {
  try {
    const name = q.url === '/' ? 'index.html' : q.url.slice(1);
    const body = await readFile(new URL(name, root));
    a.writeHead(200, { 'content-type': types[name.split('.').pop()] }).end(body);
  } catch { a.writeHead(404).end(); }
}).listen(0);
await new Promise((ok) => server.once('listening', ok));

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text()); });
  const snap = (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
  const state = () => page.evaluate(() => window.swing.state);
  await page.addInitScript((on) => {
    if (on !== 'echo' && !localStorage.getItem('swing.looks')) localStorage.setItem('swing.looks', JSON.stringify({ open: [on], on }));
    window.buzzes = [];
    navigator.vibrate = (ms) => window.buzzes.push(ms);
    const raf = window.requestAnimationFrame.bind(window);
    window.work = [];
    window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); window.work.push(performance.now() - a); });
  }, look);
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForTimeout(300);
  assert.equal(await state(), 'ready');
  await snap('ready');

  // A locked look cannot be put on, and choosing never starts a run.
  if (look === 'echo') {
    await page.locator('#look-invert').tap({ force: true });
    assert.equal(await page.evaluate(() => window.swing.wardrobe.on), 'echo');
  }
  assert.equal(await state(), 'ready');

  await page.touchscreen.tap(180, 600);
  assert.equal(await state(), 'play');
  await page.waitForFunction(() => window.swing.state === 'dead', null, { timeout: 8000 });
  await page.waitForTimeout(600);
  await snap('dead');
  await page.touchscreen.tap(180, 600);
  assert.equal(await state(), 'play', 'one tap restarts');
  assert.equal(await page.locator('#looks').evaluate((e) => e.inert), true, 'nothing over the game in play');

  // A steady player, using real pointer events, on a processor six times slower.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await page.evaluate(() => {
    const c = document.getElementById('game');
    const send = (type) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, clientX: 180, clientY: 600 }));
    window.work.length = 0;
    window.bot = setInterval(() => {
      const r = window.swing.run;
      if (window.swing.state === 'dead') { send('pointerup'); send('pointerdown'); return; }
      if (window.swing.state !== 'play') return;
      const want = r.held
        ? r.hooked && (r.slack >= 0 || r.angle < Math.atan(r.land.slopeAt(r.x)) + (r.heat ? (r.window + 8) / 57.3 : 0.1))
        : r.vy < 0 && r.landing().time < 0.4;
      if (want !== r.held) send(want ? 'pointerdown' : 'pointerup');
    }, 8);
  });
  for (let i = 0; i < 12; i++) { await page.waitForTimeout(1100); await snap(`play${i}`); }
  await page.waitForTimeout(500);
  const result = await page.evaluate(() => {
    clearInterval(window.bot);
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 }));
    const w = window.work.slice().sort((a, b) => a - b);
    const { score, good, floor } = window.swing.run;
    return { score, good, floor: floor.number, frames: w.length, middle: w[w.length >> 1], worst1: w[Math.floor(w.length * 0.99)], buzzes: window.buzzes.length };
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`${look}. Script time per frame at 6x slowdown, ms:`, result);
  assert.ok(result.frames > 300 && result.buzzes > 0);
  assert.ok(result.middle < 8, 'fits a 120 Hz frame');

  // The break is the heaviest second of drawing, so it is measured by itself.
  if (await state() !== 'play') { await page.waitForTimeout(600); await page.touchscreen.tap(180, 600); }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  await page.evaluate(() => {
    const r = window.swing.run;
    r.release();
    Object.assign(r.fire, { level: 2, heat: 2.6 });
    window.from = r.floor.number;
    Object.assign(r, { launched: true, gliding: false, steering: 0, vx: 2600, vy: 7000, y: r.roof(r.x) - 900 }); // on higher floors the ceiling is further up
  });
  await page.waitForFunction(() => window.swing.run.floor.number > window.from);
  await page.evaluate(() => { window.work.length = 0; });
  await page.waitForTimeout(700);
  const broke = await page.evaluate(() => window.work.slice().sort((a, b) => a - b));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`Breaking through: ${broke.length} frames in 0.7 s, middle ${broke[broke.length >> 1].toFixed(1)} ms, worst ${broke.at(-1).toFixed(1)} ms`);
  assert.ok(broke[broke.length >> 1] < 8);

  // The two swings: a tap between runs switches, and is remembered.
  if (await state() === 'play') await page.waitForFunction(() => window.swing.state === 'dead', null, { timeout: 20000 });
  await page.waitForTimeout(600);
  // An earned look can be put on, and is still on after a reload.
  await page.evaluate(() => {
    const { wardrobe, run } = window.swing;
    wardrobe.check({ floor: { number: 3 }, fire: run.fire });
  });
  await page.locator('#look-invert').tap();
  assert.equal(await page.evaluate(() => window.swing.wardrobe.on), 'invert');
  assert.equal(await state(), 'dead', 'choosing a look does not start a run');
  await snap('picker');
  await page.locator('#swing-Swoop').tap();
  assert.equal(await page.evaluate(() => window.swing.run.feel.shape), 'Swoop');
  assert.equal(await state(), 'ready');
  await page.touchscreen.tap(180, 600);
  assert.equal(await state(), 'play');

  // Hidden panel: opens from the top of the screen in a run, changes the feel, is remembered.
  if (await state() !== 'play') { await page.waitForTimeout(600); await page.touchscreen.tap(180, 600); }
  await page.touchscreen.tap(180, 45);
  await page.waitForTimeout(400);
  assert.notEqual(await state(), 'play');
  await page.locator('#gravity').fill('3500');
  assert.equal(await page.evaluate(() => window.swing.run.feel.gravity), 3500);
  await snap('panel');
  await page.locator('#reset').tap();
  assert.notEqual(await page.evaluate(() => window.swing.run.feel.gravity), 3500);
  await page.locator('#reset').tap(); // undo
  assert.equal(await page.evaluate(() => window.swing.run.feel.shape), 'Swoop');
  await page.locator('#done').tap();
  await page.reload();
  assert.equal(await page.evaluate(() => window.swing.run.feel.gravity), 3500);
  assert.equal(await page.evaluate(() => window.swing.wardrobe.on), 'invert');

  // The first version plays too, has its choices between runs only, and hands back cleanly.
  await page.locator('#swing-Earlier').tap();
  await page.waitForTimeout(200);
  await snap('first-ready');
  await page.touchscreen.tap(180, 600);
  assert.equal(await state(), 'play');
  assert.equal(await page.evaluate(() => window.swing.run.feel.gravity), 2400);
  assert.equal(await page.locator('#swings').evaluate((e) => e.inert), true);
  await page.waitForTimeout(700);
  await snap('first-play');
  await page.waitForFunction(() => window.swing.state === 'dead', null, { timeout: 8000 });
  await page.waitForTimeout(600);
  await snap('first-dead');
  await page.reload();
  assert.equal(await page.evaluate(() => window.swing.run.feel.gravity), 2400, 'the choice is remembered');
  await page.locator('#swing-Skim').tap();
  await page.touchscreen.tap(180, 600);
  assert.equal(await page.evaluate(() => [window.swing.state, window.swing.run.feel.shape].join()), 'play,Skim');
  assert.deepEqual(errors, []);
  console.log('Browser check passed');
} finally {
  await browser.close();
  server.close();
}
