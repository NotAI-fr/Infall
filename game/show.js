// Everything around a run: the start, the moments that get a focus, the way
// through the ground, and the end. Drawing only, except that a focus asks for
// a short slowdown.
import { write, widthOf, glow } from './type.js';
import { HEAT, CORE } from './heat.js';
import { about, overEnd } from './space.js';
import { SHAPES } from './draw-items.js';
import { drag, letGo, DRAG, OPENS_AT } from './depth.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const outward = (t) => 1 - (1 - clamp(t)) ** 3;
const hash = (n) => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); };
const PAPER = '#fff', DARK = '#050507';

// ---- the start: dive.js draws it. From there the view closes in on the play.
let seat = 0, grey = 0, first = false;
export const intro = () => seat; // 1 while the view sits around the ball, 0 in play
export function wait() { torn = 0; seat = 0; grey = 0; focus = null; queue.length = 0; crust = null; over = null; }
export function land(plain = true) { torn = 0; seat = 1; grey = plain ? 1 : 0; first = true; focus = null; queue.length = 0; crust = null; over = null; } // out of the clouds
export function touched() { const was = first; first = false; return was; } // whether this was the first landing: the colour comes with it
export const diving = () => first;
export function pace(dt) { if (seat) seat = Math.max(0, seat - dt / 0.6); if (!first && grey) grey = Math.max(0, grey - dt / 0.3); }
export const greyness = () => Math.max(grey, strength() * (focus?.slow ? 0.95 : 0)); // how much colour is gone, 0 to 1
// Takes the colour out of all that is drawn so far. Heavy: only for the looks, whose colours are not known here.
export function drain(g, w, h) {
  const much = greyness();
  if (much < 0.02) return;
  g.globalCompositeOperation = 'saturation'; g.globalAlpha = much; g.fillStyle = '#808080';
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
}

