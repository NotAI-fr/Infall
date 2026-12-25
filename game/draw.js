// Draws the game: flat layers of land, coloured by the settings of each floor.
import { BALL } from './run.js';
import { GRID } from './land.js';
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

let zoom = 2000; // world units across the screen
let cruise = 0; // the speed the camera has got used to
let ahead = 0; // how far the ball has run ahead of the camera
let banner = 0; // seconds left of the name of a new fire level
let bannerLevel = 1;
let gauge = 0; // heat as the gauge shows it, following the real one
let gaugeJump = 0; // 1 right after a move changed it, then fades
let gaugeGoal = 0;
let glowing = 0; // heat of the ball as drawn
let hot = 0; // how much the picture burns, 0 to 1
let pop = 0; // time left to show the last points won
let punch = 0; // sudden widening of the view by a surge
let lift = 0; // how far the camera has moved up
let dip = 0; // how far the pull of a swing presses the view down
let shake = 0;
let clock = 0;

// Colours of this floor, drifting slowly as you travel and rebuilt in small steps.
let lookKey = '';
let sky;
let color = [];
let roofColor = '';
let roofGlow = '';
let title = 0; // time left to show the name of a new floor
let white = 0; // flash when breaking through
let impact = 9; // seconds until the ball hits the ceiling, if it will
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
  sky = g.createLinearGradient(0, 0, 0, h * 0.75);
  sky.addColorStop(0, color[0]);
  sky.addColorStop(1, color[1]);
}

