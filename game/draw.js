// Draws the game: flat layers of land that change colour and shape by zone.
import { BALL } from './run.js';
import { HEAT } from './heat.js';
import { Glass } from './glass.js';
import { drawBall, drawDim, drawGlow, resetBall, flare, wake, douse, crack } from './ball.js';
import { drawBackdrop, resetBackdrop, sag, link as shock, broke as calm } from './backdrop.js';
import { ZONES, GRID, BLEND } from './land.js';
import { mood, pale, resetMood, drain } from './mood.js';
import { CHARGE, tint, knock, resetCharge, full, tear, open as breakOpen, drawCharge, drawTear, drawFall } from './charge.js';
import { drawMirror, isMirror, resetMirror, skimMirror } from './mirror.js';
import { drawCore, drawVoid, leaveWorld, fullCore, resetCore } from './core.js';
import * as show from './show.js';
import * as dive from './dive.js';
import * as pause from './pause.js';
import * as scenes from './draw-events.js';
import { sunk, drawGround, drawRush, drawPuff, resetSpace, strike } from './space.js';
import { drawField, resetField, zapField } from './field.js';
import { shatter, clear, drawShatter } from './shatter.js';
import { paintBack, paintLand, paintTrail, pulse, goOut, clearStage } from './looks/stage.js';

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

// The game is drawn by the graphics chip, on a sheet of glass over the plain canvas.
// The plain one takes over for the looks, which need more than the glass can do, and
// where there is no chip to use.
const flat = document.getElementById('game'), pane = document.createElement('canvas');
const glass = Glass.on(pane);
if (glass) { pane.id = 'glass'; pane.style.pointerEvents = 'none'; flat.after(pane); }
let canvas = glass ? pane : flat;
let g = glass ?? flat.getContext('2d', { alpha: false });
function choose() {
  const wants = glass?.program && !look ? pane : flat;
  if (wants === canvas) return;
  canvas = wants;
  g = wants === pane ? glass : flat.getContext('2d', { alpha: false });
  if (glass) pane.style.display = wants === pane ? '' : 'none';
  resize();
}
let w = 0, h = 0; // size in CSS pixels
const FULL = Math.min(2, window.devicePixelRatio || 1);
let detail = FULL, kept = FULL; // kept: what this phone can play in
// Words and signs have a layer of their own, always as sharp as the screen.
const paper = document.getElementById('ink'), ink = paper.getContext('2d');
let sharp = 1, inked = true;
// before each picture. uses: whether something will be written. deep: how far down,
// as every part of this layer costs time, also an empty one
function clean(uses, deep = h) {
  const high = Math.round(deep * sharp);
  if (uses && paper.height !== high) { paper.height = high; paper.style.height = `${deep}px`; }
  if (inked) { ink.setTransform(1, 0, 0, 1, 0, 0); ink.clearRect(0, 0, paper.width, paper.height); }
  if (inked !== uses) paper.style.display = uses ? '' : 'none'; // even empty it would cost time in every picture
  inked = uses;
  if (uses) { ink.setTransform(sharp, 0, 0, sharp, 0, 0); ink.globalAlpha = 1; }
}
// The start has little to draw, so it is always in full detail.
export function still(yes) { const want = yes ? FULL : kept; if (want !== detail) { detail = want; resize(); } }

// An earned look replaces the background, the land and the trail, and gives the
// colours of all the rest. null is the plain look, drawn here.
let look = null;
let picked = null; // it waits while the version has a look of its own
export const setLook = (l) => { picked = l; wear(l); };
const wear = (l) => { look = l; lookKey = ''; choose(); };

let falls = 0; // 1 in the first fall of a run, when the view opens to show the land in time
let zoom = 2000; // world units across the screen
let beyond = 0; // 0 to 1: the stage beyond blue, where the land comes so fast that the view opens up
let slant = 0; // 0 to 1: how steeply the land falls away ahead
let near = 0; // how far the view has dived in, 0 to 1
let hit = 0; // 1 at the moment of a swing on the edge, then fading
let kick = 0; // the same for its release
let cruise = 0; // the speed the camera has got used to
let ahead = 0; // how far the ball has run ahead of the camera
let catchUp = 0; // how far the camera has made up for that
let ripple = 9;
// seconds since the last skip,
let rippleSize = 1; // how far its wave runs,
let rippleX = 0; // and where it was
let burn = 0; // the stage of the fire, eased
let over = 0; // pace past full, eased
let punch = 0; // sudden widening of the view by a surge,
let push = 0; // and what the view shows of it
const going = { zoom: 0, near: 0, ahead: 0, push: 0, catchUp: 0 }; // how fast each of these changes, where they are springs
let brink = 0; // 1 when a drop is close
let lift = 0; // how far the camera has moved up
let dip = 0; // how far the pull of a swing presses the view down
let shake = 0;
let fear = 0; // how close the chaser is, eased
let chased = 0; // 1 while the land falls away behind, eased: the ball moves over to show it
let gusted = -9; // when it last took hold
let gale = 0; // the same for the wind
let ballX = 0, ballY = 0; // the ball on screen in the last picture
export const seen = { wide: 0, ahead: 0, right: 0, low: 0, tall: 2500, scale: 1 }; // for the browser checks: world units across, seconds shown in front of the ball, the edges of the view, and pixels per world unit
let clock = 0;
let leaning = 0; // the slope of the land here, eased: the hills lean with it
let scene = null; // the colours that follow the ball, where they do

// Colours of the current place, rebuilt only while one zone blends into the next.
let lookKey = '';
let color = [];
let sun = [0, 0, 0];
let hills = [1, 0, 0];
let stars = 0;

function setColors(course, x) {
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
}

const BITS = 60; // dust and sparks, reused so nothing is created during play
const bits = Array.from({ length: BITS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0, spark: false }));
let bitAt = 0;
function throwBit(x, y, vx, vy, spark) {
  const b = bits[bitAt];
  bitAt = (bitAt + 1) % BITS;
  b.x = x; b.y = y; b.vx = vx; b.vy = vy; b.life = spark ? 0.35 : 0.6; b.spark = spark;
}

