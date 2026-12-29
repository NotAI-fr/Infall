// The ball and its light: one thing, drawn in one go.
//
// A dark disc with a rim of light. The rim is dragged along like in a photo
// with the shutter left open, so every hair of the trail starts on its edge.
// Around it turns a tilted ring of dust, which fills up as the ball wakes: that
// is how you see your pace. Dust that falls off the ring stays in the trail.
//
// The awakening grows with every stage, and a little between two stages:
//   0 a dark disc with a pale rim
//   1 its light closes around it and drags one strand; the land lights up under it
//   2 two strands, lightning to the land when close, and the world dims
//   3 three strands and rays, and the world is nearly dark around it
//   4 four strands, and the disc itself lights up: the one white thing in a black world
// Reaching a stage pulls the light in for a moment, then blows it out, while
// the new dark spreads over the world from the ball.
//
// It only draws, and knows nothing of the camera or the rules. Each frame a view
// calls wake, then drawDim after the background, drawGlow after the land and
// drawBall at the end, so every view and every look can use it.
import { BALL } from './run.js';
import { HEAT, CORE } from './heat.js';
import { body } from './draw-items.js';

const TAU = Math.PI * 2;
const HAIRS = 21;
const DARK = '#07040c', PALE = '#fff4e2', SCORCH = '#0b0309';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const half = (a, b) => `#${[1, 3, 5].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('')}`;
const HOT = HEAT.map((c, i) => [c, half(c, CORE[i]), CORE[i]]); // three shades of light for each stage
const COLD = [PALE, PALE, '#ffffff'], GOOD = [CORE[1], CORE[1], '#ffffff'];

const LAST = HEAT.length;
const DIM = ['#1e0204', '#200b26', '#0a1148', '#060608'], DIMMED = [0.34, 0.54, 0.76, 0.9]; // the dark of each stage, and how much of it

let time = 0;
let power = 0; // the stage and the way to the next one, eased: 0 to 4.6
let since = 9; // seconds since a stage was reached,
let was = 0; // and the one before it
let heading = 0; // the way it flies, on screen
let level = 0; // the stage in the last frame, 0 to 4
let burn = 0; // the same, eased
let gust = 0; // 1 when a stage is reached, then fading
let sputter = 0; // 1 when one is lost, then fading
let turned = 0; // how far the disc has turned
let tilt = 0; // of the ring, slow to follow the way it flies

// Where the ball was, with the time. Read at even steps of time in between, so
// the trail is as steady with uneven frames as with even ones.
const KEEP = 64;
const pastX = new Float64Array(KEEP), pastY = new Float64Array(KEEP), pastT = new Float64Array(KEEP), pastA = new Float64Array(KEEP);
let head = 0, kept = 0;
const STEPS = 12;
const px = new Float32Array(STEPS + 1), py = new Float32Array(STEPS + 1), turn = new Float32Array(STEPS + 1); // the way back, on screen

function follow(x, y) {
  if (kept && time - pastT[head] < 0.012) return;
  head = (head + 1) % KEEP;
  pastX[head] = x; pastY[head] = y; pastT[head] = time; pastA[head] = turned;
  kept = Math.min(KEEP, kept + 1);
}
function wayBack(bx, by, long, sx, sy) { // long: seconds
  px[0] = bx; py[0] = by; turn[0] = turned;
  for (let i = 1, n = 0; i <= STEPS; i++) {
    const at = time - (long * i) / STEPS;
    while (n < kept - 1 && pastT[(head - n + KEEP) % KEEP] > at) n++;
    const p = (head - n + KEEP) % KEEP, q = n ? (p + 1) % KEEP : p, span = pastT[q] - pastT[p];
    const t = span > 0 ? clamp((at - pastT[p]) / span) : 0;
    px[i] = sx(pastX[p] + (pastX[q] - pastX[p]) * t);
    py[i] = sy(pastY[p] + (pastY[q] - pastY[p]) * t);
    turn[i] = pastA[p] + (pastA[q] - pastA[p]) * t;
  }
}

// Embers: off the burnt land, and thrown out when a stage lights.
const embers = Array.from({ length: 56 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0 }));
let emberAt = 0, wait = 0;
function ember(x, y, vx, vy, life) {
  Object.assign(embers[emberAt], { x, y, vx, vy, life });
  emberAt = (emberAt + 1) % embers.length;
}

