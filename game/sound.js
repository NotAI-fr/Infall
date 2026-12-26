// Simple sounds made in code (no audio files) and vibration.
let ctx, out, effects, air, wind, windTone;

// The volume sliders, 0 to 100. Volume is for everything, the others only turn
// their own part down.
export const VOLUMES = [
  { id: 'volume', name: 'Volume', start: 50 },
  { id: 'effects', name: 'Effects', start: 100 },
  { id: 'wind', name: 'Wind', start: 100 },
];
const volume = Object.fromEntries(VOLUMES.map(({ id, start }) => [id, start]));
const LOUDEST = 0.6;
const gainOf = (id) => (volume[id] / 100) ** 2; // squared, because that is how ears hear it
function mix() {
  if (!ctx) return;
  for (const [node, level] of [[out, LOUDEST * gainOf('volume')], [effects, gainOf('effects')], [air, gainOf('wind')]]) node.gain.setTargetAtTime(level, ctx.currentTime, 0.02);
}
export function setVolume(id, level) {
  volume[id] = level;
  mix();
}

function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  out = ctx.createGain();
  out.gain.value = LOUDEST * gainOf('volume');
  const limit = ctx.createDynamicsCompressor(); // several sounds at once stay about as loud as one
  limit.threshold.value = -12;
  limit.ratio.value = 8;
  limit.attack.value = 0.002;
  limit.connect(out).connect(ctx.destination);
  effects = ctx.createGain();
  effects.gain.value = gainOf('effects');
  effects.connect(limit);
  air = ctx.createGain();
  air.gain.value = gainOf('wind');
  air.connect(limit);

  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  windTone = ctx.createBiquadFilter();
  windTone.type = 'lowpass';
  windTone.frequency.value = 200;
  wind = ctx.createGain();
  wind.gain.value = 0;
  source.connect(windTone).connect(wind).connect(air);
  source.start();
}

// Browsers only allow sound after a touch, so this runs on every touch.
export function wake() {
  try {
    if (!ctx) build();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { ctx = undefined; }
}

function tone(type, from, to, length, volume, wait = 0) { // wait: seconds until it starts
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + wait;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(effects);
  osc.start(t);
  osc.stop(t + length);
}

const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* not available */ } };