export function resize() {
  w = flat.clientWidth;
  h = flat.clientHeight;
  canvas.width = Math.round(w * detail);
  canvas.height = Math.round(h * detail);
  sharp = Math.min(3, window.devicePixelRatio || 1);
  if (paper.width !== Math.round(w * sharp) || paper.height !== Math.round(h * sharp)) { paper.width = Math.round(w * sharp); paper.height = Math.round(h * sharp); paper.style.height = ''; }
  lookKey = '';
}

// What this phone could play in last time. better: try one step up, in case it was only busy then.
export function startDetail(was, better) {
  if (was > 0) kept = Math.max(Math.min(FULL, 1), Math.min(FULL, better ? was * 1.25 : was));
}
export const detailNow = () => kept;
// Fewer pixels when the phone cannot keep up. Returns false at the minimum.
export function lowerDetail() {
  const least = Math.min(FULL, Math.max(1, FULL * 0.6));
  if (detail <= least) return false;
  detail = kept = Math.max(least, detail * 0.8);
  resize();
  return true;
}

export function resetView(run, stage = 0) {
  resetBall(stage);
  resetBackdrop();
  resetSpace();
  resetCore();
  for (const b of bits) b.life = 0;
  shake = lift = dip = brink = fear = chased = gale = 0; gusted = -9;
  clear();
  zoom = 2400;
  falls = 1;
  beyond = 0;
  resetCharge();
  resetMood(stage);
  resetField();
  scenes.reset();
  resetMirror();
  leaning = 0;
  near = hit = kick = 0;
  cruise = run.vx;
  ahead = catchUp = punch = push = over = going.zoom = going.near = going.ahead = going.push = going.catchUp = 0; burn = stage;
  ripple = 9;
  clearStage();
}
export function link(run, much) {
  shock(run, much);
  if (run.feel.mood) knock(run.x, run.combo.force);
  if (run.feel.space) strike(run.combo.force);
}
export function broke(run, lost) {
  calm(run, lost);
  if (run.feel.mood) drain(1);
}
// a clean move in a combo, and the end of one: the background shows them
export const jolt = (size) => { shake = size; };
// The bottom of a swing on the edge: the land bursts up behind the ball.
export function razor(run, edge) {
  if (!isMirror(run.land, run.x)) crack(run, 0.4 + 0.4 * edge); // still water stays whole
  hit = edge;
  shake = 5 + 7 * edge;
  for (let i = 0; i < 14; i++) {
    throwBit(run.x - 40 * i * Math.random(), run.y - run.height + 10, run.vx * (0.15 + 0.6 * Math.random()), 300 + 1500 * Math.random(), i % 3 > 0);
  }
}
export function glint(run, edge) {
  punch = 0.4 + edge;
  kick = edge;
  pulse(run, 0.5 + 0.5 * edge);
  const n = 4 + Math.round(8 * edge);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    throwBit(run.x, run.y, run.vx * 0.5 + Math.cos(a) * 700, run.vy * 0.5 + Math.sin(a) * 700, true);
  }
}

