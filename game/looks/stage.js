// Works out everything a look needs to know about one frame, and has it drawn.
import { GRID, BLEND, ZONES } from '../land.js';
import { BALL } from '../run.js';
import { clamp } from './kit.js';

// What each kind of place looks like: a hue, and a family of shapes
// (0 round, 1 square, 2 pointed). Hues keep clear of the colours of fire.
const PLACES = { dunes: [265, 0], canyon: [165, 1], peaks: [215, 2], descent: [120, 0] };

const TRAIL = 72;
const trailX = new Float32Array(TRAIL);
const trailY = new Float32Array(TRAIL);
let trailAt = 0;
let trailWait = 0;
let seenLeft = 0;
let view = null;
let stage = 0; // of heat, in the last frame
let out = 0; // how far the world has just gone out

// The frame handed to the looks. One object, reused.
const v = {
  w: 0, h: 0, k: 1, clock: 0,
  bx: 0, by: 0, r: 0, // the ball on screen
  heat: 0, // 0 to 4, the pace of the run, smoothed: how far the fire has spread
  hot: 0, // the stage of heat, 0 to 3. It moves quickly from one to the next, so the stages stay apart
  burn: 0, // 0 to 1, how much the picture has turned to fire
  rush: 0, dirX: 1, dirY: 0, // speed, 0 to 1, and direction of flight on screen
  travel: 0, // screen points covered: 1 is exactly as fast as the land
  lift: 0, // how far the view has moved up, in screen points
  landX: new Float32Array(400), landY: new Float32Array(400), points: 0, firstPoint: 0, step: 1, // surface of the land; every step-th point of it from firstPoint on
  hue: 0, hueNext: 0, blend: 0, // the place, and how far it has turned into the next one
  kind: 0, grown: 1, // its shapes, which shrink away and grow back when they change
  hooked: false, held: 0, hookX: 0, hookY: 0,
  pulses: [], // good releases, spreading
  past: 0, // how many places of the ball are remembered
  pastX: (i) => (view.sx(i ? trailX[(trailAt - i + 1 + TRAIL * 2) % TRAIL] : view.x)),
  pastY: (i) => (view.sy(i ? trailY[(trailAt - i + 1 + TRAIL * 2) % TRAIL] : view.y)),
};

export function clearStage() {
  v.past = v.heat = v.burn = v.hot = stage = 0;
  v.pulses.length = 0;
  out = trailWait = 0;
}

// The ball touched the land: lost is the share of the pace that is gone.
export function goOut(lost) { out = Math.max(out, lost); }

export function pulse(run, size) {
  if (v.pulses.length > 3) v.pulses.shift();
  v.pulses.push({ x: run.x, y: run.y, age: 0, size, sx: 0, sy: 0 });
}

// now: { run, x, y, dt, playing, w, h, k, left, right, lift, sx, sy }
// Also puts the look's own dust, dark and accent into the colours of draw.js.
export function paintBack(g, look, now, colors) {
  view = now;
  const { run, x, y, dt, w, h, k, left, right } = now, { land } = run;
  const ease = (rate) => 1 - Math.exp(-dt * rate);
  Object.assign(v, { w, h, k, bx: now.sx(x), by: now.sy(y), r: BALL * k, lift: now.lift });
  v.clock += dt;
  // Pace above 1 is shown by draw.js. After a tumble the world goes out at once;
  // getting darker quickly is fine, getting brighter quickly is not.
  const goal = Math.min(1, run.pace) * 4;
  v.heat += (goal - v.heat) * ease(run.bare ? 16 : 5);
  const reached = run.stage ?? (run.pace >= 0.95 ? 3 : run.pace >= 0.6 ? 2 : run.pace >= 0.3 ? 1 : 0);
  if (reached > stage && now.playing) pulse(run, 1.2 + 0.4 * reached); // each stage sends a wave through the world
  stage = reached;
  v.hot += clamp(stage - v.hot, -dt * 6, dt * 4);
  v.burn += (Math.min(1, stage) - v.burn) * ease(run.bare ? 16 : 4);
  out *= Math.exp(-dt * 1.6);
  v.rush = clamp((run.speed - 1700) / 5000);
  v.dirX = run.vx / (run.speed || 1);
  v.dirY = -run.vy / (run.speed || 1);
  const moved = left - seenLeft;
  if (Math.abs(moved) < 2000) v.travel += moved * k;
  seenLeft = left;
  trailWait += dt;
  if (now.playing && (!v.past || trailWait >= 0.016)) {
    trailWait = 0;
    trailAt = (trailAt + 1) % TRAIL;
    trailX[trailAt] = x;
    trailY[trailAt] = y;
    v.past = Math.min(TRAIL - 2, v.past + 1);
  }

  const at = land.zoneAt(x + 500), before = land.zones[land.zones.indexOf(at) - 1] || at;
  const from = PLACES[ZONES[before.zone].name], to = PLACES[ZONES[at.zone].name];
  v.blend = clamp((x + 500 - at.x) / BLEND);
  [v.hue, v.hueNext] = [from[0], to[0]];
  v.kind = v.blend < 0.5 ? from[1] : to[1];
  v.grown = from[1] === to[1] ? 1 : clamp(Math.abs(v.blend * 2 - 1) * 1.6);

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
    v.landX[n] = now.sx(land.from + (a + n * step) * GRID);
    v.landY[n] = now.sy(land.height(a + n * step));
  }

  v.hooked = run.hooked && !run.diving;
  if (v.hooked) {
    v.held = run.swing.since;
    v.hookX = now.sx(run.cx);
    v.hookY = now.sy(run.cy);
  }
  for (const p of v.pulses) { p.age += dt; p.sx = now.sx(p.x); p.sy = now.sy(p.y); }
  while (v.pulses.length && v.pulses[0].age > 0.8) v.pulses.shift();

  look.back(g, v);
  [colors[4], colors[5], colors[7]] = look.colors(v);
}

// draw.js darkens the background between these two when pace is past full.
export function paintLand(g, look) {
  look.land(g, v);
  if (out > 0.02) { // under the ball and the edge of the land, which stay clear
    g.fillStyle = '#000';
    g.globalAlpha = 0.65 * out;
    g.fillRect(0, 0, v.w, v.h);
    g.globalAlpha = 1;
  }
  look.edge(g, v);
}

export const paintTrail = (g, look) => look.trail(g, v);
