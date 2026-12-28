// Plays the packed game in its real window, then installs, updates, sets up and removes it.
//   node test/window.mjs dist/Infall-linux dist/old     (or windows)
// The second one has old versions from test/old.sh, which update themselves to the first.
// Needs Node 22 and a Chromium-type browser.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { serve } from './feed.mjs';

const [, , folder, older] = process.argv, port = 9333, windows = process.platform === 'win32', system = windows ? 'windows' : 'linux';
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const home = realpathSync.native(mkdtempSync(join(tmpdir(), 'infall-'))); // Windows may shorten names in it, which 0.57.0 takes for another place
const game = join(home, 'Play Infall' + (windows ? '.exe' : '')), installer = join(home, 'Install Infall' + (windows ? '.exe' : ''));
cpSync(resolve(folder), home, { recursive: true });
// Windows keeps the Start menu of the real user, so only its other folders are moved.
const env = windows ? { ...process.env, APPDATA: join(home, 'config'), LOCALAPPDATA: join(home, 'data') }
  : { ...process.env, HOME: home, XDG_CONFIG_HOME: join(home, 'config'), XDG_DATA_HOME: join(home, 'data') };
const installed = windows ? join(home, 'data', 'infall', 'Infall.exe') : join(home, '.local', 'bin', 'infall');
const entry = windows ? join(homedir(), 'AppData/Roaming/Microsoft/Windows/Start Menu/Programs/Infall.lnk') : join(home, 'data', 'applications', 'infall.desktop');
const saves = join(home, 'config', 'infall');

async function open(program, ...words) {
  const app = spawn(program, [...words, '--', `--remote-debugging-port=${port}`, ...(process.env.BROWSER_ARGS || '').split(' ').filter(Boolean)], { stdio: 'inherit', env });
  const left = new Promise((ok) => app.once('exit', ok));
  let page;
  for (let i = 0; i < 120 && !page; i++) {
    await wait(250);
    page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((p) => p.type === 'page' && p.url.includes('47811')), () => null);
  }
  assert.ok(page, 'the window opens');
  const line = new WebSocket(page.webSocketDebuggerUrl), answers = new Map();
  await new Promise((ok) => line.addEventListener('open', ok));
  line.addEventListener('message', ({ data }) => { const m = JSON.parse(data); answers.get(m.id)?.(m.result); });
  let id = 0;
  const send = (method, params = {}) => new Promise((ok) => { answers.set(++id, ok); line.send(JSON.stringify({ id, method, params })); });
  const ask = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))?.result?.value;
  const until = async (expression, what) => {
    for (let i = 0; i < 80; i++) { if (await ask(expression)) return; await wait(250); }
    assert.fail(what);
  };
  const press = async (button) => { await until(`document.getElementById('${button}')`, `there is a button ${button}`); await ask(`document.getElementById('${button}').click()`); await wait(700); };
  const playing = () => until("window.swing?.state && performance.getEntriesByType('paint').length", 'the game is there');
  const full = async () => (await send('Browser.getWindowForTarget')).bounds.windowState === 'fullscreen';
  return { send, ask, until, press, playing, full, close: async () => { send('Browser.close'); await left; } };
}
const best = "Object.entries(localStorage).find(([k]) => k.startsWith('swing.best'))?.[1]";
const same = (a, b) => readFileSync(a).equals(readFileSync(b));

// Playing asks nothing and adds nothing but the score.
let w = await open(game);
await w.playing();
await wait(500); // the browser drops clicks until it has shown the page once
const [wide, high] = await w.ask('[innerWidth, innerHeight]');
for (const type of ['mousePressed', 'mouseReleased']) await w.send('Input.dispatchMouseEvent', { type, x: wide / 2, y: high * 0.7, button: 'left', clickCount: 1 });
assert.equal(await w.ask('window.swing.state'), 'dive', 'a click starts it');
await w.until("window.swing.state === 'dead'", 'the run ends');
const score = await w.ask(best);
assert.ok(Number(score) > 0, 'a score is saved');
assert.ok(await w.ask("performance.getEntriesByType('resource').some((r) => r.name.endsWith('sounds.json') && r.responseStatus === 200)"), 'the sounds are there');
assert.equal(await w.ask("fetch('/x/uninstall?all', { method: 'POST' }).then((r) => r.status)"), 405, 'no button works without the key');
await w.close();
assert.ok(!existsSync(installed) && !existsSync(entry));

// Installing, over an older version too.
execFileSync(game, ['install'], { env });
assert.ok(same(installed, game) && existsSync(entry), 'installed');
const old = readFileSync(installed);
old[old.length >> 1] ^= 1; // far from the list of files at its end, by which the installer knows the game
writeFileSync(installed, old);
w = await open(installer);
await w.until("document.querySelector('h1')?.textContent === 'Infall is installed'", 'it says so');
await w.press('play');
await w.playing();
assert.equal(await w.ask(best), score, 'the update keeps the score');
await w.close();
assert.ok(same(installed, game), 'the old version is replaced');
w = await open(game, 'settings');
await w.press('fullscreen');
await w.close();
w = await open(game);
await w.playing();
assert.ok(await w.full(), 'full screen is remembered');
await w.close();
w = await open(installed, '--window');
await w.playing();
assert.ok(!await w.full(), 'a word goes before the setting');
await w.close();