// Charring: where it touches the land while awake, cracks shoot down into the
// ground and branch, glowing at first, then burnt black. They stay under the
// surface, so nothing on it is hidden: that belongs to the sign for a skip.
const BRANCHES = 7, BENDS = 6, TWIGS = 2; // per crack, per branch
const VEINS = BRANCHES * (1 + TWIGS), POINTS = BENDS + 1;
const cracks = Array.from({ length: 4 }, () => ({ age: 9, size: 0, shade: HOT[0], far: new Float32Array(VEINS), at: new Float64Array(VEINS * POINTS * 2), y: new Float64Array(VEINS * POINTS) }));
let crackAt = 0;
export function crack(run, size) { // size: 0 to 1
  if (!level || run.feel.space) return; // there a hit runs along the edge of the land
  const c = cracks[crackAt];
  crackAt = (crackAt + 1) % cracks.length;
  Object.assign(c, { age: 0, size, shade: HOT[level - 1] });
  c.y.fill(NaN); // the height of the land there, read when it comes into view
  const seed = Math.floor(run.x), long = (0.55 + 0.45 * size) * (0.75 + 0.25 * level);
  let vein = 0;
  const axis = run.feel.mood ? clamp(heading, 0.15, 1.25) : 0; // the way it came in: a throw splits the land downwards, a skip along
  const grow = (x, deep, angle, reach, far) => {
    const id = vein++;
    c.far[id] = far;
    for (let i = 0; i < POINTS; i++) {
      const p = (id * POINTS + i) * 2;
      c.at[p] = x; c.at[p + 1] = deep;
      const a = angle + 1.5 * (hash(seed + id * 7.7 + i) - 0.5);
      x += Math.cos(a) * reach / BENDS; deep = Math.max(55, deep + Math.sin(a) * reach / BENDS);
    }
    return id * POINTS * 2;
  };
  for (let b = 0; b < BRANCHES; b++) { // most of them run ahead with the ball, where they can be seen
    const angle = axis ? axis + (b % 2 ? 0.17 : -0.17) * Math.ceil(b / 2) * (1 + hash(seed + b)) : 0.08 + 0.3 * b + 0.2 * hash(seed + b);
    const reach = (axis ? (2500 - 330 * b) * (0.45 + 0.8 * size) : b < 4 ? 2300 - 400 * b : 700) * long, main = grow(run.x + 40 * (3 - b), 55, angle, reach, 0);
    for (let n = 0; n < TWIGS; n++) {
      const from = 2 + n * 2, side = (b + n) % 2 ? 0.8 : -0.7;
      grow(c.at[main + from * 2], c.at[main + from * 2 + 1], angle + side, reach * 0.36, from / BENDS);
    }
  }
}
// One crack as a splinter: broad at the touch, a point at its end. foot: half its width there.
const edge = new Float32Array(POINTS * 2);
function splinter(g, many, foot) {
  const [dx, dy] = [edge[many * 2 - 2] - edge[0], edge[many * 2 - 1] - edge[1]], long = Math.hypot(dx, dy) || 1, ax = -dy / long, ay = dx / long;
  for (let i = 0; i < many; i++) { const s = foot * (1 - i / (many - 1)); g[i ? 'lineTo' : 'moveTo'](edge[i * 2] + ax * s, edge[i * 2 + 1] + ay * s); }
  for (let i = many - 2; i >= 0; i--) { const s = foot * (1 - i / (many - 1)); g.lineTo(edge[i * 2] - ax * s, edge[i * 2 + 1] - ay * s); }
}
function drawCracks(g, { w, k, sx, sy, ground, dt, sharp, tone }) {
  g.lineCap = 'butt';
  g.lineJoin = 'miter';
  for (const c of cracks) {
    if (c.age > 1.4) continue;
    c.age += dt;
    const grown = Math.min(1, c.age / 0.13), hot = clamp(1 - c.age / 0.75);
    const path = (upTo, veins) => {
      g.beginPath();
      for (let id = 0; id < VEINS; id += veins) {
        const out = clamp((grown * 1.4 - c.far[id]) / 0.9) * upTo * BENDS; // twigs start once the branch got there
        if (out <= 0) continue;
        let wasX = 0, wasY = 0, points = 0;
        for (let i = 0; i <= Math.min(BENDS, Math.ceil(out)); i++) {
          const n = id * POINTS + i, wx = c.at[n * 2];
          let x = sx(wx);
          if (x < -60 && i === BENDS) break;
          if (x > w + 20) break;
          if (Number.isNaN(c.y[n])) c.y[n] = ground(wx) - c.at[n * 2 + 1];
          let y = sy(c.y[n]);
          const part = out - (i - 1);
          if (i && part < 1) { x = wasX + (x - wasX) * part; y = wasY + (y - wasY) * part; }
          if (sharp) { edge[points++] = x; edge[points++] = y; } else if (i) g.lineTo(x, y); else g.moveTo(x, y);
          wasX = x; wasY = y;
        }
        if (points > 2) splinter(g, points / 2, g.lineWidth * (id % (TWIGS + 1) ? 0.4 : 0.75));
      }
      if (sharp) { g.fillStyle = g.strokeStyle; g.fill(); } else g.stroke();
    };
    const thick = (26 + 16 * c.size) * k;
    g.strokeStyle = SCORCH; // burnt
    g.globalAlpha = clamp((1.4 - c.age) * 3);
    g.lineWidth = thick * 2.1;
    path(1, 1);
    if (!hot) continue;
    g.strokeStyle = tone(c.shade[0]);
    g.globalAlpha = hot;
    g.lineWidth = thick;
    path(1, 1);
    g.strokeStyle = tone(c.shade[2]); // hottest near the touch, for a moment
    g.globalAlpha = clamp(1 - c.age / 0.35);
    g.lineWidth = thick * 0.45;
    if (c.age < 0.35) path(0.8, TWIGS + 1);
  }
  g.globalAlpha = 1;
}

