// Simple sounds made in code (no audio files) and vibration.
let ctx, out, wind, windTone, fire, growl;

function build() {
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  out = ctx.createGain();
  out.gain.value = 0.5;
  out.connect(ctx.destination);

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
  source.connect(windTone).connect(wind).connect(out);
  source.start();

  // A low growl that fades in with the heat.
  growl = ctx.createOscillator();
  const dull = ctx.createBiquadFilter();
  growl.type = 'sawtooth';
  growl.frequency.value = 52;
  dull.frequency.value = 260;
  fire = ctx.createGain();
  fire.gain.value = 0;
  growl.connect(dull).connect(fire).connect(out);
  growl.start();
}

// Browsers only allow sound after a touch, so this runs on every touch.
export function wake() {
  try {
    if (!ctx) build();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { ctx = undefined; }
}

function tone(type, from, to, length, volume, wait = 0) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + wait;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + length);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + length);
}

const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* not available */ } };

const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19];
export function good(heat = 0) { // the note climbs with the heat
  const f = 220 * 2 ** (NOTES[Math.min(Math.floor(heat * 2.2), NOTES.length - 1)] / 12);
  tone('triangle', f, f, 0.35, 0.45);
  tone('sine', 110, 45, 0.18, 0.9); // the weight landing on the rope
  buzz(15);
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
export function ready() { buzz(8); } // from here a release launches
export function launch(level) {
  tone('triangle', 200, 620, 0.35, 0.25 + 0.3 * level);
  buzz(18);
}
export function bank(heat) { // a big jump caught
  good(heat);
  tone('sine', 140, 40, 0.4, 1);
  buzz(40);
}
export function scrape(level) { // dragged over the land
  tone('sawtooth', 90, 45, 0.16, 0.2 + 0.4 * level);
  buzz(10 + 25 * level);
}
export function weak() {
  tone('triangle', 150, 105, 0.14, 0.3);
}
export function bump() { // the ceiling holds
  tone('sine', 100, 50, 0.25, 1);
  buzz(35);
}
export function ignite(level = 1) { // a rising chord, one note longer per level
  tone('sawtooth', 70, 300 + 200 * level, 0.6, 0.4 + 0.1 * level);
  tone('sine', 130, 32, 0.8, 1);
  [0, 7, 12, 16, 19].slice(0, level + 2).forEach((n, i) => {
    const f = 220 * 2 ** ((n + 2 * level) / 12);
    tone('triangle', f, f, 0.7, 0.4, 0.07 * i);
  });
  buzz(level === 1 ? [30, 30, 70] : level === 2 ? [30, 25, 40, 25, 90] : [30, 20, 40, 20, 50, 20, 130]);
}
export function floor(number) { // breaking through
  tone('sawtooth', 220, 30, 0.6, 0.9);
  tone('sine', 90, 30, 0.9, 1);
  const f = 262 * 2 ** (NOTES[number % NOTES.length] / 12);
  tone('triangle', f, f * 2, 0.7, 0.5);
  for (let i = 0; i < 6; i++) { // falling glass
    const p = 1400 + 2600 * Math.random();
    tone('triangle', p, p * 0.8, 0.25 + 0.5 * Math.random(), 0.12, 0.05 + 0.09 * i);
  }
  buzz([60, 25, 120]);
}
export function cool() {
  tone('triangle', 330, 90, 0.35, 0.3);
}
export function burst() { // the heat spent on a touch of the ground
  tone('sawtooth', 160, 40, 0.4, 0.7);
  buzz(110);
}
export function crash() {
  tone('sine', 150, 35, 0.45, 1);
  buzz(90);
}
export function setWind(level, fireLevel = 0) { // 0 is still, 1 is top speed
  if (!ctx) return;
  fire.gain.setTargetAtTime(fireLevel ? 0.06 + 0.1 * fireLevel + 0.08 * level : 0, ctx.currentTime, 0.15);
  growl.frequency.setTargetAtTime([52, 52, 69, 98][fireLevel], ctx.currentTime, 0.2);
  wind.gain.setTargetAtTime(level * level * 0.6, ctx.currentTime, 0.08);
  windTone.frequency.setTargetAtTime(150 + 1500 * level * level, ctx.currentTime, 0.08);
}
