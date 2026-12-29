// The space look: one light in a dark world. The ball is the star, so all that
// is lit is lit by it: the near side of the planets, the edges of the ridges and
// the ground under it. Its colour and its strength are the stage.
// Speed is what you see most: every star is a point while you are slow, and is
// drawn out into a streak of light as you get faster, the nearer the longer.
// Each land is a world of its own, told by the one thing in its sky.
import { GRID } from './land.js';
import { HEAT, CORE } from './heat.js';
import { pale } from './mood.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (n) => { const v = Math.sin(n * 74.7) * 43758.5453; return v - Math.floor(v); };
const wrap = (v, span) => ((v % span) + span) % span;
const see = (color, a) => color.replace('rgb(', 'rgba(').replace(')', `,${a})`);

// name: said when you get there. body: what hangs in its sky.
const WORLDS = {
  moon: { name: 'Moon', line: 'A bit of everything.' },
  skim: { name: 'Skim', line: 'Stay low. Quick skips.' },
  meteor: { name: 'Meteor', line: 'Throw yourself down.' },
  orbit: { name: 'Orbit', line: 'Swing low.' },
  hole: { name: 'Singularity', line: 'All of it at once.' },
};
const PLACE = { hills: 'moon', shelves: 'skim', steps: 'meteor', basins: 'orbit' }; // each named after the move it favours
export const worldOf = (land = 'hills') => (land.includes(' and ') ? 'hole' : PLACE[land] ?? 'moon');
export const about = (land) => WORLDS[worldOf(land)];

// ---- pictures painted once and then only copied
const COLD = '#c9c9ce', GREY = '#9a9aac';
const made = new Map(), begun = new Map(), sent = new Set();
// later: only begin. paint can be a generator, then `work` paints it a stroke at a time.
function once(key, w, h, paint, later = false) {
  if (made.has(key)) return made.get(key);
  let b = begun.get(key);
  if (!b) {
    b = { c: null, steps: null, on() {
      if (!b.c) { b.c = document.createElement('canvas'); b.c.width = w; b.c.height = h; b.steps = paint(b.c.getContext('2d'), w, h); }
      if (b.steps?.next && !b.steps.next().done) return true;
      made.set(key, b.c); begun.delete(key);
      return false;
    } };
    begun.set(key, b);
  }
  if (later) return null;
  while (b.on()); // needed now
  return b.c;
}
// A little in every picture, so none of it holds one up: paints on what was begun, and
// hands one finished picture to the graphics chip before it is first drawn.
function work(g) {
  for (const b of begun.values()) { b.on(); break; }
  if (!g.picture) return;
  for (const [key, c] of made) if (!sent.has(key)) { sent.add(key); if (!key.startsWith('gas')) { g.picture(c); break; } }
}
export const soft = (color) => once(`soft ${color}`, 96, 96, (g) => { // a round light
  const f = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [at, a] of [[0, 'aa'], [0.3, '66'], [0.6, '22'], [0.82, '08'], [1, '00']]) f.addColorStop(at, color + a);
  g.fillStyle = f; g.fillRect(0, 0, 96, 96);
});
// A streak: a sharp head and a tail that thins out, as two shapes, so it is as sharp as the screen.
// Along x, from its head at x, with the pen turned the way it lies.
const streaks = new Map();
const streak = (color, core) => { if (!streaks.has(color)) streaks.set(color, { color, core }); return streaks.get(color); };
function sliver(g, x, long, half) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + Math.min(long * 0.2, half * 3), -half); g.lineTo(x + long, 0); g.lineTo(x + Math.min(long * 0.2, half * 3), half); g.closePath(); g.fill(); }
export function lance(g, { color, core }, x, long, size) {
  const much = g.globalAlpha, half = size < 4 ? Math.max(0.5, 0.34 * size) : 0.65 + 0.11 * size;
  if (size > 3) { g.globalAlpha = 0.4 * much; g.fillStyle = color; sliver(g, x - half, long, half * 2.3); g.globalAlpha = much; }
  g.fillStyle = core;
  sliver(g, x, long * 0.96, half);
}
// Star dust: a band of soft glow, drawn out along the way you go, full of grains. It joins up with itself left and right.
const NW = 320, NH = 208;
function noise(x, y, cells) {
  const xi = Math.floor(x), yi = Math.floor(y), s = (t) => t * t * (3 - 2 * t), u = s(x - xi), v = s(y - yi), at = (i, j) => hash(wrap(i, cells) + j * 57.3 + cells * 9.1);
  return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
}
const many = (x, y) => { let sum = 0; for (let o = 0, a = 0.5, c = 3; o < 5; o++, a /= 2, c *= 2) sum += a * noise((x / NW) * c, (y / NW) * c, c); return sum; };
let shape = null;
const DEEP = { [COLD]: '#3c3c42', [GREY]: '#5c5c70', [HEAT[0]]: '#4a000c', [HEAT[1]]: '#3f17c4', [HEAT[2]]: '#2b2bd6', [HEAT[3]]: '#4a4a52' }; // the thin outer gas
function gas(color, core) {
  return once(`gas ${color}`, NW, NH, (g) => {
    if (!shape) {
      shape = new Float32Array(NW * NH);
      for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) {
        const off = y / NH - 0.42 - 0.1 * Math.sin((x / NW) * TAU), v = many(x + 40 * many(x + 40, y + 20), y * 3.2 + 60 * off), band = Math.exp(-((off / 0.2) ** 2)), wide = Math.exp(-((off / 0.36) ** 2));
        shape[y * NW + x] = clamp(0.16 * wide + clamp((v - 0.36) * 2.5) ** 1.3 * band * 0.9);
      }
    }
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), a = rgb(DEEP[color]), b = rgb(color), hotter = rgb(core), p = g.createImageData(NW, NH);
    for (let i = 0; i < shape.length; i++) {
      const v = shape[i], warm = clamp(v * 1.7 - 0.1), hot = clamp((v - 0.55) * 1.5);
      for (let c = 0; c < 3; c++) { const mid = a[c] + (b[c] - a[c]) * warm; p.data[i * 4 + c] = mid + (hotter[c] - mid) * hot * 0.7; }
      p.data[i * 4 + 3] = 255 * Math.min(0.8, v * 0.95);
    }
    g.putImageData(p, 0, 0);
  });
}
// The edge of a world: air that glows above it, and light that sinks into it.
const RIM = 64, RIMMED = 200; // pixels above the edge, and in all
const rim = (color, core) => once(`rim ${color}`, 4, RIMMED, (g) => {
  for (let y = 0; y < RIMMED; y++) {
    const up = y < RIM, t = up ? 1 - y / RIM : (y - RIM) / (RIMMED - RIM), a = up ? 0.55 * (1 - t) ** 2.4 : 0.78 * (1 - t) ** 2.3;
    g.fillStyle = color; g.globalAlpha = a; g.fillRect(0, y, 4, 1);
  }
});
export function ready() { // all of it before the run, so nothing is painted in play
  [COLD, ...HEAT].forEach((c, i) => { gas(c, i ? CORE[i - 1] : '#ffffff'); soft(c); limb(c); rim(c, i ? CORE[i - 1] : '#ffffff'); });
  rim(GREY, '#ffffff');
  within('#ffffff'); within(HEAT[0]); above(COLD); above(HEAT[0]); dimmer(); brighter();
  gas(GREY, '#ffffff'); soft(GREY); limb(GREY); soft('#ffffff');
  paintFar(0, 0, ['rgb(4,5,10)', 'rgb(47,56,86)']);
}