// Up through the crust: the camera stays put and then rises after the ball.
export function newFloor(run) {
  shatter(canvas, w, h, ballX, ballY, roofGlow);
  lift += run.moved;
  title = 2.4;
  impact = 9;
  white = 0.6;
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

// How far the camera goes up with the ball, by its height above the valleys.
const rise = (above) => (above - 500) * 0.25 + Math.max(0, above - 1700) * 0.45;

export function resetView(run) {
  trailX.fill(run.x);
  trailY.fill(run.y);
  for (const b of bits) b.life = 0;
  shake = dip = 0;
  lift = rise(run.y - run.land.levelAt(run.x));
  zoom = 2500;
  cruise = run.vx;
  ahead = punch = glowing = gauge = gaugeJump = gaugeGoal = banner = hot = pop = title = white = 0;
  clear();
}
// The moment the fire goes up a level: a flash, a wave and its name.
export function levelUp(run) {
  banner = 1.1;
  bannerLevel = run.fire.level;
  white = 0.35;
}
export const speak = () => { pop = 0.9; }; // shows the word of the last move
export const jolt = (size) => { shake = size; };
export function glint(run, size = 1) {
  punch = size;
  pop = 0.9;
  const n = Math.round(9 * size);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    throwBit(run.x, run.y, run.vx * 0.5 + Math.cos(a) * 700 * size, run.vy * 0.5 + Math.sin(a) * 700 * size, true);
  }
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
  const f = run.feel;
  const course = run.land;
  clock += dt;
  const speed = Math.min(1, run.speed / 6000);
  const ease = (rate) => 1 - Math.exp(-dt * rate);
  // Close to the land when low, wide when high: every dive swoops in.
  const low = 1900 + 850 * Math.min(1, Math.max(0, cruise - 2800) / 3000); // room to react at full heat
  zoom += (low + 2100 * Math.min(1, Math.max(0, run.height - 300) / 3000) - zoom) * ease(2.4);
  hot += ((run.heat ? 0.55 + 0.15 * run.fire.level : 0) - hot) * ease(run.heat ? 6 : 2.5);
  // How hot the ball looks: 0 cold, on fire from 1 to 4.
  glowing += (run.fire.heat - glowing) * ease(9);
  pop = Math.max(0, pop - dt);
  punch *= Math.exp(-dt * 3.5);
  const level = course.levelAt(x);
  // Held still for the instant of a break.
  if (title < 2.3) lift += (rise(y - level) - lift) * ease(5);
  const pull = run.hooked ? Math.min(4, (run.speed * run.speed) / (run.rope * run.gravity)) * Math.min(1, run.swing.since / run.swing.load) : 0;
  dip += (pull * 45 - dip) * ease(10);
  shake *= Math.exp(-dt * 12);

  // The camera is slow to follow a change of speed, so a surge carries the
  // ball across the screen before the view catches up.
  cruise += (run.vx - cruise) * ease(1.1);
  ahead += (Math.max(-0.1, Math.min(0.15, (run.vx - cruise) / 6500)) - ahead) * ease(9);

  const k = Math.min(w / zoom, h / 2500) / (1 + 0.1 * punch);
  const left = x - (w / k) * (0.22 + ahead);
  const right = left + w / k;
  const base = h * 0.74 + (level + lift + dip) * k + (shake > 0.3 ? Math.sin(clock * 90) * shake : 0)
    + (state === 'play' ? Math.sin(clock * 75) * 0.7 * Math.max(0, run.fire.level - 1) : 0); // a strong fire rumbles
  const sx = (wx) => (wx - left) * k;
  const sy = (wy) => base - wy * k;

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
  dot(w * sun[0], h * sun[1] + lift * k * 0.1, size * sun[2]);

  g.fillStyle = color[3];
  ridge(shape, left * 0.02, 170, h * 0.66 + lift * k * 0.2, h * 0.17);
  g.fillStyle = color[4];
  ridge(shape, left * 0.075, 260, h * 0.77 + lift * k * 0.45, h * 0.16);

  // High line, following the land.
  g.strokeStyle = WHITE;
  g.globalAlpha = 0.55;
  g.lineWidth = 1.5;
  g.setLineDash([9, 11]);
  g.lineDashOffset = (left * k) % 20;
  line(0, sy(course.levelAt(left) + run.floor.line), w, sy(course.levelAt(right) + run.floor.line));
  g.setLineDash([]);
  g.globalAlpha = 1;

  drawRoof(run, left, right, k, sx, sy);
  drawLand(course, run.speed, left, right, k, sx, sy);
  drawWind(run, k, left);

  const bx = sx(x);
  const by = sy(y);
  ballX = bx;
  ballY = by;
  drawShatter(g, dt);
  drawTrail(run, x, y, dt, state, k, sx, sy);
  drawBits(run, dt, state, k, sx, sy);

  drawRope(run, bx, by, state, k, sx, sy, pull);

  // The ball stretches along its path as it speeds up.
  const stretch = 1 + 0.3 * speed * speed;
  drawEdges(run);
  drawHeat(run, bx, by, k);
  g.fillStyle = ballColor(glowing);
  g.beginPath();
  g.ellipse(bx, by, BALL * k * stretch, (BALL * k) / Math.sqrt(stretch), -Math.atan2(run.vy, run.vx), 0, 6.2832);
  g.fill();
  g.strokeStyle = WHITE; // a rim, so a cold ball reads against dark land
  g.lineWidth = 1.5;
  g.stroke();
  drawGauge(run, bx, by, dt, k);
  if (state === 'play') drawWord(run, bx, by);

  drawForeground(left, k);
  title = Math.max(0, title - dt);
  if (banner > 0.5) { // the wave of a new level
    const t = (1.1 - banner) / 0.6;
    g.strokeStyle = GAUGE[bannerLevel];
    g.globalAlpha = 1 - t;
    g.lineWidth = 14 * (1 - t) + 1;
    g.beginPath();
    g.arc(bx, by, 30 + 420 * (1 - (1 - t) ** 2), 0, 6.2832);
    g.stroke();
    g.globalAlpha = 1;
  }
  banner = Math.max(0, banner - dt);
  if (white > 0.02) {
    g.globalAlpha = white * 0.8;
    g.fillStyle = WHITE;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 1;
    white *= Math.exp(-dt * 9);
  }
  // Left out just before a hit, so that no old score ends up on the shards.
  if (impact > 0.1) drawText(run, state, best);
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
function drawHeat(run, bx, by, k) {
  const { fire } = run;
  let r = 0;
  let a = 1;
  if (fire.level) {
    r = 1.6 + 1.3 * fire.heat;
    if (fire.level === 1 && fire.part < 0.2) a = 0.55 + 0.45 * Math.sin(clock * 38); // about to go out
  } else if (fire.warmth > 0.2) {
    r = 0.9 + 2 * fire.warmth;
    a = fire.warmth * 0.8;
  }
  if (!r) return;
  r *= BALL * k * (1 + 0.06 * Math.sin(clock * 31));
  g.globalAlpha = a;
  g.drawImage(glows[fire.level === 3 ? 1 : 0], bx - r, by - r, r * 2, r * 2);
  g.globalAlpha = 1;
}

// The heat gauge, around the ball where you are looking anyway: how far to
// the next level. A gain shows white before it fills, a loss shows red.
const GAUGE = ['#ff8a2b', '#ffc23a', '#fff0a8', '#6fc0ff'];
function drawGauge(run, bx, by, dt, k) {
  const { heat, level } = run.fire;
  const change = heat - gaugeGoal;
  if (Math.abs(change) > 0.03) gaugeJump = Math.sign(change);
  gaugeGoal = heat;
  gaugeJump *= Math.exp(-dt * 3);
  if (Math.abs(gaugeJump) < 0.5) gauge += (heat - gauge) * (1 - Math.exp(-dt * 12));
  const full = (v) => Math.max(0, Math.min(1, v - level)) * 6.2832;
  const shown = full(gauge);
  const real = full(heat);
  const r = BALL * k + 13 + 8 * Math.max(0, gaugeJump);
  const arc = (from, to, color_, width) => {
    if (to - from < 0.01) return;
    g.strokeStyle = color_;
    g.lineWidth = width;
    g.beginPath();
    g.arc(bx, by, r, from - 1.5708, to - 1.5708);
    g.stroke();
  };
  arc(0, 6.2832, 'rgba(10,8,16,.55)', 7);
  arc(0, Math.min(shown, real), GAUGE[level], 5);
  if (real > shown) arc(shown, real, WHITE, 6);
  else arc(real, shown, '#ff3b3b', 6);
  // The levels already won, as dots under the ring.
  g.fillStyle = GAUGE[level];
  for (let i = 0; i < level; i++) dot(bx + (i - (level - 1) / 2) * 10, by + r + 11, 3.5);
}

// The sides of the screen burn too, so the level is seen without looking.
const edge = document.createElement('canvas');
edge.width = 64;
edge.height = 1;
let edgeLevel = -1;
function drawEdges(run) {
  const { heat, level } = run.fire;
  if (heat < 0.35) return;
  if (edgeLevel !== level) {
    edgeLevel = level;
    const p = edge.getContext('2d');
    const fade = p.createLinearGradient(0, 0, 64, 0);
    const c = rgb(level === 3 ? '#2f8bff' : level === 2 ? '#ffb020' : '#ff4a14').join(',');
    fade.addColorStop(0, `rgba(${c},.9)`);
    fade.addColorStop(1, `rgba(${c},0)`);
    p.clearRect(0, 0, 64, 1);
    p.fillStyle = fade;
    p.fillRect(0, 0, 64, 1);
  }
  const wide = w * (0.04 + 0.03 * heat) * (1 + 0.08 * Math.sin(clock * 11));
  g.globalAlpha = level ? 0.25 + 0.1 * level : 0.4 * (heat - 0.35);
  g.drawImage(edge, 0, 0, wide, h);
  g.save();
  g.translate(w, 0);
  g.scale(-1, 1);
  g.drawImage(edge, 0, 0, wide, h);
  g.restore();
  g.globalAlpha = 1;
}

// One word on every move, right at the ball, so nothing has to be guessed.
function drawWord(run, bx, by) {
  if (pop <= 0 || !run.word) return;
  const strong = run.gained > 0;
  g.globalAlpha = Math.min(1, pop * 3);
  g.textAlign = 'center';
  g.fillStyle = strong ? color[7] : WHITE;
  g.font = `700 ${strong ? 20 : 15}px system-ui, sans-serif`;
  outlined(strong ? `${run.word} +${run.gained}` : run.word, Math.max(70, bx), by - 46 - (0.9 - pop) * 22);
  g.globalAlpha = 1;
}

function drawArrow(x, y, angle, long) {
  const c = Math.cos(angle);
  const s = -Math.sin(angle);
  const at = (along, side) => [x + c * along - s * side, y + s * along + c * side];
  g.fillStyle = WHITE;
  g.beginPath();
  g.moveTo(...at(34, -2.5));
  g.lineTo(...at(34 + long, -2.5));
  g.lineTo(...at(34 + long, -10));
  g.lineTo(...at(52 + long, 0));
  g.lineTo(...at(34 + long, 10));
  g.lineTo(...at(34 + long, 2.5));
  g.lineTo(...at(34, 2.5));
  g.fill();
}

function drawRope(run, bx, by, state, k, sx, sy, pull) {
  const f = run.feel;
  if (run.hooked) {
    // The rope lights up while letting go would cut the arc. After that an
    // arrow shows the launch, longer with more power. Too late, it goes dim.
    const { grip } = run;
    const cut = grip === 'cut';
    if (grip === 'launch') drawArrow(bx, by, run.launchPath, 34 + 110 * run.power);
    g.globalAlpha = grip === 'late' ? 0.3 : 1;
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
    g.globalAlpha = 1;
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

// The underside of the next floor, in its own colours, waiting to be broken.
function drawRoof(run, left, right, k, sx, sy) {
  const y0 = sy(run.roof(left));
  const y1 = sy(run.roof(right));
  if (Math.max(y0, y1) < -40) { impact = 9; return; }
  g.fillStyle = roofColor;
  g.beginPath();
  g.moveTo(-9, -9);
  g.lineTo(-9, y0);
  for (let i = Math.floor(left / 150); i * 150 < right; i++) { // jagged, hanging rock
    const wx = i * 150;
    g.lineTo(sx(wx), sy(run.roof(wx) - 130 * hash(i)));
    g.lineTo(sx(wx + 75), sy(run.roof(wx + 75)));
  }
  g.lineTo(w + 9, y1);
  g.lineTo(w + 9, -9);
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
  impact = 9;
  const far = run.roof(run.x) - run.y;
  if (!run.heat || run.hooked || run.vy <= 0 || run.vy ** 2 < 2.1 * run.gravity * far || far > 2400) return;
  // Time until the hit, on the way up under gravity.
  const t = (run.vy - Math.sqrt(run.vy ** 2 - 2 * run.gravity * far)) / run.gravity;
  impact = t;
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
  const strength = Math.min(1, Math.max(0, (run.speed - 2200) / 3000));
  if (!strength) return;
  const dx = run.vx / run.speed;
  const dy = -run.vy / run.speed;
  const { level } = run.fire; // more, longer and thicker streaks per level
  g.strokeStyle = level ? FLAMES[level - 1][1] : WHITE;
  g.lineWidth = 1.2 + 0.5 * level;
  g.globalAlpha = (0.32 + 0.1 * level) * strength;
  g.beginPath();
  for (let i = 0; i < 8 + 6 * level; i++) {
    const span = w + 260;
    const px = ((((hash(i + 9) * span - left * k * (1.25 + 0.3 * hash(i))) % span) + span) % span) - 60;
    const py = h * (0.1 + 0.6 * hash(i + 77));
    const len = (40 + 90 * hash(i + 5)) * strength * (1 + 0.4 * level);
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
  // Longer and wider with heat; its colours are those of the flame.
  const { level, warmth, heat } = run.fire;
  const from = Math.floor(28 - 7 * heat);
  const wide = BALL * (0.45 + 0.25 * heat) * k;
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
    g.globalAlpha = 0.35 + 0.4 * warmth;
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
    const s = (b.spark ? 20 + 60 * hot * b.life : 22) * k;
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

// Readable on any sky, also across the sun.
function outlined(text, x, y) {
  g.strokeStyle = color[5];
  g.lineWidth = 5;
  g.lineJoin = 'round';
  g.strokeText(text, x, y);
  g.fillText(text, x, y);
}

function drawText(run, state, best) {
  g.textAlign = 'center';
  g.fillStyle = WHITE;
  g.font = '700 40px system-ui, sans-serif';
  g.fillText(run.score, w / 2, 58);
  g.fillStyle = WHITE;
  g.textAlign = 'left';
  g.font = '600 15px system-ui, sans-serif';
  g.fillText(`Floor ${run.floor.number}`, 16, 32);
  g.textAlign = 'center';
  if (title > 0) {
    g.globalAlpha = Math.min(1, title * 2);
    g.font = '700 46px system-ui, sans-serif';
    outlined(`Floor ${run.floor.number}`, w / 2, h * 0.3);
    g.font = '600 17px system-ui, sans-serif';
    const { weight, points } = run.floor;
    const pull = weight > 1.08 ? 'heavier, ' : weight < 0.95 ? 'lighter, ' : '';
    outlined(`Faster, ${pull}points x${points}`, w / 2, h * 0.3 + 30);
    g.globalAlpha = 1;
  }
  if (banner > 0 && title <= 0) {
    const size = 46 + 8 * bannerLevel + 30 * Math.max(0, banner - 0.9) * 5;
    g.globalAlpha = Math.min(1, banner * 3);
    g.fillStyle = GAUGE[bannerLevel];
    g.font = `800 ${size}px system-ui, sans-serif`;
    outlined(bannerLevel === 1 ? 'Fire' : `Fire ${bannerLevel}`, w / 2, h * 0.3);
    g.font = '600 17px system-ui, sans-serif';
    outlined(`Points x${bannerLevel + 1}${bannerLevel === 1 ? ', breaks the ceiling' : ', faster'}`, w / 2, h * 0.3 + 30);
    g.globalAlpha = 1;
  }
  g.font = '500 17px system-ui, sans-serif';
  if (state === 'play') return;
  g.fillStyle = WHITE;
  const row = h * 0.88;
  if (state === 'ready') {
    g.fillText('Hold to swing', w / 2, row - 12);
    g.font = '500 15px system-ui, sans-serif';
    g.fillText('Let go just past the bottom: low and fast', w / 2, row + 12);
    g.fillText('On fire, a little later: up, through the ceiling', w / 2, row + 34);
  }
  if (state === 'paused') g.fillText('Hold to continue', w / 2, row);
  if (state === 'dead') g.fillText('Tap to go again', w / 2, row);
  if (best && state !== 'paused') g.fillText(`Best ${best}`, w / 2, 84);
}
