// The leaderboard. One board, one row for each player, their best run only.
//   GET  /board         the best 100
//   GET  /run?id=       the line of one run
//   POST /join          { name }        a new player; answers with the key
//   POST /send          { key, run }    a run; only a better one replaces the last
//   POST /name          { key, name }
//   POST /leave         { key }         deletes the player and the run
import { nameFault, plainName, runFault } from './rules.js';

const HEADERS = { 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff' };
const say = (what, status = 200, more) => Response.json(what, { status, headers: { ...HEADERS, 'cache-control': 'no-store', ...more } });
const no = (error, status = 400) => say({ error }, status);
const MOST = 100, LARGEST = 12000; // rows on the board, and characters in a request
const hash = async (key) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))].map((v) => v.toString(16).padStart(2, '0')).join('');
const taken = (e) => /UNIQUE/.test(e.message);

async function answer(request, env) {
  const { pathname, searchParams } = new URL(request.url), { DB } = env;
  if (request.method === 'GET') {
    if (pathname === '/board') {
      const { results } = await DB.prepare('SELECT id, name, score, marks FROM players WHERE score > 0 ORDER BY score DESC, at LIMIT ?').bind(MOST).all();
      return say({ runs: results.map((r) => ({ ...r, marks: JSON.parse(r.marks) })) });
    }
    if (pathname === '/run') {
      const row = await DB.prepare('SELECT trace FROM players WHERE id = ?').bind(Number(searchParams.get('id')) || 0).first();
      return row ? say({ trace: JSON.parse(row.trace) }) : no('gone', 404);
    }
    return no('nothing here', 404);
  }
  if (request.method !== 'POST') return no('nothing here', 404);

  const who = request.headers.get('cf-connecting-ip') || '';
  const gate = pathname === '/join' ? env.NAMES : env.SENDS;
  if (gate && !(await gate.limit({ key: who })).success) return no('wait', 429);
  if (Number(request.headers.get('content-length')) > LARGEST) return no('too much', 413);
  const text = await request.text();
  if (text.length > LARGEST) return no('too much', 413);
  let body;
  try { body = JSON.parse(text); } catch { return no('unreadable'); }
  if (!body || typeof body !== 'object') return no('unreadable');
  const now = Math.floor(Date.now() / 1000);

  if (pathname === '/join') {
    const fault = nameFault(body.name);
    if (fault) return no(fault);
    const key = crypto.randomUUID();
    try {
      const { id } = await DB.prepare('INSERT INTO players (name, plain, key, at) VALUES (?, ?, ?, ?) RETURNING id').bind(body.name, plainName(body.name), await hash(key), now).first();
      return say({ id, key });
    } catch (e) { if (taken(e)) return no('taken', 409); throw e; }
  }

  if (typeof body.key !== 'string') return no('unknown', 401);
  const key = await hash(body.key);
  const me = await DB.prepare('SELECT id, score FROM players WHERE key = ?').bind(key).first();
  if (!me) return no('unknown', 401);
  if (pathname === '/send') {
    const { run } = body, fault = runFault(run);
    if (fault) return no(fault, 422);
    if (run.score > me.score) {
      const { depth, fast, combo, time, land, hot } = run.marks;
      await DB.prepare('UPDATE players SET score = ?1, marks = ?2, trace = ?3, at = ?4 WHERE id = ?5 AND score < ?1').bind(run.score, JSON.stringify({ depth, fast, combo, time, land, hot }), JSON.stringify(run.trace), now, me.id).run();
    }
    const best = Math.max(run.score, me.score);
    const { above } = await DB.prepare('SELECT COUNT(*) AS above FROM players WHERE score > ?').bind(best).first();
    return say({ best, rank: above + 1 });
  }
  if (pathname === '/name') {
    const fault = nameFault(body.name);
    if (fault) return no(fault);
    try { await DB.prepare('UPDATE players SET name = ?, plain = ? WHERE id = ?').bind(body.name, plainName(body.name), me.id).run(); } catch (e) { if (taken(e)) return no('taken', 409); throw e; }
    return say({ id: me.id });
  }
  if (pathname === '/leave') {
    await DB.prepare('DELETE FROM players WHERE id = ?').bind(me.id).run();
    return say({});
  }
  return no('nothing here', 404);
}

export default {
  async fetch(request, env) {
    try { return await answer(request, env); } catch { return no('broken', 500); }
  },
};