// A skip: the land splashes up to both sides of the ball, like water off a stone.
export function skip(run, chain) {
  crack(run, 0.35);
  hit = 1;
  punch = 0.8 + 0.6 * chain;
  shake = 9;
  ripple = 0;
  rippleSize = 1;
  rippleX = run.x;
  for (let i = 0; i < 24; i++) {
    const back = i % 2 ? 1 : 0.35;
    throwBit(run.x, run.y - BALL, run.vx * (back + 0.35 * Math.random()), 500 + 2200 * Math.random(), i % 3 > 0);
  }
}
// A skip out of a throw: more earth, and the ball flares.
export function hurl(run, wound) { punch = 0.4 + 0.7 * wound; } // a harder throw lets go
export function blow(run, hard) {
  crack(run, 0.7 + 0.3 * hard);
  rippleSize = 1.8 + hard;
  shake = 9 + 6 * hard;
  punch = 1.2 + 0.6 * hard;
  for (let i = 0; i < 24 * hard; i++) throwBit(run.x, run.y - BALL, run.vx * (0.3 + 0.6 * Math.random()), 900 + 2800 * Math.random(), i % 3 > 0);
  flare();
}
// The fire reaches a new stage: it blows out behind the ball, never ahead of it.
export function ignite(run, level) {
  punch = 0.9 + 0.7 * level;
  shake = 6 + 6 * level;
  for (let i = 0; i < 26; i++) throwBit(run.x, run.y, run.vx * (0.1 + 0.6 * Math.random()), run.vy + 1800 * (Math.random() - 0.5), i % 4 > 0);
}
export function cool(run) { // smoke
  for (let i = 0; i < 14; i++) throwBit(run.x, run.y, run.vx * (0.3 + 0.5 * Math.random()), 900 * Math.random(), false);
}
// Thrown up by the rope, straight off the end of a swing.
export function launch(run, power) {
  punch = 0.3 + 0.6 * power;
  kick = 0.5 * power;
}
export const short = () => goOut(0.4);
// Through the ceiling. Called while the old floor is still on the canvas.
export function burst(run) {
  shatter(canvas, w, h, ballX, ballY, color[7] || WHITE);
  lift -= run.land.roofAt(run.x) - run.land.levelAt(run.x); // the land under the ball jumps up, the view does not
  shake = 14;
  punch = 1.3;
  for (let i = 0; i < 30; i++) throwBit(run.x, run.y, run.vx * (0.3 + 0.9 * Math.random()), 3200 * (Math.random() - 0.3), i % 3 > 0);
}
// The charge got full: the light runs out through the ground.
export function charged(run) {
  full(run);
  if (run.feel.space) fullCore();
  punch = 0.6;
}
export function snap(run) { // the rope tears, no way back
  tear(run);
  shake = 6;
}
// Through the ground, called while the old land is still on the canvas. The
// pieces fly up, because the ball falls away from them.
export function smash(run, strength) {
  show.dig(run, strength, color, scene ? scene.light : CHARGE, scene ? scene.core : WHITE);
  if (run.feel.space) leaveWorld(run, strength, { light: scene.light, core: scene.core, body: color[5], deep: color[3] });
  else breakOpen(run, strength);
  lift += run.land.levelAt(run.x) - (run.y - run.feel.lands.deep); // the next land is far below, and the view starts from where it was
  shake = 12 + 6 * strength;
  punch = run.feel.space ? -1.2 : 1 + 0.5 * strength; // in space the push comes when the old world lets go
}
// A skip on charged ground, stronger with every one in a row.
export function zap(run, strength) {
  zapField(run.x, strength);
  punch = Math.max(punch, 0.9 + 0.9 * strength);
  shake = Math.max(shake, 8 + 8 * strength);
  if (strength > 0.5) flare();
}
// A good low swing over mirror ground, stronger with every one in a row.
export function skim(run, strength) {
  skimMirror(run.x, strength);
  punch = Math.max(punch, 0.5 + 0.8 * strength);
  if (strength > 0.5) flare();
}
// Events. A clean move under the roof, into the wind, out ahead of the breaking land.
export function squeeze(run, strength) {
  scenes.lit();
  punch = Math.max(punch, 0.6 + 0.7 * strength);
  shake = Math.max(shake, 6 + 6 * strength);
}
export function gust(run) { if (run.time - gusted > 1.5) { flare(); punch = Math.max(punch, 1.7); shake = Math.max(shake, 8); strike(0.6); } gusted = run.time; } // it takes hold of you
export function gather(run, much) { flare(); punch = Math.max(punch, 0.5 + much); shake = Math.max(shake, 3 + 5 * much); }
export function spill(run) { scenes.spill(); }
function solid(run) { punch = 1.8; shake = 12; flare(); strike(1); }
export { solid as clear };
export function bump(run, lost) { // against the roof: light sprays down off it
  shake = 9;
  scenes.lit();
  for (let i = 0; i < 24; i++) throwBit(run.x, run.y + BALL, run.vx * (0.4 + 0.9 * Math.random()), -500 - 1800 * Math.random(), i % 4 > 0);
}
export function caught(run) {
  shake = 18;
  punch = 1.2;
  goOut(0.6);
  for (let i = 0; i < 30; i++) throwBit(run.x, run.y - BALL, run.vx * (0.5 + 0.7 * Math.random()), 700 + 2800 * Math.random(), i % 3 > 0);
}
// A tap on steep land: the ball digs in, and earth flies up in front of it.
export function dig(run) {
  shake = 11;
  punch = 0;
  goOut(0.6);
  for (let i = 0; i < 26; i++) throwBit(run.x + 40, run.y - BALL, run.vx * (0.7 + 0.9 * Math.random()), 1500 * Math.random(), false);
}
// A swing out of a deep fall: all of it turns into speed.
export function plunge(run, fell) {
  punch = 0.7 + 0.8 * fell;
  kick = 1;
  shake = 5 + 7 * fell;
  for (let i = 0; i < 20; i++) throwBit(run.x, run.y, run.vx * (0.1 + 0.6 * Math.random()), run.vy + 900 * (Math.random() - 0.5), i % 3 > 0);
}
export function scrape(run) {
  shake = 9;
  for (let i = 0; i < 12; i++) throwBit(run.x, run.y - BALL, run.vx * Math.random(), 900 * Math.random(), false);
}
// All pace lost: it flies off the ball.
export function tumble(run, lost) {
  shake = 14;
  punch = 0;
  goOut(0.5 + 0.5 * lost);
  if (run.feel.signs) douse();
  for (let i = 0; i < 20 + 30 * lost; i++) throwBit(run.x, run.y, run.vx * (0.4 + 1.3 * Math.random()), 2600 * Math.random() - 300, i % 4 > 0);
}

const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };

// The start, before there is a run to draw.
export function drawDive(dt, best) { picture(() => paintDive(dt, best)); }
export function draw(...all) { picture(() => paint(...all)); }
function picture(paint) {
  choose(); // the chip may have been taken away
  paint();
  canvas.flush?.();
}
function paintDive(dt, best) {
  g.setTransform(detail, 0, 0, detail, 0, 0);
  clean(dive.speaks() || pause.speaks());
  const at = dive.paintBack(g, w, h, dt), [x, y] = dive.carry(dt), k = 0.2, r = Math.min(24, w * 0.05);
  wake(dive.ball, x, y, dt, true);
  pause.dim(g, w, h);
  drawBall(g, { run: dive.ball, x, y, bx: at.x, by: at.y, r, dt, playing: true, sx: (wx) => (wx - x) * k + at.x, sy: (wy) => at.y - (wy - y) * k, flash: 0 });
  dive.paintFront(g, ink, w, h, best);
  pause.draw(ink, { w, h, light: '#fff', line: [[at.x, at.y], [at.x + 0.1 * h, at.y + 0.24 * h]] });
  show.drawEnd(g, ink, canvas, w, h, dt);
}
export function resetDive() { resetBall(); }