const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19];
export function razor(edge) { // steel over stone, at the bottom of a swing on the edge
  tone('sawtooth', 1900 + 900 * edge, 500, 0.16, 0.12 + 0.14 * edge);
  tone('sine', 70, 28, 0.45, 1);
  buzz([20, 15, 25 + 35 * edge]);
}
export function good(pace, edge, note = NOTES[Math.min(Math.round(pace * 8), NOTES.length - 1)]) { // the note climbs with the combo, or else with the pace
  const f = 220 * 2 ** (note / 12);
  if (edge > 0.5) tone('triangle', f * 1.5, f * 2, 0.4, 0.3 * edge);
  tone('triangle', f, f, 0.35, 0.45);
  tone('sine', 110, 45, 0.18, 0.9); // the weight landing on the rope
  buzz(15);
}
export function skip(chain, skips, note) { // a stone off water: a hard slap, then a ring that climbs with the combo, or else with every skip
  const f = note === undefined ? 330 * 2 ** (NOTES[Math.min(skips - 1, NOTES.length - 1)] / 12) : 220 * 2 ** (note / 12);
  tone('square', 900, 120, 0.06, 0.35);
  tone('sine', 95, 30, 0.35, 1);
  tone('triangle', f, f * 2, 0.5, 0.45);
  tone('sine', f * 3, f * 3, 0.6, 0.1 + 0.15 * chain);
  buzz([35, 20, 20 + 30 * chain]);
}
const LANDS = 0.22; // seconds from a link to the slab of a new level landing in the hills
let stones = 0; // held since the last level
// A link of the combo, on top of the sound of the move: barely there for a plain
// tap, a bright strike for a big one, fuller with every level. A new level lands
// and rings a moment later, together with its slab in the picture.
export function link(hit, { note, level, rose, fresh, links }) {
  if (links === 1) stones = 0;
  if (fresh) knock(stones++);
  const f = 440 * 2 ** (note / 12), loud = 0.4 * hit * hit;
  if (hit > 0.15) tone('sine', f, f, 0.25 + 0.35 * hit, loud);
  if (level > 1 && hit > 0.15) tone('triangle', f * 1.5, f * 1.5, 0.3 + 0.2 * hit, 0.5 * loud);
  if (hit > 0.6) tone('sawtooth', f / 2, f, 0.18, 0.16 * hit);
  if (!rose) return;
  stones = 0;
  land(level);
  [0, 4, 7, 12, 16].slice(0, level).forEach((n, i) => { const g = 220 * 2 ** ((note % 12 + n) / 12); tone('triangle', g, g, 0.7 + 0.1 * i, 0.2, LANDS); });
}
function knock(held) { // stone on stone, higher for each one held
  const f = 520 * 2 ** (Math.min(held, 8) / 6);
  tone('square', f * 2.7, f * 1.4, 0.03, 0.4);
  tone('triangle', f, f * 0.8, 0.12, 0.9);
}
function land(level) { // a slab drops into the hills: the heaviest sound of the combo
  tone('sine', 85, 24, 0.7 + 0.08 * level, 1, LANDS);
  tone('sawtooth', 110, 40, 0.45, 0.6, LANDS); // its overtones carry it on a phone's small speaker
  tone('square', 420, 60, 0.16, 0.5, LANDS);
  setTimeout(() => buzz(70 + 15 * level), LANDS * 1000);
}
function crumble(lost) { // stones falling apart, more of them the more there was
  const count = Math.round(5 + 11 * lost);
  for (let i = 0; i < count; i++) {
    const f = 260 + 640 * Math.random(), late = (i / count) ** 1.4 * (0.35 + 0.5 * lost);
    tone(i % 3 ? 'triangle' : 'square', f, f * 0.55, 0.05 + 0.04 * Math.random(), (i % 3 ? 0.3 : 0.1) * (1 - 0.6 * i / count), late);
  }
}
export function broke(lost) { // it falls back down, further the more there was
  stones = 0;
  crumble(lost);
  [0, 5, 9].forEach((n) => { const f = (300 + 500 * lost) * 2 ** (-n / 12); tone('triangle', f, f * 0.35, 0.4 + 0.5 * lost, 0.12 + 0.22 * lost); });
}
export function ignite(level) { // a whoosh with a chord, longer and higher with every stage
  const stage = Math.round(level * 3);
  tone('sawtooth', 70, 300 + 200 * stage, 0.6, 0.35 + 0.08 * stage);
  tone('sine', 130, 32, 0.8, 1);
  [0, 7, 12, 16].slice(0, stage + 1).forEach((n) => {
    const f = 220 * 2 ** ((n + 2 * stage) / 12);
    tone('triangle', f, f, 0.8, 0.35);
  });
  buzz(stage === 1 ? [30, 30, 70] : stage === 2 ? [30, 25, 40, 25, 90] : [30, 20, 40, 20, 50, 20, 130]);
}
export function cool() { // the fire shrinks: the whoosh, backwards
  tone('sawtooth', 260, 50, 0.45, 0.25);
}
export function launch(power) { // the rope throws you: a rising whoosh
  tone('sawtooth', 90, 260 + 380 * power, 0.45, 0.12 + 0.22 * power);
  tone('triangle', 200, 330 + 330 * power, 0.4, 0.3);
  buzz(20 + 30 * power);
}
export function heavy() { // the ball drops its weight: a short sinking tone
  tone('triangle', 210, 80, 0.16, 0.35);
  buzz(10);
}
export function slam(hard) { // heavy onto the land: a thud, deeper the harder
  tone('sine', 95, 36, 0.12 + 0.2 * hard, 0.25 + 0.75 * hard);
  if (hard > 0.3) buzz(25 + 45 * hard);
}
export function blow(hard) { // a throw into a skip: a deep hit and a short rising rush
  tone('sine', 120, 28, 0.25 + 0.3 * hard, 0.5 + 0.5 * hard);
  tone('sawtooth', 110, 260 + 420 * hard, 0.3 + 0.2 * hard, 0.12 + 0.2 * hard);
  buzz([25 + 45 * hard, 15, 30 + 50 * hard]);
}
export function hop() {
  tone('triangle', 240, 200, 0.1, 0.25);
}
export function short() { // fell back without breaking through
  tone('triangle', 420, 150, 0.3, 0.3);
}
export function burst(level) { // the ceiling goes: a blow, glass, and a chord
  tone('square', 240, 40, 0.18, 0.5);
  tone('sine', 140, 26, 1, 1);
  [2100, 2900, 3700, 1650].forEach((f, i) => tone('triangle', f, f * 0.6, 0.35 + 0.15 * i, 0.12));
  [0, 7, 12, 19].forEach((n) => { const f = 196 * 2 ** ((n + 6 * level) / 12); tone('triangle', f, f, 1.1, 0.28); });
  buzz([60, 20, 30, 20, 120]);
}
export function near(danger) { // one beat of what is behind you
  tone('sine', 62, 36, 0.22, 0.4 + 0.6 * danger);
  tone('sawtooth', 48, 40, 0.18, 0.25 * danger);
  if (danger > 0.35) buzz(10 + 30 * danger);
}
export function dig() { // a dull thud, nothing rings
  tone('sine', 105, 38, 0.28, 1);
  tone('sawtooth', 130, 50, 0.12, 0.35);
  buzz([70]);
}
export function plunge(fell) { // the whole fall let go at once
  tone('sine', 60, 150 + 90 * fell, 0.35, 1);
  tone('sawtooth', 110, 420 + 380 * fell, 0.5, 0.2 + 0.2 * fell);
  tone('triangle', 330, 660, 0.5, 0.35);
  buzz([20, 15, 40 + 50 * fell]);
}
export function scrape() {
  tone('sawtooth', 320, 60, 0.3, 0.4);
  buzz(60);
}
export function tumble(lost) { // everything you built falls down
  tone('sine', 130, 30, 0.5, 1);
  tone('triangle', 500 + 500 * lost, 70, 0.8, 0.5);
  buzz([80, 30, 50]);
}
export function bottom(level) { // the heaviest moment of a swing
  if (level < 0.4) return;
  tone('sine', 80, 38, 0.3, level);
  buzz(level > 0.7 ? 22 : 12);
}
export function hook() {
  tone('triangle', 180, 240, 0.07, 0.3);
  buzz(12);
}
export function lift(row) { // a tap near the land: a light pluck that climbs with every tap in a row
  tone('triangle', 260 + 200 * row, 390 + 300 * row, 0.12, 0.35);
  buzz(8);
}
export function cut() {
  tone('triangle', 240, 200, 0.12, 0.3);
}
export function slip() {
  tone('triangle', 300, 120, 0.12, 0.25);
}
export function crash() {
  tone('sine', 150, 35, 0.45, 1);
  buzz(90);
}
export function setWind(level, over = 0) { // 0 is still, 1 is top speed; over: pace past full
  if (!ctx) return;
  wind.gain.setTargetAtTime(level * level * (0.6 + 0.5 * over), ctx.currentTime, 0.08);
  windTone.frequency.setTargetAtTime(150 + 1500 * level * level + 2200 * over, ctx.currentTime, 0.08);
}
