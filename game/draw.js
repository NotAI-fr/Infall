// Everything a look needs to know about one frame. The looks themselves are in looks/: this file decides where things are, they decide
// what things look like.
import { BALL } from './run.js';
import { GRID } from './land.js';
import { Camera } from './camera.js';
import { shatter, drawShatter, clear } from './shatter.js';
import { clamp, fillDisc } from './looks/kit.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d', { alpha: false });
let detail = Math.min(2, window.devicePixelRatio || 1);
let look = null;
export const setLook = (l) => { look = l; };

let camera;
let shake = 0;
let seenLeft = 0; // left side of the view one frame ago
let still = 0; // seconds the view holds still after a break

const TRAIL = 72;
const trailX = new Float32Array(TRAIL);
const trailY = new Float32Array(TRAIL);
let trailAt = 0; // the newest place remembered
let trailWait = 0;

// The frame handed to the looks. One object, reused.
const v = {
  run: null, w: 0, h: 0, k: 1, state: 'ready', clock: 0,
  bx: 0, by: 0, r: 0, // the ball on screen
  heat: 0, // fire.heat, smoothed: up to 1 is warming, above is burning
  burn: 0, // 0 to 1, how much the picture has turned to fire
  flicker: 0, // above 0 when the last of the fire is about to go out
  rush: 0, // speed, 0 to 1
  dirX: 1, dirY: 0, // direction of flight on screen
  travel: 0, // distance the land has moved, in screen points, for things that scroll past
  lift: 0, // how far the camera still has to rise to a new floor, in screen points
  landX: new Float32Array(400), landY: new Float32Array(400), points: 0, firstPoint: 0, step: 1, // surface of the land; every step-th point of it from firstPoint on
  roofL: -99, roofR: -99, open: 0, // the ceiling at both sides, and whether fire can break it
  hit: null, // where and how soon the ceiling will be hit
  hooked: false, held: 0, hookX: 0, hookY: 0, grip: 'early', pull: 0, // the rope, what letting go would do, and how hard it pulls
  path: new Float32Array(240), pathPoints: 0, pathLow: false, // the swing a hold would give now, and whether it passes low
  pulses: [], // good releases, spreading
  past: 0,
  pastX: (i) => sx(i ? trailX[(trailAt - i + 1 + TRAIL * 2) % TRAIL] : ballX),
  pastY: (i) => sy(i ? trailY[(trailAt - i + 1 + TRAIL * 2) % TRAIL] : ballY) - raise,
};
const hit = { x: 0, y: 0, near: 0 };
let ballX = 0, ballY = 0, jump = 0;
let raise = 0; // the ball is drawn larger than it is when far away, but still touches the land
const sx = (x) => camera.sx(x);
const sy = (y) => camera.sy(y) + jump;

const BITS = 40; // grit from the land, reused so nothing is created during play
const bits = Array.from({ length: BITS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, spark: false }));
let bitAt = 0;
let dust = 0; // grains due while skimming

export function resize() {
  v.w = window.innerWidth;
  v.h = window.innerHeight;
  canvas.width = Math.round(v.w * detail);
  canvas.height = Math.round(v.h * detail);
}

// Fewer pixels when the phone cannot keep up. Returns false at the minimum.
export function lowerDetail() {
  if (detail <= 1) return false;
  detail = Math.max(1, detail * 0.75);
  resize();
  return true;
}

export function resetView(run) {
  v.past = 0;
  v.pulses.length = 0;
  v.heat = v.burn = v.open = 0;
  shake = still = trailWait = 0;
  camera = new Camera(run, v.w || window.innerWidth, v.h || window.innerHeight);
  seenLeft = camera.left;
  v.travel = 0;
  for (const b of bits) b.life = 0;
  clear();
}