function paint(run, x, y, dt, state, best) {
  clean(show.speaks() || pause.speaks(), pause.speaks() ? h : show.reach(h));
  if (show.ended()) { // the picture stands still behind the end
    g.setTransform(detail, 0, 0, detail, 0, 0);
    show.drawEnd(g, ink, canvas, w, h, dt);
    return;
  }
  const f = run.feel;
  const worn = f.space ? null : picked;
  if (worn !== look) wear(worn);
  const course = run.land;
  clock += dt;
  const ease = (rate) => 1 - Math.exp(-dt * rate);
  // Moves to its goal as a spring that never swings past it. Unlike ease() it also
  // takes a moment to get going, so a goal that changes at once is a push, not a jump.
  const spring = (what, at, goal, rate) => {
    const off = at - goal, speed = going[what] + rate * off, stays = Math.exp(-dt * rate);
    going[what] = (going[what] - rate * speed * dt) * stays;
    return goal + (off + speed * dt) * stays;
  };
  // The view breathes with every swing. In flight it opens, so you see where
  // you come down. On the rope it dives in at the land, and the ground tears past.
  const tall = Math.min(1, Math.max(0, run.height - 500) / 2200);
  const event = f.events ? course.event : null;
  gale += ((event?.kind === 'wind' && event.on && !event.over ? 1 : 0) - gale) * ease(2); // the wind is faster than anything: you look further ahead, or its bends would come too soon
  const wide = Math.min(f.viewMost * (1 + 0.12 * gale), Math.max(f.viewLow + (f.viewHigh - f.viewLow) * tall, (run.dash * f.ahead * (1 - 0.15 * over)) / (0.96 - f.ballAt)));
  // A drop ahead: the view opens and looks down before the ball gets there.
  const drop = f.looksDown ? course.falls.find((c) => x < c.to) : course.falls.at(-1);
  const soon = drop && x < drop.to && drop.from - x < run.dash * 1.3 ? 1 : 0;
  brink += (soon - brink) * ease(3);
  const wider = 1 + 0.18 * brink + (course.drops ? 0.5 * Math.min(1, Math.max(0, run.height - 2700) / 3300) : 0);
  // On a long steep slope the land runs out at the bottom of the screen, so the ball moves up.
  const down = f.looksDown ? (course.levelAt(x) - course.levelAt(x + 0.6 * run.dash)) / (0.6 * run.dash) : 0;
  slant += (Math.min(1, Math.max(0, (down - 0.25) / 0.65)) - slant) * ease(4);
  const size = wide * wider;
  zoom = f.springs ? spring('zoom', zoom, size, size > zoom ? f.springs.wide : f.springs.back) : zoom + (size - zoom) * ease(size > zoom ? 9 : 2.5);
  falls += ((run.coming ? 1 : 0) - falls) * ease(run.coming ? 20 : 3);
  const angle = run.hooked ? run.angle : 0.5;
  const goal = run.hooked && !run.diving && run.height < 1100 ? Math.max(0, 1 - Math.abs(angle) * 1.1) : 0;
  near = f.springs ? spring('near', near, goal, goal > near ? f.springs.in : f.springs.out) : near + (goal - near) * ease(goal > near ? 11 : 7);
  ripple += dt;
  over += (run.over - over) * ease(run.over > over ? 6 : 3);
  burn += (run.stage - burn) * ease(run.stage > burn ? 14 : 5);
  hit *= Math.exp(-dt * 5);
  kick *= Math.exp(-dt * 4);
  punch *= Math.exp(-dt * 3.5);
  if (f.space && run.breaking && run.aim) punch += (-1.3 - punch) * ease(5); // drawn in with it
  push = f.springs ? spring('push', push, punch, f.springs.hit) : punch;
  const level = course.levelAt(x);
  const up = (y - level - 500) * 0.25 + Math.max(0, y - level - 1700) * 0.5;
  const least = Math.max(0, y - level - 0.6 * seen.tall); // only as high as it takes to keep the ball in the picture, so the land shows early
  lift += (up + (Math.min(up, least) - up) * falls - lift) * ease(5 + 15 * falls);
  const pull = run.hooked && !run.diving ? Math.min(4, (run.speed * run.speed) / (run.rope * f.gravity)) * Math.min(1, run.swing.since / run.swing.load) : 0;
  dip += (pull * 45 + hit * 60 - dip) * ease(10);
  shake *= Math.exp(-dt * 12);

  if (event?.kind === 'wind') shake = Math.max(shake, scenes.riding() * (0.7 + 1.1 * (event.flow || 0))); // it never quite holds still in there

  // The camera is slow to follow a change of speed, so a surge carries the
  // ball across the screen before the view catches up.
  cruise += (run.dash - cruise) * ease(1.1);
  const surge = Math.max(-0.05, Math.min(0.2, (run.dash - cruise) / 7000));
  ahead = f.springs ? spring('ahead', ahead, surge, f.springs.ahead) : ahead + (surge - ahead) * ease(9);

  beyond = Math.max(0, Math.min(1, beyond + (run.stage > 3 ? dt : -dt) / 0.6));
  const open = beyond * beyond * (3 - 2 * beyond); // exactly 0 in every other stage
  const breaks = f.events ? scenes.edgeOf(run) : -Infinity; // where the land has broken off
  chased += ((event?.kind === 'collapse' && event.on && !event.over ? 1 : 0) - chased) * ease(2);
  const seat = show.intro(), settle = seat * seat * (3 - 2 * seat);
  const k = (1 + 0.55 * settle) * Math.min(w / zoom, h / 2500 / (1 + (f.near?.open?.view ?? 0) * falls)) / (1 + 0.07 * open + 0.12 * chased) / ((1 - (1 - f.dive) * near) * (1 + 0.09 * push));
  fear += (run.danger - fear) * ease(4);
  if (fear > 0.6) shake = Math.max(shake, 5 * (fear - 0.6));
  // The ball moves over a little to show what is behind it.
  // A burst throws the ball forward on screen, away from the camera. Once the rope
  // lets go, the camera gets in front again, so the next touch is never a surprise.
  const lunge = f.ballAt - 0.07 * open + 0.07 * fear + 0.2 * chased - 0.03 * gale + ahead * (1 - 0.5 * near);
  const need = ((run.hooked ? 0.7 : 1) * f.leadTime * run.dash * k) / w;
  const makeUp = Math.max(0, Math.min(lunge - 0.1 - 0.07 * fear, lunge - 1 + need)) * (1 - 0.75 * chased);
  catchUp = f.springs ? spring('catchUp', catchUp, makeUp, f.springs.front) : catchUp + (makeUp - catchUp) * ease(10);
  const left = x - (w / k) * ((lunge - catchUp) * (1 - settle) + 0.5 * settle);
  const right = left + w / k;
  seen.wide = w / k;
  seen.tall = h / k;
  seen.ahead = (right - x) / Math.max(300, run.dash);
  seen.right = right;
  seen.scale = k;
  const calm = h * 0.47 + (y) * k; // while it waits, the ball hangs in the middle
  const base = calm * settle + (1 - settle) * (h * (0.74 - Math.max(0.14 * brink, 0.3 * slant)) + (level + lift + dip) * k + (shake > 0.3 ? Math.sin(clock * 90) * shake : 0));
  seen.low = (base - h) / k;
  const sx = (wx) => (wx - left) * k;
  const sy = (wy) => base - wy * k;

  g.setTransform(detail, 0, 0, detail, 0, 0);
  wake(run, x, y, dt, state === 'play');
  scene = f.mood ? mood(run, dt) : null;
  const drag = f.space ? show.dragged() : 0, less = scene && !look ? Math.max(show.greyness(), 0.48 * drag) : 0, tone = (c) => pale(c, less); // the colour goes out of all but the ball
  const light = scene && tone(scene.light), core = scene && tone(scene.core);
  if (scene) tint(light, core); else tint();
  const dim = (on) => drawDim(on, w, h, sx(x), sy(y));
  const blur = show.blurred();
  if (f.events) scenes.cover({ run, w, k, left, sy });
  if (look) {
    paintBack(g, look, { run, x, y, dt, playing: state === 'play', w, h, k, left, right, lift: lift * k, sx, sy }, color);
    if (!look.dims) dim(g);
    show.soften(g, w, h, blur, canvas);
  } else {
    setColors(course, x + 500);
    if (scene) {
      color = less ? scene.color.map(tone) : scene.color;
      lookKey = '';
      hills = HILLS.dunes; // round, like the land you ride
      stars = scene.night;
      leaning += (Math.max(-0.3, Math.min(0.3, (course.levelAt(x + 1800) - course.levelAt(x - 300)) / 2100)) - leaning) * ease(1.5);
    }
    const back = { w, h, foot: (breaks > left ? h : lowest(course, left, right, sy)) + (f.space ? sunk() : 0), bx: sx(x), left, lift: lift * k, dt, combo: run.combo, color, sun: settle ? sun.map((v, i) => v + ([0.24, 0.2, 0.1][i] - v) * settle) : sun, hills, stars, dim, mood: Boolean(scene), tilt: leaning, swell: scene ? 0.15 * Math.min(1.6, run.pace) : 0, land: scene ? course.name : undefined, space: f.space ? { by: sy(y), star: scene.star, k, dash: run.dash, vy: run.vy, glow: scene.light, depth: run.depth ?? 1, grey: less } : null };
    if (blur < 1) drawBackdrop(g, back);
    show.soften(g, w, h, blur, null, (small) => drawBackdrop(small, blur < 1 ? { ...back, dt: 0 } : back), back.foot);
  }

  if (state === 'play') show.pace(dt);
  // High line, following the land.
  if (!course.ceiling && seat < 1 && (!event || event.kind === 'collapse')) { // the roof and the wind have an edge of their own up there
    g.strokeStyle = WHITE;
    g.globalAlpha = 0.55;
    g.lineWidth = 1.5;
    g.setLineDash([9, 11]);
    g.lineDashOffset = (left * k) % 20;
    line(0, sy(course.levelAt(left) + f.highLine), w, sy(course.levelAt(right) + f.highLine));
    g.setLineDash([]);
    g.globalAlpha = 1;
  }

  if (f.space) { drawRush(g, { run, w, h, left, k, by: sy(y), star: scene.star, light: scene.light, dt, combo: run.combo ? run.combo.level + run.combo.fill : 0, ride: event?.kind === 'wind' ? scenes.riding() * (0.5 + 0.5 * event.flow) : 0 }); }
  else if (f.posts) drawPosts(run, left, right, k, sx, sy);
  if (look) paintLand(g, look);
  else if (f.space) drawGround(g, { course, cut: breaks, dash: run.dash, left, right, k, w, h, bx: sx(x), sx, sy, color, light: scene.light, star: scene.star, dt });
  else drawLand(course, run.speed, left, right, k, sx, sy);
  if (f.charged) drawField(g, { run, x, y, k, left, right, dt, sx, sy, light: scene ? light : color[7], core: scene ? core : WHITE });
  if (f.posts && !f.space) drawMarks(run, left, right, k, sx, sy);
  if (course.mirrors?.length) drawMirror(g, { run, x, y, bx: sx(x), r: Math.max(7, BALL * 1.3 * k), k, left, right, dt, sx, sy, sun: look ? null : [w * sun[0], Math.min(w, h) * sun[2]], sky: color[3], light: scene ? light : color[7], core: scene ? core : WHITE });
  if (f.space) drawCore(g, { run, x, y, w, h, k, dt, sx, sy, light, core, drag });
  else drawCharge(g, { run, x, y, w, h, k, left, right, dt, sx, sy, color });
  if (event) scenes.draw(g, { run, x, y, w, h, k, left, right, dt, sx, sy, color, light, core, star: scene.star });
  drawGlow(g, { w, k, left, dt, sharp: Boolean(scene), tone, sx, sy, ground: (wx) => course.ground(wx) });
  if (course.ceiling) drawCeiling(run, course, left, right, k, sx, sy);
  // Where the ball comes down next. In Core that also picks the sign: grass
  // for a tap, the line of a swing where only a swing works.
  const coming = !(run.held || run.skid > 0 || run.vy > 300);
  const spot = state === 'play' && coming ? run.landing(f.steep ? 1.1 : 0.7) : null;
  if (state === 'play') drawSkip(run, f.spot ? null : spot, course, k, sx, sy, tone);
  if (!f.space) drawWind(run, k, left);

  const bx = sx(x);
  const by = sy(y);
  if (!f.space) show.drawCrust(g, { run, x, y, w, h, k, left, right, dt, sx, sy, tone });
  if (!scene || look) show.drain(g, w, h);
  if (less) color = scene.color; // what follows keeps its colour
  if (!pause.speaks()) show.drawFocus(ink, { w, h, run, light: scene ? scene.light : color[7] });
  if (look) paintTrail(g, look);
  if (!f.space) drawFall(g, { run, w, h, k, left, dt, sx, sy });
  drawBits(run, dt, state, k, sx, sy);

  ballX = bx;
  ballY = by;
  drawShatter(g, dt);
  if (fear > 0.01 && f.chase) drawChaser(run, bx);
  pause.dim(g, w, h);
  drawRope(run, bx, by, state, k, sx, sy, pull, f.steep > 0 && !spot?.steep);
  drawTear(g, dt, sx, sy);
  drawHit(bx, by, base - (level + course.hillAt(x)) * k, f.spot);

  if (dive.paintThrough(g, w, h, dt, bx, by, Math.max(7, BALL * 1.3 * k))) { punch = 1.6; shake = 10; }
  drawBall(g, { run, x, y, bx, by, r: Math.max(7, BALL * 1.3 * k), dt, playing: state === 'play', sx, sy, flash: kick });
  if (event?.kind === 'wind') scenes.coil(g, { run, bx, by, r: Math.max(7, BALL * 1.3 * k), dt, light, core });
  if (f.space) {
    const fast = Math.hypot(run.dash, run.vy) || 1;
    if (drawVoid(g, { w, h, bx, by, dx: run.dash / fast, dy: -run.vy / fast, r: Math.max(7, BALL * 1.3 * k), dt, light, core })) { punch = 2.6; shake = 16; strike(1); }
    if (drag) punch = -1.2 * drag; // the view is drawn in with it
  }
  if (f.spot && state !== 'dead' && state !== 'ready') drawShadow(run, x, y, dt, sx, sy); // over everything: it says when to tap

  pause.draw(ink, { w, h, light: scene ? scene.light : color[7], at: (wx, wy) => [sx(wx), sy(wy)] });
  dive.paintOut(g, w, h, dt);
  show.drawEnd(g, ink, canvas, w, h, dt);
}