// While the ground opens, it pulls: light bends towards it and what lies around sinks in.
export const pull = { x: 0, y: 0, much: 0, wide: 1, deep: 0, drag: 0 }; // where on the screen, how much, how far it reaches, and on the way through: how deep the land hangs, and how far all is stretched
export const sink = (px) => (pull.much > 0.01 ? pull.much * pull.wide * 0.3 * Math.exp(-(((px - pull.x) / (pull.wide * 0.55)) ** 2)) + pull.deep * Math.exp(1 - Math.sqrt(1 + ((px - pull.x) / (pull.wide * 0.3)) ** 2)) : 0); // pixels down, like a cloth
export const sunk = () => (pull.much > 0.01 ? sink(pull.x) : 0); // at the deepest
let grey = 0; // how much of the colour is gone, in a focus and before the first touch
export const setGrey = (much) => { grey = much; };
export const lamp = (color) => (grey > 0.5 ? GREY : HEAT.includes(color) ? color : COLD); // which of the painted lights to copy
export const beam = (color) => { if (color === '#ffffff') return streak(color, color); const c = lamp(color), n = HEAT.indexOf(c); return streak(c, n < 0 ? '#ffffff' : CORE[n]); };

// ---- streaks
// One layer of lights, near: how fast they pass, next to the land. Slow they are
// round points. angle: the way you fly. from, to: where on the screen, up and down.
// Each light has numbers of its own, which never change.
let hidden = 0; // all above this, down the screen, lies behind a roof and is not painted
export const hide = (y) => { hidden = Math.max(0, y); };
const chances = [];
const chance = (id) => (chances[id] ??= [hash(id), hash(id + 0.2), hash(id + 0.4), hash(id + 0.5), hash(id + 0.7), hash(id + 0.9)]);
function lightsBy(g, picture, { w, seed, count, near, left, k, dash, angle, size, reach, alpha, y }) {
  const m = g.getTransform().a, c = Math.cos(angle), s = Math.sin(angle);
  for (let i = 0; i < count; i++) {
    const id = seed + i, [place, broad, pace, height, far, glow] = chance(id), big = size * (0.6 + 0.8 * broad), long = big * 1.6 + reach * (0.45 + 0.9 * far), span = w + long + 60;
    const px = wrap(place * span * 3 - left * k * near * (0.8 + 0.4 * pace), span) - long - 20, py = y(height, px, id);
    if (py < hidden - 20) continue;
    g.globalAlpha = alpha * (0.45 + 0.55 * glow);
    if (pull.much > 0.01) { // bent round, and drawn in
      const dx = pull.x - px, dy = pull.y - py, d = Math.hypot(dx, dy) || 1, near = pull.much * Math.exp(-d / (pull.wide * 2.2)), turn = Math.atan2(-dy, -dx) - 0.7, way = Math.atan2(Math.sin(turn - angle), Math.cos(turn - angle)), a = angle + way * Math.min(1, near * 1.6), cc = Math.cos(a), ss = Math.sin(a);
      g.setTransform(m * cc, m * ss, -m * ss, m * cc, m * (px + dx * near * (0.55 + 0.25 * pull.drag)), m * (py + dy * near * (0.55 + 0.25 * pull.drag)));
      lance(g, picture, -big * 0.5, long + (90 + 520 * pull.drag) * near, big);
      continue;
    }
    g.setTransform(m * c, m * s, -m * s, m * c, m * px, m * py);
    lance(g, picture, -big * 0.5, long, big);
  }
  g.setTransform(m, 0, 0, m, 0, 0);
  g.globalAlpha = 1;
}
const rate = (dash) => clamp((dash - 1800) / 7500, 0, 1.25);
// In front of the hills and behind the ball: the near ones, which carry the speed.
let struck = 0;
export function strike(force) { struck = Math.max(struck, clamp(0.35 + force)); edgeHit = 0; whirl += 2.5 + 3 * clamp(force); flare = 1; }
// What a combo does to the thing in the sky: every hit kicks its rings round and lights them,
// one more with each link, and a miss leaves them dark and slow.
let whirl = 0, turned = 0, flare = 0; // how fast they turn, how far they have, and the light of the last hit
function turn(dt, combo, flat) {
  const goal = (taste.turning ? 1.1 : 0.12) + 0.62 * combo * (1 - flat);
  whirl += (goal - whirl) * (1 - Math.exp(-dt * (flat > 0.3 ? 6 : 1.6)));
  turned += whirl * dt;
  flare *= Math.exp(-dt * 3.2);
}
export function drawRush(g, { run, w, h, left, k, by, star, light, dt, combo, ride = 0 }) { // ride: how much the wind drives you, 0 to 1
  const fast = rate(run.dash), angle = 0.55 * Math.atan2(-run.vy, Math.max(600, run.dash));
  if (fast < 0.02) return;
  const hot = beam(light), white = beam('#ffffff'), hush = (v) => { const y = v * h * 0.72; return Math.abs(y - by) < 16 ? -99 : y; }; // never right through the ball
  struck *= Math.exp(-dt * 4); // a hit drives all of it on
  const go = fast * (1 + 0.1 * combo + 0.7 * struck), more = Math.min(1.8, Math.sqrt(w / 412));
  lightsBy(g, white, { w, seed: 300, count: Math.round((10 + 9 * fast + 2 * combo) * more), near: 0.55, left, k, dash: run.dash, angle, size: 2.1, reach: w * (0.4 + 0.07 * star) * go / more, alpha: 0.85 * clamp(fast * 2), y: hush });
  lightsBy(g, hot, { w, seed: 500, count: Math.round((6 + 2.4 * star) * more), near: 1.25, left, k, dash: run.dash, angle, size: 4 + 0.8 * star, reach: w * (0.42 + 0.2 * star) * go / more, alpha: 0.6 + 0.1 * star, y: hush });
  if (ride > 0.05) lightsBy(g, hot, { w, seed: 700, count: Math.round(10 * more), near: 2, left, k, dash: run.dash, angle, size: 5, reach: w * 0.75 / more, alpha: 0.95 * ride, y: hush });
}