export const jolt = (size) => { shake = size; };
export function glint(run, size = 1) {
  if (v.pulses.length > 3) v.pulses.shift();
  v.pulses.push({ x: run.x, y: run.y, age: 0, size: Math.min(2, size), sx: 0, sy: 0 });
  camera.punch = Math.min(1, size);
  const n = 4 + Math.round(3 * run.fire.heat);
  for (let i = 0; i < n; i++) { // sparks
    const a = (i / n) * 6.283, b = bits[bitAt];
    bitAt = (bitAt + 1) % BITS;
    Object.assign(b, { x: run.x, y: run.y, vx: run.vx * 0.5 + Math.cos(a) * 700, vy: run.vy * 0.5 + Math.sin(a) * 700, life: 0.35, spark: true });
  }
}
// Grit from the land, when a late hold drags the ball over it.
export function grind(run, size) {
  for (let i = 0; i < 5 + 9 * size; i++) {
    const b = bits[bitAt];
    bitAt = (bitAt + 1) % BITS;
    Object.assign(b, { x: run.x, y: run.y - BALL, vx: run.vx * (0.2 + 0.6 * Math.random()), vy: 400 + 1700 * Math.random(), life: 0.5, spark: false });
  }
}
// Up through the crust: the camera stays put and then rises after the ball.
export function newFloor(run) {
  shatter(canvas, v.w, v.h, v.bx, v.by, look.glass(v));
  camera.jump(run.moved);
  still = 0.12;
}

function remember(x, y, dt) {
  trailWait += dt;
  if (v.past && trailWait < 0.016) return;
  trailWait = 0;
  trailAt = (trailAt + 1) % TRAIL;
  trailX[trailAt] = x;
  trailY[trailAt] = y;
  v.past = Math.min(TRAIL - 2, v.past + 1);
}

function frame(run, x, y, dt, state) {
  const { w, h } = v, { land, fire } = run;
  const ease = (rate) => 1 - Math.exp(-dt * rate);
  still -= dt;
  shake *= Math.exp(-dt * 12);
  jump = shake > 0.3 ? Math.sin(v.clock * 90) * shake : 0;
  camera.update(run, x, dt, w, h, still > 0);
  const { k, left, right } = camera;
  v.k = k;
  ballX = x;
  ballY = y;

  v.run = run;
  v.state = state;
  v.clock += dt;
  v.bx = sx(x);
  v.r = Math.max(BALL * k, 9);
  raise = v.r - BALL * k;
  v.by = sy(y) - raise;
  v.heat += (fire.heat - v.heat) * ease(9);
  v.burn += ((run.heat ? 1 : 0) - v.burn) * ease(run.heat ? 8 : 3);
  v.flicker = fire.level === 1 && fire.part < 0.2 ? 0.5 + 0.5 * Math.sin(v.clock * 30) : 0;
  v.rush = clamp((run.speed - 1400) / 3600);
  v.dirX = run.vx / (run.speed || 1);
  v.dirY = -run.vy / (run.speed || 1);
  v.travel += (left - seenLeft) * k; // so 1 is exactly as fast as the land, at any zoom
  seenLeft = left;
  v.lift = (camera.shift + camera.lift) * k;
  if (state === 'play') {
    remember(x, y, dt);
    // Skimming tears dust off the land: the closest and fastest thing to see.
    dust += run.height < 320 && !run.emerging ? dt * 30 * v.rush : 0;
    for (; dust > 1; dust--) {
      Object.assign(bits[bitAt], { x: x - 60 + 200 * Math.random(), y: land.ground(x), vx: run.vx * (0.1 + 0.3 * Math.random()), vy: 500 + 900 * Math.random(), life: 0.35, spark: false });
      bitAt = (bitAt + 1) % BITS;
    }
  }

  // The land, a little past the right side: some looks draw it shifted. Every
  // second point is enough when the view is wide.
  const step = right - left > 7000 ? 2 : 1;
  let a = Math.max(0, Math.floor((left - land.from) / GRID) - 2);
  a -= a % step;
  v.points = Math.min(v.landX.length, Math.ceil((right + 160 / k - land.from) / GRID / step) - a / step + 2);
  v.firstPoint = a;
  v.step = step;
  land.build(land.from + (a + v.points * step) * GRID);
  for (let n = 0; n < v.points; n++) {
    const i = a + n * step;
    v.landX[n] = sx(land.from + i * GRID);
    v.landY[n] = sy(land.height(i));
  }

  v.roofL = sy(run.roof(left));
  v.roofR = sy(run.roof(right));
  v.open += ((run.heat ? 1 : 0) - v.open) * ease(8);
  v.hit = null;
  const far = run.roof(x) - y, pull = run.gravity * run.pull(1);
  if (run.heat && !run.hooked && run.vy > 0 && far > 0 && far < 2400 && run.vy ** 2 > 2.1 * pull * far) {
    const t = (run.vy - Math.sqrt(run.vy ** 2 - 2 * pull * far)) / pull; // time until the hit
    hit.x = sx(x + run.vx * t);
    hit.y = sy(run.roof(x + run.vx * t));
    hit.near = 1 - far / 2400;
    v.hit = hit;
  }

  v.hooked = run.hooked;
  if (run.hooked) {
    v.held = run.swing.since;
    v.grip = run.grip;
    v.pull = camera.pull;
    v.hookX = sx(run.cx);
    v.hookY = sy(run.cy);
  }
  v.pathPoints = 0;
  if (look.aim && state === 'play' && !run.hooked && !run.emerging && run.vy < 0) {
    const gap = run.trace(run.reach, (px, py) => {
      if (v.pathPoints >= 120) return;
      v.path[v.pathPoints * 2] = sx(px);
      v.path[v.pathPoints * 2 + 1] = sy(py);
      v.pathPoints++;
    });
    v.pathLow = gap < run.feel.close;
  }
  for (const p of v.pulses) { p.age += dt; p.sx = sx(p.x); p.sy = sy(p.y); }
  while (v.pulses.length && v.pulses[0].age > 0.8) v.pulses.shift();
}