export function flare() { gust = 1; } // the trail blows out behind it, as when a stage lights
export function douse() { sputter = 1; gust = 0; } // the light goes out for a moment
export function resetBall(stage = 0) { // stage: the light it comes with
  burn = stage;
  gust = sputter = level = kept = tilt = power = was = 0;
  since = 9;
  for (const c of cracks) c.age = 9;
  for (const e of embers) e.life = 0;
}

// First in every frame. run: the rules. x, y: the ball between two steps.
export function wake(run, x, y, dt, playing) {
  const ease = (rate) => 1 - Math.exp(-dt * rate), seen = !run.feel.fire.length;
  const limits = seen ? run.feel.wakes : run.feel.fire;
  time += dt;
  since += dt;
  let stage = run.stage;
  if (seen) { // nothing in the rules: the stages are only seen
    stage = level;
    while (stage < 3 && run.pace >= limits[stage]) stage++;
    while (stage && run.pace < limits[stage - 1] - 0.08) stage--;
  }
  if (stage > level) {
    was = level;
    since = 0;
    gust = 1;
    for (let i = 0; i < 14 + 6 * stage; i++) {
      const a = TAU * Math.random(), v = 500 + 1500 * Math.random();
      ember(x, y, run.dash * 0.55 + Math.cos(a) * v, run.vy * 0.5 + Math.sin(a) * v, 0.35 + 0.4 * Math.random());
    }
  }
  if (stage < level) sputter = 1;
  level = stage;
  const start = (n) => limits[n - 1] ?? run.feel.comboFire; // the pace where a stage starts
  const from = stage ? start(stage) ?? run.pace : 0, to = start(stage + 1) ?? run.feel.mostPace;
  const want = stage + 0.6 * clamp((run.pace - from) / (to - from || 1));
  power += (want - power) * ease(want > power ? 9 : 3);
  burn += (stage - burn) * ease(stage > burn ? 14 : 3);
  gust *= Math.exp(-dt * 2.6);
  sputter *= Math.exp(-dt * 1.6);
  heading = Math.atan2((run.sink || 0) - run.vy, run.dash);
  tilt += (heading * 0.6 - tilt) * ease(6);
  if (!playing) return;
  turned += dt * (7 + 8 * clamp(run.pace) + 7 * burn);
  follow(x, y);
  const close = clamp(1 - (run.height - BALL) / 330);
  wait -= dt * burn * (0.4 + close);
  if (wait < 0 && burn > 0.5) {
    wait = 0.03;
    ember(x - 60, y - (close ? run.height : 0), run.dash * (0.25 + 0.4 * Math.random()), 200 + 900 * Math.random(), 0.3 + 0.4 * Math.random());
  }
}

