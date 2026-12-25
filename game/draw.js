// Draws the game: flat layers of land, coloured by the settings of each floor.
import { BALL } from './run.js';
import { GRID } from './land.js';
import { FLOORS } from './floors.js';
import { Camera } from './camera.js';
import { SHAPES as SWINGS } from './feel.js';
import { shatter, drawShatter, clear } from './shatter.js';

const SHAPES = [ // outlines of the distant hills
  (p) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (p + 0.09 * Math.sin(2 * Math.PI * p))),
  (p) => 1 / (1 + Math.exp(-9 * (Math.sin(2 * Math.PI * p) + 0.25))),
  (p) => { const t = Math.abs((p % 1) * 2 - 1); return 0.85 * t + 0.15 * t * t; },
];

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const palette = (...c) => c.map(rgb);
function hsl(hue, s, l) { // to [r, g, b]
  const a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map((n) => {
    const k = (n + hue / 30 + 12) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  });
}
// Sky top, sky bottom, sun, far hills, near hills, land, lines in the land, accent.
function floorColors({ hue, night }, drift = 0) {
  const a = (hue + drift + 360) % 360;
  const b = (a + 42) % 360;
  return night
    ? [hsl(a, 0.6, 0.07), hsl(b, 0.55, 0.32), hsl(b, 0.8, 0.93), hsl(a + 14, 0.5, 0.25), hsl(a, 0.52, 0.16), hsl(a, 0.6, 0.05), hsl(a, 0.45, 0.16), hsl(b + 20, 0.9, 0.74)]
    : [hsl(a, 0.52, 0.32), hsl(b, 0.72, 0.62), hsl(b + 8, 0.95, 0.83), hsl(a + 16, 0.5, 0.48), hsl(a, 0.46, 0.34), hsl(a, 0.5, 0.12), hsl(a, 0.42, 0.24), hsl(b + 14, 1, 0.8)];
}
// Everything leans towards these while the ball burns.
// The sky's glow turns most; the rest keeps the floor's own colour.
const FIRE_SHARE = [0.45, 0.85, 0.35, 0.3, 0.2, 0.25, 0.35, 0.7];
const FIRE = palette('#3d0714', '#ff7a2e', '#fff0b8', '#b8371d', '#741b1c', '#1f060c', '#7a2413', '#ffd84a');
const WHITE = '#fff';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d', { alpha: false });
let w = 0, h = 0; // size in CSS pixels
let detail = Math.min(2, window.devicePixelRatio || 1);

let camera;
let glowing = 0; // heat of the ball as drawn
let hot = 0; // how much the picture burns, 0 to 1
let flare = 0; // sudden light of the ball after a good move
let shake = 0;
let clock = 0;

// Colours of this floor, drifting slowly as you travel and rebuilt in small steps.
let lookKey = '';
let sky;
let color = [];
let roofColor = '';
let roofGlow = '';
let roofSky;
let roofHills = '';
let still = 0; // seconds the view holds still after a break
let white = 0; // flash when breaking through
let ballX = 0; // where the ball was last drawn
let ballY = 0;

function setLook(run, x) {
  const warm = Math.round(hot * 10) / 10;
  const drift = Math.round(26 * Math.sin(x / 60000));
  const key = `${run.floor.seed} ${drift} ${h} ${warm}`;
  if (key === lookKey) return;
  lookKey = key;
  color = floorColors(run.floor, drift).map((c, i) => `rgb(${c.map((v, j) => Math.round(v + (FIRE[i][j] - v) * warm * FIRE_SHARE[i]))})`);
  const next = floorColors(run.above);
  roofColor = `rgb(${next[5]})`;
  roofGlow = `rgb(${next[7]})`;
  roofHills = `rgb(${next[4]})`;
  roofSky = g.createLinearGradient(0, 0, 0, h * 0.55);
  roofSky.addColorStop(0, `rgb(${next[0]})`);
  roofSky.addColorStop(1, `rgb(${next[1]})`);
  sky = g.createLinearGradient(0, 0, 0, h * 0.75);
  sky.addColorStop(0, color[0]);
  sky.addColorStop(1, color[1]);
}

