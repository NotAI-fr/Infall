// Everything a look needs to know about one frame. The looks themselves are in looks/: this file decides where things are, they decide
// what things look like.
import { BALL } from './run.js';
import { GRID } from './land.js';
import { Camera } from './camera.js';
import { SHAPES as SWINGS } from './feel.js';
import { shatter, drawShatter, clear } from './shatter.js';
import { clamp } from './looks/kit.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d', { alpha: false });
let detail = Math.min(2, window.devicePixelRatio || 1);
let look = null;
export const setLook = (l) => { look = l; };

let camera;
let shake = 0;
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
  travel: 0, // distance covered, in screen points, for things that scroll past
  lift: 0, // how far the camera still has to rise to a new floor, in screen points
  landX: new Float32Array(400), landY: new Float32Array(400), points: 0, firstPoint: 0, // surface of the land
  roofL: -99, roofR: -99, open: 0, // the ceiling at both sides, and whether fire can break it
  hit: null, // where and how soon the ceiling will be hit
  hooked: false, held: 0, hookX: 0, hookY: 0, grip: 'early', // the rope, and what letting go would do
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

const BITS = 32; // grit from the land, reused so nothing is created during play
const bits = Array.from({ length: BITS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0 }));
let bitAt = 0;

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
  for (const b of bits) b.life = 0;
  clear();
}

export const jolt = (size) => { shake = size; };
export function glint(run, size = 1) {
  if (v.pulses.length > 3) v.pulses.shift();
  v.pulses.push({ x: run.x, y: run.y, age: 0, size: Math.min(2, size), sx: 0, sy: 0 });
}
// Grit from the land, when a late hold drags the ball over it.
export function grind(run, size) {
  for (let i = 0; i < 5 + 9 * size; i++) {
    const b = bits[bitAt];
    bitAt = (bitAt + 1) % BITS;
    Object.assign(b, { x: run.x, y: run.y - BALL, vx: run.vx * (0.2 + 0.6 * Math.random()), vy: 400 + 1700 * Math.random(), life: 0.5 });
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
  v.r = Math.max(BALL * k, 8);
  raise = v.r - BALL * k;
  v.by = sy(y) - raise;
  v.heat += (fire.heat - v.heat) * ease(9);
  v.burn += ((run.heat ? 1 : 0) - v.burn) * ease(run.heat ? 8 : 3);
  v.flicker = fire.level === 1 && fire.part < 0.2 ? 0.5 + 0.5 * Math.sin(v.clock * 30) : 0;
  v.rush = clamp((run.speed - 1400) / 5000);
  v.dirX = run.vx / (run.speed || 1);
  v.dirY = -run.vy / (run.speed || 1);
  v.travel = left * 0.18; // at one fixed scale, so zooming does not make things slide
  v.lift = camera.shift * k;
  if (state === 'play') remember(x, y, dt);

  // The land, a little past the right side: some looks draw it shifted. Every
  // second point is enough when the view is wide.
  const step = right - left > 7000 ? 2 : 1;
  let a = Math.max(0, Math.floor((left - land.from) / GRID) - 2);
  a -= a % step;
  v.points = Math.min(v.landX.length, Math.ceil((right + 160 / k - land.from) / GRID / step) - a / step + 2);
  v.firstPoint = a;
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
  const far = run.roof(x) - y;
  if (run.heat && !run.hooked && run.vy > 0 && far > 0 && far < 2400 && run.vy ** 2 > 2.1 * run.gravity * far) {
    const t = (run.vy - Math.sqrt(run.vy ** 2 - 2 * run.gravity * far)) / run.gravity; // time until the hit
    hit.x = sx(x + run.vx * t);
    hit.y = sy(run.roof(x + run.vx * t));
    hit.near = 1 - far / 2400;
    v.hit = hit;
  }

  v.hooked = run.hooked;
  if (run.hooked) {
    const loose = run.slack >= 0;
    v.held = loose ? 0 : run.swing.since;
    v.grip = run.grip;
    // On a slack rope there is no centre yet: it hangs from straight above the path.
    v.hookX = loose ? v.bx - Math.sin(run.angle) * 1000 : sx(run.x - Math.sin(run.angle) * run.rope);
    v.hookY = loose ? v.by - Math.cos(run.angle) * 1000 : sy(run.y + Math.cos(run.angle) * run.rope);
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
  g.fillStyle = look.ink(v)[0];
  for (const b of bits) {
    if (b.life <= 0) continue;
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy -= 6000 * dt;
    const size = 1 + 5 * Math.max(0, b.life);
    g.fillRect(sx(b.x) - size / 2, sy(b.y) - size / 2, size, size);
  }
  if (v.hooked) look.rope(g, v);
  look.ball(g, v);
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
  if (state === 'paused') return;
  // The two swings to compare.
  Object.keys(SWINGS).forEach((name, i, all) => {
    const x = w / 2 + (i - (all.length - 1) / 2) * 110, on = run.feel.shape === name;
    g.globalAlpha = on ? 1 : 0.7;
    say(name, 40, 17, on ? 800 : 500, x);
    if (on) { g.strokeRect(x - 26, 50, 52, 3); g.fillRect(x - 26, 50, 52, 3); }
  });
  g.globalAlpha = 1;
}
// Which of the two was tapped, if any.
export function swingAt(x, y) {
  const names = Object.keys(SWINGS);
  return y < 70 ? names[Math.floor((x - v.w / 2) / 110 + names.length / 2)] : undefined;
}