// Removing, with and without the score.
w = await open(installed, 'uninstall');
await w.press('keep');
await w.close();
for (let i = 0; i < 40 && existsSync(installed); i++) await wait(250); // Windows takes a moment
assert.ok(!existsSync(installed) && !existsSync(entry), 'removed');
execFileSync(game, ['install'], { env });
w = await open(installed);
await w.playing();
assert.equal(await w.ask(best), score, 'the score was kept');
await w.close();
w = await open(installed, 'settings');
await w.press('reset');
await w.press('reset');
assert.equal(await w.ask(best), undefined, 'the score is reset');
await w.press('uninstall');
await w.press('all');
await w.close();
for (let i = 0; i < 40 && existsSync(installed); i++) await wait(250);
assert.ok(!existsSync(installed) && !existsSync(entry) && !existsSync(saves), 'all of it is gone');
// An old version updates itself: the Update button, in place, with the score.
const end = windows ? 'windows.zip' : 'linux.tar.gz', pack = join(home, `Infall-9.9.9-${end}`);
execFileSync(windows ? 'C:/Windows/System32/tar.exe' : 'tar', windows ? ['-a', '-cf', pack, '-C', resolve(folder), '.'] : ['-czf', pack, '-C', resolve(folder, '..'), 'Infall-linux']);
const feed = serve({ [`Infall-9.9.9-${end}`]: pack, [`Swing-9.9.9-${end}`]: resolve(older, `bridge/Swing-9.9.9-${end}`) });
feed.broken = true;
const label = "document.getElementById('update').hidden ? '' : document.getElementById('update').textContent";
const tap = "document.getElementById('update').click()";
const before = join(home, 'before' + (windows ? '.exe' : ''));
cpSync(resolve(older, `second-${system}`, 'Play Infall' + (windows ? '.exe' : '')), before);
execFileSync(before, ['install'], { env });
w = await open(installed);
await w.playing();
await w.ask("localStorage.setItem('swing.best.13.Endless', '777')");
await w.until(`${label} === 'Update'`, 'the button is there');
await w.ask(tap);
await w.until(`${label}.includes('failed')`, 'a damaged download is refused');
assert.ok(same(installed, before), 'and changes nothing');
await w.close();
feed.broken = false;
w = await open(installed);
await w.playing();
await w.until(`${label} === 'Update'`, 'the button is there again');
await wait(500);
for (const type of ['mousePressed', 'mouseReleased']) await w.send('Input.dispatchMouseEvent', { type, x: wide / 2, y: high * 0.7, button: 'left', clickCount: 1 });
assert.equal(await w.ask(label), '', 'never during a run');
await w.close();
w = await open(installed);
await w.playing();
await w.until(`${label} === 'Update'`, 'the button is there once more');
await w.ask('window.old = true');
await w.ask(tap);
await w.until("!window.old && window.swing?.state === 'ready'", 'the new one starts');
assert.ok(same(installed, join(resolve(folder), 'Play Infall' + (windows ? '.exe' : ''))), 'the program is the new one');
assert.equal(await w.ask(best), '777', 'with the score');
await w.ask('window.fresh = true');
await wait(1500);
assert.ok(await w.ask('window.fresh'), 'and it loads only once');
assert.equal(await w.ask(label), '', 'and nothing more to update');
await w.close();
w = await open(installed);
await w.playing();
assert.ok(!existsSync(`${installed}.old`) && !existsSync(`${installed}.new`), 'nothing is left behind');
await w.close();
// 0.57.0, from when the game had another name: it updates itself, and that name goes.
const first = join(home, 'first'), under = (...names) => join(first, ...names);
Object.assign(env, windows ? { APPDATA: under('config'), LOCALAPPDATA: under('data') } : { HOME: first, XDG_CONFIG_HOME: under('config'), XDG_DATA_HOME: under('data') });
const was = windows ? under('data', 'swing-game', 'Swing.exe') : under('.local', 'bin', 'swing'), is = windows ? under('data', 'infall', 'Infall.exe') : under('.local', 'bin', 'infall');
execFileSync(resolve(older, `first-${system}`, 'Play Swing' + (windows ? '.exe' : '')), ['install'], { env });
w = await open(was);
await w.playing();
await w.ask("localStorage.setItem('swing.best.13.Endless', '777')");
await w.until(`${label} === 'Update'`, 'the first one with a button finds the update');
await w.ask('window.old = true');
await w.ask(tap);
await w.until("!window.old && window.swing?.state === 'ready'", 'and starts the new one');
await w.ask('window.fresh = true');
await wait(1500);
assert.ok(await w.ask('window.fresh'), 'once');
await w.close();
const sent = join(home, 'sent'); // the file that was offered. The one in folder may be packed again on this computer
mkdirSync(sent);
execFileSync(windows ? 'C:/Windows/System32/tar.exe' : 'tar', ['-xf', resolve(older, `bridge/Swing-9.9.9-${end}`), '-C', sent]);
assert.ok(same(is, join(sent, 'Play Swing' + (windows ? '.exe' : ''))), 'which is installed under the new name');
if (!windows) mkdirSync(under('.cache', 'swing-game', 'chromium'), { recursive: true }); // what most browsers leave
w = await open(is);
await w.playing();
assert.ok(Object.values(await w.ask('({ ...localStorage })')).includes('777'), 'with the score');
await w.close();
const left = readdirSync(first, { recursive: true }).filter((name) => /swing/i.test(name) && !/chromium/.test(name));
assert.deepEqual(left, [], 'the old name is gone');
if (windows) assert.ok(!existsSync(join(entry, '..', 'Swing.lnk')) && existsSync(entry), 'from the menu too');
feed.close(); feed.closeAllConnections();
console.log(`Window check passed: ${wide} by ${high}, best score ${score} kept`);