// Up through the crust: the camera stays put and then rises after the ball.
export function newFloor(run) {
  shatter(canvas, w, h, ballX, ballY, roofGlow);
  camera.jump(run.moved);
  still = 0.12;
  white = 0.4;
  for (let i = 0; i < 34; i++) {
    throwBit(run.x + (Math.random() - 0.4) * 900, run.y + 200 * Math.random(), run.vx * (0.3 + 0.9 * Math.random()), 600 + 2600 * Math.random(), false);
  }
}

const TRAIL = 40;
const trailX = new Float32Array(TRAIL);
const trailY = new Float32Array(TRAIL);
let trailAt = 0;
let trailWait = 0;

// A soft light, drawn once and reused.
const glows = [['255,240,170', '255,140,40', '255,70,10'], ['255,255,255', '120,200,255', '40,110,255']].map((c) => {
  const image = document.createElement('canvas');
  image.width = image.height = 64;
  const p = image.getContext('2d');
  const soft = p.createRadialGradient(32, 32, 0, 32, 32, 32);
  soft.addColorStop(0, `rgba(${c[0]},.95)`);
  soft.addColorStop(0.35, `rgba(${c[1]},.6)`);
  soft.addColorStop(1, `rgba(${c[2]},0)`);
  p.fillStyle = soft;
  p.fillRect(0, 0, 64, 64);
  return image;
});

const BITS = 70; // dust, sparks and flames, reused so nothing is created during play
const bits = Array.from({ length: BITS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, spark: false }));
let bitAt = 0;
function throwBit(x, y, vx, vy, spark) {
  const b = bits[bitAt];
  bitAt = (bitAt + 1) % BITS;
  b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.life = spark ? 0.35 : 0.6; b.spark = spark;
}

export function resize() {
  w = window.innerWidth;
  h = window.innerHeight;
  canvas.width = Math.round(w * detail);
  canvas.height = Math.round(h * detail);
  lookKey = '';
}

// Fewer pixels when the phone cannot keep up. Returns false at the minimum.
export function lowerDetail() {
  if (detail <= 1) return false;
  detail = Math.max(1, detail * 0.75);
  resize();
  return true;
}

export function resetView(run) {
  trailX.fill(run.x);
  trailY.fill(run.y);
  for (const b of bits) b.life = 0;
  camera = new Camera(run, w || window.innerWidth, h || window.innerHeight);
  shake = glowing = hot = flare = still = white = 0;
  clear();
}
// The moment the fire goes up a level: the ball blazes and throws sparks back.
export function levelUp(run) {
  flare = 1.6 + 0.4 * run.fire.level;
  for (let i = 0; i < 12 + 8 * run.fire.level; i++) {
    throwBit(run.x, run.y, run.vx * Math.random() * 0.8, (Math.random() - 0.3) * 2600, true);
  }
}
export const jolt = (size) => { shake = size; };
export function glint(run, size = 1) {
  flare = Math.max(flare, size);
  for (let i = 0; i < 6 * size; i++) {
    throwBit(run.x, run.y, run.vx * (0.3 + 0.5 * Math.random()), (Math.random() - 0.4) * 1600 * size, true);
  }
}
// Grit from the land, when a late hold drags the ball over it.
export function grind(run, size) {
  for (let i = 0; i < 6 + 14 * size; i++) throwBit(run.x, run.y - BALL, run.vx * (0.2 + 0.6 * Math.random()), 300 + 1500 * Math.random(), false);
}

const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };

// A row of distant hills. pace: share of the ball's movement they follow.
function ridge(shape, shift, wave, base, tall) {
  g.beginPath();
  g.moveTo(0, h);
  for (let px = 0; ; px += 9) {
    const p = (px + shift) / wave + 50;
    const size = 0.65 + 0.35 * Math.sin(p * 2.1);
    let v = 0;
    for (let i = 0; i < 3; i++) if (shape[i]) v += SHAPES[i](p);
    g.lineTo(px, base - tall * size * v);
    if (px > w) break;
  }
  g.lineTo(w + 9, h);
  g.fill();
}