// A soft round light in the colour of a stage, painted once and then only copied.
const lights = new Map();
export function light(color) {
  let canvas = lights.get(color);
  if (canvas) return canvas;
  lights.set(color, canvas = document.createElement('canvas'));
  const size = canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d'), fade = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  for (const [at, much] of [[0, 'cc'], [0.35, '66'], [0.7, '1a'], [1, '00']]) fade.addColorStop(at, color + much);
  g.fillStyle = fade;
  g.fillRect(0, 0, size, size);
  return canvas;
}

let worn = null; // a light of its own on the title, in place of the one of its stage
export function wear(flame, core) { if (worn?.[0] !== flame) worn = flame ? [flame, half(flame, core), core] : null; }
const shade = () => worn ?? HOT[clamp(Math.round(burn) - 1, 0, LAST - 1)];

// The dark of the stage, for what is drawn after it: a colour, and how much of it.
const DARKS = DIM.map((c) => `rgb(${[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))})`);
export function dimming() {
  const n = clamp(burn, 0, LAST), low = Math.floor(n), much = (i) => (i > 0 ? DIMMED[i - 1] : 0);
  return { color: DARKS[Math.max(1, Math.round(n)) - 1], much: much(low) + (much(Math.min(LAST, low + 1)) - much(low)) * (n - low) };
}

// After the background, before the land: the world dims, so the light stands
// out. A new stage spreads over it from the ball.
export function drawDim(g, w, h, bx, by) {
  const much = (n) => (n > 0 ? DIMMED[n - 1] : 0), spread = since / 0.4;
  if (burn < 0.02) return;
  const n = Math.max(1, level), out = level && spread < 1 ? (w + h) * spread * spread + 20 : 0;
  if (out && was) { // the last stage, around the new one
    g.fillStyle = DIM[was - 1];
    g.globalAlpha = much(was);
    g.beginPath(); g.rect(0, 0, w, h); g.arc(bx, by, out, 0, TAU, true); g.fill();
  }
  g.fillStyle = DIM[n - 1];
  g.globalAlpha = much(n) * (level ? 1 : Math.min(1, burn));
  if (out) { g.beginPath(); g.arc(bx, by, out, 0, TAU); g.fill(); } else g.fillRect(0, 0, w, h);
  g.globalAlpha = 1;
}

// After the land. ground(x): height of the land. w: width of the screen, left: world x of its left side.
// tone: what becomes of a colour on its way to the screen.
export function drawGlow(g, { w, k, left, sx, sy, ground, dt, sharp = false, tone = (c) => c }) {
  drawCracks(g, { w, k, sx, sy, ground, dt, sharp, tone });
  if (burn < 0.05) return;
  // A thin edge, so the land stays clear of the dark behind it.
  const gap = Math.max(12, w / 60);
  g.strokeStyle = tone(shade()[0]);
  g.globalAlpha = 0.4 * Math.min(1, burn);
  g.lineWidth = 1.2;
  g.beginPath();
  for (let px = 0; ; px += gap) { g.lineTo(px, sy(ground(left + px / k))); if (px >= w) break; }
  g.stroke();
  g.globalAlpha = 1;
}

