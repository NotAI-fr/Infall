// The sky, the sun and the distant hills. They show the combo, so it can be
// felt without looking away from the ball:
//   lasting: with every level the hills stand taller, the sun swells, and one
//   more line of light lies in the near hills. From the third level on, stones
//   lift off the hills. The way to the next level shows in the newest line.
//   passing: a link sends a jolt from the ball through the hills, harder for a
//   bigger one, and the sun jumps.
//   A miss drops all of it at once: the lines and stones fall, the hills sink.
// The ball's own light means speed. This never takes its colours.
import { dimming } from './ball.js';

const SHAPES = [ // outlines of the hills
  (p) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (p + 0.09 * Math.sin(2 * Math.PI * p))),
  (p) => 1 / (1 + Math.exp(-9 * (Math.sin(2 * Math.PI * p) + 0.25))),
  (p) => { const t = Math.abs((p % 1) * 2 - 1); return 0.85 * t + 0.15 * t * t; },
];
const WHITE = '#fff', TOP = 5, STEP = 9;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };

let combo = 0; // the level and the way to the next one, eased: 0 to 6
let jump = 0, speed = 0; // of the sun, on a spring
let time = 0;
let heat = 0; // how much has just happened, 0 to 1
let fallen = 9, lost = 0; // seconds since a combo broke, and what it was
const jolts = Array.from({ length: 6 }, () => ({ age: 9, size: 0 }));
let joltAt = 0;
function jolt(size) {
  Object.assign(jolts[joltAt], { age: 0, size });
  joltAt = (joltAt + 1) % jolts.length;
}

export function link(run, hit) {
  const big = hit * hit * 0.8 + hit * 0.2 + (run.combo.rose ? 0.35 : 0); // small ones barely show
  jolt(big);
  speed += 9 * big;
  heat = Math.min(1, heat + big);
}
export function broke() {
  lost = combo;
  fallen = combo = heat = 0;
  jolt(-0.35 - 0.1 * lost);
  speed -= 5;
}
export function resetBackdrop() {
  combo = jump = speed = heat = 0;
  fallen = 9;
  for (const j of jolts) j.age = 9;
}

// How far a place on screen is thrown up, from where the jolts have got to.
function thrown(px, bx, w) {
  let sum = 0.09 * heat * heat * Math.sin(time * 75 + px / 26); // right after big ones the hills also shiver
  for (const j of jolts) {
    const t = j.age - Math.abs(px - bx) / (2.4 * w);
    if (t > 0 && t < 1.2) sum += j.size * Math.sin(t * 15) * Math.exp(-t * 4.2);
  }
  return sum;
}