export function draw(run, x, y, dt, state, best) {
  const course = run.land;
  clock += dt;
  const ease = (rate) => 1 - Math.exp(-dt * rate);
  const { heat, level } = run.fire;
  glowing += (heat - glowing) * ease(9);
  hot += ((level ? 0.4 + 0.15 * heat : 0.3 * heat) - hot) * ease(level ? 4 : 2);
  flare *= Math.exp(-dt * 4.5);
  shake *= Math.exp(-dt * 12);
  still -= dt;

  camera.update(run, x, dt, w, h, still > 0);
  const { k, left, right } = camera;
  const jump = shake > 0.3 ? Math.sin(clock * 90) * shake : 0;
  const sx = (wx) => (wx - left) * k;
  const sy = (wy) => camera.base + jump - wy * k;

  setLook(run, x);
  const { sun, shape, night } = run.floor;
  g.setTransform(detail, 0, 0, detail, 0, 0);
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  if (night) {
    g.fillStyle = WHITE;
    g.globalAlpha = 0.7;
    for (let i = 0; i < 26; i++) {
      const px = (((hash(i) * (w + 40) - left * 0.004) % (w + 40)) + w + 40) % (w + 40);
      g.fillRect(px, hash(i + 40) * h * 0.5, 1 + (i % 3) * 0.6, 1 + (i % 3) * 0.6);
    }
    g.globalAlpha = 1;
  }
  g.fillStyle = color[2];
  const size = Math.min(w, h);
  dot(w * sun[0], h * sun[1], size * sun[2]);

  g.fillStyle = color[3];
  ridge(shape, left * 0.02, 170, h * 0.62, h * 0.15);
  g.fillStyle = color[4];
  ridge(shape, left * 0.075, 260, h * 0.71, h * 0.12);

  drawRoof(run, left, right, k, sx, sy);
  drawLand(course, run.speed, left, right, k, sx, sy);
  drawWind(run, k, left);

  // The ball is never drawn too small to follow, and still touches the land.
  const ball = Math.max(BALL * k, 8) * (1 + 0.06 * level);
  const bx = sx(x);
  const by = sy(y) + BALL * k - ball;
  ballX = bx;
  ballY = by;
  drawShine(course, run, bx, left, right, k, sx, sy);
  drawShatter(g, dt);
  drawTrail(run, x, y, dt, state, ball, sx, sy);
  drawBits(run, dt, state, k, sx, sy);

  drawRope(run, bx, by, ball, sx, sy);

  // The ball stretches along its path as it speeds up.
  const stretch = 1 + 0.25 * Math.min(1, run.speed / 6000) ** 2;
  drawHeat(run, bx, by, ball);
  g.fillStyle = ballColor(glowing);
  g.beginPath();
  g.ellipse(bx, by, ball * stretch, ball / Math.sqrt(stretch), -Math.atan2(run.vy, run.vx), 0, 6.2832);
  g.fill();
  g.strokeStyle = WHITE; // a rim, so a cold ball reads against dark land
  g.lineWidth = 1.5;
  g.stroke();

  if (white > 0.02) {
    g.globalAlpha = white * 0.8;
    g.fillStyle = WHITE;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
    white *= Math.exp(-dt * 9);
  }
  if (state !== 'play') drawText(run, state, best);
}

// Dark iron, then red, orange and yellow, to white hot; in fire white to blue.
const HEATS = [[0, '#2b2b36'], [0.25, '#7a1f1a'], [0.5, '#e2401a'], [0.75, '#ff9a2b'], [1, '#ffe27a'], [2, '#fff6d8'], [3, '#ffffff'], [4, '#e6f6ff']]
  .map(([at, hex]) => [at, rgb(hex)]);
