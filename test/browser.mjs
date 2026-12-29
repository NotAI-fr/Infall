// Plays the real page at the size of a Redmi A5 with the processor slowed down.
// Run: node test/browser.mjs [folder for screenshots]   (needs Playwright)
// GLASS=1 draws with WebGL, as phones do. Without it, this browser has no chip to use.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url);
const shots = process.argv[2];
const look = process.env.LOOK || 'dusk'; // which look to measure,
const version = process.env.VERSION || 'Events'; // and which version
const bare = !['Main', 'Swing', 'Reel', 'Fire', 'Slingshot', 'Lands', 'Before', 'Charged', 'Endless', 'Close', 'Loose', 'Events', 'Roof', 'Wind', 'Collapse', 'Items', 'Heavy', 'Light', 'Snap', 'Steps', 'Basins', 'Deep', 'Wild', 'Cliffs', 'Ridges', 'Chutes', 'Mixed'].includes(version); // no looks, and a view that never changes scale
const types = { html: 'text/html', js: 'text/javascript', json: 'application/json' };
const server = http.createServer(async (q, a) => {
  try {
    const name = q.url === '/' ? 'index.html' : q.url.slice(1);
    let body = await readFile(new URL(name, root), 'utf8');
    if (name === 'game/feel.js') body = body.replace(/SHOWN = \[.*?\]/, "SHOWN = ['Main', 'Reel', 'Swing', 'Lands', 'Before', 'Charged', 'Endless', 'Close', 'Loose', 'Events', 'Roof', 'Wind', 'Collapse', 'Items', 'Heavy', 'Light', 'Snap', 'Steps', 'Basins', 'Deep', 'Wild', 'Cliffs', 'Ridges', 'Chutes', 'Mixed', 'Mix', 'Fire', 'Fixed', 'Rush', 'Glide', 'Floors']"); // also those off the page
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
  const wearing = () => page.evaluate(() => window.swing.wardrobe.on);
  const state = () => page.evaluate(() => window.swing.state);
  await page.addInitScript(([on, name]) => {
    if (!localStorage.getItem('swing.choice.35')) localStorage.setItem('swing.choice.35', name);
    if (on !== 'dusk' && !localStorage.getItem('swing.looks.15')) localStorage.setItem('swing.looks.15', JSON.stringify({ open: [on], on }));
    if (!localStorage.getItem('swing.known.1')) localStorage.setItem('swing.known.1', JSON.stringify(['charged', 'awake', 'land shelves', 'land steps', 'land basins', 'event roof', 'event ride', 'event collapse', 'item heavy', 'item light'])); // seen before, so nothing waits for a tap
    window.buzzes = [];
    navigator.vibrate = (ms) => window.buzzes.push(ms);
    const raf = window.requestAnimationFrame.bind(window);
    window.work = [];
    window.painted = 0; // pictures made in the middle of play, each of which can hold it up
    const make = document.createElement.bind(document);
    document.createElement = (what, ...n) => { if (what === 'canvas' && window.swing?.state === 'play') window.painted++; return make(what, ...n); };
    window.requestAnimationFrame = (f) => raf((t) => { const a = performance.now(); f(t); window.work.push(performance.now() - a); });
  }, [look, version]);
  if (process.env.GLASS) await page.addInitScript(() => { window.anyGlass = true; }); // the way a graphics chip draws it, though here the processor plays the chip
  const outside = [];
  page.on('request', (q) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(q.url())) outside.push(q.url()); });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForTimeout(300);
  assert.equal(await state(), 'ready');
  await snap('ready');

  if (!bare && await page.locator('#look').isVisible()) { // the space look has none
    // The looks: one button between runs. A locked one cannot be put on, and nothing here starts a run.
    await page.locator('#look').tap();
    await page.waitForTimeout(300);
    await snap('looks');
    if (look !== 'invert') {
      await page.locator('#look-invert').tap({ force: true });
      assert.equal(await wearing(), look);
    }
    assert.equal(await state(), 'ready');
    await page.locator('#look').tap();
    await page.waitForTimeout(300);
  }

  await page.touchscreen.tap(180, 600);
  if (!bare) { // it falls through the clouds first, and lands fast
    assert.equal(await state(), 'dive');
    await page.waitForTimeout(900);
    await snap('dive');
    await page.waitForFunction(() => window.swing.state === 'play', null, { timeout: 8000 });
    assert.ok(await page.evaluate(() => window.swing.run.speed > 3500 && !window.swing.run.bare), 'the start is fast, and its landing cannot end the run');
  }
  assert.equal(await state(), 'play');
  await page.waitForFunction(() => window.swing.state === 'dead', null, { timeout: 20000 });
  await page.waitForTimeout(600);
  await snap('dead');
  await page.touchscreen.tap(180, 600);
  assert.equal(await state(), bare ? 'play' : 'dive', 'one tap restarts');
  await page.waitForFunction(() => window.swing.state === 'play', null, { timeout: 3000 });
  assert.equal(await page.locator('#choice').evaluate((e) => e.inert), true, 'nothing over the game in play');
  assert.ok(await page.evaluate(() => ['look', 'looks'].every((id) => document.getElementById(id).inert)));

  // A steady player, using real pointer events, on a processor six times slower.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  const startBot = () => page.evaluate(() => {
    const c = document.getElementById('game');
    const send = (type) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, clientX: 180, clientY: 600 }));
    window.work.length = 0;
    window.bottoms = [];
    window.flights = [];
    window.stages = new Set();
    window.bot = setInterval(() => {
      const r = window.swing.run;
      window.mostSkips = Math.max(window.mostSkips ?? 0, r.mostSkips); // of all runs: the last one may only just have begun
      if (window.swing.state === 'dead') { send('pointerup'); send('pointerdown'); return; }
      if (window.swing.state !== 'play') return;
      const now = r.landing(0.12)?.time < 0.05;
      const swings = r.moves % 3 === 0; // where it is clean: a swing, then throws into skips
      const clean = r.held ? r.hooked && (swings ? r.lowest < 0 || r.angle < 0.12 : r.lowest < 0 && r.time - r.heldAt < 0.15) : r.skid > 0 || now || (!r.slung && r.vy < 0 && r.height > 300);
      const want = r.feel.signs ? clean : r.feel.heavy ? (r.held ? r.armed : r.skid > 0 || r.landing(0.12)?.time < 0.05) : r.held
        ? r.hooked && (r.lowest < 0 || r.angle < Math.atan(r.land.slopeAt(r.x)) + 0.12)
        : r.skid > 0 || (r.landing(0.12)?.time < 0.05) || (r.feel.skip ? r.bare && r.vy < 0 && r.late > 0.1 : r.vy < 0 && r.height < 420); // skips off the land
      window.stages.add(r.stage);
      const { wide, ahead } = window.swing.seen;
      if (!r.hooked && r.vy < 0) window.above = wide;
      if (r.time > 3) ((r.feel.heavy ? r.height < 250 : r.hooked && r.lowest >= 0) ? window.bottoms : r.hooked ? [] : window.flights).push([wide, ahead, r.dash / wide, wide / (window.above || Infinity)]);
      if (want !== r.held) send(want ? 'pointerdown' : 'pointerup');
    }, 8);
  });
  await startBot();
  if (shots && ['Main', 'Swing', 'Reel', 'Lands', 'Fixed', 'Mix'].includes(version)) for (const what of ['rope', 'drop', 'blow', 'skip', 'miss']) for (const n of [1, 2]) {
    await page.evaluate(() => { const r = window.swing.run; if (!r.spied) { r.spied = true; const { tell } = r; r.last = {}; r.tell = (e, v) => { r.last[e] = performance.now(); tell(e, v); }; } });
    if (what === 'miss') await page.evaluate(() => { const r = window.swing.run; r.pace = 1; if (r.skid <= 0) r.tumble(); });
    const seen = await page.waitForFunction((w) => {
      const r = window.swing.run, since = (e) => performance.now() - (r.last?.[e] ?? -1e9);
      return w === 'rope' ? r.hooked && !r.diving && r.lowest < 0 : w === 'drop' ? r.diving || r.slung : w === 'miss' ? since('tumble') < 200 : w === 'blow' ? since('blow') > 40 && since('blow') < 140 : since('skip') > 40 && since('skip') < 140 && since('blow') > 300;
    }, what, { polling: 'raf', timeout: 8000 }).catch(() => null);
    if (seen) await snap(`${what}${n}`);
  }
  else if (shots) for (let i = 0; i < 7; i++) { await page.waitForFunction((want) => { const r = window.swing.run; if (r.feel.heavy) return want ? r.height < 120 : r.height > 300; return want ? r.hooked && r.lowest >= 0 : !r.hooked && r.vy < 0 && (!r.feel.skip || r.landing(0.3)); }, i % 2 === 0, { polling: 'raf' }); await snap(`swing${i}`); }
  for (let i = 0; i < 12; i++) { await page.waitForTimeout(1100); await snap(`play${i}`); }
  if (shots && !bare) for (const stage of [1, 2, 3]) for (const wait of [60, 350]) { if (await page.waitForFunction((n) => { const r = window.swing.run; return r.stage === n && r.boost > 0.4; }, stage, { polling: 'raf', timeout: 15000 }).catch(() => null)) { await page.waitForTimeout(wait); await snap(`fire${stage}-${wait}`); } }
  // Through the ceiling, the heaviest moment to draw.
  const breaking = await page.evaluate(async () => {
    if (!window.swing.run.feel.ceiling) return null;
    const { run } = window.swing, before = window.work.length, { floor } = run;
    run.y = run.land.roofAt(run.x);
    await new Promise((ok) => setTimeout(ok, 1000));
    return { floors: run.floor - floor, worst: Math.max(...window.work.slice(before)) };
  });
  if (breaking) assert.equal(breaking.floors, 1);
  if (breaking) assert.ok(breaking.worst < 50, `the break is one short hitch at most: ${breaking.worst} ms`);
  await page.waitForTimeout(500);
  const result = await page.evaluate(() => {
    clearInterval(window.bot);
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 7 }));
    const middle = (list, i) => Number(list.map((v) => v[i]).sort((a, b) => a - b)[list.length >> 1].toFixed(2));
    const view = (list) => ({ unitsAcross: middle(list, 0), secondsAhead: middle(list, 1), screensPerSecond: middle(list, 2) });
    const w = window.work.slice().sort((a, b) => a - b);
    const { score, good, pace, stage } = window.swing.run, { mostSkips } = window;
    return { score, good, pace, mostSkips, stage, stages: [...window.stages].join(), bottom: view(window.bottoms), dive: middle(window.bottoms, 3), flight: view(window.flights), frames: w.length, middle: w[w.length >> 1], worst1: w[Math.floor(w.length * 0.99)], buzzes: window.buzzes.length };
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log(`${version}, ${look}. Script time per frame at 6x slowdown, ms:`, result, breaking);
  const painted = await page.evaluate(() => window.painted);
  assert.ok(painted < 20, `pictures are painted before the run, not during it: ${painted}`);
  assert.ok(result.frames > 300 && result.buzzes > 0);
  assert.ok(bare ? result.good > 0 || result.score > 0 : result.mostSkips > 0 && /[1-4]/.test(result.stages) /* a hard hit can skip the first */);
  assert.ok(result.middle < 8, 'fits a 120 Hz frame');
  // Reel is faster in the same view, which David likes and which must not open further:
  // its quickest runs fly at a median of 8500 units a second, 0.30 s ahead, where Swing's reach 7400.
  assert.ok(result.flight.secondsAhead > (['Main', 'Reel', 'Lands', 'Charged', 'Endless', 'Close', 'Loose', 'Events', 'Roof', 'Wind', 'Collapse', 'Items', 'Heavy', 'Light', 'Snap', 'Steps', 'Basins', 'Deep', 'Wild', 'Cliffs', 'Ridges', 'Chutes', 'Mixed'].includes(version) ? 0.29 : 0.34), `the way ahead shows in flight: ${result.flight.secondsAhead}`);
  if (bare) assert.equal(result.bottom.unitsAcross, result.flight.unitsAcross, 'the scale never changes');
  else assert.ok(result.dive < 1, `the view dives in at the bottom, against the fall into that same swing: ${result.dive}`); // over a whole run, how fast it was would blur this

  if (!bare) { // the first time, a message slows time down, is sharp and waits for a tap, and that tap moves nothing
    const fresh = await (await browser.newContext({ viewport: { width: 360, height: 720 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })).newPage();
    await fresh.addInitScript(() => localStorage.setItem('swing.known.1', '[]'));
    await fresh.goto(page.url());
    await fresh.waitForTimeout(300);
    await fresh.touchscreen.tap(180, 600);
    await fresh.waitForFunction(() => window.swing.state === 'play', null, { timeout: 8000 });
    const written = () => fresh.evaluate(() => document.getElementById('ink').style.display !== 'none');
    assert.equal(await written(), false, 'nothing is written in play');
    await fresh.evaluate(() => { const r = window.swing.run; r.y += 900; r.vy = 900; r.tell('charged', 1); });
    await fresh.waitForFunction(() => document.getElementById('ink').style.display !== 'none', null, { timeout: 4000 });
    const at = await fresh.evaluate(() => window.swing.run.time);
    await fresh.waitForTimeout(1500);
    if (shots) await fresh.screenshot({ path: `${shots}/focus.png` });
    assert.equal(await written(), true, 'it waits');
    assert.ok(await fresh.evaluate((t) => window.swing.run.time - t, at) < 0.3, 'and so does time');
    assert.ok(await fresh.evaluate(() => { const c = document.getElementById('ink'); return c.width >= c.clientWidth * Math.min(3, devicePixelRatio) - 1; }), 'text is as sharp as the screen');
    await fresh.touchscreen.tap(180, 600);
    assert.equal(await fresh.evaluate(() => window.swing.run.held), false, 'the tap only closes it');
    await fresh.waitForFunction(() => document.getElementById('ink').style.display === 'none' || window.swing.state === 'dead', null, { timeout: 3000 });
    await fresh.context().close();
  }

  // A tap between runs switches the version, and never starts a run.
  if (await state() === 'play') await page.waitForFunction(() => window.swing.state === 'dead', null, { timeout: 20000 });
  await page.waitForTimeout(600);
  if (bare) {
    assert.equal(await page.evaluate(() => document.getElementById('look').inert), true, 'the bare view has no looks');
    if (version === 'Mix') { // each switch acts at once, also on the view, and Copy names them all
      const feel = (key) => page.evaluate((k) => window.swing.run.feel[k], key);
      await page.locator('#settings').tap();
      await page.locator('#advanced summary').tap();
      await page.waitForTimeout(300);
      await snap('switches');
      assert.equal(await feel('plain'), true);
      await page.locator('#switch-steady').tap();
      assert.equal(await feel('plain'), false);
      await page.waitForTimeout(300);
      await snap('old-view');
      await page.locator('#switch-rope').tap();
      assert.equal(await feel('ropeMax'), 4600);
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.locator('#copy').tap();
      const text = await page.evaluate(() => navigator.clipboard.readText());
      assert.ok(text.startsWith('Fire with switches: Weight 100') && text.includes('Steady camera off') && text.includes('Long rope on'), text);
      await page.locator('#reset').tap();
      assert.ok(await feel('plain') && await feel('ropeMax') === 2400);
      await page.locator('#done').tap();
      await page.waitForTimeout(300);
    }
    await page.locator('#choose-Fire').evaluate((e) => e.click()); // with this many versions it lies under another button
  }
  // An earned look can be put on, and is still on after a reload (checked at the end).
  await page.evaluate(() => { const { wardrobe, run } = window.swing; wardrobe.check(Object.create(run, { skips: { value: 6 } })); });
  await page.touchscreen.tap(180, 600); // the list is brought up to date when a run ends
  await page.waitForFunction(() => window.swing.state === 'dead', null, { timeout: 8000 });
  await page.waitForTimeout(600);
  await page.locator('#look').tap();
  await page.waitForTimeout(300);
  await page.locator('#look-invert').tap();
  assert.equal(await wearing(), 'invert');
  assert.equal(await state(), 'dead', 'choosing a look does not start a run');
  await snap('earned');
  await page.locator('#look').tap();
  await page.waitForTimeout(300);
  await page.locator('#choose-Fire').evaluate((e) => e.click()); // with this many versions it lies under another button
  assert.equal(await state(), 'ready');
  assert.equal(await page.evaluate(() => window.swing.run.feel.ceiling), null);
  await page.touchscreen.tap(180, 600);

  // The sliders open between runs, act at once and are remembered.
  if (await state() !== 'play') { await page.waitForTimeout(600); await page.touchscreen.tap(180, 600); }
  const gravity = () => page.evaluate(() => window.swing.run.feel.gravity);
  const before = await gravity();
  await page.locator('#settings').tap();
  await page.locator('#advanced summary').tap();
  assert.equal(await state(), 'dead', 'never in the middle of a run');
  await page.waitForTimeout(300);
  await snap('panel');
  assert.equal(await page.locator('#throw').isVisible(), false, 'no slider that does nothing');
  await page.locator('#weight').fill('150');
  assert.ok(Math.abs(await gravity() - before * 1.5) < 1);
  await page.locator('#reset').tap();
  assert.equal(await gravity(), before);
  await page.locator('#reset').tap(); // undo
  await page.locator('#done').tap();
  await page.reload();
  assert.ok(Math.abs(await gravity() - before * 1.5) < 1, 'remembered');
  assert.equal(await page.evaluate(() => window.swing.run.feel.ceiling), null, 'the choice is remembered');
  assert.equal(await wearing(), 'invert', 'and so is the look');

  assert.deepEqual(outside, [], 'the game asks the internet for nothing');
  assert.deepEqual(errors, []);
  console.log('Browser check passed');
} finally {
  await browser.close();
  server.close();
}