// The next floor, seen from below: a crust of land. Its edge lights up with
// your pace, and cracks run through it once you are fast enough to break it.
const CRUST = 260;
function drawCeiling(run, course, left, right, k, sx, sy) {
  const step = Math.max(GRID, 24 / k), first = Math.floor(left / step) * step;
  if (sy(course.roofAt(x0(first, course))) < -20 && sy(course.roofAt(right)) < -20) return;
  const under = (path) => { for (let wx = first; wx < right + step; wx += step) path(sx(wx), sy(course.roofAt(x0(wx, course)))); };
  g.fillStyle = color[5];
  g.beginPath();
  under((px, py) => g.lineTo(px, py));
  for (let wx = right + step; wx > first - step; wx -= step) {
    const at = x0(wx, course);
    g.lineTo(sx(wx), sy(course.roofAt(at) + CRUST + 90 * Math.sin(at / 700)));
  }
  g.fill();
  const ready = Math.min(1, run.pace / run.feel.fire[1]);
  g.strokeStyle = color[7];
  g.globalAlpha = 0.25 + 0.75 * ready;
  g.lineWidth = 1.5 + 2.5 * ready;
  g.beginPath();
  under((px, py) => g.lineTo(px, py));
  g.stroke();
  if (ready === 1) {
    g.lineWidth = 2;
    g.beginPath();
    for (let n = Math.floor(left / 420); n * 420 < right; n++) {
      const at = n * 420 + 200 * hash(n), y = course.roofAt(x0(at, course));
      g.moveTo(sx(at), sy(y));
      g.lineTo(sx(at + 90 * (hash(n + 9) - 0.5)), sy(y + CRUST * 0.45));
      g.lineTo(sx(at + 220 * (hash(n + 5) - 0.5)), sy(y + CRUST * 0.9));
    }
    g.stroke();
  }
  g.globalAlpha = 1;
}
const x0 = (x, course) => Math.max(course.from + GRID, x); // land starts here

