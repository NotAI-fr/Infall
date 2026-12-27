// The world behind the ball, and how it takes a hit. Everything here is one
// stack of layers, from inside the land up to the sky, and one rule moves it:
// every skip, throw and good low swing sends a shock from the ball through all
// layers, the nearest first. Its size is how hard the hit was, times the combo.
//   In a combo the world also stands taller and keeps rolling a little.
//   A miss makes it flat and still for a moment.
// The surface of the land, where you land, never moves.
import { dimming } from './ball.js';

const SHAPES = [ // outlines of the hills
  (p) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (p + 0.09 * Math.sin(2 * Math.PI * p))),
  (p) => 1 / (1 + Math.exp(-9 * (Math.sin(2 * Math.PI * p) + 0.25))),
  (p) => { const t = Math.abs((p % 1) * 2 - 1); return 0.85 * t + 0.15 * t * t; },
];
const WHITE = '#fff', STEP = 9, LEVELS = 6;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };

const TRAVEL = 2.6; // screens a second, along
const DEEPER = 0.04; // seconds later in each layer further away
const LAST = 1.6; // seconds until a shock has died out in one place
const waves = Array.from({ length: 6 }, () => ({ age: 9, high: 0, from: 0, heavy: 0 }));
let waveAt = 0;
let combo = 0; // 0 to 6, eased
let flat = 0, still = 0; // after a miss: how flat the world lies, and seconds until it rises again
let time = 0, wide = 1, ballX = 0;

// How high a shock lifts the hills, as a share of the screen. The small ones are
// clear to see, and the biggest stay on the screen.
const height = (shock) => 0.27 * (1 - Math.exp(-0.95 * shock)) + 0.008;

export function link(run) {
  waves[waveAt] = { age: 0, high: height(run.combo.shock), from: ballX, heavy: clamp((run.combo.force - 0.3) / 0.5) };
  waveAt = (waveAt + 1) % waves.length;
}
export function broke() {
  for (const v of waves) v.age = 9;
  combo = 0;
  still = 0.7;
}
export function resetBackdrop() {
  for (const v of waves) v.age = 9;
  combo = flat = still = 0;
}

// One blow: up at once and down again, without swinging back and forth. A light
// one snaps. A heavy one takes longer and settles once, a little too deep.
// rise: seconds, about, until it is up.
function blow(t, heavy, rise) {
  if (t <= 0 || t > LAST) return 0;
  const long = 0.13 + 0.17 * heavy, dip = (t - 2.6 * long) / (0.75 * long);
  return (1 - Math.exp(-t / rise)) * Math.exp(-((t / long) ** 1.6)) - 0.13 * heavy * Math.exp(-dip * dip);
}
// The shock at a place on screen, as a share of its height. layer: 0 in the land,
// then outwards. Everything jumps on the frame of the hit, and the wave runs through on top.
function heave(px, layer) {
  let sum = 0;
  for (const v of waves) {
    if (v.age > LAST + 1) continue;
    const far = Math.abs(px - v.from) / (TRAVEL * wide) + DEEPER * layer;
    sum += v.high * (1.25 - 0.25 * v.heavy) * (0.4 * blow(v.age, v.heavy, 0.016) + 0.85 * blow(v.age - far, v.heavy, 0.03 + 0.03 * v.heavy));
  }
  return sum;
}
// For the layers inside the land: pixels down. They stay under its surface.
export const sag = (px, h) => clamp(-heave(px, 0) * h * 0.5, -3, 60);

const LAYERS = 5; // near hills, far hills, three edges in the sky
const crest = Array.from({ length: LAYERS }, () => new Float32Array(260)), lit = new Float32Array(260);
// One layer: at(px) is its resting edge, much: how strongly it takes a shock.
function layer(g, w, h, n, much, at) {
  const y = crest[n - 1], roll = 0.0012 * h * combo * (1 - flat);
  let i = 0;
  g.beginPath();
  g.moveTo(0, h);
  for (let px = 0; ; px += STEP) {
    y[i] = at(px) - much * h * heave(px, n) - roll * Math.sin(px / 60 - time * 3 + n * 0.9);
    g.lineTo(px, y[i++]);
    if (px > w || i === y.length) break;
  }
  g.lineTo(w + STEP, h);
  g.fill();
  return i;
}
// The front of the shock is a fold of light along each edge, thick where it is strongest.
function fold(g, h, n, many) {
  const y = crest[n - 1];
  let most = 0;
  for (let i = 0; i < many; i++) {
    const v = heave(i * STEP, n);
    lit[i] = v > 0 ? Math.min(16, v * h * 0.13) : 0;
    most = Math.max(most, lit[i]);
  }
  if (most < 0.4) return;
  g.beginPath();
  for (let i = 0; i < many; i++) g[i ? 'lineTo' : 'moveTo'](i * STEP, y[i] - 0.5);
  for (let i = many - 1; i >= 0; i--) g.lineTo(i * STEP, y[i] + lit[i]);
  g.fill();
}

