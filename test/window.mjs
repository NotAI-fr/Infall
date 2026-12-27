// Plays the packed game in its real window, then installs, updates, sets up and removes it.
//   node test/window.mjs dist/Swing-linux     (or dist/Swing-windows)
// Needs Node 22 and a Chromium-type browser.
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const [, , folder] = process.argv, port = 9333, windows = process.platform === 'win32';
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const home = mkdtempSync(join(tmpdir(), 'swing-'));
const game = join(home, 'Play Swing' + (windows ? '.exe' : '')), installer = join(home, 'Install Swing' + (windows ? '.exe' : ''));
cpSync(resolve(folder), home, { recursive: true });
// Windows keeps the Start menu of the real user, so only its other folders are moved.
const env = windows ? { ...process.env, APPDATA: join(home, 'config'), LOCALAPPDATA: join(home, 'data') }
  : { ...process.env, HOME: home, XDG_CONFIG_HOME: join(home, 'config'), XDG_DATA_HOME: join(home, 'data') };
const installed = windows ? join(home, 'data', 'swing-game', 'Swing.exe') : join(home, '.local', 'bin', 'swing');
const entry = windows ? join(homedir(), 'AppData/Roaming/Microsoft/Windows/Start Menu/Programs/Swing.lnk') : join(home, 'data', 'applications', 'swing-game.desktop');
const saves = join(home, 'config', 'swing-game');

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
  const ask = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value;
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
assert.equal(await w.ask('window.swing.state'), 'play', 'a click starts it');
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
old[old.length - 1000] ^= 1;
writeFileSync(installed, old);
w = await open(installer);
await w.until("document.querySelector('h1')?.textContent === 'Swing is installed'", 'it says so');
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
console.log(`Window check passed: ${wide} by ${high}, best score ${score} kept`);
