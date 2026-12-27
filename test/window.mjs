// Plays the packed game in its real window: node test/window.mjs dist/swing   (or dist/Swing.exe)
// Run python3 make.py linux (or windows) first. Needs Node 22 and a Chromium-type browser.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';

const [, , game, picture] = process.argv, port = 9333;
const saves = mkdtempSync(join(tmpdir(), 'swing-'));
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function open() {
  const extra = (process.env.BROWSER_ARGS || '').split(' ').filter(Boolean);
  const app = spawn(resolve(game), [`--remote-debugging-port=${port}`, ...extra], { stdio: 'inherit', env: { ...process.env, XDG_CONFIG_HOME: saves, AppData: saves, APPDATA: saves } });
  const left = new Promise((ok) => app.once('exit', ok));
  let page;
  for (let i = 0; i < 120 && !page; i++) {
    await wait(500);
    page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((p) => p.type === 'page' && p.url.includes('47811')), () => null);
  }
  assert.ok(page, 'the window opens');
  const line = new WebSocket(page.webSocketDebuggerUrl), answers = new Map();
  await new Promise((ok) => line.addEventListener('open', ok));
  line.addEventListener('message', ({ data }) => { const m = JSON.parse(data); answers.get(m.id)?.(m.result); });
  let id = 0;
  const send = (method, params = {}) => new Promise((ok) => { answers.set(++id, ok); line.send(JSON.stringify({ id, method, params })); });
  const ask = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result?.value;
  return { send, ask, close: async () => { send('Browser.close'); await left; } };
}

let { send, ask, close } = await open();
for (let i = 0; i < 40 && !(await ask('window.swing?.state')); i++) await wait(250);
assert.equal(await ask('window.swing.state'), 'ready');
// The browser drops clicks until it has shown the page once, long before a person could click.
for (let i = 0; i < 40 && !(await ask("performance.getEntriesByType('paint').length")); i++) await wait(250);
await wait(500);
const size = await ask('[innerWidth, innerHeight]');
const mouse = (type) => send('Input.dispatchMouseEvent', { type, x: size[0] / 2, y: size[1] * 0.7, button: 'left', clickCount: 1 });
await mouse('mousePressed'); await mouse('mouseReleased');
assert.equal(await ask('window.swing.state'), 'play', 'a click starts it');
await wait(700);
if (picture) writeFileSync(picture, Buffer.from((await send('Page.captureScreenshot')).data, 'base64'));
for (let i = 0; i < 80 && await ask('window.swing.state') !== 'dead'; i++) await wait(250);
const best = await ask("Object.entries(localStorage).find(([k]) => k.startsWith('swing.best'))?.[1]");
assert.ok(Number(best) > 0, 'a score is saved');
assert.ok(await ask("performance.getEntriesByType('resource').some((r) => r.name.endsWith('sounds.json') && r.responseStatus === 200)"), 'the sounds are there');
await close();
({ send, ask, close } = await open());
await wait(1500);
assert.equal(await ask("Object.entries(localStorage).find(([k]) => k.startsWith('swing.best'))?.[1]"), best, 'and still there the next time');
await close();
console.log(`Window check passed: ${size.join(' by ')}, best score ${best} kept`);
