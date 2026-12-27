// The sound, with a pretend audio device that only writes down what is played.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Combo } from '../game/combo.js';

const pack = JSON.parse(await readFile(new URL('../game/sounds.json', import.meta.url), 'utf8'));
const names = Object.keys(pack);
let played = [];
const gains = [];
const param = (value = 0) => ({ value, setTargetAtTime(to) { this.value = to; }, cancelScheduledValues() {} });
const node = (more) => ({ connect: (to) => to, ...more });
let decoding = 0;
class Audio {
  constructor() { this.currentTime = 1; this.state = 'running'; Audio.live = this; }
  createGain() { const g = node({ gain: param(1) }); gains.push(g); return g; }
  createBiquadFilter() { return node({ frequency: param() }); }
  createDynamicsCompressor() { return node(Object.fromEntries(['threshold', 'knee', 'ratio', 'attack', 'release'].map((k) => [k, param()]))); }
  createBufferSource() { return node({ playbackRate: param(1), start() { played.push(this.buffer.name); }, stop() {} }); }
  decodeAudioData() { const name = names[decoding++]; return Promise.resolve({ name, duration: pack[name][0] / 44100 }); }
}
globalThis.window = { AudioContext: Audio };
globalThis.OfflineAudioContext = Audio;
globalThis.fetch = async () => ({ json: async () => pack });
const sound = await import('../game/sound.js');
await sound.load();
sound.wake();
const device = Audio.live;

const ball = (more) => ({ time: 5, dash: 7000, height: 300, vy: 0, stage: 1, kick: 1, held: false, hooked: false, combo: new Combo(), ...more });
const during = (f) => { played = []; f(); return played; };
const hits = (list) => list.filter((n) => /^(skip|swing|throw|miss|crash)/.test(n));
const pulse = (secs, more) => during(() => {
  const run = ball(more);
  for (let t = 0; t < secs; t += 0.03) { device.currentTime += 0.03; run.time += 0.03; sound.live(run); }
}).filter((n) => /^(soft|hard)/.test(n));

test('sound: one hit for each move', () => {
  const run = ball();
  device.currentTime += 1;
  sound.live(run);
  assert.equal(hits(during(() => { sound.skip(0.5); run.time += 0.07; sound.good(0.6); })).length, 1, 'letting go of a skip is not a second hit');
  run.time += 1;
  assert.deepEqual(hits(during(() => sound.good(0.6))).map((n) => n.slice(0, -1)), ['swing']);
  for (const [event, name] of [['tumble', 'miss'], ['scrape', 'miss'], ['crash', 'crash']]) assert.deepEqual(hits(during(() => sound[event](1))), [name]);
});

test('sound: speed is heard at every pace, and more of it the faster you are', () => {
  const [slow, fast, top] = [pulse(4, { dash: 3500, stage: 0 }), pulse(4, { dash: 9000, stage: 3 }), pulse(4, { dash: 15000, stage: 4 })].map((l) => l.length);
  assert.ok(slow > 15 && fast > slow && top > fast, [slow, fast, top].join(' '));
});

test('sound: every link of a combo rings, and a new level rings out above', () => {
  const run = ball(), { combo } = run;
  sound.live(run);
  for (let i = 0; i < 30; i++) {
    const found = combo.hear(i % 3 ? 'skip' : 'good', 0.6, { ...run, time: i * 5, pace: 1, skipped: false, kick: i % 3 === 2 ? 1.5 : 1 }); // swing, skip, throw
    const list = during(() => sound.link(found.hit, combo));
    assert.ok(list.some((n) => n.startsWith('chime')));
    assert.equal(list.includes('level'), combo.rose);
  }
  assert.equal(combo.level, 5);
  assert.deepEqual(during(() => sound.broke(1)).filter((n) => !/^soft/.test(n)), ['loss']);
});

test('sound: each of the four stages has its own', () => {
  for (let n = 1; n <= 4; n++) assert.deepEqual(during(() => sound.ignite(n / 3)), [`stage${n}`]);
});

test('sound: breaking through the ground is a tear, a hit, and no pulse until the landing', () => {
  const run = ball();
  const flow = (secs) => { const list = []; for (let t = 0; t < secs; t += 0.03) { device.currentTime += 0.03; run.time += 0.03; list.push(...during(() => sound.live(run))); } return list.filter((n) => /^(soft|hard)/.test(n)).length; };
  assert.deepEqual(during(() => sound.charged(1)), ['charged']);
  Object.assign(run, { held: true, hooked: true });
  const before = flow(1.5);
  run.breaking = true;
  assert.ok(flow(1.5) > before, 'the rope strains faster');
  Object.assign(run, { held: false, hooked: false, breaking: false });
  assert.deepEqual(during(() => sound.snap(1)), ['tearing']);
  assert.equal(flow(0.2), 0);
  assert.deepEqual(during(() => sound.smash(1)), ['smash']);
  assert.equal(flow(1), 0, 'only air on the way down');
  sound.skip(0.5);
  assert.ok(flow(0.5) > 0, 'the landing brings the pulse back');
  sound.smash(1);
  assert.ok(flow(2.2) > 0, 'and so does time');
  assert.deepEqual(during(() => { sound.deeper(1); sound.hurl(1); }), ['deeper', 'hurl']);
});

test('sound: every skip in a row on charged ground has its own, bigger hit', () => {
  const run = ball();
  sound.live(run);
  for (let n = 1; n <= 5; n++) assert.deepEqual(during(() => { sound.skip(0.5); sound.zap(n / 5); }).filter((s) => !/^(soft|hard|pass)/.test(s)).map((s) => s.replace(/^skip\d/, 'skip')), ['skip', `zap${n}`]);
});

test('sound: gliding over a mirror climbs along the row, and a touch starts it again', () => {
  sound.live(ball());
  const glide = (n) => Array.from({ length: n }, () => during(() => sound.skim(0.5)).join());
  assert.deepEqual(glide(6), ['skim1', 'skim2', 'skim3', 'skim4', 'skim5', 'skim5']);
  for (const touch of ['skip', 'tumble', 'scrape']) { sound[touch](0.5); assert.deepEqual(glide(2), ['skim1', 'skim2'], touch); }
  sound.live(ball());
  assert.deepEqual(glide(1), ['skim1'], 'and so does a new run');
});

test('sound: the volume sliders reach what they are for', () => {
  const has = (value) => gains.some((g) => Math.abs(g.gain.value - value) < 1e-9);
  sound.setVolume('volume', 80);
  assert.ok(has(0.95 * 0.64));
  sound.setVolume('effects', 30);
  assert.ok(has(0.09));
  sound.setVolume('wind', 0);
  assert.equal(pulse(2).length, 0, 'no pulse without wind');
  sound.setVolume('wind', 100);
  assert.ok(pulse(2).length > 0);
});

test('sound: everything a run can report has a sound function', async () => {
  const run = await readFile(new URL('../game/run.js', import.meta.url), 'utf8');
  for (const [, event] of run.matchAll(/tell\?\.\('(\w+)'/g)) assert.equal(typeof sound[event], 'function', event);
});