// What follows you: a dark front of spikes that reaches in from the left. It is
// drawn closer than it is, at the ball only when it really has you.
function drawChaser(run, bx) {
  const edge = bx * (1 - Math.min(1, (run.x - run.front) / 7000)) - 6;
  const spike = 14 + 26 * fear;
  const outline = () => {
    for (let i = 0; i <= 24; i++) {
      const reach = i % 2 ? hash(i) * (0.6 + 0.4 * Math.sin(clock * (7 + 5 * hash(i + 3)) + i)) : -0.5;
      g.lineTo(Math.min(bx - 12, edge + spike * reach), (h * i) / 24);
    }
  };
  g.fillStyle = '#000';
  g.beginPath();
  g.moveTo(-20, 0);
  outline();
  g.lineTo(-20, h);
  g.fill();
  g.strokeStyle = color[7];
  g.lineWidth = 1.5 + 1.5 * fear;
  g.beginPath();
  outline();
  g.stroke();
}

// Posts behind the land and bold marks in it. They stand still in the world,
// so they pass exactly as fast as the ball goes.
function drawPosts(run, left, right, k, sx, sy) {
  const gap = 1500, smear = run.dash * 0.012;
  g.fillStyle = color[6];
  g.globalAlpha = 0.55; // behind the ball, not in its way
  for (let n = Math.floor(left / gap); n * gap < right; n++) {
    const at = (n + 0.5 * hash(n)) * gap, y = run.land.ground(at) - 30, tall = 330 + 330 * hash(n + 0.4);
    g.fillRect(sx(at), sy(y + tall), (26 + smear) * k, tall * k);
  }
  g.globalAlpha = 1;
}
function drawMarks(run, left, right, k, sx, sy) {
  const gap = 520;
  g.fillStyle = color[6];
  g.beginPath();
  for (let n = Math.floor(left / gap); n * gap < right; n++) {
    const at = (n + 0.6 * hash(n + 0.2)) * gap, long = 130 + 260 * hash(n + 0.6), deep = 70 + 60 * hash(n + 0.9);
    const a = run.land.ground(at), b = run.land.ground(at + long);
    g.moveTo(sx(at), sy(a - 6));
    g.lineTo(sx(at + long), sy(b - 6));
    g.lineTo(sx(at + long - 90), sy(b - deep));
    g.lineTo(sx(at - 60), sy(a - deep));
  }
  g.fill();
}
// The skip sign, in the land straight under the ball and the same in every look.
// Cold while the ball rises or swings. As it falls the land warms, from high up:
// dull and wide first, then hotter and tighter. White only while a tap skips.
const WARMS = 2400; // from this high above the land
let ready = 0; // 1 while a tap skips, eased so it pops
let warmth = 0; // 0 to 1, eased
function drawShadow(run, x, y, dt, sx, sy) {
  const up = Math.max(0, y - run.land.ground(x) - BALL), falls = !run.hooked && run.vy < 0;
  const now = run.skid > 0 || (falls && up < 1600 && run.landing(run.window.early));
  ready = now ? Math.min(1, ready + dt / 0.05) : 0;
  warmth += ((falls ? Math.max(0, 1 - up / WARMS) : 0) - warmth) * (1 - Math.exp(-dt * 12));
  if (!now && warmth < 0.02) return;
  const hot = run.stage ? HEAT[run.stage - 1] : '#ff8a9a', top = sy(run.land.ground(x)), pop = 1 - (1 - ready) ** 2;
  const deep = now ? 26 : 15 + 11 * warmth, soak = g.createLinearGradient(0, top - 4, 0, top + deep);
  soak.addColorStop(0, hot);
  soak.addColorStop(1, `${hot}00`);
  g.fillStyle = soak;
  g.globalAlpha = now ? 1 : Math.min(1, warmth * 5) * (0.3 + 0.55 * warmth ** 2);
  seam(run.land, x, BALL * (now ? 4 + 2.2 * pop : 6 - 3.2 * warmth), deep, sx, sy);
  g.globalAlpha = 1;
  if (!now) return;
  g.fillStyle = WHITE;
  seam(run.land, x, BALL * (3 + 1.8 * pop), 8, sx, sy);
}
// A sliver of the land from its surface down, pointed at both ends. deep: pixels in the middle.
function seam(land, x, half, deep, sx, sy) {
  const N = 14, at = (i) => x + half * (i / 7 - 1);
  g.beginPath();
  for (let i = 0; i <= N; i++) g.lineTo(sx(at(i)), sy(land.ground(at(i))));
  for (let i = N; i >= 0; i--) g.lineTo(sx(at(i)), sy(land.ground(at(i))) + deep * (1 - (i / 7 - 1) ** 2));
  g.fill();
}
// Heavy: it drops, and no rope holds it yet.
function drawDrop(run, bx, by, k) {
  const s = run.speed, dx = run.dash / s, dy = -run.vy / s;
  g.strokeStyle = WHITE;
  g.lineWidth = 2;
  g.globalAlpha = 0.75;
  g.beginPath();
  for (const side of [-1.5, -0.5, 0.5, 1.5]) {
    const off = side * BALL * 0.8 * k, long = (side % 1 ? 300 - 70 * Math.abs(side) : 0) * k, from = 95 * k;
    g.moveTo(bx - dx * from - dy * off, by - dy * from + dx * off);
    g.lineTo(bx - dx * (from + long) - dy * off, by - dy * (from + long) + dx * off);
  }
  g.stroke();
  g.globalAlpha = 1;
}
function drawRope(run, bx, by, state, k, sx, sy, pull, calm) {
  const f = run.feel;
  const { aim } = run;
  if (aim) { // a throw being wound up: the rope holds on to the land where letting go sends you, and tightens
    const tx = sx(aim.x), ty = sy(aim.y);
    g.strokeStyle = run.breaking ? (scene ? scene.light : CHARGE) : WHITE; // this one goes through the ground
    g.lineWidth = (run.breaking ? (scene ? 6 : 4) : 2) + 4 * run.wound;
    g.beginPath();
    const strain = run.breaking ? 7 * Math.sin(run.time * 130) : f.sling.elastic ? 9 * Math.max(0, run.wound - 0.35) * Math.sin(run.time * 130) : 0; // stretched far, it trembles
    g.moveTo(bx, by);
    g.quadraticCurveTo((bx + tx) / 2 + strain, (by + ty) / 2 + strain, tx, ty);
    g.stroke();
    if (run.breaking && scene) { // white-hot inside
      g.strokeStyle = scene.core;
      g.lineWidth *= 0.45;
      g.stroke();
    }
    g.fillStyle = color[7];
    dot(tx, ty, 5);
    return;
  }
  if (f.signs && run.diving) return drawDrop(run, bx, by, k);
  if (run.hooked || (run.armed && !f.signs)) {
    // The rope lights up while letting go would cut the upward arc.
    const land = Math.atan(run.land.slopeAt(run.x + run.dash * 0.15));
    const cut = run.lowest >= 0 && ((run.angle - land) * 180) / Math.PI < f.cutWindow;
    g.strokeStyle = cut ? color[7] : WHITE;
    g.lineWidth = 2 + pull * 0.7 + (cut ? 2 : 0);
    // It bows while it loads, then snaps straight.
    const slack = run.diving ? 1 : 1 - Math.min(1, run.swing.since / run.swing.load);
    const tx = sx(run.cx);
    const ty = sy(run.cy);
    g.beginPath();
    g.moveTo(bx, by);
    const at = f.events ? scenes.grip(run, bx, by, tx, ty, sx, sy) : 1; // under a roof the rope holds on to that
    g.quadraticCurveTo(bx + (tx - bx) * at / 2 + slack * 40, by + (ty - by) * at / 2 + slack * 50, bx + (tx - bx) * at, by + (ty - by) * at);
    g.stroke();
    g.fillStyle = color[7];
    dot(bx + (tx - bx) * at, by + (ty - by) * at, 5);
  } else if (state === 'play' && run.vy < 0 && !calm) {
    // The swing a hold would give right now. Thin dots: safe. Solid, and
    // thicker the closer to too late: on the edge.
    const { late } = run;
    if (late > 1) return; // no hold saves this
    g.beginPath();
    g.moveTo(bx, by);
    run.plan((wx, wy) => g.lineTo(sx(wx), sy(wy)));
    g.strokeStyle = late > 0 ? color[7] : WHITE;
    g.globalAlpha = late > 0 ? 0.9 : 0.45;
    g.lineWidth = 2 + 4 * late;
    if (!late) g.setLineDash([5, 7]);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
  }
}

