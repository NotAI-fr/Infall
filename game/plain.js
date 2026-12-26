// The bare view. The scale and the place of the ball never change, so the land
// passes exactly as fast as the ball flies and arrives when it looks like it will.
import { BALL } from './run.js';
import { ZONES, BLEND } from './land.js';
import { drawBall, drawScorch, resetBall } from './ball.js';

const TALL = 0.88; // units that fit down a screen on its side, as a share of those across an upright one
const BALL_AT = 0.17; // place of the ball, as a share of the width
const BAND = 1100; // width of a light and a dark band in the land

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// Sky, distant hills, land, bands in the land, stones at the camera.
const COLORS = {
  dunes: ['#e2734f', '#c65a45', '#3a1426', '#56213a', '#1c0812'],
  canyon: ['#2f7f86', '#256a72', '#33140f', '#522319', '#190806'],
  peaks: ['#7a4a86', '#653a74', '#1d1033', '#33204f', '#0c0619'],
  descent: ['#1b4f68', '#153f56', '#040c1a', '#10263c', '#010409'],
};
for (const name in COLORS) COLORS[name] = COLORS[name].map(rgb);
const WHITE = '#fff';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d', { alpha: false });
let w = 0, h = 0, k = 1; // size in CSS pixels, and pixels per world unit
let detail = Math.min(2, window.devicePixelRatio || 1);
let glow = 0; // 1 after a release on the edge, then fading
let key = '';
let color = [];
export const seen = { wide: 0, ahead: 0 };

// Earth thrown up by a close swing, reused so nothing is created during play.
const bits = Array.from({ length: 70 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0 }));
let bitAt = 0;

export function resize() {
  w = canvas.clientWidth;
  h = canvas.clientHeight;
  canvas.width = Math.round(w * detail);
  canvas.height = Math.round(h * detail);
}
export function lowerDetail() {
  if (detail <= 1) return false;
  detail = Math.max(1, detail * 0.75);
  resize();
  return true;
}
export function resetView() {
  glow = 0;
  resetBall();
  for (const b of bits) b.life = 0;
}
export function jolt() { /* the view stands still */ }
export function glint(run, edge) { glow = 0.5 + 0.5 * edge; }
function throwEarth(run, count, up) {
  for (let i = 0; i < count; i++) {
    const b = bits[bitAt];
    bitAt = (bitAt + 1) % bits.length;
    Object.assign(b, { x: run.x, y: run.y - run.height + 10, vx: run.dash * (0.2 + 0.6 * Math.random()), vy: 300 + up * Math.random(), life: 0.5 });
  }
}
export function razor(run, edge) { throwEarth(run, 8 + 10 * edge, 1300 * edge); }
export function lift(run) { throwEarth(run, 6, 500); }
export function scrape(run) { throwEarth(run, 40, 3200); }

const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
// Everything here stands still in the world and is drawn as long as it moves
// in one exposure, so it shows the true speed at any frame rate.
const EXPOSURE = 0.012; // seconds
const NEAR = 2.1; // how much faster than the land the shapes right at the camera pass
function posts(run, left, right, sx, sy) {
  const gap = 3700, smear = run.dash * EXPOSURE;
  g.fillStyle = color[2];
  g.globalAlpha = 0.4; // behind the ball, not in its way
  for (let n = Math.ceil((left - 300) / gap); n * gap < right; n++) {
    const x = n * gap, tall = 520 + 260 * hash(n), y = run.land.ground(x) - 30;
    g.fillRect(sx(x), sy(y + tall), (34 + smear) * k, tall * k);
  }
  g.globalAlpha = 1;
}
function air(run, left, right, level, sx, sy) {
  const much = Math.min(1, Math.max(0, (run.dash - 6500) / 8000)); // none until you are fast
  if (!much) return;
  const cell = 420, long = run.dash * 0.035;
  g.strokeStyle = WHITE;
  g.lineWidth = 1 + much;
  g.globalAlpha = 0.18 + 0.35 * much;
  g.beginPath();
  for (let n = Math.floor((left - long) / cell); n * cell < right; n++) {
    if (hash(n) > much) continue;
    const x = (n + hash(n + 0.3)) * cell, y = sy(level + 250 + 3300 * hash(n + 0.7));
    g.moveTo(sx(x), y);
    g.lineTo(sx(x + long * (0.5 + hash(n + 0.9))), y);
  }
  g.stroke();
  g.globalAlpha = 1;
}
// Dark stones along the lower edge, closer than the land.
function closeBy(run, left) {
  const gap = 620, shift = left * k * NEAR, smear = run.dash * k * NEAR * EXPOSURE;
  g.fillStyle = color[4];
  for (let n = Math.floor((shift - 200) / gap); n * gap - shift < w; n++) {
    const x = (n + 0.5 * hash(n)) * gap - shift, tall = h * (0.05 + 0.07 * hash(n + 0.4)), wide = 50 + 60 * hash(n + 0.8);
    g.beginPath();
    g.moveTo(x, h);
    g.quadraticCurveTo(x + wide * 0.2, h - tall, x + wide * 0.45, h - tall);
    g.lineTo(x + wide * 0.55 + smear, h - tall);
    g.quadraticCurveTo(x + wide * 0.9 + smear, h - tall, x + wide + smear, h);
    g.fill();
  }
}