function ballColor(stage) {
  let i = 1;
  while (i < HEATS.length - 1 && HEATS[i][0] < stage) i++;
  const [a, from] = HEATS[i - 1];
  const [b, to] = HEATS[i];
  const t = Math.max(0, Math.min(1, (stage - a) / (b - a)));
  return `rgb(${from.map((v, j) => Math.round(v + (to[j] - v) * t))})`;
}

// Glow around the ball. On fire its size is the fuel left, and it flickers when low.
function drawHeat(run, bx, by, size) {
  const { fire } = run;
  let r = 1.2 + 1.1 * fire.heat + 2.2 * flare;
  // About to go out, it flickers.
  const a = fire.level === 1 && fire.part < 0.2 ? 0.55 + 0.45 * Math.sin(clock * 38) : Math.min(1, fire.heat * 0.8 + flare);
  if (a < 0.05) return;
  r *= size * (1 + 0.06 * Math.sin(clock * 31));
  g.globalAlpha = a;
  g.drawImage(glows[fire.level === 3 ? 1 : 0], bx - r, by - r, r * 2, r * 2);
  g.globalAlpha = 1;
}

// The ball lights up the edge of the land. The light spreads as the ball heats
// up, until the whole land shines: that is how far along the fire is. It also
// shows where the land is, and how near.
function drawShine(course, run, bx, left, right, k, sx, sy) {
  const { heat, level } = run.fire;
  const c = level === 3 ? '120,195,255' : level === 2 ? '255,214,110' : '255,140,50';
  const near = Math.max(0.35, 1 - (run.height * k) / 260);
  const reach = w * (0.1 + 0.32 * glowing + 0.15 * flare);
  const light = g.createLinearGradient(bx - reach, 0, bx + reach, 0);
  light.addColorStop(0, `rgba(${c},0)`);
  light.addColorStop(0.5, heat < 0.05 ? `rgba(255,255,255,${near})` : `rgba(${c},1)`);
  light.addColorStop(1, `rgba(${c},0)`);
  const edge = (from, to) => {
    g.beginPath();
    const a = Math.max(0, Math.floor((from - course.from) / GRID));
    const b = Math.ceil((to - course.from) / GRID);
    for (let i = a; i <= b; i += 2) {
      const px = sx(course.from + i * GRID);
      if (i === a) g.moveTo(px, sy(course.height(i))); else g.lineTo(px, sy(course.height(i)));
    }
    g.stroke();
  };
  g.strokeStyle = color[7]; // always there, so the land reads at any speed
  g.globalAlpha = 0.55;
  g.lineWidth = 1.5;
  edge(left, right);
  g.globalAlpha = 1;
  g.strokeStyle = light;
  g.lineWidth = 2.5 + 0.8 * glowing;
  edge(left, right);
}

// The rope runs up to the ceiling or out of view, in the colour of the heat.
// Bright and thick means: let go now to stay low.
function drawRope(run, bx, by, size, sx, sy) {
  if (!run.hooked) return;
  const { grip, angle, slack } = run;
  const { heat, level } = run.fire;
  const dx = Math.sin(angle) * -1;
  const dy = -Math.cos(angle);
  const top = Math.max(-20, sy(run.roof(run.x)));
  const far = Math.max(0, (by - top) / Math.max(0.2, -dy));
  const tx = bx + dx * far;
  const ty = by + dy * far;
  const cut = grip === 'cut';
  g.globalAlpha = cut ? 1 : grip === 'late' ? 0.25 : 0.6;
  g.strokeStyle = heat > 0.3 ? (level ? FLAMES[level - 1][1] : '#ffb27a') : WHITE;
  g.lineWidth = (cut ? 4 : 1.6) + 0.5 * level;
  const loose = slack >= 0 ? 1 : 1 - Math.min(1, run.swing.since / run.swing.load);
  g.beginPath();
  g.moveTo(bx, by);
  g.quadraticCurveTo((bx + tx) / 2 + loose * 12, (by + ty) / 2 + loose * 16, tx, ty);
  g.stroke();
  g.globalAlpha = 1;
}

