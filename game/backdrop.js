// The world behind the ball, and how it takes a hit. Everything here is one
// stack of layers, from inside the land up to the sky, and one rule moves it:
// every skip, throw and good low swing sends a shock from the ball through all
// layers, the nearest first. Its size is how hard the hit was, times the combo.
//   In a combo the world also stands taller and keeps rolling a little.
//   A miss makes it flat and still for a moment.
// The surface of the land, where you land, never moves.
import { dimming } from './ball.js';
import { drawSky, lightEdge } from './space.js';

const SHAPES = [ // outlines of the hills
  (p) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (p + 0.09 * Math.sin(2 * Math.PI * p))),
  (p) => 1 / (1 + Math.exp(-9 * (Math.sin(2 * Math.PI * p) + 0.25))),
  (p) => { const t = Math.abs((p % 1) * 2 - 1); return 0.85 * t + 0.15 * t * t; },
];
// The hills take the shape of the land you are in, so you know it at a glance.
// Colour stays with speed. A mix has one shape in front and the other behind.
const FORMS = {
  hills: null, // the outlines above
  shelves: (p) => { // low, long and level, one ledge above the other
    const q = p / 1.7, i = Math.floor(q), high = (n) => (n % 2 ? 0.62 : 0.22) + 0.16 * hash(n);
    return high(i - 1) + (high(i) - high(i - 1)) * ramp((q - i) / 0.07);
  },
  steps: (p) => { // stairs that go down the way you go, then a cliff up to the next
    const f = p / 1.5 - Math.floor(p / 1.5);
    if (f < 0.07) return 0.05 + 1.3 * (f / 0.07);
    const n = ((f - 0.07) / 0.93) * TREADS, i = Math.floor(n);
    return 1.35 - (1.3 / TREADS) * (i + clamp((n - i - 0.74) / 0.26));
  },
  basins: (p) => { // round bowls side by side, with narrow rims
    const f = Math.abs(2 * (p / 1.15 - Math.floor(p / 1.15)) - 1);
    return 0.22 + 0.68 * (1 - Math.sqrt(1 - 0.94 * f * f)) / (1 - Math.sqrt(0.06));
  },
  cliffs: (p) => { // ramps that curve up and end over a sheer drop
    const f = p / 1.45 - Math.floor(p / 1.45);
    return f < 0.93 ? 0.1 + 1.35 * (f / 0.93) ** 2.2 : 1.45 - 1.35 * ((f - 0.93) / 0.07);
  },
  ridges: (p) => 0.2 + 0.95 * (1 - Math.abs(2 * (p / 0.42 - Math.floor(p / 0.42)) - 1)), // narrow, tall and all alike
  chutes: (p) => { // long straight slopes down into a deep, narrow ravine
    const f = p / 1.8 - Math.floor(p / 1.8);
    if (f < 0.8) return 1.25 - 0.85 * (f / 0.8);
    return f < 0.86 ? 0.4 - 0.75 * ((f - 0.8) / 0.06) : -0.35 + 1.6 * Math.min(1, (f - 0.86) / 0.1);
  },
};
// The ridges of the space look. None of them repeats: how high and how broad each part is comes
// from its place alone. Each world has its own kind of edge.
const soft = (p, n = 0) => { const i = Math.floor(p), f = p - i; return hash(i + n) + (hash(i + 1 + n) - hash(i + n)) * f * f * (3 - 2 * f); };
const sharp = (p, n = 0) => { const i = Math.floor(p), f = p - i; return hash(i + n) + (hash(i + 1 + n) - hash(i + n)) * f; };
const warp = (p, n) => p + 0.9 * soft(p * 0.6, n); // parts of uneven breadth
FORMS.moon = (p) => 0.1 + 0.75 * soft(p * 0.55, 3) ** 1.4 + 0.16 * soft(p * 1.6, 40); // broad and smooth, worn down
FORMS.skim = (p) => { // plates of ice, tilted, most of them low
  const q = warp(p * 0.7, 9), i = Math.floor(q), f = q - i, high = 0.1 + 0.55 * hash(i + 60) ** 2.2, next = 0.1 + 0.55 * hash(i + 61) ** 2.2;
  return f < 0.9 ? high * (1 - 0.55 * f) : high * 0.505 + (next - high * 0.505) * ((f - 0.9) / 0.1);
};
FORMS.meteor = (p) => 0.05 + 1.15 * sharp(warp(p * 0.8, 21), 80) ** 1.9 + 0.2 * sharp(p * 2.7, 120) + 0.08 * sharp(p * 6.1, 160); // shattered peaks
FORMS.orbit = (p) => { // what is left standing between great bowls
  const q = warp(p * 0.55, 33), i = Math.floor(q), f = q - i, one = 0.25 + 0.75 * hash(i + 200), two = 0.25 + 0.75 * hash(i + 201);
  return 0.08 + (one * (1 - f) ** 3.2 + two * f ** 3.2);
};
const SPACED = { hills: 'moon', shelves: 'skim', steps: 'meteor', basins: 'orbit' };
const TREADS = 4, MORPH = 0.9; // how fast one shape turns into the next, a second
const ramp = (t) => { const c = clamp(t); return c * c * (3 - 2 * c); };
const forms = [{ hills: 1 }, { hills: 1 }]; // how much of each shape the near and the far hills have
let fresh = true;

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
  fresh = true;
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
let calm = 1;
function heave(px, layer) {
  let sum = 0;
  for (const v of waves) {
    if (v.age > LAST + 1) continue;
    if (v.known !== v.age) { v.known = v.age; v.jump = 0.4 * blow(v.age, v.heavy, 0.016); } // the same all over the screen
    const far = Math.abs(px - v.from) / (TRAVEL * wide) + DEEPER * layer;
    sum += v.high * (1.25 - 0.25 * v.heavy) * (v.jump + 0.85 * blow(v.age - far, v.heavy, 0.03 + 0.03 * v.heavy));
  }
  return sum * calm;
}
// For the layers inside the land: pixels down. They stay under its surface.
export const sag = (px, h) => clamp(-heave(px, 0) * h * 0.5, -3, 60);

