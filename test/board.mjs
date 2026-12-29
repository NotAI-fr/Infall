// Turns the leaderboard on in the real page, against the real server code on a database in memory.
// Run: node test/board.mjs [folder for screenshots]   (needs Playwright, takes about 20 seconds)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import board from '../server/board.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url), shots = process.argv[2];
const db = new DatabaseSync(':memory:');
db.exec(readFileSync(new URL('server/tables/0001_players.sql', root), 'utf8'));
const DB = { prepare: (sql) => { const s = db.prepare(sql); let v = []; const it = { bind: (...all) => { v = all; return it; }, all: async () => ({ results: s.all(...v) }), first: async () => s.get(...v) ?? null, run: async () => s.run(...v) }; return it; } };
db.prepare('INSERT INTO players (name, plain, key, score, marks, trace, at) VALUES (?, ?, ?, ?, ?, ?, 1)').run('Rae', 'rae', 'x', 9120, JSON.stringify({ depth: 2, fast: 241, combo: 17, time: 71, land: 'shelves', hot: 2 }), JSON.stringify([[0, 900, 1, 1], [30, 1500, 2, 1], [71, 0, 2, 2]]));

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
  const context = await browser.newContext({ viewport: { width: 360, height: 720 }, isMobile: true, hasTouch: true }), page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let calls = 0, down = false;
  await context.route('https://infall.*.workers.dev/**', async (route) => {
    calls++;
    if (down) return route.abort();
    const q = route.request(), r = await board.fetch(new Request(q.url(), { method: q.method(), body: q.postData() ?? undefined }), { DB });
    return route.fulfill({ status: r.status, headers: Object.fromEntries(r.headers), body: await r.text() });
  });
  const snap = (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
  const me = () => page.evaluate(() => JSON.parse(localStorage.getItem('infall.board.1')));
  const kept = () => page.evaluate(() => localStorage.getItem('infall.board.run.1'));
  const note = (text) => page.waitForFunction((t) => document.getElementById('note').textContent.includes(t), text);
  const play = async () => {
    await page.touchscreen.tap(180, 600);
    await page.waitForFunction(() => window.swing.state === 'play', null, { timeout: 15000 });
    await page.waitForFunction(() => window.swing.state === 'dead', null, { timeout: 30000 }); // nobody plays, so it is short
    await page.waitForTimeout(500);
    return page.evaluate(() => window.swing.run.score);
  };
  await page.goto(`http://localhost:${server.address().port}/`);
  const early = await play();
  assert.equal(calls, 0, 'nothing goes out while it is off');
  assert.equal(await page.locator('#ranks').isVisible(), false);

  await page.locator('#settings').tap();
  await page.locator('#online').tap();
  await page.locator('#list button').first().waitFor();
  await snap('join');
  await page.fill('#name', 'rae');
  await page.locator('#join').tap();
  await page.waitForFunction(() => document.getElementById('fault').textContent === 'That name is taken.');
  await page.fill('#name', '');
  await page.locator('#name').tap();
  await page.keyboard.type('Pip K'); // a space and a P, which mean something in the game
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelectorAll('#list li').length === 2);
  assert.deepEqual((await me()).sent, early, 'the run from before counts');
  assert.equal(await page.evaluate(() => window.swing.state), 'dead', 'typing starts nothing');
  await page.waitForFunction(() => document.getElementById('foot').hidden === false);
  await snap('list');
  await page.locator('#list button').first().tap();
  await page.waitForTimeout(shots ? 2600 : 500);
  await snap('run');
  await page.locator('#back').tap();
  await page.locator('#shut').tap();
  assert.equal(await page.textContent('#rank'), '2nd');

  // With a slider moved a run does not count, not even when it is put back.
  const slide = async (to) => { await page.locator('#settings').tap(); await page.locator('summary').tap(); await page.locator('#weight').fill(to); await page.locator('#done').tap(); };
  await page.evaluate(() => { localStorage.setItem('infall.board.run.1', '{"score":0}'); });
  const before = await kept(), sent = calls;
  await slide('60');
  await play();
  assert.equal(await kept(), before);
  assert.equal(calls, sent);
  await page.locator('#ranks').tap();
  await note('moved sliders');
  await page.locator('#shut').tap();
  await slide('100');

  // Without the server.
  down = true;
  await page.locator('#ranks').tap();
  await note('can’t be reached');
  await snap('offline');
  await page.locator('#shut').tap();
  await play();
  down = false;
  await page.locator('#ranks').tap();
  await page.waitForFunction(() => document.getElementById('note').textContent === '');

  await page.locator('#leave').tap();
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM players').get().n, 2, 'one tap deletes nothing');
  await page.locator('#leave').tap();
  await page.waitForFunction(() => document.getElementById('board').inert);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM players').get().n, 1);
  assert.equal((await me()).on, false);
  assert.equal(await page.locator('#ranks').isVisible(), false);
  assert.deepEqual(errors, []);
  console.log('Leaderboard check passed');
} finally {
  await browser.close();
  server.close();
}
