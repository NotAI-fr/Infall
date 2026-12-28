// Pauses and goes on in the real page, with real touches, and opens the settings.
// Run: node test/pause.mjs [folder for screenshots]   (needs Playwright, takes about 20 seconds)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url), shots = process.argv[2];
const types = { html: 'text/html', js: 'text/javascript', json: 'application/json' };
const server = http.createServer(async (q, a) => {
  try {
    const name = q.url === '/' ? 'index.html' : q.url.slice(1);
    a.writeHead(200, { 'content-type': types[name.split('.').pop()] }).end(await readFile(new URL(name, root)));
  } catch { a.writeHead(404).end(); }
}).listen(0);
await new Promise((ok) => server.once('listening', ok));
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 720 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const cdp = await page.context().newCDPSession(page);
  const fingers = (type, ...at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map((id) => ({ x: 100 + 120 * id, y: 560, id })) });
  const state = () => page.evaluate(() => window.swing.state);
  const now = () => page.evaluate(() => { const { x, y, vx, vy, time, held, hooked } = window.swing.run; return { x, y, vx, vy, time, held, hooked }; });
  const snap = (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
  const until = (want) => page.waitForFunction((s) => window.swing.state === s, want, { timeout: 9000 });
  // High up and out of reach of the land, so that nothing else ends the run meanwhile.
  const lift = () => page.evaluate(() => { const r = window.swing.run; r.y += 3000; r.vy = 0; });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForTimeout(300);
  await snap('ready');

  // The settings: the volume first, the sliders under Advanced, and a touch beside them only closes them.
  assert.equal(await page.getByRole('button', { name: 'Settings' }).count(), 1);
  await page.locator('#settings').tap();
  await page.waitForTimeout(300);
  await snap('settings');
  assert.equal(await page.locator('#wind').isVisible(), true);
  assert.equal(await page.locator('#weight').isVisible(), false);
  await page.locator('summary').tap();
  assert.equal(await page.locator('#weight').isVisible(), true);
  const gravity = () => page.evaluate(() => window.swing.run.feel.gravity), before = await gravity();
  await page.locator('#weight').fill('150');
  assert.ok(Math.abs(await gravity() - before * 1.5) < 1);
  await page.waitForTimeout(250);
  await snap('advanced');
  await page.locator('#reset').tap();
  assert.equal(await gravity(), before);
  await page.touchscreen.tap(180, 60);
  assert.equal(await state(), 'ready', 'closing the settings starts nothing');
  assert.equal(await page.evaluate(() => document.getElementById('panel').inert), true);

  // In the fall, before the run.
  await page.touchscreen.tap(180, 600);
  await page.waitForTimeout(700);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.equal(await state(), 'paused');
  await page.waitForTimeout(300);
  await snap('dive-paused');
  await page.touchscreen.tap(180, 600);
  await page.waitForTimeout(400);
  await snap('dive-back');
  await until('dive');
  await until('play');

  // Two fingers at once: it pauses, and nothing moves until the line is gone.
  await lift();
  await fingers('touchStart', 0, 1);
  await fingers('touchEnd');
  assert.equal(await state(), 'paused');
  const still = await now();
  assert.equal(still.held, false, 'the pause itself is not a hold');
  await page.waitForTimeout(400);
  await snap('paused');
  assert.deepEqual(await now(), still);
  assert.equal(await page.evaluate(() => document.getElementById('settings').inert), false);
  await page.touchscreen.tap(180, 600);
  await page.waitForTimeout(350);
  await snap('back');
  assert.deepEqual(await now(), still, 'the line changes nothing');
  assert.equal(await state(), 'paused');
  await until('play');

  // Held when something comes in between: the rope waits for the thumb.
  await lift();
  await fingers('touchStart', 0);
  await page.waitForTimeout(150);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await fingers('touchEnd');
  const hung = await now();
  assert.ok(hung.held && hung.hooked);
  await page.waitForTimeout(300);
  await snap('held-paused');
  await fingers('touchStart', 0);
  await page.waitForTimeout(500);
  await snap('held-back');
  assert.deepEqual(await now(), hung);
  await page.evaluate(() => window.dispatchEvent(new Event('blur'))); // once more, in the middle of the way back
  await fingers('touchEnd');
  await page.waitForTimeout(1400);
  assert.deepEqual(await now(), hung, 'it waits again');
  await fingers('touchStart', 0);
  await until('play');
  assert.equal((await now()).held, true, 'the same hold goes on');
  await fingers('touchEnd');

  // One thumb after the other, overlapping for a moment, is play. A second finger that stays is a pause.
  await lift();
  await page.waitForTimeout(100);
  const beside = (rest) => page.evaluate(async (ms) => {
    const c = document.getElementById('game'), send = (type, id) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id }));
    const wait = (t) => new Promise((ok) => setTimeout(ok, t));
    send('pointerdown', 21); await wait(130); send('pointerdown', 22); await wait(ms); send('pointerup', 21); await wait(200); send('pointerup', 22);
    return window.swing.state;
  }, rest);
  assert.equal(await beside(40), 'play');
  await lift();
  assert.equal(await beside(200), 'paused');
  await page.keyboard.press('Escape');
  await until('play');
  await page.keyboard.press('Escape');
  assert.equal(await state(), 'paused');
  await page.keyboard.press('Escape');
  await until('play');

  // The next land is only told when you really go through. A land that ends by itself says nothing.
  const written = () => page.evaluate(() => document.getElementById('ink').style.display !== 'none');
  await lift();
  await page.waitForTimeout(100);
  await page.evaluate(() => window.swing.run.tell('deeper', 0.3));
  await page.waitForTimeout(600);
  assert.equal(await written(), false, 'nothing about a land you did not break into');
  await lift();
  await page.evaluate(() => window.swing.run.tell('smash', 0.5));
  await page.waitForFunction(() => document.getElementById('ink').style.display !== 'none', null, { timeout: 3000 });
  assert.deepEqual(errors, []);
  console.log('Pause check passed');
} finally {
  await browser.close();
  server.close();
}