const LAYERS = 5; // near hills, far hills, three edges in the sky
const crest = Array.from({ length: LAYERS }, () => new Float32Array(260)), lit = new Float32Array(260);
const low = new Float32Array(LAYERS + 1), counts = new Uint16Array(LAYERS + 1), starts = new Float32Array(LAYERS + 1); // of each layer: its lowest point, how many it has, and where the first lies. low[0]: the land's
// One layer: at(px) is its resting edge, much: how strongly it takes a shock,
// from: where its first point lies. Hills keep their points as they pass, so steep edges hold still.
function shape(w, h, n, much, at, from = 0) {
  const y = crest[n - 1], roll = 0.0012 * h * combo * (1 - flat);
  let i = 0;
  low[n] = 0;
  for (let px = from; ; px += STEP) {
    y[i] = at(px) - much * h * heave(px, n) - roll * Math.sin(px / 60 - time * 3 + n * 0.9);
    low[n] = Math.max(low[n], y[i++]);
    if (px > w || i === y.length) break;
  }
  counts[n] = i;
  starts[n] = from;
}
// Paints it, down to where the one in front covers it everywhere: what nobody sees still costs a phone its time.
function layer(g, h, n) {
  const y = crest[n - 1], from = starts[n], many = counts[n], foot = Math.min(h, low[n - 1] + 2);
  if (Math.min(...y.subarray(0, many)) > foot) return;
  g.beginPath();
  g.moveTo(from, foot);
  for (let i = 0; i < many; i++) g.lineTo(from + i * STEP, Math.min(y[i], foot));
  g.lineTo(from + (many - 1) * STEP, foot);
  g.fill();
}
// The front of the shock is a fold of light along each edge, thick where it is strongest.
function fold(g, h, n) {
  const many = counts[n], from = starts[n];
  const y = crest[n - 1];
  let most = 0;
  for (let i = 0; i < many; i++) {
    const v = heave(from + i * STEP, n);
    lit[i] = v > 0 ? Math.min(16, v * h * 0.13) : 0;
    most = Math.max(most, lit[i]);
  }
  if (most < 0.4) return;
  g.beginPath();
  for (let i = 0; i < many; i++) g[i ? 'lineTo' : 'moveTo'](from + i * STEP, y[i] - 0.5);
  for (let i = many - 1; i >= 0; i--) g.lineTo(from + i * STEP, y[i] + lit[i]);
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
// land: the name of the land, 'steps' or 'steps and shelves', or nothing for plain hills.
// space: what the space look needs, where that is the one.
// foot: everything below this is behind the land.
export function drawBackdrop(g, { w, h, foot = h, bx, left, lift, dt, combo: now, color, sun, hills, stars, dim, mood = false, tilt = 0, swell = 0, land = 'hills', space = null }) {
  wide = w; ballX = bx;
  time += dt;
  for (const v of waves) v.age += dt;
  combo += ((now ? Math.min(LEVELS, now.level + now.fill) : 0) - combo) * (1 - Math.exp(-dt * 5));
  still -= dt;
  flat += ((still > 0 ? 1 : 0) - flat) * (1 - Math.exp(-dt * (still > 0 ? 14 : 2.5)));
  const [first, second = first] = land.split(' and ').map((name) => (space && SPACED[name] ? SPACED[name] : name in FORMS ? name : 'hills'));
  forms.forEach((form, i) => {
    const to = i ? second : first;
    for (const name in FORMS) {
      const goal = name === to ? 1 : 0, was = form[name] ?? 0;
      form[name] = fresh ? goal : was + clamp(goal - was, -dt * MORPH, dt * MORPH);
    }
  });
  fresh = false;
  calm = space ? 0.16 : 1;
  // In space a combo shows in the streaks, and the ridges keep still and low.
  const tall = space ? 0.72 : (1 + (0.9 * combo) / LEVELS) * (1 - 0.85 * flat);

  // The sky: broad layers with soft edges like far land.
  const tone = (t) => mix(color[0], color[1], t);
  low[0] = foot;
  if (!space) for (let i = 0; i < 3; i++) {
    const base = h * (0.17 + 0.145 * i) + lift * (0.05 + 0.03 * i), swing = h * 0.022 * (1 - flat), go = left * (0.004 + 0.004 * i);
    shape(w, h, 5 - i, 0.42 + 0.12 * i, (px) => base + swing * (Math.sin((px + go) / 95 + i * 2) + 0.5 * Math.sin((px + go) / 41 + i)));
  }
  hill(2, 0.85, left * 0.02, 170, h * 0.66 + lift * 0.2, h * 0.17);
  hill(1, 1, left * 0.075, 260, h * 0.77 + lift * 0.45, h * 0.16);
  if (space) drawSky(g, { w, h, foot: Math.min(h, low[2] + 2), bx, left, lift, dt, time, combo, flat, color, land, heave, ...space });
  else air();
  function air() {
    g.fillStyle = tone(0);
    g.fillRect(0, 0, w, Math.min(h, low[5] + 2));
    for (let i = 0; i < 3; i++) {
      g.fillStyle = tone(0.3 + 0.35 * i);
      layer(g, h, 5 - i);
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
    if (!mood) dim(g);
  }

  // From here on in front of the dark, with as much of it mixed in.
  const dark = dimming(), shade = (c) => (mood ? c : mix(c, dark.color, dark.much));
  g.fillStyle = color[2];
  g.globalAlpha = 0.4;
  if (!space) for (let n = 5; n > 2; n--) fold(g, h, n);
  g.globalAlpha = 1;
  function hill(n, much, shift, wave, base, size) {
    const form = forms[n - 1], from = -(((shift % STEP) + STEP) % STEP), lean = tilt * much * (0.2 + 0.3 * ramp(form.hills));
    shape(w, h, n, much, (px) => {
      const p = (px + shift) / wave + 50;
      let v = 0;
      if (form.hills > 0) {
        for (let i = 0; i < 3; i++) if (hills[i] > 0.02) v += hills[i] * SHAPES[i](p);
        v *= ramp(form.hills) * (0.65 + 0.35 * Math.sin(p * 2.1));
      }
      for (const name in FORMS) if (FORMS[name] && form[name] > 0) v += ramp(form[name]) * FORMS[name](p);
      return base - (px - bx) * lean - size * tall * v;
    }, from);
  }
  for (const n of [2, 1]) {
    g.fillStyle = shade(color[5 - n]);
    layer(g, h, n);
    if (space) lightEdge(g, w, bx, color[2], crest[n - 1], counts[n], starts[n], STEP, n === 1 ? 0.85 : 0.45);
    g.fillStyle = color[2];
    g.globalAlpha = 0.75;
    if (!space) fold(g, h, n);
    g.globalAlpha = 1;
  }
}
