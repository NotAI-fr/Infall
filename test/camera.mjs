// Plays the real page picture by picture, with a clock and a simulated thumb of its
// own, and measures how the camera moves. A jump is a picture in which the right
// edge of the view moves over the land quite differently from the picture before.
// Run: node test/camera.mjs   (needs Playwright). VERSION=Loose measures the old camera, the one up to 0.79.0.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url), version = process.env.VERSION || 'Events';
const types = { html: 'text/html', js: 'text/javascript', json: 'application/json' };
const server = http.createServer(async (q, a) => {
  try {
    const name = q.url === '/' ? 'index.html' : q.url.slice(1);
    let body = await readFile(new URL(name, root), 'utf8');
    if (name === 'game/feel.js') body = body.replace(/SHOWN = \[.*?\]/, `SHOWN = ['${version}']`);
    a.writeHead(200, { 'content-type': types[name.split('.').pop()] }).end(body);
  } catch { a.writeHead(404).end(); }
}).listen(0);
await new Promise((ok) => server.once('listening', ok));
const browser = await chromium.launch();

async function measure(width, height) {
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    let s = 1;
    Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    localStorage.setItem('swing.known.1', JSON.stringify(['charged', 'awake', 'event roof', 'event ride', 'event collapse']));
    window.now = 1000;
    performance.now = () => window.now;
    window.waiting = [];
    window.requestAnimationFrame = (f) => window.waiting.push(f);
  });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.swing);
  const result = await page.evaluate(async () => {
    const { MOVES } = await import('/sim/player.js');
    const send = (type, at) => { const e = new PointerEvent(type, { bubbles: true, pointerId: 7 }); Object.defineProperty(e, 'timeStamp', { value: at }); document.getElementById('game').dispatchEvent(e); };
    let down = false, since = 0, thumb = null, whose = null, last = null, before = 0, jumps = 0, pictures = 0, worst = 0;
    for (let i = 0; i < 1500; i++) {
      const at = window.now + 8;
      window.now += 1000 / 60;
      const { run, state } = window.swing;
      if (run !== whose) { whose = run; thumb = MOVES.mixed(); last = null; }
      const held = (at - since) / 1000;
      const want = state !== 'play' ? (i % 8 ? down : !down) : down ? !thumb.go(run, held) : Boolean(thumb.hold(run, 0, held));
      if (want !== down) { send(want ? 'pointerdown' : 'pointerup', at); down = want; since = at; }
      for (const f of window.waiting.splice(0)) f(window.now);
      const { right, scale, wide } = window.swing.seen, now = { right, scale, wide, x: run.x };
      if (window.swing.state !== 'play' || run.time < 1.5) { last = null; continue; }
      if (last) { // how far the edge moved, less what the flight of the ball accounts for
        const moved = ((last.right - right) * scale + (now.x - last.x) * last.scale) / (wide * scale);
        if (pictures++ && Math.abs(moved - before) > 0.04) jumps++;
        worst = Math.max(worst, Math.abs(moved));
        before = moved;
      }
      last = now;
    }
    return { pictures, jumps, worst };
  });
  assert.deepEqual(errors, []);
  await page.close();
  return result;
}

try {
  const [pc, phone] = await Promise.all([measure(960, 540), measure(360, 780)]);
  console.log(version, { pc, phone });
  for (const { pictures, jumps } of [pc, phone]) {
    assert.ok(pictures > 800);
    if (version === 'Loose') assert.ok(jumps > 10, 'the old camera jumps, so this measures what it should');
    else assert.equal(jumps, 0);
  }
} finally {
  await browser.close();
  server.close();
}