const crest = new Float32Array(260); // heights of the last ridge on screen
// shift: how far it has moved, wave: length of a hill, base, tall: in pixels.
function ridge(g, { w, h, hills, bx }, shift, wave, base, tall) {
  let n = 0;
  g.beginPath();
  g.moveTo(0, h);
  for (let px = 0; ; px += STEP) {
    const p = (px + shift) / wave + 50, size = 0.65 + 0.35 * Math.sin(p * 2.1);
    let v = 0;
    for (let i = 0; i < 3; i++) if (hills[i] > 0.02) v += hills[i] * SHAPES[i](p);
    const up = thrown(px, bx, w);
    crest[n] = base - tall * (size * v * (1 + 0.55 * up) + 0.3 * up);
    g.lineTo(px, crest[n++]);
    if (px > w || n === crest.length) break;
  }
  g.lineTo(w + STEP, h);
  g.fill();
  return n;
}
function trace(g, many, down) {
  g.beginPath();
  for (let i = 0; i < many; i++) g.lineTo(i * STEP, crest[i] + down);
  g.stroke();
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

// color, sun, hills, stars, sky: of this place. lift: how far the view has moved up.
// dim: draws the dark of the ball's stage over what is there so far.
export function drawBackdrop(g, { w, h, bx, left, lift, dt, clock, combo: now, color, sun, hills, stars, sky, dim }) {
  const goal = now ? Math.min(TOP + 1, now.level + now.fill) : 0;
  combo += (goal - combo) * (1 - Math.exp(-dt * 7));
  heat *= Math.exp(-dt * 1.8);
  time += dt;
  fallen += dt;
  for (const j of jolts) j.age += dt;
  for (let i = 0; i < 2; i++) { // in two steps, so a slow frame cannot upset the spring
    speed += (-160 * jump - 9 * speed) * (dt / 2);
    jump += speed * (dt / 2);
  }
  const high = Math.min(TOP, combo) / TOP;

  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  if (stars > 0) {
    g.fillStyle = WHITE;
    g.globalAlpha = stars * 0.7;
    for (let i = 0; i < 26; i++) {
      const px = (((hash(i) * (w + 40) - left * 0.004) % (w + 40)) + w + 40) % (w + 40);
      g.fillRect(px, hash(i + 40) * h * 0.5, 1 + (i % 3) * 0.6, 1 + (i % 3) * 0.6);
    }
    g.globalAlpha = 1;
  }
  const size = Math.min(w, h) * sun[2] * (1 + 0.55 * high + 0.5 * clamp(jump, -0.6, 0.8)), x = w * sun[0], y = h * sun[1] + lift * 0.1;
  g.fillStyle = color[2];
  dot(g, x, y, size);
  dim();

  // Hills in front of the dark, with as much of it mixed into them. A combo wins some of their own colour back.
  const dark = dimming(), shade = (c, more) => mix(mix(c, dark.color, dark.much * (1 - 0.18 * high)), color[2], more);
  const place = { w, h, hills, bx };
  g.fillStyle = shade(color[3], 0);
  let many = ridge(g, place, left * 0.02, 170, h * 0.66 + lift * 0.2, h * 0.17 * (1 + 1.1 * high));
  g.strokeStyle = color[2];
  g.lineJoin = 'bevel';
  if (combo > 0.3) {
    g.globalAlpha = 0.5 * high;
    g.lineWidth = 1.5;
    trace(g, many, 0);
    g.globalAlpha = 1;
  }
  if (combo > 2) stones(g, w, left, clock, combo - 2, shade(color[4], 0.1), h, 0);
  else if (fallen < 0.9 && lost > 2) stones(g, w, left, clock, lost - 2, shade(color[4], 0.1), h, 900 * fallen * fallen);
  g.fillStyle = shade(color[4], 0.08 * high);
  many = ridge(g, place, left * 0.075, 260, h * 0.77 + lift * 0.45, h * 0.16 * (1 + 1.0 * high));
  lines(g, many, combo, 0, 1);
  if (fallen < 0.5 && lost > 0.3) lines(g, many, lost, 700 * fallen * fallen, 1 - fallen / 0.5);
}

// One line for each level, the newest as bright as it is full.
function lines(g, many, count, down, much) {
  const gap = 13 + 9 * heat, whole = Math.min(TOP, Math.floor(count)), part = count < TOP ? count - whole : 0;
  const draw = (from, to, alpha) => { // all in one go, which is cheaper
    g.globalAlpha = alpha * much * (0.36 + 0.4 * heat);
    g.beginPath();
    for (let n = from; n < to; n++) {
      const y = 2 + n * gap + down * (1 + 0.2 * n);
      for (let i = 0; i < many; i++) g[i ? 'lineTo' : 'moveTo'](i * STEP, crest[i] + y);
    }
    g.stroke();
  };
  g.strokeStyle = WHITE;
  g.lineWidth = 2 + 1.5 * heat;
  if (whole) draw(0, whole, 1);
  if (part > 0.05) draw(whole, whole + 1, part);
  g.globalAlpha = 1;
}

// Stones that have lifted off the hills, more and higher with the level.
function stones(g, w, left, clock, rise, color, h, down) {
  const up = clamp(rise), span = w + 160;
  g.fillStyle = color;
  g.beginPath();
  for (let i = 0; i < Math.round(3 + 3 * Math.min(3, rise)); i++) {
    const px = ((((hash(i + 3) * span - left * (0.03 + 0.03 * hash(i))) % span) + span) % span) - 80;
    const r = (9 + 15 * hash(i + 11)) * up, turn = clock * (hash(i + 5) - 0.5) * 1.4 + i;
    const y = h * (0.62 - 0.32 * hash(i + 7) * up) - 70 * thrown(px, w * 0.25, w) + 5 * Math.sin(clock * 1.3 + i) + down * (0.8 + 0.5 * hash(i));
    for (let n = 0; n < 5; n++) {
      const a = turn + n * 1.2566, d = r * (0.7 + 0.5 * hash(i * 5 + n));
      g[n ? 'lineTo' : 'moveTo'](px + Math.cos(a) * d * 1.25, y + Math.sin(a) * d);
    }
    g.closePath();
  }
  g.fill();
}
