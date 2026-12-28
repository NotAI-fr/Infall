// The space look: one light in a dark world. The ball is the star, so all that
// is lit is lit by it: the near side of the planets, the edges of the ridges and
// the ground under it. Its colour and its strength are the stage.
// Speed is what you see most: every star is a point while you are slow, and is
// drawn out into a streak of light as you get faster, the nearer the longer.
// Each land is a world of its own, told by the one thing in its sky.
import { GRID } from './land.js';
import { HEAT, CORE } from './heat.js';
import { pale } from './mood.js';
import { coreOf } from './core.js';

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
const COLD = '#aab6dc', GREY = '#9a9aac';
const made = new Map();
function once(key, w, h, paint) {
  if (!made.has(key)) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    paint(c.getContext('2d'), w, h);
    made.set(key, c);
  }
  return made.get(key);
}
export const soft = (color) => once(`soft ${color}`, 96, 96, (g) => { // a round light
  const f = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [at, a] of [[0, 'aa'], [0.3, '66'], [0.6, '22'], [0.82, '08'], [1, '00']]) f.addColorStop(at, color + a);
  g.fillStyle = f; g.fillRect(0, 0, 96, 96);
});
const TIP = 24; // of the streak below: where its head is
const streak = (color, core) => once(`streak ${color}`, 256, 48, (g) => { // a hot head and a tail that thins out
  for (let x = 0; x < 256; x++) {
    const t = x < TIP ? 1 - Math.sqrt(Math.max(0, 1 - ((TIP - x) / TIP) ** 2)) : (x - TIP) / (256 - TIP), much = (1 - t) ** 1.15, half = 23 * (1 - t) ** 0.6;
    if (half < 0.3) continue;
    const f = g.createLinearGradient(0, 24 - half, 0, 24 + half), a = (v) => Math.round(255 * v * much).toString(16).padStart(2, '0');
    f.addColorStop(0, `${color}00`); f.addColorStop(0.28, color + a(0.14)); f.addColorStop(0.38, color + a(0.42)); f.addColorStop(0.42, core + a(1)); f.addColorStop(0.58, core + a(1)); f.addColorStop(0.62, color + a(0.42)); f.addColorStop(0.72, color + a(0.14)); f.addColorStop(1, `${color}00`);
    g.fillStyle = f; g.fillRect(x, 0, 1, 48);
  }
});
// Star dust: a band of soft glow, drawn out along the way you go, full of grains. It joins up with itself left and right.
const NW = 320, NH = 208;
function noise(x, y, cells) {
  const xi = Math.floor(x), yi = Math.floor(y), s = (t) => t * t * (3 - 2 * t), u = s(x - xi), v = s(y - yi), at = (i, j) => hash(wrap(i, cells) + j * 57.3 + cells * 9.1);
  return (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) + (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v;
}
const many = (x, y) => { let sum = 0; for (let o = 0, a = 0.5, c = 3; o < 5; o++, a /= 2, c *= 2) sum += a * noise((x / NW) * c, (y / NW) * c, c); return sum; };
let shape = null;
const DEEP = { [COLD]: '#35439a', [GREY]: '#5c5c70', [HEAT[0]]: '#a3123f', [HEAT[1]]: '#c23a0a', [HEAT[2]]: '#2b2bd6', [HEAT[3]]: '#3f17c4' }; // the thin outer gas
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
    g.fillStyle = '#fff';
    for (let i = 0; i < 1500; i++) { // the grains, where the dust is thick
      const x = hash(i) * NW, y = NH * (0.42 + 0.1 * Math.sin((x / NW) * TAU) + 0.3 * (hash(i + 0.3) + hash(i + 0.6) - 1)), big = hash(i + 0.9) ** 6;
      g.globalAlpha = 0.12 + 0.4 * hash(i + 0.1) ** 2; g.fillRect(x, y, 0.55 + big * 0.7, 0.55 + big * 0.5);
    }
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
  [COLD, ...HEAT].forEach((c, i) => { gas(c, i ? CORE[i - 1] : '#ffffff'); soft(c); limb(c); streak(c, i ? CORE[i - 1] : '#ffffff'); rim(c, i ? CORE[i - 1] : '#ffffff'); });
  rim(GREY, '#ffffff'); [COLD, GREY, ...HEAT].forEach(coreOf);
  gas(GREY, '#ffffff'); soft(GREY); limb(GREY); soft('#ffffff'); streak(GREY, '#ffffff'); streak('#ffffff', '#ffffff');
  paintFar(0, 0, ['rgb(4,5,10)', 'rgb(47,56,86)']);
}