const mixes = new Map();
function mix(a, b, t) { // two colours as rgb(), t rounded and remembered
  const step = Math.round(clamp(t) * 24), key = `${a}${b}${step}`;
  if (!mixes.has(key)) {
    if (mixes.size > 800) mixes.clear();
    const [p, q] = [a, b].map((c) => c.match(/\d+/g).map(Number));
    mixes.set(key, `rgb(${p.map((v, i) => Math.round(v + ((q[i] - v) * step) / 24))})`);
  }
  return mixes.get(key);
}

// color, sun, hills, stars: of this place. lift: how far the view has moved up.
// dim: draws the dark of the ball's stage over what is there so far.
// mood: the colours follow the ball already, so there is no dark to add. tilt: the slope
// of the land, which the hills lean with. swell: how much the sun has grown.
export function drawBackdrop(g, { w, h, bx, left, lift, dt, combo: now, color, sun, hills, stars, dim, mood = false, tilt = 0, swell = 0 }) {
  wide = w; ballX = bx;
  time += dt;
  for (const v of waves) v.age += dt;
  combo += ((now ? Math.min(LEVELS, now.level + now.fill) : 0) - combo) * (1 - Math.exp(-dt * 5));
  still -= dt;
  flat += ((still > 0 ? 1 : 0) - flat) * (1 - Math.exp(-dt * (still > 0 ? 14 : 2.5)));
  const tall = (1 + (0.9 * combo) / LEVELS) * (1 - 0.85 * flat);

  // The sky: broad layers with soft edges like far land.
  const tone = (t) => mix(color[0], color[1], t);
  g.fillStyle = tone(0);
  g.fillRect(0, 0, w, h);
  let many = 0;
  for (let i = 0; i < 3; i++) {
    const base = h * (0.17 + 0.145 * i) + lift * (0.05 + 0.03 * i), swing = h * 0.022 * (1 - flat), go = left * (0.004 + 0.004 * i);
    g.fillStyle = tone(0.3 + 0.35 * i);
    many = layer(g, w, h, 5 - i, 0.42 + 0.12 * i, (px) => base + swing * (Math.sin((px + go) / 95 + i * 2) + 0.5 * Math.sin((px + go) / 41 + i)));
  }
  if (stars > 0) {
    g.fillStyle = WHITE;
    g.globalAlpha = stars * 0.7;
    for (let i = 0; i < 26; i++) {
      const px = (((hash(i) * (w + 40) - left * 0.004) % (w + 40)) + w + 40) % (w + 40);
      g.fillRect(px, hash(i + 40) * h * 0.5 - 0.5 * h * heave(px, 4), 1 + (i % 3) * 0.6, 1 + (i % 3) * 0.6);
    }
    g.globalAlpha = 1;
  }
  const x = w * sun[0];
  g.fillStyle = color[2];
  dot(g, x, h * sun[1] + lift * 0.1 - 0.6 * h * heave(x, 3), Math.min(w, h) * sun[2] * (1 + swell));
  if (!mood) dim();

  // From here on in front of the dark, with as much of it mixed in.
  const dark = dimming(), shade = (c) => (mood ? c : mix(c, dark.color, dark.much));
  g.fillStyle = color[2];
  g.globalAlpha = 0.4;
  for (let n = 5; n > 2; n--) fold(g, h, n, many);
  g.globalAlpha = 1;
  const hill = (n, much, shift, wave, base, size) => {
    many = layer(g, w, h, n, much, (px) => {
      const p = (px + shift) / wave + 50;
      let v = 0;
      for (let i = 0; i < 3; i++) if (hills[i] > 0.02) v += hills[i] * SHAPES[i](p);
      return base - (px - bx) * tilt * much * 0.5 - size * tall * (0.65 + 0.35 * Math.sin(p * 2.1)) * v;
    });
    g.fillStyle = color[2];
    g.globalAlpha = 0.75;
    fold(g, h, n, many);
    g.globalAlpha = 1;
  };
  g.fillStyle = shade(color[3]);
  hill(2, 0.85, left * 0.02, 170, h * 0.66 + lift * 0.2, h * 0.17);
  g.fillStyle = shade(color[4]);
  hill(1, 1, left * 0.075, 260, h * 0.77 + lift * 0.45, h * 0.16);
}
