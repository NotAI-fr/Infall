// The start. The ball hangs from its rope high above everything. Your hold lets
// it fall, through thin air, clouds and a last thick bank, and from there on it is
// the real game: a throw from far up, which a tap at the landing turns into a
// huge first skip. In space (space.js) there are planets in place of the clouds. All in black and white: only the ball has a colour.
import { write } from './type.js';
import { HEAT } from './heat.js';
import { fallBack, ready, titleFor } from './space.js';
import { fallOutOf } from './core.js';
import { wear } from './ball.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const hash = (n) => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); };
const mix = (a, b, t) => a + (b - a) * t;

export const title = { deepest: 1, view: null }; // the deepest world reached, which chooses the sky it hangs in (or a view of TITLES in space.js)
let s = 0, age = 0, clock = 0, pace = 0, power = 0, far = 0, snapped = 9, falling = false, quick = false, out = 9;
export const ball = { feel: null, stage: 1, pace: 0.6, dash: 0, vx: 0, vy: 0, speed: 0, height: 1e5, bare: false, land: { ground: () => -1e6 } };
let x = 0, y = 0;
export function hang(feel, stage) {
  if (feel.space) ready();
  Object.assign(ball, { feel, stage: Math.max(1, feel.space ? Math.min(3, stage) : stage), pace: 0.6, dash: 0, vx: 0, vy: 0, speed: 0 }); s = age = power = far = pace = 0; falling = quick = false; snapped = 9; out = 9; x = y = 0; }
export function drop(again) { falling = true; quick = again; age = 0; power = 0; snapped = 0; if (again) { s = 0.42; far = 9000; pace = 0.6; } ball.stage = ball.feel?.space ? 1 : 0; ball.pace = 0; }
// Returns how hard it was driven, 0 to 1, once it is through; before that null.
export function step(dt, held) {
  age += dt;
  pace = Math.min(1, pace + dt / (quick ? 0.3 : 0.9));
  s += (dt / (quick ? 1.75 : 3.1)) * (0.25 + 0.75 * smooth(pace)) * (held ? 1.35 : 1);
  if (held) power = Math.min(1, power + dt / (quick ? 0.7 : 1.9));
  far += dt * (500 + 3600 * smooth(pace) * (0.75 + 0.5 * power));
  ball.pace = 0.3 + 0.6 * smooth(pace) * (0.4 + 0.6 * power);
  ball.stage = ball.feel?.space || power > 0.55 ? 1 : 0; // the glow it takes along into the run
  return s >= 1 ? power : null;
}
export function through() { wear(); falling = false; out = 0; }

// Clouds: flat shapes with a lit upper edge, painted once.
const sprites = [];
function cloud(n) {
  if (sprites[n]) return sprites[n];
  const c = sprites[n] = document.createElement('canvas'); c.width = 420; c.height = 170;
  const g = c.getContext('2d'), tone = [['#2a2a30', '#5d5d66'], ['#45454d', '#8f8f99'], ['#1b1b20', '#3c3c44']][n % 3];
  const lobes = Array.from({ length: 9 }, (_, i) => [40 + i * 42.5, 118 - 62 * Math.sin((Math.PI * (i + 0.7)) / 9.6) * (0.65 + 0.5 * hash(n * 9 + i)), 26 + 24 * Math.sin((Math.PI * (i + 0.7)) / 9.6)]);
  const shape = (up) => { g.beginPath(); for (const [px, py, r] of lobes) { g.moveTo(px + r, py + up); g.arc(px, py + up, r, 0, 6.2832); } g.rect(40, 92 + up, 340, 44); g.fill(); };
  g.beginPath(); g.rect(0, 0, 420, 136); g.clip();
  g.fillStyle = tone[1]; shape(0);
  const f = g.createLinearGradient(0, 40, 0, 136); f.addColorStop(0, tone[0]); f.addColorStop(1, `${tone[0]}00`);
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = tone[0]; shape(9);
  g.globalCompositeOperation = 'destination-out'; const low = g.createLinearGradient(0, 96, 0, 136); low.addColorStop(0, '#0000'); low.addColorStop(1, '#000'); g.fillStyle = low; g.fillRect(0, 90, 420, 50);
  return c;
}
const CLOUDS = Array.from({ length: 17 }, (_, i) => ({ at: 0.36 + 0.6 * (i + 0.6 * hash(i)) / 17, x: hash(i + 30), size: 0.55 + 1.5 * hash(i + 60), n: i % 6 })).sort((a, b) => a.size - b.size);
const BANK = '#5b5b64';
function edge(g, w, y, up, seed) { // the lobed edge of the thick bank. up: 1 the top, -1 the bottom
  for (let i = -1; i <= 8; i++) { const r = w * (0.09 + 0.07 * hash(i + seed)); g.moveTo((i / 7) * w + r, y); g.arc((i / 7) * w, y, r, 0, 6.2832); }
}