// While the ground opens, it pulls: light bends towards it and what lies around sinks in.
export const pull = { x: 0, y: 0, much: 0, wide: 1 }; // where on the screen, how much, and how far it reaches
const sink = (px) => (pull.much > 0.01 ? pull.much * pull.wide * 0.3 * Math.exp(-(((px - pull.x) / (pull.wide * 0.55)) ** 2)) : 0); // pixels down
let grey = 0; // how much of the colour is gone, in a focus and before the first touch
export const setGrey = (much) => { grey = much; };
export const lamp = (color) => (grey > 0.5 ? GREY : HEAT.includes(color) ? color : COLD); // which of the painted lights to copy
export const beam = (color) => { if (color === '#ffffff') return streak(color, color); const c = lamp(color), n = HEAT.indexOf(c); return streak(c, n < 0 ? '#ffffff' : CORE[n]); };

// ---- streaks
// One layer of lights, near: how fast they pass, next to the land. Slow they are
// round points. angle: the way you fly. from, to: where on the screen, up and down.
// Each light has numbers of its own, which never change.
const chances = [];
const chance = (id) => (chances[id] ??= [hash(id), hash(id + 0.2), hash(id + 0.4), hash(id + 0.5), hash(id + 0.7), hash(id + 0.9)]);
function lightsBy(g, picture, { w, seed, count, near, left, k, dash, angle, size, reach, alpha, y }) {
  const m = g.getTransform().a, c = Math.cos(angle), s = Math.sin(angle);
  for (let i = 0; i < count; i++) {
    const id = seed + i, [place, broad, pace, height, far, glow] = chance(id), big = size * (0.6 + 0.8 * broad), long = big * 1.6 + reach * (0.45 + 0.9 * far), span = w + long + 60;
    const px = wrap(place * span * 3 - left * k * near * (0.8 + 0.4 * pace), span) - long - 20, py = y(height, px, id);
    if (py < -20) continue;
    g.globalAlpha = alpha * (0.45 + 0.55 * glow);
    if (pull.much > 0.01) { // bent round, and drawn in
      const dx = pull.x - px, dy = pull.y - py, d = Math.hypot(dx, dy) || 1, near = pull.much * Math.exp(-d / (pull.wide * 2.2)), turn = Math.atan2(-dy, -dx) - 0.7, way = Math.atan2(Math.sin(turn - angle), Math.cos(turn - angle)), a = angle + way * Math.min(1, near * 1.6), cc = Math.cos(a), ss = Math.sin(a);
      g.setTransform(m * cc, m * ss, -m * ss, m * cc, m * (px + dx * near * 0.55), m * (py + dy * near * 0.55));
      g.drawImage(picture, -big * 0.5, -big, long + 90 * near, big * 2);
      continue;
    }
    g.setTransform(m * c, m * s, -m * s, m * c, m * px, m * py);
    g.drawImage(picture, -big * 0.5, -big, long, big * 2);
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
  const goal = 0.12 + 0.62 * combo * (1 - flat);
  whirl += (goal - whirl) * (1 - Math.exp(-dt * (flat > 0.3 ? 6 : 1.6)));
  turned += whirl * dt;
  flare *= Math.exp(-dt * 3.2);
}
export function drawRush(g, { run, w, h, left, k, by, star, light, dt, combo }) {
  const fast = rate(run.dash), angle = 0.55 * Math.atan2(-run.vy, Math.max(600, run.dash));
  if (fast < 0.02) return;
  const hot = beam(light), white = beam('#ffffff'), hush = (v) => { const y = v * h * 0.72; return Math.abs(y - by) < 16 ? -99 : y; }; // never right through the ball
  struck *= Math.exp(-dt * 4); // a hit drives all of it on
  const go = fast * (1 + 0.1 * combo + 0.7 * struck), more = Math.min(1.8, Math.sqrt(w / 412));
  // Dust close by, out of focus.
  const blur = soft(lamp(light)), n = Math.round(6 * more);
  for (let i = 0; i < n; i++) {
    const size = w ** 0.5 * (0.5 + 2.2 * hash(i + 71) ** 2), long = size * (1 + 2.4 * fast), span = w + long * 4, x = wrap(hash(i + 70) * span * 3 - left * k * (0.3 + 0.5 * hash(i + 73)), span) - long * 2;
    g.globalAlpha = 0.2 + 0.2 * hash(i + 74); g.drawImage(blur, x - long, h * 0.72 * hash(i + 75) - size, long * 2, size * 2);
  }
  lightsBy(g, white, { w, seed: 300, count: Math.round((10 + 9 * fast + 2 * combo) * more), near: 0.55, left, k, dash: run.dash, angle, size: 2.1, reach: w * (0.4 + 0.07 * star) * go / more, alpha: 0.85 * clamp(fast * 2), y: hush });
  lightsBy(g, hot, { w, seed: 500, count: Math.round((6 + 2.4 * star) * more), near: 1.25, left, k, dash: run.dash, angle, size: 4 + 0.8 * star, reach: w * (0.42 + 0.2 * star) * go / more, alpha: 0.6 + 0.1 * star, y: hush });
}

// ---- what hangs in the sky
// All of them take: x, y, r, to (the way to the light), lit (0 to 1, how strong it is),
// push (how a hit moves them), time, seed, and the colours body, shade, bright, glow.
// From the combo: links (0 to 6), spin (how far the rings have turned) and flash (1 at a hit).
// They are made like the ball: a dark body with a sharp edge, lit from one side, and
// a tight glow that begins at the edge and never lies over the body.
const face = (g, { x, y, r, to, lit, shade, bright, flash = 0 }) => { // the side in the light, in two steps
  const side = (part) => { g.beginPath(); g.arc(x, y, r, to - Math.PI / 2, to + Math.PI / 2); g.ellipse(x, y, r * (1 - part), r, to, Math.PI / 2, -Math.PI / 2, true); g.fill(); }, out = 0.24 + 0.4 * lit;
  g.globalAlpha = 1;
  g.fillStyle = shade; side(out);
  g.fillStyle = bright; side(out * (0.3 + 0.2 * flash));
};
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
const RINGS = [[1.5, 0.11, 0.9], [1.74, 0.022, 0.8], [1.95, 0.05, 0.55]]; // how far out, how broad, how bright
const BODIES = {
  small(g, o) {
    const { x, y, r, to, body, bright } = o;
    g.fillStyle = body; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    face(g, o);
    g.strokeStyle = bright; g.globalAlpha = 0.9; g.lineWidth = Math.max(1, r * 0.05); g.beginPath(); g.arc(x, y, r, to - 1.3, to + 1.3); g.stroke(); g.globalAlpha = 1;
  },
  moon(g, o) { // a planet with rings, which a hit drives outwards
    const { x, y, r, to, lit, body, bright, glow, push = 0, seed = 0, links = 0, spin = 0, flash = 0 } = o, tilt = o.tilt ?? -0.42 + 0.7 * hash(seed + 3) - 0.1;
    edge(g, x, y, r, glow, 0.45 + 0.3 * lit + 0.4 * flash);
    const rings = (front) => {
      g.strokeStyle = bright;
      RINGS.forEach(([far, broad, much], i) => {
        const a = r * far * (1 + push * (0.5 + 0.35 * i)), on = clamp(links / 2 - i); // lit or not yet
        g.lineWidth = Math.max(0.7, r * broad);
        g.globalAlpha = much * (front ? 0.8 : 0.35) * (0.45 + 0.35 * on + 0.2 * lit);
        g.beginPath(); g.ellipse(x, y, a, a * 0.2, tilt, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke();
        if (on > 0.02) for (const half of [0, Math.PI]) runner(g, front, { x, y, a, b: a * 0.2, tilt, at: spin * (1.25 - 0.1 * i) + i * 2.1 + half, long: 0.9 + 0.17 * links, color: half ? bright : '#ffffff', wide: Math.max(1.6, r * Math.min(0.04, broad)), much: on * (front ? 0.95 : 0.6) * (0.6 + 0.4 * flash) });
        g.strokeStyle = bright;
      });
      g.globalAlpha = 1;
    };
    rings(false);
    g.fillStyle = body; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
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
        const on = clamp(links * 1.17 - i);
        if (on > 0.02) runner(g, front, { x, y, a, b: a * flat, tilt, at: spin * (1.3 - 0.09 * i) + i * 2.4, long: 0.8 + 0.2 * links, color: i % 3 ? bright : '#ffffff', wide: r * 0.035, much: on * (front ? 0.95 : 0.45) * (0.6 + 0.4 * flash) });
      }
      g.globalAlpha = 1;
    };
    bands(false);
    g.fillStyle = body; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    face(g, o);
    bands(true);
    const c = Math.cos(tilt), n = Math.sin(tilt);
    g.fillStyle = '#ffffff'; g.globalAlpha = 0.9; g.beginPath();
    for (let i = 0; i < 34; i++) { // the ice in them
      const far = r * (1.4 + 2.3 * hash(i + 80)), a = wrap(hash(i) * TAU + (travel * (0.7 + 0.6 * hash(i + 4))) / far + spin * 0.6, TAU), u = Math.cos(a) * far, v = Math.sin(a) * far * flat, size = Math.max(0.8, r * (0.006 + 0.014 * hash(i + 9) ** 2) * (1 + 0.7 * Math.sin(a)));
      if (a > Math.PI) continue;
      const px = x + u * c - v * n, py = y + u * n + v * c;
      g.moveTo(px + size, py); g.arc(px, py, size, 0, TAU);
    }
    g.fill();
    g.globalAlpha = 1;
  },
  meteor(g, { x, y, r, to, lit, body, shade, bright, glow, push = 0, time, seed = 0, links = 0, flash = 0 }) { // struck: it broke open from the side, and still burns inside
    const heat = clamp(links / 6), white = heat * (0.45 + 0.55 * flash);
    const hit = 0.8 + 2 * hash(seed + 2), hx = x + Math.cos(hit) * r * 0.42, hy = y + Math.sin(hit) * r * 0.42, N = 8;
    edge(g, x, y, r, glow, 0.4 + 0.25 * lit + 0.3 * heat + 0.3 * flash);
    g.fillStyle = pale(glow, grey); g.globalAlpha = 1; g.beginPath(); g.arc(x, y, r * 0.98, 0, TAU); g.fill(); g.globalAlpha = 1;
    const cut = (i) => ((i + 0.7 * hash(wrap(i, N) + seed * 3)) / N) * TAU, open = 0.02 + 0.012 * Math.sin(time * 0.7) + 1.6 * push + 0.014 * links; // a combo stokes it
    const rim = (a) => { const dx = Math.cos(a), dy = Math.sin(a), ex = hx - x, ey = hy - y, d = ex * dx + ey * dy; return -d + Math.sqrt(d * d - ex * ex - ey * ey + r * r); }; // from the hit out to the edge
    g.lineJoin = 'round';
    for (let i = 0; i < N; i++) {
      const a = cut(i) + 0.012, b = cut(i + 1) - 0.012, mid = (a + b) / 2, loose = Math.exp(-rim(mid) / r), off = r * (open + 0.45 * loose * loose), ox = hx + Math.cos(mid) * off, oy = hy + Math.sin(mid) * off;
      const at = (angle, part) => { const d = rim(angle) * part; return [ox + Math.cos(angle) * d, oy + Math.sin(angle) * d]; };
      const crack = [at(a, 1), at(a + 0.03, 0.74), at(a + 0.02, 0.6), at(a + 0.13, 0.4), at(mid, 0.3 + 0.12 * hash(i)), at(b - 0.16, 0.36), at(b - 0.04, 0.55), at(b - 0.05, 0.75), at(b, 1)], out = Array.from({ length: 7 }, (_, j) => at(b + ((a - b) * j) / 6, 1));
      const near = clamp(0.5 + 0.5 * Math.cos(mid - to));
      g.beginPath(); for (const p of [...crack, ...out]) g.lineTo(...p); g.closePath();
      g.fillStyle = body; g.fill();
      g.fillStyle = shade; g.globalAlpha = 0.2 + 0.5 * near * (0.4 + 0.6 * lit); g.fill(); g.globalAlpha = 1;
      g.beginPath(); for (const p of crack) g.lineTo(...p);
      g.strokeStyle = bright; g.globalAlpha = 1; g.lineWidth = Math.max(1.2, r * (0.026 + 0.03 * heat)); g.stroke();
      if (white > 0.03) { g.strokeStyle = '#ffffff'; g.globalAlpha = white; g.lineWidth = Math.max(1, r * 0.022); g.stroke(); g.strokeStyle = bright; }
      g.globalAlpha = 0.2 + 0.7 * near; g.beginPath(); for (const p of out) g.lineTo(...p); g.stroke(); g.globalAlpha = 1;
    }
    g.globalAlpha = 1; disc(g, hx, hy, r * (0.1 + 0.05 * heat + 0.05 * flash), '#ffffff');
    for (let i = 0; i < 7; i++) { // thrown out by it
      const a = hit + 1.5 * (hash(i + 3) - 0.5), far = r * (0.75 + 1.5 * hash(i + 11) + 0.1 * Math.sin(time * 0.3 + i)) * (1 + push), px = hx + Math.cos(a) * far, py = hy + Math.sin(a) * far, d = r * (0.03 + 0.09 * hash(i + 31) ** 2);
      g.fillStyle = body; g.strokeStyle = bright; g.lineWidth = 1;
      g.beginPath(); for (let j = 0; j < 5; j++) { const c = (j / 5) * TAU + a * 2 + time * 0.2; g.lineTo(px + Math.cos(c) * d * (0.8 + 0.7 * hash(i * 3 + j)), py + Math.sin(c) * d * (0.7 + 0.5 * hash(i + j))); } g.closePath();
      g.fill(); g.globalAlpha = 0.8; g.stroke(); g.globalAlpha = 1;
    }
  },
  orbit(g, { x, y, r, to, body, shade, bright, glow, lit, push = 0, time, links = 0, spin = 0, flash = 0 }) { // a sun so near that it does not fit, eclipsed: a black disc with a burning edge
    const heat = clamp(links / 6), m = g.getTransform(), ray = beam(glow);
    edge(g, x, y, r, glow, 0.7 + 0.3 * lit + 0.3 * flash);
    // Its flares stand in groups. They are short until a combo feeds them, and every hit throws them out.
    for (let i = 0; i < 18; i++) {
      const a = (Math.floor(i / 3) / 6) * TAU + 0.13 * (i % 3) + 0.4 * hash(Math.floor(i / 3)) + 0.04 * spin, tall = i % 3 === 1 ? 1 : 0.55, long = r * tall * (0.12 + 0.03 * Math.sin(time * 1.3 + i) + 0.34 * heat + 0.22 * flash + push), size = r * 0.03 * (0.6 + 0.4 * tall), c = Math.cos(a), s = Math.sin(a);
      if (y + s * r < -r * 0.3) continue;
      g.globalAlpha = 0.95;
      g.setTransform(m.a * c, m.a * s, -m.a * s, m.a * c, m.a * (x + c * r * 0.985), m.a * (y + s * r * 0.985));
      g.drawImage(ray, 0, -size, long, size * 2);
    }
    g.setTransform(m); g.globalAlpha = 1;
    // The edge is broad on the side towards you, and a thin line all round.
    const wide = 0.018 + 0.012 * lit + 0.014 * flash;
    disc(g, x, y, r, bright);
    disc(g, x - Math.cos(to) * r * wide, y - Math.sin(to) * r * wide, r * (0.994 - wide), shade);
    disc(g, x - Math.cos(to) * r * wide * 1.7, y - Math.sin(to) * r * wide * 1.7, r * (0.994 - wide * 1.7), body);
    // Round and round it go the paths of two others, each with its own small world.
    g.lineWidth = 1.2;
    for (let i = 0; i < 2; i++) {
      const a = r * (1.3 + 0.3 * i) * (1 + push), at = 2.2 + time * (0.22 - 0.05 * i) + spin * (0.8 - 0.12 * i) + i * 1.9, on = clamp(links / 3 - i), px = x + Math.cos(at) * a, py = y + Math.sin(at) * a;
      g.strokeStyle = bright; g.lineWidth = 1.2; g.globalAlpha = 0.25; g.beginPath(); g.arc(x, y, a, 0, TAU); g.stroke();
      if (on > 0.02) for (const front of [false, true]) runner(g, front, { x, y, a, b: a, tilt: 0, at, long: 0.8 + 0.25 * links, color: i ? bright : '#ffffff', wide: 3, much: on * (0.65 + 0.35 * flash) });
      g.globalAlpha = 1; disc(g, px, py, r * (0.016 + 0.006 * on), bright);
    }
    g.globalAlpha = 1;
  },
  hole(g, { x, y, r, bright, glow, lit, push = 0, time, links = 0, spin = 0, flash = 0 }) { // light that falls in, bent up and over by it
    edge(g, x, y, r * 1.12, glow, 0.7 + 0.3 * flash);
    const tilt = -0.2, wide = 1 + push * 0.9;
    const band = (front) => { // the disc of light, seen almost from the side
      for (let i = 0; i < 5; i++) {
        const a = r * (1.5 + 0.36 * i) * wide, hot = 1 - i / 5, on = clamp(links * 0.84 - i);
        g.strokeStyle = i < 2 ? bright : pale(glow, grey); g.lineWidth = r * (i % 2 ? 0.035 : 0.1); g.globalAlpha = (0.35 + 0.6 * hot) * (0.55 + 0.45 * on);
        g.beginPath(); g.ellipse(x, y, a, a * 0.13, tilt, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke();
        if (on > 0.02) runner(g, front, { x, y, a, b: a * 0.13, tilt, at: spin * (1.6 - 0.1 * i) + i * 2.4, long: 1 + 0.2 * links, color: i % 2 ? bright : '#ffffff', wide: r * 0.045, much: on * (0.65 + 0.35 * flash) });
      }
      g.globalAlpha = 1;
    };
    band(false);
    for (let i = 0; i < 3; i++) { // its far side, seen over the top and, thinner, below
      const far = r * (1.1 + 0.13 * i) * (1 + push * 0.4);
      g.strokeStyle = i < 2 ? bright : pale(glow, grey); g.lineWidth = r * (0.09 - 0.02 * i); g.globalAlpha = 0.95 - 0.25 * i;
      g.beginPath(); g.ellipse(x, y, far, far * (1 - 0.02 * i), tilt, Math.PI * 1.0, TAU); g.stroke();
      if (i > 0) continue;
      g.lineWidth = r * 0.045; g.beginPath(); g.ellipse(x, y, r * (1.05 + 0.055 * i), r * (1.05 + 0.055 * i), tilt, 0, Math.PI); g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, r * (0.022 + 0.008 * links + 0.03 * flash * clamp(links))); g.globalAlpha = 0.9; g.beginPath(); g.arc(x, y, r * 1.02, 0, TAU); g.stroke(); g.globalAlpha = 1;
    band(true);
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
    g.globalAlpha = clamp(much * (0.34 + 0.03 * full + 0.03 * star));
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
  swapped += dt;
  turn(dt, combo, flat);
  // What hardly moves is painted small, only when its colours change, and copied once.
  const wide = Math.max(w, h * 0.95) * 1.7, push = heave(w * 0.5, 5), up0 = Math.max(0, push);
  paintFar(star, combo * (1 - flat) - 3 * flat, color);
  const top = -h * 0.3 * up0, high = h * (1 + 0.5 * up0), part = clamp((foot - top) / high); // no more of it than shows above the land
  for (let x = -wrap(left * 0.0035, wide); x < w; x += wide) g.drawImage(farSky, 0, 0, NW, NH * part, x, top, wide + 1, high * part);

  const fast = rate(dash), angle = 0.4 * Math.atan2(-vy, Math.max(600, dash)), white = streak('#ffffff', '#ffffff');
  STARS.forEach(([count, near, size, much, long], n) => lightsBy(g, white, { w, seed: n * 60, count: Math.round(count * clamp(Math.sqrt(w / 412), 1, 1.8)), near, left, k: 0.2, dash, angle, size, reach: w * long * fast * (1 + 0.16 * star * star), alpha: much, y: (v, px) => v * h * 0.7 + lift * 0.03 - 0.35 * h * heave(px, 5) }));

  const drawn = (o) => { const n = 0.16 * pull.much; return n > 0.002 ? { ...o, x: o.x + (pull.x - o.x) * n, y: o.y + (pull.y - o.y) * n } : o; }; // the pull reaches them too
  const pop = 1 + 0.035 * flare * (1 - flat); // a hit goes through them too
  const shown = (o) => ({ time, to: Math.atan2(by - o.y, bx - o.x), lit: clamp(star / 4), body: color[0], shade: color[1], bright: color[2], glow, push: heave(o.x, 3), links: combo * (1 - flat), spin: turned, flash: flare * (1 - flat), ...drawn({ ...o, r: o.r * pop }) });
  const grow = 0.5 + 0.5 * clamp(swapped / 1.1) ** 0.5, up = lift * 0.1;
  if (kind === 'orbit') drawBody(g, kind, shown({ x: w * 0.84, y: h * 0.17 + up, r: side * 0.56 * grow }));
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
  for (let n = Math.floor(off / gap) - 1; n * gap < off + w + 80; n++) {
    const r = side * (0.018 + 0.04 * hash(n + 0.1)), x = n * gap - off + gap * 0.5 * hash(n + 0.8);
    if (x > -r && x < w + r) drawBody(g, 'small', shown({ x, y: h * (0.08 + 0.42 * hash(n + 0.5)) + lift * 0.15 - 0.6 * h * heave(x, 2), r }));
  }

  function shower() { // others come down too, and light the horizon where they hit
    const p = beam(glow), m = g.getTransform().a, a = 1.05, c = Math.cos(a), s = Math.sin(a);
    for (let i = 0; i < 4; i++) {
      const every = 2.3 + 0.9 * i, turn = Math.floor(time / every + i * 0.37), t = (time / every + i * 0.37 - turn) * every / 0.55, land = w * (0.15 + 1.1 * hash(turn * 3.1 + i)), foot = h * 0.66;
      if (t < 1) { // it flies from the right, down to the left
        const y = foot * t, x = land + (foot - y) * 0.57, big = 5 + 6 * hash(i + turn), long = h * 0.3;
        g.globalAlpha = 0.95; g.setTransform(m * c, -m * s, m * s, m * c, m * x, m * y); g.drawImage(p, -big * 0.5, -big, long, big * 2);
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
export function drawGround(g, { course, dash, left, right, k, w, h, bx, sx, sy, color, light, star, dt, bright = 1 }) {
  const a = Math.max(0, Math.floor((left - course.from) / GRID)), b = Math.ceil((right - course.from) / GRID);
  course.build(right + GRID * 2);
  edgeHit += dt;
  const px = (i) => sx(course.from + i * GRID), n = HEAT.indexOf(lamp(light)), hot = n < 0 ? '#ffffff' : CORE[n];
  const surface = () => { g.beginPath(); for (let i = a; i <= b; i++) g.lineTo(px(i), sy(course.height(i)) + sink(px(i))); };
  g.fillStyle = color[5];
  surface(); g.lineTo(px(b), h); g.lineTo(px(a), h); g.fill();
  // One picture of the edge, in slices that lean with the land. They meet on whole pixels, so no seams show.
  const m = g.getTransform().a, picture = rim(lamp(light), hot), step = Math.max(12, w / 50), scale = (0.62 + 0.09 * star) * Math.min(1.25, h / 800 + 0.15), ground = (x) => sy(course.ground(left + x / k)) + sink(x);
  let x0 = 0, y0 = ground(0);
  for (let x = step; x0 < w; x += step) {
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
    if (y > h + 10 || hash(id + 0.4) < 0.12) continue;
    const slope = -Math.atan((course.ground(at + 300) - course.ground(at)) / 300), long = (320 + dash * 0.13) * (0.6 + 0.7 * hash(id + 0.6)) * k, size = (21 - 4 * lane) * k, c = Math.cos(slope), s = Math.sin(slope);
    g.globalAlpha = (0.95 - 0.2 * lane) * (0.6 + 0.1 * star);
    g.setTransform(m * c, m * s, -m * s, m * c, m * x, m * y);
    g.drawImage(p, 0, -size, long, size * 2);
  }
  g.setTransform(m, 0, 0, m, 0, 0);
  g.globalAlpha = 1;
  g.strokeStyle = pale(hot, grey); g.lineWidth = 2.4; g.lineJoin = 'round';
  surface(); g.stroke();
}
// Dust off the land, lit by the ball: soft, and it spreads as it dies.
export function drawPuff(g, x, y, k, life, light) {
  const r = (45 + 150 * (0.6 - life)) * k;
  g.globalAlpha = clamp(life * 1.6) * 0.6;
  g.drawImage(soft(lamp(light)), x - r, y - r, r * 2, r * 2);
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
      g.drawImage(picture, -size * 0.5, -size, long, size * 2);
    }
  });
  g.setTransform(m, 0, 0, m, 0, 0); g.globalAlpha = 1;
}
const LEAN = 0.42; // the way of the fall
const PASSED = [ // the worlds you fall past: when, where, how big, how near
  { kind: 'moon', at: 0, x: 0.24, y: 0.2, r: 0.1, near: 0.5, tilt: -0.32 },
  { kind: 'small', at: 0, x: 0.84, y: 0.12, r: 0.035, near: 0.25 },
  { kind: 'meteor', at: 0.36, x: 0.86, y: 0.5, r: 0.2, near: 2.6, seed: 2 },
  { kind: 'small', at: 0.45, x: 0.14, y: 0.5, r: 0.07, near: 3.4 },
  { kind: 'moon', at: 0.6, x: 0.12, y: 0.55, r: 0.26, near: 3.2, tilt: 0.3 },
];
const SKY = { body: '#0c1024', shade: '#2f3d78', bright: '#cdd8ff' };
// What the start leads into: the light of the first stage, the one you land with.
export const ENTRY = { light: HEAT[0], core: CORE[0], deep: '#3d0d0c' };
// s: 0 to 1, the way down. v: how fast, 0 to 1. far: how far it fell, in pixels. warm: the fire of the ball.
export function fallBack(g, w, h, { s, v, far, bx, by, warm, time }) {
  grey = 0;
  const side = Math.min(w, h), heat = smooth((s - 0.45) / 0.35);
  g.fillStyle = '#02030a'; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.65 * (1 - heat); g.drawImage(gas(COLD, '#ffffff'), -w * 0.6, h * 0.02 - far * 0.02, w * 2.6, h * 0.85);
  if (heat > 0) { g.globalAlpha = 0.8 * heat; g.drawImage(gas(HEAT[0], CORE[0]), -w * 0.6, h * 0.02 - far * 0.02, w * 2.6, h * 0.95); }
  g.globalAlpha = 1;
  const white = beam('#ffffff'), down = Math.atan2(1, LEAN);
  drops(g, white, w, h, far, [[44, 0.02, 1.4, 0.8, 40], [30, 0.06, 1.8, 0.95, 120], [16, 0.14, 2.3, 1, 260]], v, down, 0, 1);
  for (const p of PASSED) {
    const y = h * p.y - (s - p.at) * h * p.near * (p.at ? 1.9 : 1), x = w * p.x - (s - p.at) * w * 0.3 * p.near * (p.at ? 1 : 0.4), r = side * p.r;
    if (y > h + r * 2.4 || y < -r * 2.4) continue;
    drawBody(g, p.kind, { x, y, r, tilt: p.tilt, seed: p.seed, time, to: Math.atan2(by - y, bx - x), lit: 0.35 + 0.5 * warm, ...SKY, glow: COLD });
  }
  // The first world: a dark planet with glowing air, its fire already showing.
  const near = 1 + 2.4 * smooth(s / 0.85), R = Math.max(w, h) * 0.95 * near, top = h * 0.84 - h * 0.62 * smooth((s - 0.08) / 0.8), cx = w * 0.56, cy = top + R, air = HEAT[0];
  g.globalAlpha = 0.9 * (1 - heat); g.drawImage(soft(COLD), cx - R * 1.24, cy - R * 1.24, R * 2.48, R * 2.48);
  g.globalAlpha = 0.35 + 0.65 * heat; g.drawImage(soft(air), cx - R * 1.24, cy - R * 1.24, R * 2.48, R * 2.48);
  g.globalAlpha = 1; g.fillStyle = '#05060f'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
  for (const [deep, much] of [[5, 0.6], [17, 0.34], [36, 0.18], [64, 0.09]]) { g.strokeStyle = heat > 0.5 ? air : '#7f93e0'; g.globalAlpha = much; g.lineWidth = 14 + deep * 0.4; g.beginPath(); g.arc(cx, cy, R - deep, -2.7, -0.45); g.stroke(); }
  g.globalAlpha = 1; g.strokeStyle = heat > 0.5 ? CORE[0] : '#eaf0ff'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.stroke();
  // Its fire, deep inside: where you are going.
  const fx = cx - w * 0.02, fy = top + h * (0.34 - 0.1 * heat), fr = side * (0.35 + 0.7 * heat);
  g.globalAlpha = 0.35 + 0.65 * heat; g.drawImage(soft(air), fx - fr, fy - fr * 0.6, fr * 2, fr * 1.2); g.globalAlpha = 1;
  if (v > 0.1) {
    drops(g, white, w, h, far, [[12, 0.8, 2.4, 0.8, 260]], v, down, 400, v);
    drops(g, beam(heat > 0 ? air : COLD), w, h, far, [[9, 1.4, 5, 0.95, 520]], v, down, 500, v * (0.4 + 0.6 * heat));
  }
}