// A swing on the edge: the land flashes where you passed it, and the release
// leaves a flat streak. Both thin, so they never cover the way ahead.
function drawHit(bx, by, ground, signs) {
  if (hit > 0.05) {
    g.fillStyle = color[7];
    g.globalAlpha = Math.min(1, hit * 1.2);
    const long = w * 0.5 * hit;
    g.beginPath();
    g.moveTo(bx - long, ground);
    g.lineTo(bx + (signs ? -w * 0.05 : long * 0.3), ground - 2);
    g.lineTo(bx - long, ground + 5 * hit);
    g.fill();
  }
  if (kick > 0.05) {
    g.fillStyle = WHITE;
    g.globalAlpha = 0.8 * kick;
    g.beginPath();
    g.moveTo(0, by - 1.5);
    g.lineTo(bx, by - 4 * kick);
    g.lineTo(bx, by + 4 * kick);
    g.fill();
  }
  g.globalAlpha = 1;
}

// The surface of the land between two places, as a line.
function surface(course, from, to, k, sx, sy, rise = 0) {
  const step = Math.max(GRID / 2, 7 / k);
  g.beginPath();
  for (let wx = from; ; wx += step) {
    const at = Math.min(to, wx);
    g.lineTo(sx(at), sy(course.ground(at)) - rise);
    if (at === to) break;
  }
  g.stroke();
}
// Where the ball will touch, a tuft of lit grass stands on the land, as wide as
// the stretch in which a hold makes a skip. It shoots up and
// turns white while a hold works.
// From the last skip, a wave runs along the land to both sides.
function drawSkip(run, spot, course, k, sx, sy, tone) {
  if (ripple < 0.5) {
    const t = ripple / 0.5, big = run.feel.signs ? rippleSize : 1;
    g.strokeStyle = big > 1 ? tone(HEAT[Math.max(0, run.stage - 1)]) : WHITE; // a throw that paid runs further, in the colour of the fire
    g.lineWidth = (big > 1 ? 6 : 5) * (1 - t);
    // Only behind the ball where the shadow shows the next skip: ahead it would look like that.
    for (const side of run.feel.spot ? [-1] : [-1, 1]) {
      const at = rippleX + side * 1400 * big * t;
      surface(course, at - 260 * big, at + 260 * big, k, sx, sy, 60 * (1 - t) * k);
    }
  }
  if (!spot || spot.steep) return;
  const now = run.x >= spot.from, blades = 9, tall = now ? 360 : 210;
  g.fillStyle = now ? WHITE : color[7];
  g.beginPath();
  for (let i = 0; i < blades; i++) {
    const t = i / (blades - 1), at = spot.from + (spot.to - spot.from) * t;
    const px = sx(at), py = sy(course.ground(at)) + 3, half = Math.max(1.6, 13 * k);
    const up = tall * (0.45 + 0.55 * Math.sin(Math.PI * t)) * (i % 2 ? 0.75 : 1) * k;
    g.moveTo(px - half, py);
    g.lineTo(px + (t - 0.5) * 70 * k, py - up);
    g.lineTo(px + half, py);
  }
  g.fill();
}