// The next floor, seen above this one: its sky and hills, standing on the
// layer of rock that has to be broken.
function drawRoof(run, left, right, k, sx, sy) {
  const y0 = sy(run.roof(left));
  const y1 = sy(run.roof(right));
  if (Math.max(y0, y1) < -40) return;
  const thick = FLOORS.crust * k;
  const top0 = y0 - thick;
  const top1 = y1 - thick;
  if (Math.max(top0, top1) > 0) {
    g.save();
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, top0);
    g.lineTo(w, top1);
    g.lineTo(w, 0);
    g.clip();
    g.fillStyle = roofSky;
    g.fillRect(0, 0, w, Math.max(top0, top1));
    g.fillStyle = roofHills;
    ridge(run.above.shape, left * 0.05, 230, (top0 + top1) / 2 + 8, h * 0.09);
    g.restore();
  }
  g.fillStyle = roofColor;
  g.beginPath();
  g.moveTo(-9, top0);
  g.lineTo(-9, y0);
  for (let i = Math.floor(left / 150); i * 150 < right; i += 2) { // jagged, hanging rock
    const wx = i * 150;
    g.lineTo(sx(wx), sy(run.roof(wx) - 220 * hash(i)));
    g.lineTo(sx(wx + 150), sy(run.roof(wx + 150)));
  }
  g.lineTo(w + 9, y1);
  g.lineTo(w + 9, top1);
  g.closePath();
  g.fill();
  // Fire opens the ceiling: its edge lights up only while you can break it.
  g.strokeStyle = roofGlow;
  g.globalAlpha = run.heat ? 1 : 0.25;
  g.lineWidth = run.heat ? 3.5 + Math.sin(clock * 9) : 1.5;
  g.stroke();
  g.globalAlpha = 1;
  drawCracks(run, k, sx, sy);
}

// Once the ball is sure to hit, the ceiling starts to crack where it will.
function drawCracks(run, k, sx, sy) {
  const far = run.roof(run.x) - run.y;
  if (!run.heat || run.hooked || run.vy <= 0 || run.vy ** 2 < 2.1 * run.gravity * far || far > 2400) return;
  // Time until the hit, on the way up under gravity.
  const t = (run.vy - Math.sqrt(run.vy ** 2 - 2 * run.gravity * far)) / run.gravity;
  const x = run.x + run.vx * t;
  const reach = (1 - far / 2400) * 1500;
  g.lineWidth = 2 + 3 * (1 - far / 2400);
  g.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = 0.25 + (i / 6) * 2.64;
    let px = x;
    let py = run.roof(x) - 60;
    g.moveTo(sx(px), sy(py));
    for (let n = 1; n <= 3; n++) {
      const bend = a + (hash(i * 7 + n + run.floor.number) - 0.5) * 1.1;
      px += (Math.cos(bend) * reach) / 3;
      py += (Math.sin(bend) * reach) / 3;
      g.lineTo(sx(px), sy(py));
    }
  }
  g.stroke();
}