// ---- a focus: time nearly stops, all but the ball loses its colour, and one thing
// is said. The first time it waits for your tap. After that it is short and
// passes by itself. It only begins on the way up, far from a landing.
let focus = null, rest = 0; // rest: seconds until there can be another
let known = new Set(), keep = () => {};
export function remember(list, save) { known = new Set(list); keep = save; }
const queue = [], said = new Set();
export function fresh() { said.clear(); }
export function say(what) { // { id, once, over, title, line, icon, now }
  if (what.once && said.has(what.id)) return;
  said.add(what.id);
  const waits = !what.plain && !known.has(what.id); // plain: only the words, time runs on
  if (waits) { known.add(what.id); keep([...known]); }
  queue.push({ now: false, age: 0, ...what, waits, line: waits || what.plain ? what.line : '', hold: waits ? Infinity : what.plain ? 1.5 : 0.75, slow: what.plain ? 0 : waits ? 0.985 : what.now ? 0.5 : 0.35 });
}
const IN = 0.16, READ = 0.7; // seconds before a tap can close it
let back = 0.55; // seconds in which time comes back
// What a touch is to the focus. 'early': too soon to have read it. 'close': it
// closes it. 'back': time is still slow, so the ball gets it later. '': nothing.
let torn = 0; // in space: seconds since the rope tore on the way through
export const dragged = () => Math.min(1, torn / DRAG); // how far the world is stretched
const through = () => torn > 0 || Boolean(crust?.space && crust.age < OPENS_AT);
export function touch() {
  if (through()) return 'back'; // in there the ball cannot answer yet
  if (!focus) return '';
  if (!focus.waits || focus.closed) return strength() > 0.05 ? 'back' : '';
  if (focus.t <= READ) return 'early';
  focus.closed = true; focus.hold = focus.t;
  return 'close';
}
export const speed = () => (through() ? 0 : focus ? 1 - focus.slow * strength() : 1);
export const since = () => (focus ? 0 : 2.5 - rest); // seconds since the last focus
const strength = () => (focus ? smooth(focus.t / IN) * smooth((focus.hold + back - focus.t) / back) : 0);
// How fast time runs, 0 to 1. real: seconds since the last picture. down: a thumb is on the screen.
export function pass(real, run, down) {
  let k = 1;
  const pulled = run.feel.space && run.torn && run.breaking && !run.dead;
  torn = pulled ? torn + real : 0;
  if (pulled) k = drag(torn, run.height / Math.max(1, -run.vy));
  else if (crust && run.feel.space) { // core.js draws the way through
    crust.age += real;
    k = letGo(crust.age);
    if (crust.age > 0.4) crust = null;
  } else if (crust?.hold > 0) { crust.hold -= real; k = 0.08; }
  if (focus) {
    focus.t += real;
    if (!focus.waits && focus.t > 0.15 && focus.t < focus.hold && run.vy < 0 && run.height < 200 - run.vy * 0.5) focus.hold = focus.t; // never into a landing
    if (focus.t > focus.hold + back) { focus = null; rest = 2.5; }
  }
  rest -= real;
  if (!focus && queue.length) {
    const next = queue[0], rising = rest <= 0 && run.vy > 250 && run.height > 200; // else, through the ground, only while the landing is far off
    next.age += real;
    if (next.plain ? !crust || crust.age > 0.3 : !down && !run.held && (rising || (next.now && (!crust || crust.out > 0.12) && run.vy < 0 && run.height > -run.vy * 0.7))) { focus = queue.shift(); focus.t = 0; } else if (next.age > 8) queue.shift();
  }
  return k * (focus ? 1 - focus.slow * strength() : 1);
}
// What is behind the land goes out of focus: shrunk, and drawn back large.
const small = document.createElement('canvas'), tiny = document.createElement('canvas');
small.alone = true;
const pen = small.getContext('2d', { alpha: false }), pen2 = tiny.getContext('2d', { alpha: false });
function fit(canvas) {
  const W = Math.ceil(canvas.width / 6), H = Math.ceil(canvas.height / 6);
  if (small.width !== W || small.height !== H) { small.width = W; small.height = H; tiny.width = Math.ceil(W / 1.8); tiny.height = Math.ceil(H / 1.8); }
  pen.imageSmoothingQuality = pen2.imageSmoothingQuality = 'medium';
}
function smear() {
  pen2.drawImage(small, 0, 0, tiny.width, tiny.height);
  pen.drawImage(tiny, 0, 0, small.width, small.height);
  small.fresh = true;
}
function shrink(canvas) {
  fit(canvas);
  canvas.flush?.();
  pen.drawImage(canvas, 0, 0, small.width, small.height);
  smear();
}
export const blurred = () => { const much = strength() * (focus?.slow ? 1 : 0); return much < 0.02 ? 0 : much; };
// What is behind the land goes soft. paint draws it, straight at the small size: to
// copy the big picture in the middle of drawing it costs more than all of the rest.
// foot: below this it is hidden by the land.
export function soften(g, w, h, much, canvas, paint, foot = h) {
  if (!much) return;
  if (paint) {
    fit(g.canvas);
    pen.setTransform(small.width / w, 0, 0, small.height / h, 0, 0);
    paint(pen);
    pen.setTransform(1, 0, 0, 1, 0, 0);
    smear();
  } else shrink(canvas);
  // Darkened at the small size, so the screen is covered once and not twice. The
  // two shares give exactly what a layer of dark over the soft picture would.
  const cover = 1 - (1 - much) * (1 - 0.5 * much), rows = Math.min(small.height, Math.ceil((foot / h) * small.height) + 1);
  pen.globalAlpha = (0.5 * much) / cover;
  pen.fillStyle = DARK;
  pen.fillRect(0, 0, small.width, small.height);
  pen.globalAlpha = 1;
  g.globalAlpha = cover;
  g.imageSmoothingQuality = 'low'; // enlarging looks the same in every quality
  if (rows > 0) g.drawImage(small, 0, 0, small.width, rows, 0, 0, w, (rows / small.height) * h);
  g.globalAlpha = 1;
}
export function drawFocus(g, { w, h, run, light }) {
  const much = strength();
  if (much < 0.02) return;
  const { title, line, icon, over: above, t } = focus, y = h * 0.3, come = outward(t / 0.35), size = Math.min(44, (w - 56) / widthOf(title, 1, { weight: 300, space: 0.03 })), tall = Math.min(h * 0.09, 74);
  g.globalAlpha = much;
  g.save();
  g.translate(w / 2, y - size - 22);
  g.strokeStyle = PAPER; g.fillStyle = PAPER; g.lineWidth = 2; g.lineJoin = g.lineCap = 'round';
  ICONS[icon]?.(g, tall, come, { run, light });
  g.restore();
  g.lineCap = 'butt';
  write(g, title, w / 2, y + 10 * (1 - come), size, { weight: 300, space: 0.03 });
  if (above) write(g, above, w / 2, y - size - tall - 44, 15, { space: 0.12 });
  if (line) { g.globalAlpha = 0.8 * much; write(g, line, w / 2, y + 32, 17); }
  if (focus.waits) { g.globalAlpha = 0.6 * much * smooth((t - READ) / 0.3); write(g, 'Tap to continue', w / 2, y + 68, 15); }
  g.globalAlpha = 1;
}
// Drawn around 0, 0 as the middle of their foot. s: how tall. come: 0 to 1.
const ICONS = {
  through(g, s, come, { light }) { // the ground, open, and the way down
    const o = s * 0.3 * come;
    g.beginPath();
    for (const d of [-1, 1]) { g.moveTo(d * s, -s * 0.4); g.lineTo(d * (o + s * 0.12), -s * 0.4); g.lineTo(d * o * 0.6, -s * 0.18); g.lineTo(d * (o + s * 0.05), 0); }
    g.stroke();
    g.beginPath(); g.moveTo(0, -s * 1.05); g.lineTo(0, -s * 0.25 + s * 0.25 * come); glow(g, light, 3);
  },
  land(g, s, come, { run, light }) { // the very land that comes, drawn from it
    const from = run.x + 2500, long = 15000, n = 46, p = [];
    for (let i = 0; i <= n; i++) p.push(run.land.ground(from + (long * i) / n));
    const a = p[0], b = p[n], flat = p.map((v, i) => v - a - (((b - a) * i) / n) * 0.75), top = Math.max(...flat), low = Math.min(...flat);
    const wide = s * 2.9, up = Math.min(s / Math.max(1, top - low), (wide / long) * 3);
    g.beginPath();
    for (let i = 0; i <= n * come; i++) g.lineTo((i / n - 0.5) * wide, -(flat[i] - low) * up);
    glow(g, light, 2.5);
  },
  heavy(g, s, come, { light }) { SHAPES.heavy(g, 0, -s * 0.5, s * 0.27 * (0.6 + 0.4 * come), { light, core: PAPER }); },
  light(g, s, come, { light }) { SHAPES.light(g, 0, -s * 0.5, s * 0.27 * (0.6 + 0.4 * come), { row: Math.round(3 * come), light, core: PAPER }); },
  awake(g, s, come) { // every stage around the last, which is the one that glows
    for (let i = 3; i >= 0; i--) {
      const t = outward(come * 2.4 - (3 - i) * 0.4);
      if (t <= 0) continue;
      g.beginPath(); g.arc(0, -s * 0.5, s * (0.5 - 0.12 * (3 - i)) * t, -2.6 + i * 0.5, 2.9 + i * 0.5);
      if (i === 3) glow(g, HEAT[3], 3); else { g.strokeStyle = PAPER; g.lineWidth = 1.6; g.globalAlpha *= 0.8; g.stroke(); g.globalAlpha /= 0.8; }
    }
  },
};