export function draw(run, x, y, dt, state, best) {
  frame(run, x, y, dt, state);
  g.setTransform(detail, 0, 0, detail, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  look.back(g, v);
  if (Math.max(v.roofL, v.roofR) > -60) look.roof(g, v);
  look.land(g, v);
  drawShatter(g, dt);
  look.trail(g, v);
  look.edge(g, v);
  const spark = look.grit?.(v) ?? look.ink(v)[0], plain = look.dust?.(v) ?? look.ink(v)[0];
  for (const b of bits) {
    if (b.life <= 0) continue;
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (!b.spark) b.vy -= 6000 * dt;
    g.fillStyle = b.spark ? spark : plain;
    const size = 1 + 5 * Math.max(0, b.life);
    g.fillRect(sx(b.x) - size / 2, sy(b.y) - size / 2, size, size);
  }
  if (v.hooked) look.rope(g, v);
  else look.aim?.(g, v);
  // The ball is drawn out a little along its path by speed.
  const drawn = 0.22 * v.rush;
  g.save();
  g.translate(v.bx, v.by);
  g.rotate(Math.atan2(v.dirY, v.dirX));
  g.scale(1 + drawn, 1 - drawn * 0.5);
  g.rotate(-Math.atan2(v.dirY, v.dirX));
  g.translate(-v.bx, -v.by);
  look.ball(g, v);
  if (run.hurt && Math.sin(v.clock * 22) > 0) fillDisc(g, v.bx, v.by, v.r * 0.8, look.ink(v)[1]); // scraped: it blinks dark until a good cut
  g.restore();
  if (state !== 'play') words(run, state, best);
}

// Between runs only. Nothing is written on the screen during play.
function words(run, state, best) {
  const { w, h } = v, [ink, rim] = look.ink(v);
  const say = (text, y, size, weight = 600, x = w / 2) => {
    g.font = `${weight} ${size}px system-ui, sans-serif`;
    g.lineWidth = Math.max(7, size * 0.22);
    g.strokeText(text, x, y);
    g.fillText(text, x, y);
  };
  g.textAlign = 'center';
  g.lineJoin = 'round';
  g.fillStyle = ink;
  g.strokeStyle = rim;
  const y0 = Math.max(200, h * 0.3); // below the choices at the top
  if (state === 'ready') {
    say('Hold to swing', y0, 28, 800);
    say('Let go just past the bottom', y0 + 30, 16);
    if (best) say(`Best ${best}`, y0 + 58, 16);
  } else {
    say(run.score, y0, 64, 800);
    say(`Floor ${run.floor.number}${best ? `, best ${best}` : ''}`, y0 + 32, 17);
    say(state === 'paused' ? 'Hold to continue' : 'Tap to go again', y0 + 60, 17);
  }
}
