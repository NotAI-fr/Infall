// Draws the game: flat layers of land that change colour and shape by zone.
import { BALL } from './run.js';
import { ZONES, GRID, BLEND } from './land.js';

const SHAPES = [ // outlines of the distant hills
  (p) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (p + 0.09 * Math.sin(2 * Math.PI * p))),
  (p) => 1 / (1 + Math.exp(-9 * (Math.sin(2 * Math.PI * p) + 0.25))),
  (p) => { const t = Math.abs((p % 1) * 2 - 1); return 0.85 * t + 0.15 * t * t; },
];
const HILLS = { dunes: [1, 0, 0], canyon: [0, 1, 0], peaks: [0, 0, 1], descent: [0.7, 0, 0.3] };

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const palette = (...c) => c.map(rgb);
// Sky top, sky bottom, sun, far hills, near hills, land, lines in the land, accent.
const LOOK = {
  dunes: palette('#b8433a', '#f2a65e', '#ffd08a', '#dd7f50', '#ad4a3d', '#3a1426', '#5c2435', '#ffe9a8'),
  canyon: palette('#12606b', '#e3a76f', '#fff0cf', '#7f9a86', '#b0573a', '#3b1713', '#64291c', '#ffd65c'),
  peaks: palette('#33235f', '#ea6a83', '#ffd3b5', '#a04a7e', '#5c2f66', '#1a0f2e', '#35204f', '#ffc86b'),
  descent: palette('#050b1f', '#1f6480', '#e8f4ff', '#174a66', '#0d2c47', '#030a16', '#103049', '#7ff0e6'),
};
const SUN = { dunes: [0.7, 0.42, 0.17], canyon: [0.3, 0.2, 0.09], peaks: [0.62, 0.5, 0.22], descent: [0.75, 0.16, 0.07] };
const WHITE = '#fff';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d', { alpha: false });
let w = 0, h = 0; // size in CSS pixels
let detail = Math.min(2, window.devicePixelRatio || 1);

let zoom = 2000; // world units across the screen
let cruise = 0; // the speed the camera has got used to
let ahead = 0; // how far the ball has run ahead of the camera
let punch = 0; // sudden widening of the view by a surge
let lift = 0; // how far the camera has moved up
let dip = 0; // how far the pull of a swing presses the view down
let shake = 0;
let clock = 0;

// Colours of the current place, rebuilt only while one zone blends into the next.
let lookKey = '';
let sky;
let color = [];
let sun = [0, 0, 0];
let hills = [1, 0, 0];
let stars = 0;

function setLook(course, x) {
  const at = course.zoneAt(x);
  const before = course.zones[course.zones.indexOf(at) - 1] || at;
  const t = Math.round(Math.min(1, Math.max(0, (x - at.x) / BLEND)) * 100) / 100;
  const key = `${before.zone} ${at.zone} ${t} ${h}`;
  if (key === lookKey) return;
  lookKey = key;
  const a = ZONES[before.zone];
  const b = ZONES[at.zone];
  const mix = (p, q) => p + (q - p) * t;
  color = LOOK[a.name].map((c, i) => `rgb(${c.map((v, j) => Math.round(mix(v, LOOK[b.name][i][j])))})`);
  sun = SUN[a.name].map((v, i) => mix(v, SUN[b.name][i]));
  hills = HILLS[a.name].map((v, i) => mix(v, HILLS[b.name][i]));
  stars = mix(a.name === 'descent' ? 1 : 0, b.name === 'descent' ? 1 : 0);
  sky = g.createLinearGradient(0, 0, 0, h * 0.75);
  sky.addColorStop(0, color[0]);
  sky.addColorStop(1, color[1]);
}

const TRAIL = 26;
const trailX = new Float32Array(TRAIL);
const trailY = new Float32Array(TRAIL);
let trailAt = 0;
let trailWait = 0;

const BITS = 40; // dust and sparks, reused so nothing is created during play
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
  shake = lift = dip = 0;
  zoom = 2200;
  cruise = run.vx;
  ahead = punch = 0;
}
export const jolt = (size) => { shake = size; };
export function glint(run) {
  punch = 1;
  const n = 4 + run.chain;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    throwBit(run.x, run.y, run.vx * 0.5 + Math.cos(a) * 700, run.vy * 0.5 + Math.sin(a) * 700, true);
  }
}

const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };

// A row of distant hills. pace: share of the ball's movement they follow.
function ridge(shift, wave, base, tall) {
  g.beginPath();
  g.moveTo(0, h);
  for (let px = 0; ; px += 9) {
    const p = (px + shift) / wave + 50;
    const size = 0.65 + 0.35 * Math.sin(p * 2.1);
    let v = 0;
    for (let i = 0; i < 3; i++) if (hills[i] > 0.02) v += hills[i] * SHAPES[i](p);
    g.lineTo(px, base - tall * size * v);
    if (px > w) break;
  }
  g.lineTo(w + 9, h);
  g.fill();
}

