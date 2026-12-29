// The way to the leaderboard's server (server/). Nothing goes out until the player
// turns the board on and picks a name. The game never waits for any of it.
const SERVER = 'https://infall.notai-fr.workers.dev';
const ME = 'infall.board.1', RUN = 'infall.board.run.1';
const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const store = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage is off */ } };

const fresh = () => ({ on: false, id: 0, name: '', key: '', sent: 0, rank: 0 });
export const me = { ...fresh(), ...read(ME) }; // sent: the best score the server has
const save = () => store(ME, me);
let mine = read(RUN); // the best run that counts, kept here so it can be sent later
let busy = false;

// Fails with the server's word for what is wrong, or 'offline'.
async function ask(path, body) {
  let r, said;
  try {
    r = await fetch(`${SERVER}/${path}`, { ...(body && { method: 'POST', body: JSON.stringify(body) }), signal: AbortSignal.timeout(8000) });
    said = await r.json();
  } catch { throw new Error('offline'); }
  if (r.ok) return said;
  if (said.error === 'unknown') { Object.assign(me, fresh()); save(); } // the entry was deleted
  throw new Error(said.error);
}

export const list = async () => (await ask('board')).runs;
export const line = async (id) => (await ask(`run?id=${id}`)).trace;
export async function join(name) {
  Object.assign(me, fresh(), await ask('join', { name }), { name, on: true });
  save();
  await sync();
}
export async function rename(name) { await ask('name', { key: me.key, name }); me.name = name; save(); }
export async function leave() { await ask('leave', { key: me.key }); Object.assign(me, fresh()); save(); }
export function turn(on) { me.on = on && Boolean(me.key); save(); return me.on; }

export function keep(run) { if (run.score > (mine?.score ?? 0)) store(RUN, mine = run); }
// Sends the best run if the server does not have it yet. Whether it did.
export async function sync() {
  if (!me.on || busy || !mine || mine.score <= me.sent) return false;
  busy = true;
  const { score } = mine;
  try {
    const { best, rank } = await ask('send', { key: me.key, run: mine });
    Object.assign(me, { sent: Math.max(best, score), rank }); save();
    return true;
  } catch (e) {
    if (e.message === 'impossible' || e.message === 'unreadable') { me.sent = score; save(); } // it will not take this one, so do not ask again
    return false;
  } finally { busy = false; }
}