function drawLand(course, speed, left, right, k, sx, sy) {
  const a = Math.max(0, Math.floor((left - course.from) / GRID));
  const b = Math.ceil((right - course.from) / GRID);
  course.build(right + GRID * 2);
  const px = (i) => sx(course.from + i * GRID);
  g.fillStyle = color[5];
  g.beginPath();
  g.moveTo(px(a), h);
  for (let i = a; i <= b; i++) g.lineTo(px(i), sy(course.height(i)));
  g.lineTo(px(b), h);
  g.fill();
  // Layers in the land, following its surface.
  g.strokeStyle = color[6];
  for (let n = 0; n < 3; n++) {
    g.lineWidth = (26 - n * 6) * k;
    g.beginPath();
    for (let i = a; i <= b; i++) {
      const py = sy(course.level[i] + course.hills[i] * (1 - n * 0.12) - 70 - n * 190);
      if (i === a) g.moveTo(px(i), py); else g.lineTo(px(i), py);
    }
    g.stroke();
  }
  // Flecks in the land, drawn out by speed.
  g.beginPath();
  const smear = 60 + speed * 0.05;
  for (let i = a - (a % 3); i < b; i += 3) {
    const r = hash(i + 0.5);
    if (r > 0.7) continue;
    const py = sy(course.height(i) - 60 - r * 1900);
    g.rect(px(i), py, smear * k * (1 + r * 2), 2);
  }
  g.fillStyle = color[6];
  g.fill();
  // Stones on the surface: close to the ball they show its speed.
  g.beginPath();
  for (let i = a - (a % 4) - 4; i < b + 4; i += 4) {
    const r = hash(i);
    if (r > 0.4) continue;
    const s = (40 + r * 260) * k;
    const x0 = px(i);
    const y0 = sy(course.height(i)) + 1;
    g.moveTo(x0 - s, y0 + 2);
    g.lineTo(x0 - s * 0.2, y0 - s);
    g.lineTo(x0 + s, y0 + 2);
  }
  g.fillStyle = color[5];
  g.fill();
}

function drawWind(run, k, left) {
  const strength = Math.min(1, Math.max(0, (run.speed - 3800) / 3000));
  if (!strength) return;
  const dx = run.vx / run.speed;
  const dy = -run.vy / run.speed;
  g.strokeStyle = WHITE;
  g.lineWidth = 1;
  g.globalAlpha = 0.22 * strength;
  g.beginPath();
  for (let i = 0; i < 7; i++) {
    const span = w + 260;
    const px = ((((hash(i + 9) * span - left * k * (1.25 + 0.3 * hash(i))) % span) + span) % span) - 60;
    const py = h * (0.1 + 0.6 * hash(i + 77));
    const len = (40 + 90 * hash(i + 5)) * strength;
    g.moveTo(px, py);
    g.lineTo(px + dx * len, py + dy * len);
  }
  g.stroke();
  g.globalAlpha = 1;
}

function drawTrail(run, x, y, dt, state, size, sx, sy) {
  trailWait += dt;
  if (state === 'play' && trailWait > 0.016) {
    trailWait = 0;
    trailX[trailAt] = x;
    trailY[trailAt] = y;
    trailAt = (trailAt + 1) % TRAIL;
  }
  // Longer and wider with heat; its colours are those of the flame.
  const { level, warmth, heat } = run.fire;
  const from = Math.floor(30 - 7 * heat);
  const wide = size * (0.4 + 0.2 * heat);
  if (level === 3) { // a pale halo around the strongest flame
    g.globalAlpha = 0.3;
    g.fillStyle = FLAMES[2][1];
    ribbon(from, wide * 2.3, x, y, sx, sy);
  }
  if (level) {
    g.globalAlpha = 0.85;
    g.fillStyle = FLAMES[level - 1][0];
    ribbon(from, wide * 1.6, x, y, sx, sy);
    g.fillStyle = FLAMES[level - 1][1];
  } else {
    g.globalAlpha = 0.3 + 0.5 * warmth;
    g.fillStyle = warmth > 0.3 ? ballColor(warmth) : WHITE;
  }
  ribbon(from, wide, x, y, sx, sy);
  g.globalAlpha = 1;
}
// Outer and inner flame, by level: orange, gold, then blue.
const FLAMES = [['#ff4a14', '#ffb02e'], ['#ff7a14', '#ffe88a'], ['#2f7bff', '#d8f3ff']];