// ---- what hangs in the sky
// All of them take: x, y, r, to (the way to the light), lit (0 to 1, how strong it is),
// push (how a hit moves them), time, seed, and the colours body, shade, bright, glow.
// From the combo: links (0 to 6), spin (how far the rings have turned) and flash (1 at a hit).
// They are made like the ball: a dark body with a sharp edge, lit from one side, and
// a tight glow that begins at the edge and never lies over the body.
const FROM = 320 * 0.45, WIDE = 320 * 1.55; // where the light comes from, in a picture of 640
function fall(g, stops) { // from the right, round the ball and out of sight
  const f = g.createRadialGradient(FROM, 320, 0, FROM, 320, WIDE);
  for (const [t, c] of stops) f.addColorStop(t, c);
  g.fillStyle = f; g.beginPath(); g.arc(320, 320, 319, 0, TAU); g.fill();
}
export const part = (c, a) => `rgba(${c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/\d+/g).slice(0, 3)},${a})`;
// Its colours change all the time, so the pictures are white and take their colour as they
// are copied: the soft side, and over it the bright edge. Only as wide as they are lit.
const DIMMER = [364, 0, 276, 640], EDGE = [560, 110, 80, 420];
const dimmer = () => once('light', 276, 640, (g) => { g.translate(-364, 0); fall(g, [[0, '#ffffff00'], [0.78, '#ffffff00'], [0.88, '#ffffff66'], [0.945, '#fff'], [1, '#fff']]); });
const brighter = () => once('light edge', 80, 420, (g) => { g.translate(-560, -110); fall(g, [[0, '#ffffff00'], [0.945, '#ffffff00'], [0.985, '#fff'], [1, '#fff']]); });
function shine(g, r, shade, bright) {
  const k = r / 320, put = (c, [x, y, w, h], color) => g.tinted(c, color, (x - 320) * k, (y - 320) * k, w * k, h * k);
  if (g.tinted) { put(dimmer(), DIMMER, shade); put(brighter(), EDGE, bright); return; }
  g.save(); g.scale(k, k); g.translate(-320, -320); // a plain canvas: at once, as a copy in every colour would cost far more
  fall(g, [[0, part(shade, 0)], [0.78, part(shade, 0)], [0.88, part(shade, 0.4)], [0.945, part(shade, 1)], [0.985, part(bright, 1)], [1, part(bright, 1)]]);
  g.restore();
}
const face = (g, { x, y, r, to, lit, shade, bright, flash = 0 }) => { // the side in the light, with a sharp line where it ends
  const m = g.getTransform(), c = Math.cos(to), s = Math.sin(to);
  g.globalAlpha = clamp(0.7 + 0.3 * lit + 0.3 * flash);
  g.setTransform(m.a * c, m.a * s, -m.a * s, m.a * c, m.a * x, m.a * y);
  shine(g, r, shade, bright);
  g.setTransform(m);
  g.strokeStyle = bright; g.lineWidth = Math.min(2.4, Math.max(1, r * 0.016));
  for (const half of [1.5, 1.25, 1, 0.75, 0.5]) { g.globalAlpha = 0.3; // fades out towards its ends
    g.beginPath(); g.arc(x, y, r - g.lineWidth / 2, to - half, to + half); g.stroke(); }
  g.globalAlpha = 1;
};
export const taste = { turning: false }; // whether all that turns also turns by itself
const mixes = new Map();
const deep = (color, part) => { const key = color + part; if (!mixes.has(key)) mixes.set(key, `rgb(${[1, 3, 5].map((i, n) => Math.round(parseInt(color.slice(i, i + 2), 16) * (n === 1 && color.startsWith('#ff') && color !== '#ffffff' ? part ** 1.45 : part) + [6, 5, 14][n] * (1 - part)))})`); return mixes.get(key); };
const LIMB = 1.4; // how far the glow reaches, against the edge
const limb = (color) => once(`limb ${color}`, 384, 384, (g) => {
  const f = g.createRadialGradient(192, 192, 0, 192, 192, 192), at = 1 / LIMB;
  for (const [t, a] of [[0, '00'], [at - 0.03, '00'], [at - 0.015, 'd8'], [at, 'd8'], [at + 0.035, '7a'], [at + 0.09, '34'], [at + 0.17, '10'], [1, '00']]) f.addColorStop(t, color + a);
  g.fillStyle = f; g.fillRect(0, 0, 384, 384);
});
export const edge = (g, x, y, r, color, much) => { const R = r * LIMB; g.globalAlpha = clamp(much); g.drawImage(limb(lamp(color)), x - R, y - R, R * 2, R * 2); g.globalAlpha = 1; };
const disc = (g, x, y, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const halo = (g, x, y, r, color, much) => { g.globalAlpha = much; g.drawImage(soft(color === '#ffffff' ? color : lamp(color)), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
// Light that runs round a ring, brightest at its head. front: the half before the planet, or the one behind.
function runner(g, front, { x, y, a, b, tilt, at, long, color, wide, much }) {
  const low = front ? 0 : Math.PI;
  g.strokeStyle = color;
  for (let q = 0; q < 4; q++) {
    const to = wrap(at - (long * q) / 4 - low, TAU), from = to - long / 4;
    g.lineWidth = wide * (1 - 0.17 * q); g.globalAlpha = clamp(much * (1 - q / 4));
    for (const back of [0, TAU]) { // a piece can lie over the seam
      const u = Math.max(0, from + back), v = Math.min(Math.PI, to + back);
      if (v > u) { g.beginPath(); g.ellipse(x, y, a, b, tilt, low + u, low + v + 0.004); g.stroke(); }
    }
  }
  g.globalAlpha = 1;
}
const lively = (on, some = true) => (taste.turning && some ? Math.max(0.5, on) : on); // light runs round it without a combo too
const LINES = [[1.36, 0.008, 0.35], [1.42, 0.02, 0.6], [1.475, 0.034, 0.85], [1.535, 0.034, 1], [1.59, 0.012, 0.7], [1.72, 0.022, 0.75], [1.775, 0.01, 0.5], [1.93, 0.008, 0.4]]; // fine ones with a gap: how far out, how broad, how bright
const RINGS = [[1.505, 0.04], [1.72, 0.03], [1.93, 0.03]]; // where the light of a combo runs
// The light round a black hole, seen from above: fine threads, white hot inside and thin outside.
const whirlpool = (color, core, later) => once(`whirlpool ${color}`, 960, 960, function* (g) {
  const R = 480, mix = (u) => { const a = [1, 3, 5].map((i) => parseInt(core.slice(i, i + 2), 16)), b = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * u))})`; };
  const f = g.createRadialGradient(R, R, R * 0.36, R, R, R); f.addColorStop(0, `${color}00`); f.addColorStop(0.06, `${color}a0`); f.addColorStop(0.4, `${color}48`); f.addColorStop(1, `${color}00`);
  g.fillStyle = f; g.fillRect(0, 0, R * 2, R * 2); g.lineCap = 'round';
  for (let i = 0; i < 260; i++) {
    const u = hash(i + 0.3) ** 1.5, at = R * (0.39 + 0.58 * u), a = TAU * hash(i + 0.6), long = 0.5 + 2.6 * hash(i + 0.9);
    g.strokeStyle = mix(clamp(u * 1.8)); g.lineWidth = 1.6 + 7.2 * hash(i + 0.15) * (1 - 0.6 * u);
    for (let q = 0; q < 6; q++) { g.globalAlpha = (0.35 + 0.65 * hash(i + 0.45)) * (1 - u) ** 0.5 * (q + 1) / 6; g.beginPath(); g.arc(R, R, at, a + (long * q) / 6, a + (long * (q + 1)) / 6); g.stroke(); }
    yield;
  }
}, later);
// The light round an eclipse is drawn as shapes that thin out to a point, never as a
// picture, so it is as sharp as the screen.
function blade(g, n, at, wide) { // along at(0 to 1), wide(0 to 1) to each side
  const line = [], left = [], right = [];
  for (let i = 0; i <= n; i++) line.push(at(i / n));
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], half = wide(i / n) / (Math.hypot(dx, dy) || 1);
    left.push([p[0] - dy * half, p[1] + dx * half]); right.unshift([p[0] + dy * half, p[1] - dx * half]);
  });
  g.beginPath(); for (const p of left) g.lineTo(p[0], p[1]); for (const p of right) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
}
// Light caught on its way round. on(angle, far): a place, far 1 at the edge. seen(angle): whether it can be on the screen.
function caught(g, { r, on, seen, time, spin, heat, flash, push, flame, core }) {
  for (let i = 0; i < 9; i++) for (let q = 0; q < 3; q++) {
    const id = i * 3 + q, a = TAU * ((q + 0.6 * hash(id + 0.2)) / 3) + (time * 0.16 + spin * 0.5) * (1.15 - 0.09 * i), long = 0.5 + 1.1 * hash(id + 0.7) + 0.4 * heat, far = 1.03 + (0.028 * i + 0.0042 * i * i) * (1 + 0.25 * heat + 2 * push);
    if (!seen(a + long / 2) && !seen(a) && !seen(a + long)) continue;
    g.fillStyle = i < 3 ? core : flame; g.globalAlpha = Math.min(1, 1 - 0.07 * i + 0.3 * flash);
    blade(g, 22, (t) => on(a + long * t, far), (t) => r * (0.013 - 0.0009 * i) * (1 + 0.6 * flash) * t ** 1.3 * Math.min(1, (1 - t) * 14));
  }
}
// Its far side, bent up over the hole and, thinner, round below it: the same threads, which leave the disc at its sides.
const BENT = 2.15; // how far they reach, against the hole
const bent = (color, core, later) => once(`bent ${color}`, 960, 960, function* (g) {
  const R = 480 / BENT; // the hole
  for (let i = 0; i < 90; i++) {
    const over = i % 4 > 0, u = hash(i + 0.25) ** 1.3, wide = R * (1.04 + 1.02 * u), high = R * (1.04 + (over ? 0.4 : 0.13) * u), from = over ? Math.PI : 0, start = Math.PI * 0.45 * hash(i + 0.55) * u, end = Math.PI * (1 - 0.45 * hash(i + 0.75) * u);
    g.strokeStyle = u < 0.3 ? core : color; g.lineWidth = (1.4 + 3.4 * hash(i + 0.15)) * (1 - 0.5 * u);
    for (let q = 0; q < 12; q++) { // fades at its ends
      const a = start + ((end - start) * q) / 12, b = start + ((end - start) * (q + 1)) / 12;
      g.globalAlpha = (over ? 0.95 : 0.6) * (1 - u) ** 0.6 * (0.45 + 0.55 * hash(i + 0.45)) * Math.min(1, 0.35 + Math.sin((Math.PI * (q + 0.5)) / 12));
      g.beginPath(); g.ellipse(480, 480, wide, high, 0, from + a, from + b + 0.004); g.stroke();
    }
    yield;
  }
}, later);
const BODIES = {
  small(g, o) {
    disc(g, o.x, o.y, o.r, o.body);
    face(g, o);
  },
  moon(g, o) { // a planet with rings, which a hit drives outwards
    const { x, y, r, to, lit, body, bright, glow, push = 0, seed = 0, links = 0, spin = 0, flash = 0 } = o, tilt = o.tilt ?? -0.42 + 0.7 * hash(seed + 3) - 0.1;
    edge(g, x, y, r, glow, 0.45 + 0.3 * lit + 0.4 * flash);
    const rings = (front) => {
      g.strokeStyle = bright;
      for (const [far, broad, much] of LINES) {
        const a = r * far * (1 + push * (0.5 + 0.7 * (far - 1.4)));
        g.lineWidth = Math.max(0.8, r * broad); g.globalAlpha = much * (front ? 1 : 0.5) * (0.6 + 0.4 * lit);
        g.beginPath(); g.ellipse(x, y, a, a * 0.2, tilt, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke();
      }
      RINGS.forEach(([far, broad], i) => {
        const a = r * far * (1 + push * (0.5 + 0.35 * i)), on = lively(clamp(links / 2 - i)); // lit or not yet
        if (on > 0.02) for (const half of [0, Math.PI]) runner(g, front, { x, y, a, b: a * 0.2, tilt, at: spin * (1.25 - 0.1 * i) + i * 2.1 + half, long: 0.9 + 0.17 * links, color: half ? bright : '#ffffff', wide: Math.max(1.6, r * Math.min(0.04, broad)), much: on * (front ? 0.95 : 0.6) * (0.6 + 0.4 * flash) });
        g.strokeStyle = bright;
      });
      g.globalAlpha = 1;
    };
    rings(false);
    disc(g, x, y, r, o.body);
    face(g, o);
    rings(true);
  },
  skim(g, o) { // under the rings of a giant: bands of ice across the whole sky, which rush round with you
    const { x, y, r, to, lit, body, bright, shade, glow, push = 0, travel = 0, links = 0, spin = 0, flash = 0 } = o, tilt = 0.16, flat = 0.3;
    edge(g, x, y, r, glow, 0.5 + 0.3 * lit + 0.4 * flash);
    const bands = (front) => {
      for (let i = 0; i < 7; i++) { // broad ones and thin ones, with clear gaps
        const a = r * (1.4 + 0.36 * i + 0.1 * hash(i)) * (1 + push * (0.3 + 0.05 * i)), v = hash(i + 41);
        g.strokeStyle = i % 2 ? bright : shade; g.lineWidth = i % 2 ? Math.max(1.4, r * 0.022) : r * (0.06 + 0.07 * v); g.globalAlpha = (front ? 0.75 : 0.35) * (0.6 + 0.4 * lit);
        g.beginPath(); g.ellipse(x, y, a, a * flat, tilt, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke();
        const on = lively(clamp(links * 1.17 - i), i < 5);
        if (on > 0.02) runner(g, front, { x, y, a, b: a * flat, tilt, at: spin * (1.3 - 0.09 * i) + i * 2.4, long: 0.8 + 0.2 * links, color: i % 3 ? bright : '#ffffff', wide: r * 0.035, much: on * (front ? 0.95 : 0.45) * (0.6 + 0.4 * flash) });
      }
      g.globalAlpha = 1;
    };
    bands(false);
    disc(g, x, y, r, o.body);
    face(g, o);
    bands(true);
    g.globalAlpha = 1;
  },
  meteor(g, o) { // struck on its dark side: thin cracks run round it from there, and a combo drives them open
    const { x, y, r, lit, body, bright, glow, push = 0, seed = 0, links = 0, spin = 0, flash = 0 } = o, heat = clamp(links / 6);
    edge(g, x, y, r, glow, 0.45 + 0.3 * lit + 0.2 * heat + 0.4 * flash);
    disc(g, x, y, r, o.body);
    face(g, o);
    // Drawn as they lie on a ball: far from the hit they crowd towards the edge.
    const hit = -1.1 + 1.1 * hash(seed + 2) + (taste.turning ? 0.12 * spin : 0), tip = 0.8, ch = Math.cos(hit), sh = Math.sin(hit), ct = Math.cos(tip), st = Math.sin(tip);
    const on = (far, way) => { const a = Math.sin(far) * Math.cos(way), b = Math.sin(far) * Math.sin(way), c = Math.cos(far), u = a * ct + c * st; return [x + r * (u * ch - b * sh), y + r * (u * sh + b * ch), c * ct - a * st]; };
    const crack = (from, way, long, wide, key) => {
      const N = 7, line = [];
      let turn = way;
      for (let n = 0; n <= N; n++) {
        const p = on(from + (long * n) / N, turn);
        if (p[2] < 0.04) break; // gone round the back
        line.push(p);
        turn += (hash(key + n * 7) - 0.5) * 0.34 / (0.8 + n * 0.3);
      }
      if (line.length < 2) return;
      const left = [], right = [];
      line.forEach((p, n) => {
        const a = line[Math.max(0, n - 1)], b = line[Math.min(line.length - 1, n + 1)], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, half = wide * (1 - n / (N + 0.5)) * (n ? 0.8 + 0.4 * hash(key + n) : 0.45);
        left.push([p[0] - (dy / d) * half, p[1] + (dx / d) * half]); right.unshift([p[0] + (dy / d) * half, p[1] - (dx / d) * half]);
      });
      g.beginPath(); for (const p of [...left, ...right]) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
    };
    const wide = r * (0.01 + 0.013 * heat + 0.04 * push + 0.006 * flash), far = 1.15 + 0.9 * heat, M = 7;
    for (const [color, size, much] of [[pale(glow, grey), 2.1, 0.55], [heat > 0.6 ? '#ffffff' : bright, 1, 1]]) {
      g.fillStyle = color; g.globalAlpha = much;
      for (let i = 0; i < M; i++) {
        const way = ((i + 0.6 * hash(i + seed * 5)) / M) * TAU, long = far * (0.55 + 0.6 * hash(i + seed + 9));
        crack(0, way, long, wide * size, i * 31 + seed);
        if (i % 2 === 0) crack(long * 0.36, way + 0.12, long * 0.5, wide * size * 0.6, i * 31 + seed + 400); // a branch
      }
    }
    g.globalAlpha = 1;
  },
  orbit(g, { x, y, r, to, body, shade, bright, glow, lit, push = 0, time, links = 0, spin = 0, flash = 0, alone = false }) { // an eclipse, so near that it does not fit
    const heat = clamp(links / 6);
    edge(g, x, y, r, glow, 0.7 + 0.3 * lit + 0.3 * flash);
    const hot = HEAT.indexOf(lamp(glow)), core = hot < 0 ? '#ffffff' : CORE[hot], on = (a, far) => [x + Math.cos(a) * r * far, y + Math.sin(a) * r * far];
    caught(g, { r, on, seen: (a) => y + Math.sin(a) * r * 1.2 > -r * 0.12, time, spin, heat, flash, push, flame: lamp(glow), core });
    g.globalAlpha = 1; disc(g, x, y, r, '#000');
    g.globalAlpha = 1; g.strokeStyle = core; g.lineWidth = 1.8 + 2.5 * flash; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
    if (alone) return;
    // Round and round it go the paths of two others, each with its own small world.
    g.lineWidth = 1.2;
    for (let i = 0; i < 2; i++) {
      const a = r * (1.3 + 0.3 * i) * (1 + push), at = 2.2 + time * (0.22 - 0.05 * i) + spin * (0.8 - 0.12 * i) + i * 1.9, on = lively(clamp(links / 3 - i)), px = x + Math.cos(at) * a, py = y + Math.sin(at) * a;
      g.strokeStyle = bright; g.lineWidth = 1.2; g.globalAlpha = 0.25; g.beginPath(); g.arc(x, y, a, 0, TAU); g.stroke();
      if (on > 0.02) for (const front of [false, true]) runner(g, front, { x, y, a, b: a, tilt: 0, at, long: 0.8 + 0.25 * links, color: i ? bright : '#ffffff', wide: 3, much: on * (0.65 + 0.35 * flash) });
      g.globalAlpha = 1; disc(g, px, py, r * (0.016 + 0.006 * on), bright);
    }
    g.globalAlpha = 1;
  },
  hole(g, { x, y, r, bright, glow, lit, push = 0, time, links = 0, spin = 0, flash = 0, alone = false }) { // light that falls in, bent up and over by it
    const tilt = -0.22, far = r * 3.1 * (1 + push * 0.5), heat = clamp(links / 6), hot = HEAT.indexOf(lamp(glow)), picture = whirlpool(lamp(glow), hot < 0 ? '#ffffff' : CORE[hot]), m = g.getTransform(), c = Math.cos(tilt), n = Math.sin(tilt), flat = 0.2;
    const pool = (a) => { // the disc of light, lying down and turning
      const p = Math.cos(a), q = Math.sin(a), A = c * p - n * flat * q, B = n * p + c * flat * q, C = -c * q - n * flat * p, D = -n * q + c * flat * p;
      g.setTransform(m.a * A, m.a * B, m.a * C, m.a * D, m.a * x, m.a * y); g.drawImage(picture, -far, -far, far * 2, far * 2); g.setTransform(m);
    };
    const turned = time * 0.35 + spin * 0.8, bow = r * BENT * (1 + push * 0.3);
    halo(g, x, y, r * 3, glow, 0.3 + 0.2 * heat + 0.3 * flash);
    g.globalAlpha = 0.8 + 0.2 * heat; pool(turned);
    g.globalAlpha = 0.85 + 0.15 * flash; g.setTransform(m.a * c, m.a * n, -m.a * n, m.a * c, m.a * x, m.a * y); g.drawImage(bent(lamp(glow), hot < 0 ? '#ffffff' : CORE[hot]), -bow, -bow, bow * 2, bow * 2); g.setTransform(m);
    g.globalAlpha = 1; disc(g, x, y, r, '#000');
    g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, r * (0.014 + 0.008 * links + 0.03 * flash * clamp(links))); g.globalAlpha = 0.9; g.beginPath(); g.arc(x, y, r * 1.015, 0, TAU); g.stroke();
    // The near half passes in front of it.
    g.save(); g.beginPath();
    for (const [u, v] of [[-far, 0], [far, 0], [far, far], [-far, far]]) g.lineTo(x + u * c - v * n, y + u * n + v * c);
    g.closePath(); g.clip(); g.globalAlpha = 0.9 + 0.1 * heat; pool(turned); g.restore();
    halo(g, x - c * r * 1.5, y - n * r * 1.5, r * 1.1, '#ffffff', 0.16 + 0.14 * heat + 0.2 * flash); // brighter where it comes towards you
    g.globalAlpha = 1;
    if (alone) return;
    // Stars pulled out into arcs around it.
    g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) { const far = r * (2 + 2.6 * hash(i + 60)), a = hash(i) * TAU + (time * 0.5) / (far / r), l = 0.5 / (far / r); g.globalAlpha = 0.75 * (1 - far / (r * 5)); g.beginPath(); g.arc(x, y, far, a, a + l + 0.35 * push); g.stroke(); }
    g.lineCap = 'butt'; g.globalAlpha = 1;
  },
};
export const drawBody = (g, kind, o) => BODIES[kind](g, { time: 0, ...o });

// ---- the sky
// heave: how a hit lifts a place. combo: 0 to 6. flat: 1 after a miss. star: 0 to 4, the stage, eased.
const STARS = [[34, 0.012, 1.4, 0.8, 0.035], [24, 0.035, 1.8, 0.95, 0.1], [14, 0.09, 2.3, 1, 0.22]]; // how many, how near, how big, how bright, how long at full speed
const farSky = document.createElement('canvas');
farSky.alone = true;
let farKey = '';
function paintFar(star, full, color) {
  const key = `${color[0]}${color[1]}${Math.round(star * 12)} ${Math.round(full * 2)} ${grey > 0.5}`;
  if (key === farKey) return;
  farKey = key;
  farSky.fresh = true; // painted again: a copy kept by the graphics chip is out of date
  if (farSky.width !== NW) { farSky.width = NW; farSky.height = NH; }
  const g = farSky.getContext('2d', { alpha: false }), low = clamp(Math.floor(star), 0, 4), part = star - low;
  g.globalAlpha = 1; g.fillStyle = color[0]; g.fillRect(0, 0, NW, NH);
  for (const [n, much] of [[low, 1 - part], [low + 1, part]]) { // in the colours of the two stages the ball is between
    if (much < 0.03 || n > 4) continue;
    g.globalAlpha = clamp(much * (0.34 + 0.03 * full + 0.03 * star) * (n === 4 ? 0.55 : 1));
    g.drawImage(grey > 0.5 ? gas(GREY, '#ffffff') : gas(n ? HEAT[n - 1] : COLD, n ? CORE[n - 1] : '#ffffff'), 0, -NH * 0.1, NW, NH * 0.86);
  }
  g.globalAlpha = 1;
  const air = g.createLinearGradient(0, NH * 0.42, 0, NH * 0.8);
  air.addColorStop(0, see(color[1], 0)); air.addColorStop(1, see(color[1], 0.85));
  g.fillStyle = air; g.fillRect(0, NH * 0.42, NW, NH * 0.6);
}
let world = '', swapped = 9;
export function resetSpace() { world = ''; whirl = turned = flare = 0; }
export function drawSky(g, { w, h, foot, grey: gone = 0, bx, by, left, k, lift, dt, time, combo, flat, star, dash, vy, color, glow, land, depth, heave }) {
  grey = gone;
  const kind = worldOf(land), side = Math.min(w, h);
  if (kind !== world) { swapped = world ? 0 : 9; world = kind; }
  if (kind === 'meteor' || kind === 'orbit') [COLD, ...HEAT, GREY].forEach((c) => { const core = CORE[HEAT.indexOf(c)] ?? '#ffffff'; whirlpool(c, core, true); bent(c, core, true); }); // the light of Singularity, begun long before it is needed
  work(g);
  swapped += dt;
  turn(dt, combo, flat);
  // What hardly moves is painted small, only when its colours change, and copied once.
  const wide = Math.max(w, h * 0.95) * 1.7, push = heave(w * 0.5, 5), up0 = Math.max(0, push);
  paintFar(star, combo * (1 - flat) - 3 * flat, color);
  const top = -h * 0.3 * up0, high = h * (1 + 0.5 * up0), part = clamp((foot - top) / high), from = Math.min(part, clamp((hidden - top) / high)) * (hidden > 0); // no more of it than shows above the land
  for (let x = -wrap(left * 0.0035, wide); x < w; x += wide) g.drawImage(farSky, 0, NH * from, NW, NH * (part - from), x, top + high * from, wide + 1, high * (part - from));

  const fast = rate(dash), angle = 0.4 * Math.atan2(-vy, Math.max(600, dash)), white = streak('#ffffff', '#ffffff');
  STARS.forEach(([count, near, size, much, long], n) => lightsBy(g, white, { w, seed: n * 60, count: Math.round(count * clamp(Math.sqrt(w / 412), 1, 1.8)), near, left, k: 0.2, dash, angle, size, reach: w * long * fast * (1 + 0.16 * star * star), alpha: much, y: (v, px) => v * h * 0.7 + lift * 0.03 - 0.35 * h * heave(px, 5) }));

  const drawn = (o) => { const n = 0.16 * pull.much + 0.7 * pull.drag ** 2; return n > 0.002 ? { ...o, r: o.r * (1 - 0.8 * pull.drag ** 2), x: o.x + (pull.x - o.x) * n, y: o.y + (pull.y - o.y) * n } : o; }; // the pull reaches them too
  const pop = 1 + 0.035 * flare * (1 - flat); // a hit goes through them too
  const shown = (o) => ({ time, to: Math.atan2(by - o.y, bx - o.x), lit: clamp(star / 4), body: color[0], shade: color[1], bright: color[2], glow, push: heave(o.x, 3), links: combo * (1 - flat), spin: turned, flash: flare * (1 - flat), ...drawn({ ...o, r: o.r * pop }) });
  const grow = 0.5 + 0.5 * clamp(swapped / 1.1) ** 0.5, up = lift * 0.1;
  if (kind === 'orbit') drawBody(g, kind, shown({ x: w * 0.84, y: h * 0.2 + up, r: side * 0.44 * grow }));
  else if (kind === 'skim') drawBody(g, kind, shown({ x: w * 0.8, y: h * 0.2 + up - 0.2 * h * heave(w * 0.8, 3), r: side * 0.3 * grow, travel: left * 0.05 }));
  else if (kind === 'hole') drawBody(g, kind, shown({ x: w * 0.66, y: h * 0.36 + up - 0.2 * h * heave(w * 0.66, 3), r: side * (0.15 + 0.012 * clamp(depth - 5, 0, 6)) * grow }));
  else { // they come past, one after the other
    const span = Math.max(w * 1.25, side * 1.5), at = left * 0.006 + w * 0.02;
    for (let n = Math.floor(at / span); n <= Math.ceil((at + w) / span) + 1; n++) {
      const r = side * (0.17 + 0.09 * hash(n + 0.3)) * grow, x = n * span - at + w * 0.7;
      if (x < -r * 3 || x > w + r * 3) continue;
      drawBody(g, kind, shown({ x, y: h * (0.3 + 0.12 * hash(n + 0.6)) + up - 0.3 * h * heave(x, 3), r, seed: n }));
    }
  }
  if (kind === 'meteor') shower();
  // Small moons, nearer and faster.
  const gap = w * 0.9 + 160, off = left * 0.024;
  if (kind !== 'hole') for (let n = Math.floor(off / gap) - 1; n * gap < off + w + 80; n++) {
    const r = side * (0.018 + 0.04 * hash(n + 0.1)), x = n * gap - off + gap * 0.5 * hash(n + 0.8);
    if (x > -r && x < w + r) drawBody(g, 'small', shown({ x, y: h * (0.08 + 0.42 * hash(n + 0.5)) + lift * 0.15 - 0.6 * h * heave(x, 2), r }));
  }

  function shower() { // others come down too, and light the horizon where they hit
    const p = beam(glow), m = g.getTransform().a, a = 1.05, c = Math.cos(a), s = Math.sin(a);
    for (let i = 0; i < 4; i++) {
      const every = 2.3 + 0.9 * i, turn = Math.floor(time / every + i * 0.37), t = (time / every + i * 0.37 - turn) * every / 0.55, land = w * (0.15 + 1.1 * hash(turn * 3.1 + i)), foot = h * 0.66;
      if (t < 1) { // it flies from the right, down to the left
        const y = foot * t, x = land + (foot - y) * 0.57, big = 5 + 6 * hash(i + turn), long = h * 0.3;
        g.globalAlpha = 0.95; g.setTransform(m * c, -m * s, m * s, m * c, m * x, m * y); lance(g, p, -big * 0.5, long, big);
      } else if (t < 2.6) { g.setTransform(m, 0, 0, m, 0, 0); const f = (t - 1) / 1.6, big = w * (0.2 + 0.3 * f); halo(g, land, foot, big, glow, (1 - f) ** 2); }
    }
    g.setTransform(m, 0, 0, m, 0, 0); g.globalAlpha = 1;
  }
}
// The light on the edge of a ridge, strongest near the ball.
export function lightEdge(g, w, bx, color, y, many, from, step, much) {
  const f = g.createLinearGradient(bx - w * 0.3, 0, bx + w * 0.9, 0);
  f.addColorStop(0, see(color, 0.12)); f.addColorStop(0.25, color); f.addColorStop(1, see(color, 0.12));
  g.strokeStyle = f; g.globalAlpha = much; g.lineWidth = 1.5; g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i < many; i++) g.lineTo(from + i * step, y[i] + 0.6 * sink(from + i * step));
  g.stroke();
  g.globalAlpha = 1;
}

// ---- the ground: the edge of a planet. Air glows over it, light sinks into it,
// and sparks run in even lanes below, as fast as the ball goes
let edgeHit = 9; // seconds since the last hit, which runs out along the edge
export function drawGround(g, { course, cut = -Infinity, dash, left, right, k, w, h, bx, sx, sy, color, light, star, dt, bright = 1 }) {
  const a = Math.max(0, Math.floor((Math.max(left, cut) - course.from) / GRID)), b = Math.ceil((right - course.from) / GRID);
  course.build(right + GRID * 2);
  edgeHit += dt;
  const px = (i) => sx(course.from + i * GRID), n = HEAT.indexOf(lamp(light)), hot = n < 0 ? '#ffffff' : CORE[n];
  const surface = () => { g.beginPath(); for (let i = a; i <= b; i++) g.lineTo(px(i), sy(course.height(i)) + sink(px(i))); };
  g.fillStyle = color[5];
  surface(); g.lineTo(px(b), h); g.lineTo(px(a), h); g.fill();
  // One picture of the edge, in slices that lean with the land. They meet on whole pixels, so no seams show.
  const m = g.getTransform().a, picture = rim(lamp(light), hot), step = Math.max(12, w / 50), scale = (0.62 + 0.09 * star) * Math.min(1.25, h / 800 + 0.15), ground = (x) => sy(course.ground(left + x / k)) + sink(x);
  let x0 = Math.max(0, Math.round(px(a) * m) / m), y0 = ground(x0); // cut: where the land has broken off
  for (let x = x0 + step; x0 < w; x += step) {
    const x1 = Math.round(x * m) / m, y1 = ground(x1);
    g.setTransform(m * (x1 - x0) / 4, m * (y1 - y0) / 4, 0, m, m * x0, m * y0);
    const wave = edgeHit < 0.6 ? clamp(1 - Math.abs(Math.abs((x0 + x1) / 2 - bx) - edgeHit * w * 2.6) / (w * 0.2)) * (1 - edgeHit / 0.6) : 0, tall = scale;
    g.globalAlpha = Math.min(1, 0.85 * bright + 0.15 * wave * wave * (3 - 2 * wave));
    g.drawImage(picture, 0, 0, 4, RIMMED, 0, -RIM * tall, 4, RIMMED * tall);
    x0 = x1; y0 = y1;
  }
  g.setTransform(m, 0, 0, m, 0, 0);
  // The lanes.
  const gap = 1150, p = beam(light);
  for (let lane = 0; lane < 3; lane++) for (let i = Math.floor((left - 1600) / gap); i * gap < right; i++) {
    const id = i * 4 + lane, at = (i + 0.25 * lane + 0.3 * hash(id + 0.2)) * gap, y = sy(course.ground(at) - 85 - 130 * lane), x = sx(at);
    if (y > h + 10 || at < cut || hash(id + 0.4) < 0.12) continue;
    const slope = -Math.atan((course.ground(at + 300) - course.ground(at)) / 300), long = (320 + dash * 0.13) * (0.6 + 0.7 * hash(id + 0.6)) * k, size = (21 - 4 * lane) * k, c = Math.cos(slope), s = Math.sin(slope);
    g.globalAlpha = (0.95 - 0.2 * lane) * (0.6 + 0.1 * star);
    g.setTransform(m * c, m * s, -m * s, m * c, m * x, m * y);
    lance(g, p, 0, long, size);
  }
  g.setTransform(m, 0, 0, m, 0, 0);
  g.globalAlpha = 1;
  g.strokeStyle = pale(hot, grey); g.lineWidth = 2.4; g.lineJoin = 'round';
  surface(); g.stroke();
}
// The same edge over your head: another world that hangs low above this one. y(px): its
// underside on the screen. row: 0 to 1, how much of it the clean moves under it have lit.
export function drawOver(g, { w, h, bx, y, color, light, star, dash, left, k, row, flash }) {
  const n = HEAT.indexOf(lamp(light)), hot = n < 0 ? '#ffffff' : CORE[n], m = g.getTransform().a, step = Math.max(12, w / 40);
  const line = [];
  for (let x = 0; x < w + step; x += step) line.push([Math.round(x * m) / m, Math.max(-300, Math.min(h * 2, y(x)))]);
  if (line.every((p) => p[1] < -40)) return;
  g.globalAlpha = 1; g.fillStyle = color;
  g.beginPath(); for (const p of line) g.lineTo(p[0], p[1]); g.lineTo(line.at(-1)[0], -310); g.lineTo(0, -310); g.fill();
  const picture = rim(lamp(light), hot), tall = (0.62 + 0.09 * star) * Math.min(1.25, h / 800 + 0.15);
  for (let i = 1; i < line.length; i++) { // upside down: the air hangs under it, the light sinks up into it
    const [x0, y0] = line[i - 1], [x1, y1] = line[i];
    if (Math.max(y0, y1) < -40) continue;
    g.setTransform(m * (x1 - x0) / 4, m * (y1 - y0) / 4, 0, -m, m * x0, m * y0);
    g.globalAlpha = 0.7 + 0.3 * Math.max(row, flash);
    g.drawImage(picture, 0, 0, 4, RIMMED, 0, -RIM * tall, 4, RIMMED * tall);
  }
  g.setTransform(m, 0, 0, m, 0, 0);
  const p = beam(light), gap = 1500; // sparks that lie still in it, so it tears past
  for (let i = Math.floor((left - 1600) / gap); (i * gap - left) * k < w; i++) {
    const px = ((i + 0.6 * hash(i + 0.3)) * gap - left) * k, up = (110 + 260 * hash(i + 0.7)) * k, py = y(px) - up;
    if (py < -10) continue;
    const slope = Math.atan2(y(px + 40) - y(px), 40), c = Math.cos(slope), s = Math.sin(slope);
    g.globalAlpha = 0.8; g.setTransform(m * c, m * s, -m * s, m * c, m * px, m * py);
    lance(g, p, 0, (320 + dash * 0.13) * (0.6 + 0.7 * hash(i + 0.5)) * k, 18 * k);
  }
  g.setTransform(m, 0, 0, m, 0, 0);
  g.globalAlpha = 1; g.lineJoin = 'round';
  g.strokeStyle = pale(hot, grey); g.lineWidth = 2.4 + 2.6 * row + 4 * flash;
  g.beginPath(); for (const q of line) g.lineTo(q[0], q[1]); g.stroke();
  g.lineJoin = 'miter';
}
// Dust off the land, lit by the ball: soft, and it spreads as it dies.
export function drawPuff(g, x, y, k, life, light, vx, vy) { // thrown up: a short line of light, the way it flies
  const m = g.getTransform().a, a = Math.atan2(-vy, -vx), c = Math.cos(a), n = Math.sin(a);
  g.globalAlpha = clamp(life * 2.5) * 0.8;
  g.setTransform(m * c, m * n, -m * n, m * c, m * x, m * y);
  lance(g, beam(light), 0, clamp(Math.hypot(vx, vy) * 0.05, 40, 260) * k, 2.6);
  g.setTransform(m, 0, 0, m, 0, 0);
}

// ---- the start: from open space down to the moon, through the dust that circles it
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
// Stars that pass upwards as you fall. Each: how many, how near, how big, how bright, how long.
function drops(g, picture, w, h, far, layers, v, down, seed, much) {
  const m = g.getTransform().a, c = Math.cos(down), s = Math.sin(down);
  layers.forEach(([count, near, size, alpha, reach], n) => {
    for (let i = 0; i < count; i++) {
      const id = seed + i + n * 60, long = size * 1.6 + reach * v * (0.5 + hash(id + 0.7)), tall = h + long + 60, px = wrap(hash(id + 200) * w * 1.3 - far * near * LEAN, w * 1.3) - w * 0.2, py = wrap(hash(id) * tall - far * near, tall) - long - 20;
      g.globalAlpha = much * alpha * (0.45 + 0.55 * hash(id + 0.9));
      g.setTransform(m * c, m * s, -m * s, m * c, m * px, m * py);
      lance(g, picture, -size * 0.5, long, size);
    }
  });
  g.setTransform(m, 0, 0, m, 0, 0); g.globalAlpha = 1;
}
const LEAN = 0.42; // the way of the fall
// The title: what the ball hangs under, before you fall. foot: where its lower edge is, down the screen.
export const TITLES = {
  dawn: null, // nothing but a light that rises behind the world below
  eclipse: { kind: 'orbit', at: 0, x: 0, foot: 0.31, r: 0.62, near: 0.55 },
  hole: { kind: 'hole', at: 0, x: 0, foot: 0.3, r: 0.4, near: 0.55 },
};
// Which one: the title shows how deep you have ever been.
export const titleFor = (depth) => (depth >= 5 ? 'hole' : depth >= 4 ? 'eclipse' : 'dawn');
const PASSED = [ // the worlds you fall past: when, where, how big, how near. All too big for the screen, so you only see a part.
  { kind: 'meteor', at: 0.36, x: 0.72, y: 0.55, r: 0.5, near: 2.6, seed: 2 },
  { kind: 'moon', at: 0.62, x: -0.6, y: 0.55, r: 0.55, near: 3.2, tilt: 0.3 },
];
const SKY = { body: '#050506', shade: '#6a6a72', bright: '#ffffff' }; // black and white: the only colour up here is the ball's
const above = (color) => once(`above ${color}`, 1024, 1024, (g) => { // and the thin light over it
  const f = g.createRadialGradient(512, 512, 0, 512, 512, 512), at = 1 / 1.1;
  for (const [t, a] of [[0, '00'], [at - 0.01, '00'], [at, '90'], [at + 0.012, '40'], [at + 0.035, '14'], [1, '00']]) f.addColorStop(t, color + a);
  g.fillStyle = f; g.fillRect(0, 0, 1024, 1024);
});
const within = (color) => once(`within ${color}`, 1024, 1024, (g) => { // light in the air of a world seen from above, thick at its edge
  const f = g.createRadialGradient(512, 512, 0, 512, 512, 512);
  for (const [t, a] of [[0, '00'], [0.8, '00'], [0.9, '12'], [0.96, '38'], [0.985, '70'], [1, 'b0']]) f.addColorStop(t, color + a);
  g.fillStyle = f; g.beginPath(); g.arc(512, 512, 511, 0, TAU); g.fill();
});
// The edge of the first world on the way down: far below, then rushing up. At the end it
// hangs under the ball like a cloth, the same way the land does before a break.
export function horizon(w, h, s) {
  const R = Math.max(w, h) * 1.7 * (1 + 1.6 * smooth(s / 0.85)), rest = Math.min(h * 0.85, h - 112), top = rest + (h * 0.5 - rest) * clamp((s - 0.05) / 0.95) ** 2.4;
  return { cx: w * 0.36, R, top, dip: h * 0.13 * smooth((s - 0.76) / 0.24), wide: Math.min(w, h) * 0.2 };
}
export const hangs = (e, px, bx) => e.top + e.R - Math.sqrt(Math.max(0, e.R ** 2 - (px - e.cx) ** 2)) + e.dip * Math.exp(1 - Math.sqrt(1 + ((px - bx) / e.wide) ** 2));
// s: 0 to 1, the way down. v: how fast, 0 to 1. far: how far it fell, in pixels. warm: the fire of the ball.
export function fallBack(g, w, h, { s, v, far, bx, by, warm, time, tint, view = 'dawn' }) {
  grey = 0;
  work(g);
  const side = Math.min(w, h), heat = smooth((s - 0.45) / 0.35);
  g.fillStyle = '#020203'; g.fillRect(0, 0, w, h);
  const white = beam('#ffffff'), down = Math.atan2(1, LEAN);
  drops(g, white, w, h, far, [[44, 0.02, 1.4, 0.8, 40], [30, 0.06, 1.8, 0.95, 120], [16, 0.14, 2.3, 1, 260]], v, down, 0, 1);
  for (const p of [TITLES[view], ...PASSED]) {
    if (!p) continue;
    // x: from the middle of the screen, in parts of its short side, so a wide screen shows as much of it
    const r = side * p.r, y = (p.foot ? h * p.foot - r : h * p.y) - (s - p.at) * h * p.near * (p.at ? 1.9 : 1), x = w / 2 + side * p.x + Math.sign(p.x) * (w - side) * 0.24 - (s - p.at) * side * 0.3 * p.near * (p.at ? 1 : 0.4);
    if (y > h + r * 2.4 || y < -r * 2.4) continue;
    const to = Math.atan2(by - y, bx - x), o = { x, y, r, tilt: p.tilt, seed: p.seed, time, to, lit: 0.35 + 0.5 * warm, ...SKY, shade: tint ? deep(tint, 0.6) : SKY.shade, glow: COLD, alone: true }; // the edge is white, and next to it lies the ball's own light
    if (p.foot && tint) { const wide = r * 0.8; g.globalAlpha = 0.6 * (1 - heat); g.drawImage(soft(tint), x - wide, y + r - wide * 0.7, wide * 2, wide * 1.4); g.globalAlpha = 1; } // the ball's light on its edge
    drawBody(g, p.kind, o);
  }
  // The first world: a dark planet with thin air, far bigger than the screen.
  const e = horizon(w, h, s), { R, top, cx } = e, cy = top + R, air = HEAT[0], pulled = e.dip / (h * 0.13), calm = 1 - pulled; // near the end it is black with one sharp edge, like the land in the run
  for (const [c, much] of [[COLD, 1 - heat], [air, heat]]) if (much > 0.01) { g.globalAlpha = 0.6 * much * calm; g.drawImage(above(c), cx - R * 1.1, cy - R * 1.1, R * 2.2, R * 2.2); }
  if (view === 'dawn' && s < 0.4) for (const [wide, tall, much] of [[0.62, 0.62, 0.5], [0.3, 0.3, 0.7], [1.1, 0.05, 0.9]]) { // a light about to rise
    g.globalAlpha = much * (1 - s / 0.4); g.drawImage(soft('#ffffff'), w / 2 - side * wide, top - side * tall, side * wide * 2, side * tall * 2);
  }
  g.globalAlpha = 1; g.fillStyle = '#040405'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
  for (const [c, much] of [['#ffffff', 1 - heat], [air, heat]]) if (much > 0.01) { g.globalAlpha = (0.42 + 0.3 * heat) * much * calm; g.drawImage(within(c), cx - R, cy - R, R * 2, R * 2); }
  if (tint && heat < 1) { // lit from above by the ball
    const wide = side * 0.55; g.globalAlpha = 0.42 * (1 - heat); g.drawImage(soft(tint), bx - wide, top - wide * 0.24, wide * 2, wide * 0.6);
  }
  const flat = { ...e, dip: 0 }, step = 8;
  if (e.dip > 1) { // the sky reaches down into it
    g.globalAlpha = 1; g.fillStyle = '#020203'; g.beginPath();
    for (let px = -step; px <= w + step; px += step) g.lineTo(px, hangs(e, px, bx));
    for (let px = w + step; px >= -step; px -= step) g.lineTo(px, hangs(flat, px, bx) - 1);
    g.fill();
  }
  g.lineJoin = 'round'; g.beginPath();
  for (let px = -step; px <= w + step; px += step) g.lineTo(px, hangs(e, px, bx));
  for (const [c, wide, much] of [[air, 34, 0.28 * pulled], [air, 14, 0.8 * pulled], [heat > 0.5 ? CORE[0] : '#ffffff', 2 + 3 * pulled, 1]]) if (much > 0.01) { g.strokeStyle = c; g.lineWidth = wide; g.globalAlpha = much; g.stroke(); }
  g.lineJoin = 'miter'; g.globalAlpha = 1;
  // Its fire, deep inside: where you are going.
  const fx = cx - w * 0.02, fy = top + h * (0.34 - 0.1 * heat), fr = side * (0.35 + 0.7 * heat);
  g.globalAlpha = 0.45 * heat * calm; g.drawImage(soft(air), fx - fr, fy - fr * 0.6, fr * 2, fr * 1.2); g.globalAlpha = 1;
  if (v > 0.1) {
    drops(g, white, w, h, far, [[12, 0.8, 2.4, 0.8, 260]], v, down, 400, v);
    drops(g, beam(heat > 0 ? air : COLD), w, h, far, [[9, 1.4, 5, 0.95, 520]], v, down, 500, v * (0.4 + 0.6 * heat));
  }
}

// ---- the end: the world you got to, hanging over the numbers of the run
// foot: how far down its lower edge reaches, 0 to 1. come: 0 to 1 while it sinks into sight.
export function overEnd(g, w, h, { land, depth, tint, core, foot, come, time }) {
  const kind = worldOf(land), side = Math.min(w, h), r = side * (kind === 'hole' ? 0.4 : 0.62), x = w / 2, y = h * foot * (kind === 'orbit' ? 0.55 : 1) - r - (1 - come) * h * foot;
  grey = 0;
  drawBody(g, kind, { x, y, r, seed: depth, time, to: Math.PI / 2, lit: 0.8, links: 3, spin: time * 0.25, ...SKY, bright: core, shade: deep(tint, 0.6), glow: tint, alone: true });
  g.globalAlpha = 1;
}