// The sky of a world with air: stars, its edge far below, clouds.
function airBack(g, w, h, v) {
  g.fillStyle = '#050507'; g.fillRect(0, 0, w, h);
  const lean = 0.42;
  // Stars, drawn out by the fall.
  g.strokeStyle = '#fff'; g.lineCap = 'round';
  for (const layer of [0, 1, 2]) {
    g.lineWidth = 0.9 + 0.5 * layer; g.globalAlpha = (0.35 + 0.25 * layer) * clamp(1.25 - 2.3 * s) * (0.85 + 0.15 * Math.sin(clock * (1 + layer)));
    if (g.globalAlpha < 0.02) continue;
    g.beginPath();
    for (let i = 0; i < 30 - 7 * layer; i++) {
      const d = 0.025 + 0.03 * layer, py = (((hash(i + layer * 50) * (h + 80) - far * d) % (h + 80)) + h + 80) % (h + 80) - 40, px = (((hash(i + 200 + layer * 50) * w - far * d * lean) % w) + w) % w, l = 0.1 + v * 26 * (1 + layer);
      g.moveTo(px, py); g.lineTo(px + l * lean, py + l);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
  // The world far below, with a thin line of light along it.
  const R = Math.max(w, h) * 1.5, top = mix(h * 0.86, -h * 0.35, smooth(s / 0.46)), cx = w * 0.42;
  if (top > -h * 0.34 || s > 0.4) {
    const air = g.createLinearGradient(0, top - h * 0.12, 0, top + 6); air.addColorStop(0, '#fff0'); air.addColorStop(1, '#ffffff30');
    if (s < 0.5) { g.fillStyle = air; g.beginPath(); g.arc(cx, top + R, R + h * 0.1, 0, 6.2832); g.fill(); }
    const f = g.createLinearGradient(0, top, 0, Math.max(top + 10, h)); f.addColorStop(0, '#26262c'); f.addColorStop(0.4, '#121216'); f.addColorStop(1, mixGrey(s));
    g.fillStyle = f; g.beginPath(); g.arc(cx, top + R, R, 0, 6.2832); g.fill();
    if (s < 0.5) { const l = g.createLinearGradient(0, 0, w, 0); l.addColorStop(0, '#fff2'); l.addColorStop(0.62, '#fff'); l.addColorStop(1, '#fff3'); g.strokeStyle = l; g.lineWidth = 1.6; g.stroke(); }
  }
  clouds(g, w, h, false);
  if (v > 0.1) { // the air it cuts through
    g.strokeStyle = '#fff'; g.lineWidth = 1.2; g.globalAlpha = 0.3 * v; g.beginPath();
    for (let i = 0; i < 18; i++) { const span = h + 300, py = span - ((far * (0.9 + 0.5 * hash(i + 4)) + hash(i) * span) % span) - 150, px = hash(i + 9) * w * 1.2 - 0.1 * w, l = 70 + 150 * hash(i + 14); g.moveTo(px, py); g.lineTo(px + l * lean, py + l); }
    g.stroke(); g.globalAlpha = 1;
  }
}
// What is behind the ball. Returns where the ball is.
export function paintBack(g, w, h, dt) {
  clock += dt; snapped += dt;
  const v = falling ? smooth(pace) : 0;
  const hx = w / 2, hy = h * 0.4, still = falling ? Math.max(0, 1 - snapped * 3) : 1;
  const at = { x: hx + Math.sin(clock * 0.9) * 9 * still, y: hy + Math.sin(clock * 1.3) * 5 * still + (falling ? h * 0.07 * Math.sin(Math.min(1, age / 0.9) * Math.PI) : 0) };
  const plain = !falling && ball.feel?.space ? '#ffffff' : null; // all black and white, like the icon, until it falls
  wear(plain, plain);
  if (ball.feel?.space) fallBack(g, w, h, { s, v, far, bx: at.x, by: at.y, warm: ball.pace, time: clock, view: title.view ?? titleFor(title.deepest), tint: plain ?? HEAT[Math.max(0, ball.stage - 1)] });
  else airBack(g, w, h, v);
  // Its rope, out of the dark above.
  const gone = falling ? snapped / 0.22 : 0;
  if (gone < 1) {
    const f = g.createLinearGradient(0, 0, 0, at.y); f.addColorStop(0, '#fff0'); f.addColorStop(0.5, '#fff9'); f.addColorStop(1, '#fff');
    g.strokeStyle = f; g.lineWidth = 1.8; g.beginPath(); g.moveTo(hx, -20); g.quadraticCurveTo(hx + 26 * gone, (at.y * (1 - gone)) / 2, at.x, at.y * (1 - gone)); g.stroke();
  }
  return at;
}
const mixGrey = (t) => `rgb(${[14, 14, 18].map((c) => Math.round(c + 62 * smooth((t - 0.4) / 0.55)))})`;
function clouds(g, w, h, front) {
  for (const c of CLOUDS) {
    if (c.size > 1.35 !== front) continue;
    const py = h * 0.45 + (c.at - s) * h * 8 * (0.5 + 0.55 * c.size), wide = w * 0.95 * c.size, tall = wide * 0.405;
    if (py > h + 10 || py < -tall - 10) continue;
    g.drawImage(cloud(c.n), c.x * w * 1.3 - wide * 0.5 - (s - c.at) * w * 1.6, py, wide, tall);
  }
}
export const speaks = () => !quick && !(falling && age >= 0.4); // whether there are words
// What passes in front of it, and the words.
export function paintFront(g, ink, w, h, best) {
  if (!ball.feel?.space) clouds(g, w, h, true);
  const y0 = h * 1.05 + (0.86 - s) * h * 9;
  if (!ball.feel?.space && y0 < h + w * 0.2) { g.fillStyle = BANK; g.beginPath(); edge(g, w, y0, 1, 3); g.rect(0, y0, w, h * 3); g.fill(); }
  const left = falling ? 1 - smooth(age / 0.4) : 1;
  if (left > 0 && !quick) {
    g = ink;
    const up = falling ? -far * 0.16 : 0, size = Math.min(w * 0.135, 74);
    g.globalAlpha = left;
    write(g, 'INFALL', w / 2, h * 0.63 + up, size, { weight: 300, space: 0.34 });
    write(g, 'Hold to fall', w / 2, h - 66, 19, { weight: 500 });
    g.globalAlpha = 0.65 * left;
    write(g, 'Let go, then tap as you land', w / 2, h - 40, 16);
    if (best) write(g, `Best ${best.toLocaleString('en')}`, w / 2, h * 0.63 + up + 34, 16);
    g.globalAlpha = 1;
  }
}
// The same in space, behind the ball. Returns true once, as it goes through.
export function paintThrough(g, w, h, dt, bx, by, r) {
  if (!ball.feel?.space || out > 0.45) return false;
  const first = out === 0;
  out += dt;
  fallOutOf(g, w, h, out / 0.42, bx, by, r);
  return first;
}
// Out of the bank, over the first moments of the real game.
export function paintOut(g, w, h, dt) {
  if (ball.feel?.space || out > 0.45) return;
  out += dt;
  const y0 = h * 1.12 - (out / 0.42) * h * 1.35;
  g.fillStyle = BANK; g.beginPath(); edge(g, w, y0, -1, 8); if (y0 > 0) g.rect(0, -5, w, y0 + 5); g.fill();
}
// Moves the ball through its own world, for its trail.
export function carry(dt) {
  const v = falling ? smooth(pace) : 0;
  Object.assign(ball, { dash: 3000 * v, vx: 3000 * v, vy: -7000 * v, speed: 7600 * v });
  x += ball.dash * dt; y += ball.vy * dt;
  return [x, y];
}

// Puts a run where the clouds end: thrown from far up, already fast. power: 0 to 1.
export function enter(run, power, held) {
  const at = 2400, f = run.feel;
  run.x = 0; run.opening = false;
  run.y = Math.max(run.land.ground(0), run.land.ground(at)) + (f.near?.open?.from ?? 3300);
  run.pace = 0.5 + 0.35 * power; run.stage = 1; run.bare = false;
  run.vx = 2800; run.vy = -(2300 + 700 * power);
  run.first = run.threw = run.slung = true; run.peak = run.y;
  run.coming = Boolean(f.near?.open); // so there is time to see the land and time the first skip
  run.held = run.hooked = false;
  if (held) run.press(); // still holding: the throw goes on
  return f;
}
// A miss at that first landing costs the start its reward, but not its speed.
export function mend(run) {
  run.pace = Math.max(run.pace, 0.5); run.bare = false;
  const k = Math.max(1, 4300 / run.speed); run.vx *= k; run.vy *= k;
}