// ---- through the ground
// The old land does not vanish: it is a crust as thick as it looks, which you
// go through and leave above you, with the hole you made.
const THICK = 1500;
let crust = null;
export function dig(run, hard, color, light, core) { // while the old land is still the land
  crust = { space: run.feel.space, land: run.land, x: run.x, y: run.y, under: run.y - THICK, color: color[5], line: color[6], light, core, hard, hold: 0.09, path: [[run.x - run.dash * 0.05, run.y + 160]], out: 0, age: 0 };
}
const jag = (n) => 260 * (hash(n) - 0.5) + 190 * (hash(n * 0.37 + 5) - 0.5);
export function drawCrust(g, { run, x, y, w, h, k, left, right, dt, sx, sy, tone }) {
  if (!crust) return;
  const c = crust, step = 230;
  c.age += dt;
  if (sy(c.under - 300) < 0 || c.age > 3) { crust = null; return; }
  const n0 = Math.floor(left / step), n1 = Math.ceil(right / step), fromTop = sy(c.y - 100) > -400;
  c.land.build(right + 600);
  const under = () => { for (let n = n1; n >= n0; n--) g.lineTo(sx(n * step), sy(c.under + jag(n))); };
  const light = tone(c.light);
  g.fillStyle = tone(c.color);
  g.beginPath();
  if (fromTop) for (let n = n0 * 3; n <= n1 * 3; n++) g.lineTo(sx((n * step) / 3), sy(c.land.ground((n * step) / 3)));
  else { g.moveTo(sx(n0 * step), -5); g.lineTo(sx(n1 * step), -5); }
  under();
  g.fill();
  g.strokeStyle = tone(c.line); // its layers, as you knew them from above
  for (const [d, wide] of [[0.2, 26], [0.45, 20], [0.72, 14]]) {
    g.lineWidth = wide * k;
    g.beginPath();
    for (let n = n0; n <= n1; n++) g.lineTo(sx(n * step), sy(c.land.ground(n * step) * (1 - d) + (c.under + jag(n)) * d));
    g.stroke();
  }
  // The hole, along the way you came, torn open wider at both ends.
  const p = c.path, last = p.at(-1);
  if (y > c.under - 250) { if (Math.hypot(x - last[0], y - last[1]) > 130) p.push([x, y]); } else c.out += dt;
  const all = c.out ? p : [...p, [x + run.dash * 0.03, y + run.vy * 0.03]], many = all.length - 1;
  if (many < 1) return;
  const half = (i) => (150 + 90 * c.hard) * (1 + 0.7 * Math.abs((2 * i) / many - 1) ** 2) * (0.75 + 0.5 * hash(i + 3));
  const edge = (much) => {
    g.beginPath();
    for (const s of [1, -1]) for (let j = 0; j <= many; j++) {
      const i = s > 0 ? j : many - j, a = all[Math.max(0, i - 1)], b = all[Math.min(many, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
      const tip = !c.out && i === many ? 0.45 : 1;
      g.lineTo(sx(all[i][0] - (dy / d) * s * half(i + (s > 0 ? 0 : 40)) * much * tip), sy(all[i][1] + (dx / d) * s * half(i) * much * tip));
    }
    g.fill();
  };
  const cool = clamp(1 - c.out / 1.1);
  g.fillStyle = light; g.globalAlpha = 0.35 + 0.65 * cool; edge(1);
  g.fillStyle = tone(c.core); g.globalAlpha = 0.9 * cool; edge(0.5);
  if (c.out) { // light falls out of it, after you
    const [mx, my] = p.at(-1), far = 2600 * outward(c.out * 2), beam = g.createLinearGradient(0, sy(my), 0, sy(my - far));
    beam.addColorStop(0, light); beam.addColorStop(1, `${light}00`);
    g.fillStyle = beam; g.globalAlpha = 0.4 * cool;
    g.beginPath(); g.moveTo(sx(mx - 260), sy(my)); g.lineTo(sx(mx + 260), sy(my)); g.lineTo(sx(mx + 260 + far * 1.3), sy(my - far)); g.lineTo(sx(mx - 500 + far * 0.8), sy(my - far)); g.fill();
    // Its lower side breaks: a rim of light and cracks around the hole.
    g.strokeStyle = light; g.lineWidth = 3; g.globalAlpha = cool;
    g.beginPath();
    for (let i = 0; i < 7; i++) { const s = i % 2 ? 1 : -1, a = 300 + 900 * hash(i) * outward(c.out * 4); g.moveTo(sx(mx + s * 230), sy(my + 120 * hash(i))); g.lineTo(sx(mx + s * a), sy(my + 380 * hash(i + 4) + 60)); g.lineTo(sx(mx + s * a * 1.5), sy(my + 700 * hash(i + 8) + 90)); }
    g.stroke();
  }
  g.globalAlpha = 1;
}

// ---- the end
// The world you got to, what you scored, the run as one line in the colours of
// its speed, and the four things worth knowing about it. A number that beat your own best has the colour.
let over = null, frozen = false, leaving = 0, trace = [], next = 0, fastest = 0;
export function note(run) { // while playing
  if (!run.breaking) fastest = Math.max(fastest, run.speed);
  if (run.time < next && trace.length) return;
  if (run.time < 0.3) trace = [];
  next = run.time + 0.12;
  trace.push([run.time, run.height, run.stage, run.depth ?? 1]);
}
export function clearNotes() { trace = []; next = fastest = 0; }
const METRE = 100; // the ball is a little over a metre across
// What a run is remembered by.
export const marks = (run) => ({ depth: run.depth ?? 1, fast: Math.round((fastest / METRE) * 3.6), combo: run.combo?.most ?? 0, time: Math.floor(run.time) });
// before: the best score until now. had: the best of each mark until now, if there is any.
export function finish(run, before, had) {
  const step = Math.max(1, Math.floor(trace.length / 150)), many = trace.filter((_, i) => i % step === 0 || trace[i][3] !== trace[i - 1]?.[3]);
  over = { t: 0, score: run.score, before, had, marks: marks(run), land: run.land.name, space: run.feel.space, trace: [...many, [run.time, 0, run.stage, run.depth ?? 1]] };
  frozen = false; focus = null; queue.length = 0;
}
// The run as the leaderboard takes it (server/rules.js).
export function card(run) {
  const { score, marks: m, land, trace: all } = over, step = Math.max(1, Math.ceil(all.length / 150));
  const kept = all.filter((_, i) => i === 0 || i % step === 0 || i === all.length - 1).map(([t, high, stage, depth]) => [Math.round(t * 100) / 100, Math.round(high), stage, depth]);
  return { score, marks: { ...m, land, hot: Math.max(...all.map((v) => v[2])) }, trace: kept };
}
export const ended = () => over && over.t > 0.5; // the picture behind it stands still from here on
export function again() { over = null; leaving = frozen ? 1 : 0; }
export const speaks = () => Boolean(focus || over);
export const reach = (h) => (over ? h : Math.min(h, h * 0.3 + 90)); // how far down the words of a run go
export const settled = () => !over || over.t > 2.4;
export function drawEnd(g, ink, canvas, w, h, dt) { // ink: the sharp layer, for all that is written
  if (leaving > 0) { // the end is swept away by the next run
    leaving -= dt / 0.22;
    if (leaving > 0) { g.globalAlpha = smooth(leaving); g.drawImage(small, 0, 0, w, h); g.fillStyle = DARK; g.globalAlpha *= 0.5; g.fillRect(0, 0, w, h); g.globalAlpha = 1; } else frozen = false;
  }
  if (!over) return;
  const o = over;
  o.t += dt;
  if (!frozen && o.t > 0.3) { shrink(canvas); pen.globalCompositeOperation = 'saturation'; pen.fillStyle = '#808080'; pen.fillRect(0, 0, small.width, small.height); pen.globalCompositeOperation = 'source-over'; small.fresh = frozen = true; }
  if (!frozen) return;
  const come = smooth((o.t - 0.3) / 0.2);
  g.globalAlpha = come; g.drawImage(small, 0, 0, w, h);
  g.globalAlpha = (o.space ? 0.9 : 0.68) * come; g.fillStyle = DARK; g.fillRect(0, 0, w, h);
  g.globalAlpha = 1;
  const t = o.t - 0.32;
  drawCard(g, ink, w, h, o, t, come);
  g = ink;
  g.globalAlpha = come * smooth((t - 0.2) / 0.2);
  write(g, 'Tap to go again', w / 2, h - (h < 520 ? 22 : 40), 19, { weight: 500 });
  g.globalAlpha = 1;
}
// What there is to say about a run: o is { score, marks, land, trace, space }, with
// before and had for your own, or name and under on the leaderboard. t and line: seconds since it and the line of the run began.
export function drawCard(g, ink, w, h, o, t, come, line = t) {
  const short = h < 520, side = Math.max(26, (w - (short ? 620 : 540)) / 2), wide = w - 2 * side;
  const hot = o.hot ?? Math.max(0, ...o.trace.map((v) => v[2])), light = hot ? HEAT[hot - 1] : PAPER;
  if (o.space) overEnd(g, w, h, { land: o.land, depth: o.marks.depth, tint: light, core: hot ? CORE[hot - 1] : PAPER, foot: short ? 0.1 : 0.15, come: outward((t + 0.1) / 0.9), time: t + 0.32 });
  g = ink;
  g.globalAlpha = come;
  const top = h * (short ? 0.33 : 0.3), record = o.score > o.before && o.before > 0;
  const text = Math.round(o.score * outward(t / 0.8)).toLocaleString('en'), full = o.score.toLocaleString('en');
  const size = Math.min(h * 0.13, 96, (wide * 0.98) / widthOf(full, 1, { weight: 300 }));
  write(g, text, side - size * 0.05, top, size, { align: 'left', weight: 300 });
  if (o.name) write(g, o.name, side, top - size * 0.72 - 16, 22, { align: 'left', weight: 500 });
  g.globalAlpha = come * (record ? smooth((t - 0.75) / 0.15) : 0.65);
  if (record) write(g, `New best, up ${(o.score - o.before).toLocaleString('en')}`, side, top + 32, 18, { align: 'left', weight: 600, color: light });
  else if (o.under) write(g, o.under, side, top + 32, 18, { align: 'left' });
  else if (o.before) write(g, `Best ${o.before.toLocaleString('en')}`, side, top + 32, 18, { align: 'left' });
  g.globalAlpha = come;
  const y = top + (short ? 46 : 62), tall = h * (short ? 0.2 : 0.17), row = y + tall + (short ? 44 : 64);
  drawRun(g, o, side, y, wide, tall, outward(line / 1.1));
  const { depth, fast, combo, time } = o.marks, row1 = wide > 480;
  const facts = [['depth', about(o.land).name, `World ${depth}`], ['fast', `${fast}`, 'km/h top speed'], ['combo', `${combo}`, 'moves in a row'], ['time', `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`, 'time']];
  const long = facts.map(([, value, label]) => Math.max(widthOf(value, 30, { weight: 500 }), widthOf(label, 15))), gap = (wide - long.reduce((a, b) => a + b)) / 3;
  const second = Math.max(wide * 0.54, Math.max(long[0], long[2]) + 20); // where the right one of two begins
  facts.forEach(([key, value, label], i) => {
    const x = side + (row1 ? long.slice(0, i).reduce((a, b) => a + b + gap, 0) : (i % 2) * second), down = row + (row1 ? 0 : (i >> 1) * 74), a = smooth((t - 0.35 - 0.1 * i) / 0.2), beaten = o.had && o.marks[key] > o.had[key];
    g.globalAlpha = come * a; write(g, value, x, down, 30, { align: 'left', weight: beaten ? 500 : 300, color: beaten ? light : PAPER });
    g.globalAlpha = come * a * 0.65; write(g, label, x, down + 22, 15, { align: 'left' });
  });
  g.globalAlpha = 1;
}
function drawRun(g, o, x, y, wide, tall, part) {
  const { trace: p } = o, long = p.at(-1)[0] || 1, lands = p.at(-1)[3], most = Math.max(2200, ...p.map((v) => v[1]).filter((v) => v < 6000)), drop = lands > 1 ? Math.min(0.5, 0.16 * (lands - 1)) * tall : 0;
  const px = (v) => x + (v[0] / long) * wide, foot = (land) => y + tall - drop + (lands > 1 ? (drop * (land - 1)) / (lands - 1) : 0), py = (v) => foot(v[3]) - Math.min(1, Math.max(0, v[1]) / most) * (tall - drop);
  const end = part * long;
  g.lineJoin = 'bevel'; g.lineCap = 'butt';
  // Each land it went over, as a step down.
  g.strokeStyle = PAPER; g.lineWidth = 1.5; const a = g.globalAlpha; g.globalAlpha = a * 0.4;
  g.beginPath();
  let from = 0;
  for (let i = 1; i <= p.length; i++) if (i === p.length || p[i][3] !== p[i - 1][3]) { const to = Math.min(end, p[Math.min(i, p.length - 1)][0]); if (to > p[from][0]) { g.moveTo(px(p[from]), foot(p[from][3])); g.lineTo(x + (to / long) * wide, foot(p[from][3])); } from = i; }
  g.stroke();
  // In the colour of the speed you had there.
  let last = p[0];
  for (let i = 1; i < p.length && p[i][0] <= end + 0.01;) {
    const s = p[i][2]; g.beginPath(); g.moveTo(px(last), py(last));
    for (; i < p.length && p[i][2] === s && p[i][0] <= end + 0.01; i++) { last = p[i]; g.lineTo(px(last), py(last)); }
    g.globalAlpha = a;
    if (s) glow(g, HEAT[s - 1], 2.2); else { g.globalAlpha = a * 0.6; g.lineJoin = 'round'; g.strokeStyle = PAPER; g.lineWidth = 1.8; g.stroke(); }
  }
  g.globalAlpha = a;
  g.fillStyle = PAPER; g.beginPath(); g.arc(px(last), py(last), 7, 0, 6.2832); g.fill();
  g.fillStyle = DARK; g.beginPath(); g.arc(px(last), py(last), 4.5, 0, 6.2832); g.fill();
}
