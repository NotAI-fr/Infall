// The score server, on a database in memory in place of Cloudflare's.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import server from '../server/board.js';
import { nameFault, runFault } from '../server/rules.js';

function start() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../server/tables/0001_players.sql', import.meta.url), 'utf8'));
  const DB = { prepare: (sql) => { const s = db.prepare(sql); let v = []; const it = { bind: (...all) => { v = all; return it; }, all: async () => ({ results: s.all(...v) }), first: async () => s.get(...v) ?? null, run: async () => s.run(...v) }; return it; } };
  let allowed = true;
  const env = { DB, NAMES: { limit: async () => ({ success: allowed }) } };
  return {
    close: () => { allowed = false; },
    get: async (path) => (await server.fetch(new Request(`https://b.test${path}`), env)).json(),
    post: async (path, body) => { const r = await server.fetch(new Request(`https://b.test${path}`, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }), env); return { status: r.status, ...await r.json() }; },
  };
}
const run = (score, more = {}) => ({ score, marks: { depth: 2, fast: 300, combo: 12, time: 60, land: 'shelves', hot: 3, ...more }, trace: [[0, 900, 1, 1], [30, 400, 2, 1], [60, 0, 3, 2]] });

test('a player joins, sends runs, and only the best stays', async () => {
  const b = start(), { key, id } = await b.post('/join', { name: 'Ada' }), two = await b.post('/join', { name: 'Bo B' });
  assert.deepEqual((await b.get('/board')).runs, [], 'a name without a run is not on the board');
  assert.equal((await b.post('/send', { key, run: run(5000) })).rank, 1);
  assert.equal((await b.post('/send', { key: two.key, run: run(7000) })).rank, 1);
  assert.deepEqual(await b.post('/send', { key, run: run(3000) }), { status: 200, best: 5000, rank: 2 });
  const { runs } = await b.get('/board');
  assert.deepEqual(runs.map((r) => [r.name, r.score]), [['Bo B', 7000], ['Ada', 5000]]);
  assert.deepEqual(runs[1].marks, run(1).marks);
  assert.ok(!JSON.stringify(runs).includes(key));
  assert.equal((await b.get(`/run?id=${id}`)).trace.length, 3);
});

test('names are unique, can change, and go with the player', async () => {
  const b = start(), { key } = await b.post('/join', { name: 'Ada' });
  assert.equal((await b.post('/join', { name: 'a.d a' })).error, 'taken');
  await b.post('/join', { name: 'Bo' });
  assert.equal((await b.post('/name', { key, name: 'BO' })).error, 'taken');
  assert.equal((await b.post('/name', { key, name: 'ADA' })).status, 200);
  await b.post('/send', { key, run: run(10) });
  assert.equal((await b.post('/leave', { key })).status, 200);
  assert.equal((await b.get('/board')).runs.length, 0);
  assert.equal((await b.post('/send', { key, run: run(10) })).error, 'unknown');
  assert.equal((await b.post('/join', { name: 'Ada' })).status, 200);
});

test('nobody can write without the key, or send nonsense', async () => {
  const b = start();
  for (const body of ['', 'null', '[]', '{"key":{}}', '{"key":"x"}']) assert.ok((await b.post('/send', body)).status >= 400);
  assert.equal((await b.post('/send', 'x'.repeat(20000))).status, 413);
  assert.equal((await b.post('/join', { name: '<b>' })).error, 'letters');
  b.close();
  assert.equal((await b.post('/join', { name: 'Ada' })).status, 429);
});

test('names', () => {
  for (const good of ['Ada', 'Zoë 2', 'x_X', 'Łukasz', '木木']) assert.equal(nameFault(good), '', good);
  for (const bad of ['', 'a', ' ab', 'ab ', 'a  b', '...', 'a\u202eb', 'far too long a name', null, 7]) assert.notEqual(nameFault(bad), '', String(bad));
});

test('runs that the game could not have made do not count', () => {
  assert.equal(runFault(run(12000)), '');
  assert.equal(runFault(run(12000, { land: 'steps and basins', depth: 5 })), '');
  assert.equal(runFault(run(500000)), 'impossible');
  assert.equal(runFault(run(100, { combo: 900 })), 'impossible');
  assert.equal(runFault(run(100, { depth: 40 })), 'impossible');
  assert.equal(runFault(run(100, { time: 600 })), 'impossible', 'the line must be as long as the run');
  for (const bad of [null, {}, run(1.5), run(-1), run(NaN), run(1, { fast: '9' }), { ...run(5), trace: [[0, 0, 0, 1], ['x', 0, 0, 1]] }]) assert.equal(runFault(bad), 'unreadable');
});

test('the game and the Android app name the same server', () => {
  const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
  const [, at] = read('game/online.js').match(/SERVER = '([^']+)'/);
  assert.ok(read('wrap/android/Game.java').includes(`BOARD = "${at}/"`));
});