export function draw(run, x, y, dt, state, best) {
  const f = run.feel;
  const course = run.land;
  clock += dt;
  const speed = Math.min(1, run.speed / 4200);
  const ease = (rate) => 1 - Math.exp(-dt * rate);
  // Close to the land when low, wide when high: every dive swoops in.
  zoom += (1950 + 1050 * Math.min(1, Math.max(0, run.height - 250) / 1500) - zoom) * ease(2.2);
  punch *= Math.exp(-dt * 3.5);
  const level = course.levelAt(x);
  lift += ((y - level - 500) * 0.25 + Math.max(0, y - level - 1700) * 0.5 - lift) * ease(5);
  const pull = run.hooked ? Math.min(4, (run.speed * run.speed) / (run.rope * f.gravity)) * Math.min(1, run.swing.since / run.swing.load) : 0;
  dip += (pull * 45 - dip) * ease(10);
  shake *= Math.exp(-dt * 12);

  // The camera is slow to follow a change of speed, so a surge carries the
  // ball across the screen before the view catches up.
  cruise += (run.vx - cruise) * ease(1.1);
  ahead += (Math.max(-0.1, Math.min(0.24, (run.vx - cruise) / 5200)) - ahead) * ease(9);

  const k = Math.min(w / zoom, h / 2500) / (1 + 0.09 * punch);
  const left = x - (w / k) * (0.22 + ahead);
  const right = left + w / k;
  const base = h * 0.74 + (level + lift + dip) * k + (shake > 0.3 ? Math.sin(clock * 90) * shake : 0);
  const sx = (wx) => (wx - left) * k;
  const sy = (wy) => base - wy * k;

  setLook(course, x + 500);
  g.setTransform(detail, 0, 0, detail, 0, 0);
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
  g.fillStyle = color[2];
  const size = Math.min(w, h);
  dot(w * sun[0], h * sun[1] + lift * k * 0.1, size * sun[2]);

  g.fillStyle = color[3];
  ridge(left * 0.02, 170, h * 0.66 + lift * k * 0.2, h * 0.17);
  g.fillStyle = color[4];
  ridge(left * 0.075, 260, h * 0.77 + lift * k * 0.45, h * 0.16);

  // High line, following the land.
  g.strokeStyle = WHITE;
  g.globalAlpha = 0.55;
  g.lineWidth = 1.5;
  g.setLineDash([9, 11]);
  g.lineDashOffset = (left * k) % 20;
  line(0, sy(course.levelAt(left) + f.highLine), w, sy(course.levelAt(right) + f.highLine));
  g.setLineDash([]);
  g.globalAlpha = 1;

  drawLand(course, run.speed, left, right, k, sx, sy);
  drawWind(run, k, left);

  const bx = sx(x);
  const by = sy(y);
  drawTrail(run, x, y, dt, state, k, sx, sy);
  drawBits(run, dt, state, k, sx, sy);

  drawRope(run, bx, by, state, k, sx, sy, pull);

  // The ball stretches along its path as it speeds up.
  const stretch = 1 + 0.3 * speed * speed;
  g.fillStyle = WHITE;
  g.beginPath();
  g.ellipse(bx, by, BALL * k * stretch, (BALL * k) / Math.sqrt(stretch), -Math.atan2(run.vy, run.vx), 0, 6.2832);
  g.fill();

  drawForeground(left, k);
  drawText(run, state, best);
}

