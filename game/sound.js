// Simple sounds made in code (no audio files) and vibration.
let ctx, out, wind, windTone;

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
}

// Browsers only allow sound after a touch, so this runs on every touch.
export function wake() {
  try {
    if (!ctx) build();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { ctx = undefined; }
}

function tone(type, from, to, length, volume) {
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime;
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
export function good(streak) {
  const f = 220 * 2 ** (NOTES[Math.min(streak - 1, NOTES.length - 1)] / 12);
  tone('triangle', f, f, 0.35, 0.45);
  tone('sine', 110, 45, 0.18, 0.9); // the weight landing on the rope
  buzz(15);
}
export function bad() {
  tone('sawtooth', 130, 55, 0.2, 0.5);
  buzz(45);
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
export function setWind(level) { // 0 is still, 1 is top speed
  if (!ctx) return;
  wind.gain.setTargetAtTime(level * level * 0.6, ctx.currentTime, 0.08);
  windTone.frequency.setTargetAtTime(150 + 1500 * level * level, ctx.currentTime, 0.08);
}
