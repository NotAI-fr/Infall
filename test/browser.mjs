// Plays the real page at the size of a Redmi A5 with the processor slowed down.
// Run: node test/browser.mjs [folder for screenshots]   (needs Playwright)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url);
const shots = process.argv[2];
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
  await page.addInitScript(() => {
    window.buzzes = [];
    navigator.vibrate = (ms) => window.buzzes.push(ms);
    const raf = window.requestAnimationFrame.bind(window);
    window.work = [];
    window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); window.work.push(performance.now() - a); });
  });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForTimeout(300);
  assert.equal(await state(), 'ready');
  await snap('ready');

  await page.touchscreen.tap(180, 600);
  assert.equal(await state(), 'play');
  await page.waitForFunction(() => window.swing.state === 'dead', null, { timeout: 8000 });
  await page.waitForTimeout(600);
  await snap('dead');
  await page.touchscreen.tap(180, 600);
  assert.equal(await state(), 'play', 'one tap restarts');

  // A steady player, using real pointer events, on a processor six times slower.
  for (const mode of ['rope', 'slopes']) {
    if (mode === 'slopes') {
      await page.waitForTimeout(100);
      await page.reload();
      await page.getByRole('button', { name: 'Slopes' }).tap();
      await page.waitForTimeout(150);
      await snap('slopes-ready');
      await page.touchscreen.tap(180, 600);
      assert.equal(await state(), 'play');
    }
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
        const want = r.mode === 'rope'
          ? (r.held ? r.hooked && (r.angle < 0 || r.angle < Math.atan(r.land.slopeAt(r.x)) + 0.1) : r.vy < 0 && r.gap(r.reach) < 280)
          : r.land.slopeAt(r.x + r.vx * (r.grounded ? 0.06 : 0.35)) < -0.04;
        if (want !== r.held) send(want ? 'pointerdown' : 'pointerup');
      }, 8);
    });
    for (let i = 0; i < 5; i++) { await page.waitForTimeout(1700); await snap(`${mode}${i}`); }
    await page.waitForTimeout(500);
    const result = await page.evaluate(() => {
      clearInterval(window.bot);
      window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 }));
      const w = window.work.slice().sort((a, b) => a - b);
      const { score, good } = window.swing.run;
      return { score, good, frames: w.length, middle: w[w.length >> 1], worst1: w[Math.floor(w.length * 0.99)], buzzes: window.buzzes.length };
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    console.log(`${mode}: script time per frame at 6x slowdown, ms:`, result);
    assert.ok(result.frames > 300 && result.buzzes > 0);
    assert.ok(result.middle < 8, 'fits a 120 Hz frame');
  }

  // Hidden panel: opens from the score, changes the feel, is remembered.
  if (await state() !== 'play') { await page.waitForTimeout(600); await page.touchscreen.tap(180, 600); }
  assert.equal(await page.getByRole('button', { name: 'Rope' }).isVisible(), false, 'nothing to press by mistake while playing');
  await page.touchscreen.tap(180, 45);
  await page.waitForTimeout(400);
  assert.notEqual(await state(), 'play');
  await page.locator('#gravity').fill('3500');
  assert.equal(await page.evaluate(() => window.swing.run.feel.gravity), 3500);
  await snap('panel');
  await page.locator('#reset').tap();
  assert.notEqual(await page.evaluate(() => window.swing.run.feel.gravity), 3500);
  await page.locator('#reset').tap(); // undo
  await page.locator('#done').tap();
  await page.reload();
  assert.equal(await page.evaluate(() => window.swing.run.feel.gravity), 3500);
  assert.deepEqual(errors, []);
  console.log('Browser check passed');
} finally {
  await browser.close();
  server.close();
}