function drawRope(run, bx, by, state, k, sx, sy, pull) {
  const f = run.feel;
  if (run.hooked) {
    // The rope lights up while letting go would cut the upward arc.
    const land = Math.atan(run.land.slopeAt(run.x + run.vx * 0.15));
    const cut = run.lowest >= 0 && ((run.angle - land) * 180) / Math.PI < f.cutWindow;
    g.strokeStyle = cut ? color[7] : WHITE;
    g.lineWidth = 2 + pull * 0.7 + (cut ? 2 : 0);
    // It bows while it loads, then snaps straight.
    const slack = 1 - Math.min(1, run.swing.since / run.swing.load);
    const tx = sx(run.cx);
    const ty = sy(run.cy);
    g.beginPath();
    g.moveTo(bx, by);
    g.quadraticCurveTo((bx + tx) / 2 + slack * 40, (by + ty) / 2 + slack * 50, tx, ty);
    g.stroke();
    g.fillStyle = color[7];
    dot(sx(run.cx), sy(run.cy), 5);
  } else if (state === 'play' && run.vy < 0) {
    // The swing a hold would give right now. Bright when it passes low.
    g.beginPath();
    g.moveTo(bx, by);
    const gap = run.trace(run.reach, (wx, wy) => g.lineTo(sx(wx), sy(wy)));
    g.strokeStyle = gap < f.close ? color[7] : WHITE;
    g.globalAlpha = gap < f.close ? 0.9 : 0.3;
    g.lineWidth = 2;
    g.setLineDash([5, 7]);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
  }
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
  const smear = 20 + speed * 0.022;
  for (let i = a; i < b; i++) {
    const r = hash(i + 0.5);
    if (r > 0.7) continue;
    const py = sy(course.height(i) - 40 - r * 700);
    g.rect(px(i), py, smear * k, 2.2);
  }
  g.fillStyle = color[6];
  g.fill();
  // Stones on the surface: close to the ball they show its speed.
  g.beginPath();
  for (let i = a; i < b; i++) {
    const r = hash(i);
    if (r > 0.45) continue;
    const s = (12 + r * 50) * k;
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
  const strength = Math.min(1, Math.max(0, (run.speed - 1700) / 1800));
  if (!strength) return;
  const dx = run.vx / run.speed;
  const dy = -run.vy / run.speed;
  g.strokeStyle = WHITE;
  g.lineWidth = 1.2;
  g.globalAlpha = 0.32 * strength;
  g.beginPath();
  for (let i = 0; i < 9; i++) {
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

function drawTrail(run, x, y, dt, state, k, sx, sy) {
  trailWait += dt;
  if (state === 'play' && trailWait > 0.016) {
    trailWait = 0;
    trailX[trailAt] = x;
    trailY[trailAt] = y;
    trailAt = (trailAt + 1) % TRAIL;
  }
  // Longer, wider and brighter with every clean catch in a row.
  const heat = run.chain / run.feel.chainMax;
  const from = Math.floor((1 - heat) * 12);
  const wide = BALL * (0.55 + 0.45 * heat) * k;
  g.fillStyle = run.chain > 1 ? color[7] : WHITE;
  g.globalAlpha = 0.35 + 0.5 * heat;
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
  g.globalAlpha = 1;
}

let dustWait = 0;
function drawBits(run, dt, state, k, sx, sy) {
  const height = run.height;
  dustWait -= dt;
  if (state === 'play' && height < 420 && run.speed > 900 && dustWait <= 0) { // skimming the land
    dustWait = 0.02;
    throwBit(run.x, run.y - height + 8, run.vx * (0.2 + 0.3 * Math.random()), 200 + 500 * Math.random(), false);
  }
  for (const b of bits) {
    if (b.life <= 0) continue;
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (!b.spark) b.vy -= 1500 * dt;
    g.globalAlpha = Math.max(0, Math.min(1, b.life * 3));
    g.fillStyle = b.spark ? color[7] : color[4];
    const s = (b.spark ? 16 : 22) * k;
    g.fillRect(sx(b.x) - s / 2, sy(b.y) - s / 2, s, s);
  }
  g.globalAlpha = 1;
}

// Dark blades passing right in front of the camera, faster than the land.
function drawForeground(left, k) {
  g.fillStyle = color[5];
  g.beginPath();
  const shift = left * k * 1.7;
  for (let i = Math.floor(shift / 130) - 1; i * 130 < shift + w + 130; i++) {
    const px = i * 130 - shift + hash(i) * 70;
    const tall = h * (0.03 + 0.07 * hash(i + 31));
    g.moveTo(px - 26, h);
    g.quadraticCurveTo(px, h - tall * 0.6, px + 22, h - tall - 14);
    g.quadraticCurveTo(px + 16, h - tall * 0.5, px + 30, h);
  }
  g.fill();
}

function drawText(run, state, best) {
  g.textAlign = 'center';
  g.fillStyle = WHITE;
  g.font = '700 40px system-ui, sans-serif';
  const down = state === 'play' ? 0 : 60; // below the choices at the top
  g.fillText(run.score, w / 2, 58 + down);
  if (state === 'play' || state === 'paused') {
    const n = run.feel.chainMax; // one mark per clean catch in a row
    for (let i = 0; i < run.chain; i++) {
      g.fillStyle = color[7];
      dot(w / 2 + (i - (run.chain - 1) / 2) * 12, 76 + down, i === n - 1 ? 4.5 : 3.5);
    }
  }
  g.font = '500 17px system-ui, sans-serif';
  if (state === 'play') {
    if (run.high) {
      g.fillStyle = WHITE;
      g.fillText(`+${Math.round(15 + 45 * run.skyTime)} per second`, w / 2, 104);
    }
    return;
  }
  g.fillStyle = WHITE;
  const row = h * 0.88;
  if (state === 'ready') {
    const [first, second] = ['Hold to swing', 'Let go just past the bottom to stay low and fast'];
    g.fillText(first, w / 2, row - 12);
    g.font = '500 15px system-ui, sans-serif';
    g.fillText(second, w / 2, row + 12);
  }
  if (state === 'paused') g.fillText('Hold to continue', w / 2, row);
  if (state === 'dead') g.fillText('Tap to go again', w / 2, row);
  if (best && state !== 'paused') g.fillText(`Best ${best}`, w / 2, 84 + down);
}