function setColors(land, x) {
  const at = land.zoneAt(x), before = land.zones[land.zones.indexOf(at) - 1] || at;
  const t = Math.round(Math.min(1, Math.max(0, (x - at.x) / BLEND)) * 100) / 100;
  if (key === `${before.zone} ${at.zone} ${t}`) return;
  key = `${before.zone} ${at.zone} ${t}`;
  const a = COLORS[ZONES[before.zone].name], b = COLORS[ZONES[at.zone].name];
  color = a.map((c, i) => `rgb(${c.map((v, j) => Math.round(v + (b[i][j] - v) * t))})`);
}

const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };

export function draw(run, x, y, dt, state, best) {
  const { land } = run;
  glow *= Math.exp(-dt * 2.5);
  setColors(land, x + 500);
  k = Math.min(w, h / TALL) / run.feel.viewWide;
  const left = x - (w / k) * BALL_AT, right = left + w / k;
  // The valleys stay at one height on screen. Only a ball about to leave the
  // top moves the view, and then by exactly as much as it needs.
  const level = land.levelAt(x), base = h * 0.72;
  const down = Math.max(0, (y - level) * k - (base - 110));
  const sx = (wx) => (wx - left) * k;
  const sy = (wy) => base + down - (wy - level) * k;
  seen.wide = w / k;
  seen.ahead = (right - x) / Math.max(300, run.dash);
  g.setTransform(detail, 0, 0, detail, 0, 0);

  g.fillStyle = color[0];
  g.fillRect(0, 0, w, h);
  g.fillStyle = color[1];
  g.beginPath();
  g.moveTo(0, h);
  for (let px = 0; px < w + 12; px += 12) {
    const p = (px + left * k * 0.12) / 95;
    g.lineTo(px, h * 0.6 + down * 0.2 - 26 * Math.sin(p) - 14 * Math.sin(p * 0.43 + 2));
  }
  g.lineTo(w + 12, h);
  g.fill();

  const { rush } = run.feel;
  if (rush) {
    air(run, left, right, level, sx, sy);
    posts(run, left, right, sx, sy);
  }

  // The land: even bands that follow its surface show how fast it passes.
  land.build(right + 600);
  const step = 6 / k;
  const strip = (from, to, deep) => {
    g.beginPath();
    g.moveTo(sx(from), h);
    for (let wx = from; ; wx = Math.min(to, wx + step)) {
      g.lineTo(sx(wx), sy(land.ground(wx) - deep));
      if (wx >= to) break;
    }
    g.lineTo(sx(to), h);
    g.fill();
  };
  g.fillStyle = color[2];
  strip(left, right + step, 0);
  g.fillStyle = color[3];
  const band = rush ? 1.7 * BAND : BAND;
  for (let n = Math.floor(left / (2 * band)); n * 2 * band < right; n++) strip(n * 2 * band, (n * 2 + 1) * band, 70);
  if (rush) closeBy(run, left);

  drawScorch(g, k, sx, sy, (wx) => land.ground(wx));

  // The shadow says how far the land is.
  const bx = sx(x), by = sy(y), r = BALL * k * 1.45; // a little larger than it plays, to be seen
  const gap = Math.max(0, y - land.ground(x) - BALL);
  g.fillStyle = WHITE;
  g.globalAlpha = 0.75 - 0.5 * Math.min(1, gap / 900);
  g.beginPath();
  g.ellipse(bx, sy(land.ground(x)) + 1, r * (1.5 - 0.7 * Math.min(1, gap / 900)), Math.max(1.5, r * 0.25), -Math.atan(land.slopeAt(x)), 0, 6.2832);
  g.fill();
  g.globalAlpha = 1;

  // Skimming tears up the land, more the closer and faster you are.
  if (rush && state === 'play' && gap < 160) throwEarth(run, 1 + Math.round((run.dash / 5000) * (1 - gap / 160)), 200 + run.dash * 0.12);
  g.fillStyle = color[3];
  for (const b of bits) {
    if (b.life <= 0) continue;
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy -= 4500 * dt;
    dot(sx(b.x), sy(b.y), 3.5 * Math.max(0, Math.min(1, b.life * 4)));
  }

  if (run.hooked) { // thicker the harder it pulls
    const load = run.diving ? 0 : Math.min(1, run.swing.since / run.swing.load);
    g.strokeStyle = WHITE;
    g.lineWidth = 1.5 + 2.5 * load;
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(sx(run.cx + x - run.x), sy(run.cy + y - run.y));
    g.stroke();
  }
  drawBall(g, { run, x, y, bx, by, r, dt, playing: state === 'play', sx, sy, flash: glow });
  text(run, state, best);
}

function text(run, state, best) {
  if (state === 'play') return;
  g.textAlign = 'center';
  g.fillStyle = WHITE;
  g.font = '700 40px system-ui, sans-serif';
  g.fillText(run.score, w / 2, 118);
  g.font = '500 17px system-ui, sans-serif';
  if (best && state !== 'paused') g.fillText(`Best ${best}`, w / 2, 144);
  if (state === 'ready') {
    g.fillText('Hold on the way down', w / 2, h * 0.88 - 12);
    g.fillText('Let go at the bottom', w / 2, h * 0.88 + 12);
  } else g.fillText(state === 'dead' ? 'Tap to go again' : 'Hold to continue', w / 2, h * 0.88);
}