// Last. bx, by, r: the ball on screen. flash: 1 at a good release, then fading.
export function drawBall(g, { run, x, y, bx, by, r, dt, playing, sx, sy, flash }) {
  const pace = clamp(run.pace), angle = heading, awake = Math.min(1, burn);
  if (!kept) follow(x, y); // no way back yet
  const c = burn > 0.5 ? shade() : flash > 0.12 ? GOOD : COLD;
  const gone = (n) => sputter > 0.05 && hash(Math.floor(time * 20) + n * 3.7) < sputter * 0.8; // dying light flickers
  const lit = Math.max(pace, awake);
  const pull = since < 0.07 ? 0.35 : 1; // the light is drawn in just before it blows out
  wayBack(bx, by, (0.08 + 0.05 * clamp(run.pace, 0, 1.8) + 0.045 * power + 0.1 * gust) * pull, sx, sy);
  if (awake > 0.05) strands();
  g.lineCap = 'butt';
  g.lineJoin = 'bevel'; // round ends cost more to paint than the lines

  // The trail: hairs of light, bright near the ball. The strands take over from them.
  const hairs = Math.round(HAIRS * (1 - 0.55 * awake));
  for (const near of awake > 0.9 ? [true] : [false, true]) { // the strands stand in for the far ones
    g.globalAlpha = (near ? 0.6 : 0.4) + 0.4 * lit;
    g.lineWidth = Math.max(near ? 1.2 : 0.9, r * (near ? 0.12 + 0.02 * burn : 0.09));
    for (let shade = 0; shade < 3; shade++) {
      g.strokeStyle = c[shade];
      g.beginPath();
      for (let n = shade; n < hairs; n += 3) {
        if (gone(n)) continue;
        const long = Math.max(1, Math.round(STEPS * (0.3 + 0.7 * hash(n + 5)) * (0.4 + 0.6 * lit) * (near ? 0.4 + 0.3 * awake : 1)));
        for (let i = 0; i <= long; i++) {
          const a = (n / hairs) * TAU + turn[i] * 0.22, d = r * (1.02 + 0.5 * gust * hash(n)) * (1 - 0.3 * (i / STEPS));
          const hx = px[i] + Math.cos(a) * d, hy = py[i] + Math.sin(a) * d;
          if (i) g.lineTo(hx, hy); else g.moveTo(hx, hy);
        }
      }
      g.stroke();
    }
  }
  g.globalAlpha = 1;

  drawEmbers();
  lightning();
  g.lineCap = 'round';
  dust(false);
  // The disc. Its rim is thickest where it flies to, and flickers when the next hit ends the run.
  const rim = r * (0.12 + 0.02 * burn + 0.16 * gust);
  const white = clamp(burn - 3); // beyond blue the dark opens from the middle
  if (body(g, { run, bx, by, r, dt: playing ? dt : 0, angle, white, colors: run.bare && playing && Math.sin(time * 45) > 0 ? [DARK, DARK, DARK] : c })) return;
  g.fillStyle = run.bare && playing && Math.sin(time * 45) > 0 ? DARK : c[2];
  g.beginPath(); g.arc(bx, by, r + rim, 0, TAU); g.fill();
  g.fillStyle = DARK;
  g.beginPath(); g.arc(bx - Math.cos(angle) * rim * 0.45, by - Math.sin(angle) * rim * 0.45, r, 0, TAU); g.fill();
  if (white > 0) { g.fillStyle = '#fff'; g.beginPath(); g.arc(bx, by, r * 0.8 * white, 0, TAU); g.fill(); }
  dust(true);

  // The body of the light. It closes around the whole disc and runs out into
  // strands, one for each stage, that wind around the way the ball came.
  function strands() {
    const ct = Math.cos(angle), st = Math.sin(angle), many = Math.max(1, Math.round(burn));
    const soft = r * (2.4 + 0.7 * power + 2.2 * gust) * pull;
    g.globalAlpha = awake * 0.75;
    g.drawImage(light(shade()[0]), bx - soft, by - soft, soft * 2, soft * 2);
    if (burn > 2) rays();
    for (let n = 0; n < many; n++) for (const hot of [0, 1]) {
      if (gone(n + 70)) continue;
      const fat = r * awake * (hot ? 0.55 : 1.08) * (1.05 + 0.09 * power + 0.45 * gust), long = Math.max(3, hot ? Math.round(STEPS * 0.6) : STEPS);
      g.fillStyle = c[hot ? 2 : n % 2];
      g.globalAlpha = hot ? 0.8 : 0.62;
      g.beginPath();
      g.arc(bx, by, fat, angle - 1.57, angle + 1.57); // the front
      for (const side of [1, -1]) for (let j = 1; j <= long; j++) {
        const i = side > 0 ? j : long - j + 1;
        const dx = px[i - 1] - px[i], dy = py[i - 1] - py[i], d = Math.hypot(dx, dy) || 1, t = i / long;
        const apart = many > 1 ? r * (0.75 + 0.35 * many) * Math.sqrt(t) * (n - (many - 1) / 2) : 0;
        const swing = apart * (1 + 0.5 * gust) + r * t * (0.35 + 0.2 * burn) * Math.sin(i * 0.55 - time * 19 + n * 2.1);
        const s = swing + side * fat * (many > 1 ? Math.max(1 - 5 * t, (0.95 - 0.13 * many) * (1 - t)) : (1 - t) ** 0.8);
        const ax = d > 0.3 ? dx / d : ct, ay = d > 0.3 ? dy / d : st;
        g.lineTo(px[i] - ay * s, py[i] + ax * s);
      }
      g.fill();
    }
    g.globalAlpha = 1;
  }
  function rays() {
    const beat = Math.floor(time * 18), out = clamp(burn - 2);
    g.strokeStyle = c[2];
    g.lineWidth = Math.max(1, r * 0.1);
    g.globalAlpha = 0.85 * out;
    g.beginPath();
    for (let n = 0; n < 13; n++) {
      const a = (n / 13) * TAU + time * 1.3, l = r * (1.7 + 1.5 * hash(n + beat * 1.7) + 1.5 * gust);
      g.moveTo(bx + Math.cos(a) * r, by + Math.sin(a) * r);
      g.lineTo(bx + Math.cos(a) * l - Math.cos(angle) * r * 0.9, by + Math.sin(a) * l - Math.sin(angle) * r * 0.9);
    }
    g.stroke();
  }
  // Lightning into the land, from the second stage on, more and wilder the closer it is.
  function lightning() {
    const gap = run.height - BALL, reach = 260 + 170 * burn;
    if (!playing || burn < 1.5 || gap > reach) return;
    const beat = Math.floor(time * 22), wild = 1 - gap / reach;
    g.strokeStyle = c[2];
    g.lineJoin = 'miter';
    g.lineWidth = Math.max(1, r * 0.13);
    g.beginPath();
    for (let n = 0; n < 3; n++) { // each strikes now and then, from the ball or its trail
      if (hash(Math.floor(beat / 2) + n * 17) > 0.2 + 0.35 * wild + 0.1 * burn) continue;
      const seed = beat * 3.1 + n * 11, i = Math.round(3 * hash(seed + 5)), ox = px[i], oy = py[i] + r * 0.7;
      const to = x - 700 * hash(seed) - 120, tx = sx(to), ty = sy(run.land.ground(to));
      let lx = ox, ly = oy;
      g.moveTo(ox, oy);
      for (let q = 1; q <= 5; q++) {
        const t = q / 5, off = q < 5 ? (hash(seed + q) - 0.5) * r * 2 : 0;
        lx = ox + (tx - ox) * t + off; ly = oy + (ty - oy) * t;
        g.lineTo(lx, ly);
        if (q === 3) { g.lineTo(lx - r * (0.6 + hash(seed + 9)), ly + (ty - oy) * 0.2); g.moveTo(lx, ly); } // a fork
      }
    }
    g.stroke();
  }
  function drawEmbers() { // short streaks along the way they fly past
    g.lineWidth = Math.max(1.2, r * 0.17);
    for (let shade = 0; shade < 2; shade++) {
      g.strokeStyle = c[shade * 2];
      g.beginPath();
      for (let i = shade; i < embers.length; i += 2) {
        const e = embers[i];
        if (e.life <= 0) continue;
        e.life -= dt; e.x += e.vx * dt; e.y += e.vy * dt; e.vy -= 1100 * dt;
        const s = 0.022 * clamp(e.life * 4), ex = sx(e.x), ey = sy(e.y);
        g.moveTo(ex, ey);
        g.lineTo(sx(e.x + (e.vx - run.dash) * s), sy(e.y + e.vy * s) + 1);
      }
      g.stroke();
    }
  }

  // The ring, first the half behind the disc, then the half in front.
  function dust(front) {
    const ct = Math.cos(tilt - 0.4), st = Math.sin(tilt - 0.4), many = Math.round(5 + 13 * pace + 15 * burn);
    g.lineWidth = Math.max(1.2, r * (0.13 + 0.025 * burn));
    g.globalAlpha = 0.5 + 0.5 * lit;
    for (let shade = 0; shade < 3; shade++) {
      g.strokeStyle = c[shade];
      g.beginPath();
      for (let n = shade; n < many; n += 3) {
        if (gone(n + 40)) continue;
        const h = hash(n), loose = hash(n + 50) > 0.8 ? (time * (1.2 + h) + h * 7) % 1 : 0; // fallen off, on its way down the trail
        const wide = r * (1.5 + 0.7 * h + 1.6 * gust * hash(n + 3)) * (1 - 0.5 * loose), a = n * 2.39996 + (time * 7.5) / (1 + h);
        if (Math.sin(a - 0.1) > 0 !== front) continue;
        const i = Math.round(loose * STEPS);
        for (let q = 0; q <= 3; q++) {
          const b = a - q * (0.1 + 0.05 * burn), u = Math.cos(b) * wide, v = Math.sin(b) * wide * 0.27;
          const dx = px[i] + u * ct - v * st, dy = py[i] + u * st + v * ct;
          if (q) g.lineTo(dx, dy); else g.moveTo(dx, dy);
        }
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  g.lineCap = 'butt';
}