// Where the surface of the land is lowest on the screen: everything below is covered by it.
function lowest(course, left, right, sy) {
  if (left < course.from) return h; // no land there yet
  course.build(right + GRID * 2);
  let low = Infinity;
  for (let i = Math.floor((left - course.from) / GRID); i <= Math.ceil((right - course.from) / GRID); i++) low = Math.min(low, course.height(i));
  return Math.min(h, sy(low) + 2);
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
    if (scene) g.globalAlpha = 1 - 0.3 * n; // darker the deeper
    g.beginPath();
    for (let i = a; i <= b; i++) {
      const py = sy(course.level[i] + course.hills[i] * (1 - n * 0.12) - 70 - n * 190) + sag(px(i), h);
      if (i === a) g.moveTo(px(i), py); else g.lineTo(px(i), py);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
  // Flecks in the land, drawn out by speed.
  g.fillStyle = color[6];
  const smear = 20 + speed * 0.022;
  for (let i = a; i < b; i++) {
    const r = hash(i + 0.5);
    if (r > 0.7) continue;
    const py = sy(course.height(i) - 40 - r * 700) + sag(px(i), h);
    g.fillRect(px(i), py, smear * k, 2.2);
  }
  // Grass on the surface. Close to the ball it shows the speed; it lies down
  // in the wind of a fast ball. Each one by itself: a phone paints many small shapes faster than a wide one full of holes.
  g.fillStyle = color[5];
  const lean = 20 + speed * 0.02;
  for (let i = a; i < b; i++) {
    const r = hash(i);
    if (r > 0.55 || isMirror(course, course.from + i * GRID) || (course.shapes && course.bareAt(course.from + i * GRID))) continue;
    const tall = (50 + r * 210) * k;
    const x0 = px(i) + r * 40 * k;
    const y0 = sy(course.height(i)) + 2;
    g.beginPath();
    g.moveTo(x0 - 9 * k, y0);
    g.lineTo(x0 - (lean + r * 60) * k, y0 - tall);
    g.lineTo(x0 + 9 * k, y0);
    g.fill();
  }
}

function drawWind(run, k, left) {
  const strength = Math.min(1, Math.max(0, (run.speed - 1700) / 3000));
  if (!strength) return;
  const dx = run.vx / run.speed;
  const dy = -run.vy / run.speed;
  g.strokeStyle = WHITE;
  g.lineWidth = 1.2;
  g.globalAlpha = 0.32 * strength;
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    const span = w + 260;
    const px = ((((hash(i + 9) * span - left * k * (1.25 + 0.3 * hash(i))) % span) + span) % span) - 60;
    const py = h * (0.1 + 0.6 * hash(i + 77));
    const len = (40 + 190 * hash(i + 5)) * strength;
    g.moveTo(px, py);
    g.lineTo(px + dx * len, py + dy * len);
  }
  g.stroke();
  g.globalAlpha = 1;
}

const heatColor = () => (burn > 0.5 ? HEAT[Math.min(HEAT.length, Math.round(burn)) - 1] : color[7]);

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
    if (run.feel.space) { drawPuff(g, sx(b.x), sy(b.y), k, b.life, scene.light, b.vx - run.vx, -b.vy); continue; }
    g.globalAlpha = Math.max(0, Math.min(1, b.life * 3));
    g.fillStyle = b.spark ? heatColor() : color[4];
    const s = (b.spark ? 16 : 22) * k;
    g.fillRect(sx(b.x) - s / 2, sy(b.y) - s / 2, s, s);
  }
  g.globalAlpha = 1;
}