function ribbon(from, wide, x, y, sx, sy) {
  g.beginPath();
  for (let side = -1; side <= 1; side += 2) {
    for (let n = from; n <= TRAIL; n++) {
      const i = side < 0 ? n : TRAIL + from - n;
      const j = (trailAt + Math.min(i, TRAIL - 1)) % TRAIL;
      const j0 = (trailAt + Math.max(from, i - 1)) % TRAIL;
      const wx = i === TRAIL ? x : trailX[j];
      const wy = i === TRAIL ? y : trailY[j];
      const dx = wx - trailX[j0];
      const dy = wy - trailY[j0];
      const d = Math.hypot(dx, dy) || 1;
      const s = (side * wide * (i - from)) / (TRAIL - from);
      const px = sx(wx) + (dy / d) * s;
      const py = sy(wy) + (dx / d) * s;
      if (side < 0 && n === from) g.moveTo(px, py); else g.lineTo(px, py);
    }
  }
  g.fill();
}

let dustWait = 0;
let flameWait = 0;
function drawBits(run, dt, state, k, sx, sy) {
  const height = run.height;
  dustWait -= dt;
  if (state === 'play' && height < 420 && run.speed > 900 && dustWait <= 0) { // skimming the land
    dustWait = 0.02;
    throwBit(run.x, run.y - height + 8, run.vx * (0.2 + 0.3 * Math.random()), 200 + 500 * Math.random(), false);
  }
  flameWait -= dt;
  if (state === 'play' && (run.heat || run.fire.warmth > 0.55) && flameWait <= 0) {
    flameWait = run.heat ? 0.036 - 0.009 * run.fire.level : 0.3 - 0.24 * run.fire.warmth;
    throwBit(run.x + (Math.random() - 0.5) * 70, run.y + (Math.random() - 0.5) * 70, run.vx * 0.55, run.vy * 0.55 + 300 * Math.random(), true);
  }
  const flame = FLAMES[Math.max(0, run.fire.level - 1)];
  for (const b of bits) {
    if (b.life <= 0) continue;
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (!b.spark) b.vy -= 1500 * dt;
    g.globalAlpha = Math.max(0, Math.min(1, b.life * 3));
    g.fillStyle = b.spark ? flame[b.life < 0.2 ? 0 : 1] : color[4];
    dot(sx(b.x), sy(b.y), b.spark ? 1 + 5 * b.life : 1.6);
  }
  g.globalAlpha = 1;
}

// Dark blades passing right in front of the camera, faster than the land.
// Only between runs. Nothing is written over the game itself.
function drawText(run, state, best) {
  const text = (size, weight, words, y, alpha = 1) => {
    g.globalAlpha = alpha;
    g.font = `${weight} ${size}px system-ui, sans-serif`;
    g.fillText(words, w / 2, y);
    g.globalAlpha = 1;
  };
  g.textAlign = 'center';
  g.fillStyle = WHITE;
  if (state !== 'ready') {
    text(64, 700, run.score, h * 0.3);
    text(17, 500, `Floor ${run.floor.number}${best ? `, best ${best}` : ''}`, h * 0.3 + 30, 0.85);
  } else if (best) text(17, 500, `Best ${best}`, h * 0.3, 0.85);
  const row = h * 0.87;
  if (state === 'ready') {
    text(17, 600, 'Hold to swing', row);
    text(15, 500, 'Let go just past the bottom', row + 24, 0.85);
  } else text(17, 600, state === 'paused' ? 'Hold to continue' : 'Tap to go again', row);
  // The two swings to compare.
  if (state === 'paused') return;
  Object.keys(SWINGS).forEach((name, i, all) => {
    const x = w / 2 + (i - (all.length - 1) / 2) * 110;
    const on = run.feel.shape === name;
    g.globalAlpha = on ? 1 : 0.55;
    g.font = `${on ? 700 : 500} 17px system-ui, sans-serif`;
    g.fillText(name, x, 40);
    if (on) g.fillRect(x - 26, 50, 52, 2.5);
  });
  g.globalAlpha = 1;
}
// Which of the two was tapped, if any.
export function swingAt(x, y) {
  const names = Object.keys(SWINGS);
  const i = Math.floor((x - w / 2) / 110 + names.length / 2);
  return y < 70 ? names[i] : undefined;
}
