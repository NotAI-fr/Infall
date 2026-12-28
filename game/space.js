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
const soft = (color) => once(`soft ${color}`, 96, 96, (g) => { // a round light
  const f = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [at, a] of [[0, 'aa'], [0.3, '66'], [0.6, '22'], [0.82, '08'], [1, '00']]) f.addColorStop(at, color + a);
  g.fillStyle = f; g.fillRect(0, 0, 96, 96);
});
const TIP = 24; // of the streak below: where its head is
const streak = (color, core) => once(`streak ${color}`, 256, 48, (g) => { // a hot head and a tail that thins out
  for (let x = 0; x < 256; x++) {
    const t = x < TIP ? 1 - Math.sqrt(Math.max(0, 1 - ((TIP - x) / TIP) ** 2)) : (x - TIP) / (256 - TIP), much = (1 - t) ** 1.5, half = 23 * (1 - t) ** 0.7;
    if (half < 0.3) continue;
    const f = g.createLinearGradient(0, 24 - half, 0, 24 + half), a = (v) => Math.round(255 * v * much).toString(16).padStart(2, '0');
    f.addColorStop(0, `${color}00`); f.addColorStop(0.3, color + a(0.16)); f.addColorStop(0.42, color + a(0.6)); f.addColorStop(0.5, core + a(1)); f.addColorStop(0.58, color + a(0.6)); f.addColorStop(0.7, color + a(0.16)); f.addColorStop(1, `${color}00`);
    g.fillStyle = f; g.fillRect(x, 0, 1, 48);
  }
});
// Glowing gas. It joins up with itself left and right.
const NW = 224, NH = 144;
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
        const v = many(x + 90 * many(x + 40, y + 20), y + 70 * many(x + 130, y + 80)), band = Math.exp(-(((y / NH - 0.43 - 0.13 * Math.sin((x / NW) * TAU)) / 0.3) ** 2));
        shape[y * NW + x] = clamp((v - 0.3) * 2.6) ** 1.5 * band;
      }
    }
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), a = rgb(DEEP[color]), b = rgb(color), hotter = rgb(core), p = g.createImageData(NW, NH);
    for (let i = 0; i < shape.length; i++) {
      const v = shape[i], warm = clamp(v * 1.7 - 0.1), hot = clamp((v - 0.55) * 1.5);
      for (let c = 0; c < 3; c++) { const mid = a[c] + (b[c] - a[c]) * warm; p.data[i * 4 + c] = mid + (hotter[c] - mid) * hot * 0.7; }
      p.data[i * 4 + 3] = 255 * Math.min(0.9, v * 1.1);
    }
    g.putImageData(p, 0, 0);
  });
}
export function ready() { // all of it before the run, so nothing is painted in play
  [COLD, ...HEAT].forEach((c, i) => { gas(c, i ? CORE[i - 1] : '#ffffff'); soft(c); streak(c, i ? CORE[i - 1] : '#ffffff'); });
  gas(GREY, '#ffffff'); soft(GREY); soft('#ffffff'); streak(GREY, '#ffffff'); streak('#ffffff', '#ffffff');
  paintFar(0, 0, ['rgb(4,5,10)', 'rgb(47,56,86)']);
}

let grey = 0; // how much of the colour is gone, in a focus and before the first touch
const lamp = (color) => (grey > 0.5 ? GREY : HEAT.includes(color) ? color : COLD); // which of the painted lights to copy
const beam = (color) => { const c = lamp(color), n = HEAT.indexOf(c); return streak(c, n < 0 ? '#ffffff' : CORE[n]); };

// ---- streaks
// One layer of lights, near: how fast they pass, next to the land. Slow they are
// round points. angle: the way you fly. from, to: where on the screen, up and down.
function lightsBy(g, picture, { w, seed, count, near, left, k, dash, angle, size, reach, alpha, y }) {
  const m = g.getTransform().a, c = Math.cos(angle), s = Math.sin(angle);
  for (let i = 0; i < count; i++) {
    const id = seed + i, big = size * (0.6 + 0.8 * hash(id + 0.2)), long = big * 1.6 + reach * (0.45 + 0.9 * hash(id + 0.7)), span = w + long + 60;
    const px = wrap(hash(id) * span * 3 - left * k * near * (0.8 + 0.4 * hash(id + 0.4)), span) - long - 20, py = y(hash(id + 0.5), px, id);
    if (py < -20) continue;
    g.globalAlpha = alpha * (0.45 + 0.55 * hash(id + 0.9));
    g.setTransform(m * c, m * s, -m * s, m * c, m * px, m * py);
    g.drawImage(picture, -big * 0.5, -big, long, big * 2);
  }
  g.setTransform(m, 0, 0, m, 0, 0);
  g.globalAlpha = 1;
}
const rate = (dash) => clamp((dash - 1800) / 7500, 0, 1.25);
// In front of the hills and behind the ball: the near ones, which carry the speed.
export function drawRush(g, { run, w, h, left, k, by, star, light }) {
  const fast = rate(run.dash), angle = 0.55 * Math.atan2(-run.vy, Math.max(600, run.dash));
  if (fast < 0.02) return;
  const hot = beam(light), white = streak('#ffffff', '#ffffff'), hush = (v) => { const y = v * h * 0.72; return Math.abs(y - by) < 16 ? -99 : y; }; // never right through the ball
  lightsBy(g, white, { w, seed: 300, count: 12 + Math.round(10 * fast), near: 0.55, left, k, dash: run.dash, angle, size: 2.4, reach: w * (0.34 + 0.05 * star) * fast, alpha: 0.7 * clamp(fast * 2), y: hush });
  lightsBy(g, hot, { w, seed: 500, count: 7 + Math.round(2.5 * star), near: 1.25, left, k, dash: run.dash, angle, size: 5 + 0.9 * star, reach: w * (0.3 + 0.16 * star) * fast, alpha: 0.5 + 0.11 * star, y: hush });
}

// ---- what hangs in the sky
// All of them take: x, y, r, to (the way to the light), lit (0 to 1, how strong it is),
// push (how a hit moves them), time, seed, and the colours body, shade, bright, glow.
const face = (g, { x, y, r, to, lit, shade, bright }) => { // the side in the light, in three steps
  const side = (part) => { g.beginPath(); g.arc(x, y, r, to - Math.PI / 2, to + Math.PI / 2); g.ellipse(x, y, r * (1 - part), r, to, Math.PI / 2, -Math.PI / 2, true); g.fill(); }, out = 0.28 + 0.6 * lit;
  g.fillStyle = shade; g.globalAlpha = 0.7; side(out);
  g.fillStyle = bright; g.globalAlpha = 0.35; side(out * 0.58);
  g.globalAlpha = 0.95; side(out * 0.2);
  g.globalAlpha = 1;
};
const halo = (g, x, y, r, color, much) => { g.globalAlpha = much; g.drawImage(soft(color === '#ffffff' ? color : lamp(color)), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; };
const RINGS = [[1.42, 0.05, 0.5], [1.6, 0.13, 0.85], [1.83, 0.03, 0.45], [1.98, 0.08, 0.6], [2.2, 0.02, 0.35]]; // how far out, how broad, how bright
const BODIES = {
  small(g, o) {
    const { x, y, r, to, body, bright } = o;
    g.fillStyle = body; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    face(g, o);
    g.strokeStyle = bright; g.globalAlpha = 0.9; g.lineWidth = Math.max(1, r * 0.05); g.beginPath(); g.arc(x, y, r, to - 1.3, to + 1.3); g.stroke(); g.globalAlpha = 1;
  },
  moon(g, o) { // a planet with rings, which a hit drives outwards
    const { x, y, r, to, lit, body, bright, glow, push = 0, seed = 0 } = o, tilt = o.tilt ?? -0.42 + 0.7 * hash(seed + 3) - 0.1;
    halo(g, x + Math.cos(to) * r * 0.45, y + Math.sin(to) * r * 0.45, r * (2 + 0.8 * lit), glow, 0.35 + 0.35 * lit);
    const rings = (front) => {
      g.strokeStyle = bright;
      RINGS.forEach(([far, broad, much], i) => {
        const a = r * far * (1 + push * (0.5 + 0.35 * i));
        g.lineWidth = Math.max(0.7, r * broad);
        g.globalAlpha = much * (front ? 0.7 : 0.28) * (0.55 + 0.45 * lit);
        g.beginPath(); g.ellipse(x, y, a, a * 0.2, tilt, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke();
      });
      g.globalAlpha = 1;
    };
    rings(false);
    g.fillStyle = body; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    face(g, o);
    rings(true);
  },
  skim(g, o) { // under the rings of a giant: bands of ice across the whole sky, which rush round with you
    const { x, y, r, to, lit, body, bright, shade, glow, push = 0, travel = 0 } = o, tilt = 0.16, flat = 0.3;
    halo(g, x + Math.cos(to) * r * 0.5, y + Math.sin(to) * r * 0.5, r * 2.2, glow, 0.45 + 0.3 * lit);
    const bands = (front) => {
      for (let i = 0; i < 13; i++) {
        const a = r * (1.35 + 0.2 * i + 0.1 * hash(i)) * (1 + push * (0.3 + 0.05 * i)), v = hash(i + 41);
        g.strokeStyle = v > 0.6 ? bright : v > 0.3 ? pale(glow, grey) : shade; g.lineWidth = r * (0.015 + 0.12 * hash(i + 23) ** 2); g.globalAlpha = (front ? 0.62 : 0.25) * (0.35 + 0.65 * v) * (0.6 + 0.4 * lit);
        g.beginPath(); g.ellipse(x, y, a, a * flat, tilt, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke();
      }
      g.globalAlpha = 1;
    };
    bands(false);
    g.fillStyle = body; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    face(g, o);
    bands(true);
    const spark = soft('#ffffff'), c = Math.cos(tilt), n = Math.sin(tilt);
    for (let i = 0; i < 46; i++) { // the ice in them
      const far = r * (1.35 + 2.6 * hash(i + 80)), a = wrap(hash(i) * TAU + (travel * (0.7 + 0.6 * hash(i + 4))) / far, TAU), u = Math.cos(a) * far, v = Math.sin(a) * far * flat, size = r * (0.012 + 0.03 * hash(i + 9)) * (1 + 0.7 * Math.sin(a));
      if (a > Math.PI) continue;
      const px = x + u * c - v * n, py = y + u * n + v * c;
      g.globalAlpha = 0.9; g.drawImage(spark, px - size * 3, py - size * 3, size * 6, size * 6);
    }
    g.globalAlpha = 1;
  },
  meteor(g, { x, y, r, to, lit, body, shade, bright, glow, push = 0, time, seed = 0 }) { // struck: it broke open from the side, and still burns inside
    const hit = 0.8 + 2 * hash(seed + 2), hx = x + Math.cos(hit) * r * 0.42, hy = y + Math.sin(hit) * r * 0.42, N = 8;
    halo(g, hx, hy, r * (2.2 + 0.5 * lit), glow, 0.6 + 0.35 * lit);
    g.fillStyle = pale(glow, grey); g.globalAlpha = 0.55; g.beginPath(); g.arc(x, y, r * 0.98, 0, TAU); g.fill(); g.globalAlpha = 1;
    const cut = (i) => ((i + 0.7 * hash(wrap(i, N) + seed * 3)) / N) * TAU, open = 0.02 + 0.012 * Math.sin(time * 0.7) + 1.6 * push;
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
      g.strokeStyle = pale(glow, grey); g.globalAlpha = 0.35; g.lineWidth = r * 0.07; g.stroke();
      g.strokeStyle = bright; g.globalAlpha = 1; g.lineWidth = Math.max(1.2, r * 0.026); g.stroke();
      g.globalAlpha = 0.2 + 0.7 * near; g.beginPath(); for (const p of out) g.lineTo(...p); g.stroke(); g.globalAlpha = 1;
    }
    halo(g, hx, hy, r * 0.5, '#ffffff', 0.9);
    for (let i = 0; i < 15; i++) { // thrown out by it
      const a = hit + 1.5 * (hash(i + 3) - 0.5), far = r * (0.75 + 1.5 * hash(i + 11) + 0.1 * Math.sin(time * 0.3 + i)) * (1 + push), px = hx + Math.cos(a) * far, py = hy + Math.sin(a) * far, d = r * (0.03 + 0.09 * hash(i + 31) ** 2);
      g.fillStyle = body; g.strokeStyle = bright; g.lineWidth = 1;
      g.beginPath(); for (let j = 0; j < 5; j++) { const c = (j / 5) * TAU + a * 2 + time * 0.2; g.lineTo(px + Math.cos(c) * d * (0.8 + 0.7 * hash(i * 3 + j)), py + Math.sin(c) * d * (0.7 + 0.5 * hash(i + j))); } g.closePath();
      g.fill(); g.globalAlpha = 0.8; g.stroke(); g.globalAlpha = 1;
    }
  },
  orbit(g, { x, y, r, body, shade, bright, glow, lit, push = 0, time }) { // a sun so near that it does not fit, eclipsed: only its rim burns
    halo(g, x, y, r * 1.9, glow, 0.95);
    const ray = beam(glow), m = g.getTransform();
    for (let i = 0; i < 44; i++) { // its corona
      const a = (i / 44) * TAU + 0.015 * time + 0.06 * hash(i), beat = 0.75 + 0.25 * Math.sin(time * (0.5 + hash(i + 2)) + i), long = r * ((0.16 + 0.5 * hash(i) ** 2) * beat + 1.4 * push), size = r * (0.05 + 0.05 * hash(i + 7)), c = Math.cos(a), s = Math.sin(a);
      if (y + s * r < -r * 0.3) continue;
      g.globalAlpha = 0.35 + 0.35 * lit;
      g.setTransform(m.a * c, m.a * s, -m.a * s, m.a * c, m.a * (x + c * r * 0.97), m.a * (y + s * r * 0.97));
      g.drawImage(ray, 0, -size, long, size * 2);
    }
    g.setTransform(m);
    g.globalAlpha = 1; g.fillStyle = bright; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = shade; g.beginPath(); g.arc(x, y, r * 0.982, 0, TAU); g.fill();
    g.fillStyle = body;
    for (const [far, a] of [[0.955, 0.5], [0.91, 0.6], [0.84, 0.8]]) { g.globalAlpha = a; g.beginPath(); g.arc(x, y, r * far, 0, TAU); g.fill(); }
    // Round and round it go the paths of others, each with its own small world.
    g.strokeStyle = bright; g.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      const a = r * (1.22 + 0.24 * i) * (1 + push), at = 2.2 + time * (0.22 - 0.05 * i) + i * 1.9, px = x + Math.cos(at) * a, py = y + Math.sin(at) * a;
      g.globalAlpha = 0.32; g.beginPath(); g.arc(x, y, a, 0, TAU); g.stroke();
      g.globalAlpha = 0.9; g.lineWidth = 2; g.beginPath(); g.arc(x, y, a, at - 0.35, at); g.stroke(); g.lineWidth = 1.2;
      g.fillStyle = bright; g.globalAlpha = 1; g.beginPath(); g.arc(px, py, r * 0.013, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  },
  hole(g, { x, y, r, bright, glow, lit, push = 0, time }) { // light that falls in, bent up and over by it
    halo(g, x, y, r * (3 + lit), glow, 0.6 + 0.3 * lit);
    const tilt = -0.2, wide = 1 + push * 0.9;
    const band = (front) => { // the disc of light, seen almost from the side
      for (let i = 0; i < 9; i++) {
        const a = r * (1.45 + 0.21 * i) * wide, hot = 1 - i / 9;
        g.strokeStyle = i < 3 ? bright : pale(glow, grey); g.lineWidth = r * (0.045 + 0.1 * hash(i + 2)) ; g.globalAlpha = (0.25 + 0.7 * hot) * (0.75 + 0.25 * lit);
        g.beginPath(); g.ellipse(x, y, a, a * 0.13, tilt, front ? 0 : Math.PI, front ? Math.PI : TAU); g.stroke();
      }
      g.globalAlpha = 1;
    };
    band(false);
    for (let i = 0; i < 6; i++) { // its far side, seen over the top and, thinner, below
      const far = r * (1.09 + 0.1 * i) * (1 + push * 0.4);
      g.strokeStyle = i < 2 ? bright : pale(glow, grey); g.lineWidth = r * 0.1; g.globalAlpha = 0.85 - 0.13 * i;
      g.beginPath(); g.ellipse(x, y, far, far * (1 - 0.02 * i), tilt, Math.PI * 1.0, TAU); g.stroke();
      if (i > 2) continue;
      g.lineWidth = r * 0.045; g.beginPath(); g.ellipse(x, y, r * (1.05 + 0.055 * i), r * (1.05 + 0.055 * i), tilt, 0, Math.PI); g.stroke();
    }
    g.globalAlpha = 1;
    g.fillStyle = '#000'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, r * 0.022); g.globalAlpha = 0.9; g.beginPath(); g.arc(x, y, r * 1.02, 0, TAU); g.stroke(); g.globalAlpha = 1;
    band(true);
    // Stars pulled out into arcs around it.
    g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = 1.2;
    for (let i = 0; i < 18; i++) { const far = r * (2 + 2.6 * hash(i + 60)), a = hash(i) * TAU + (time * 0.5) / (far / r), l = 0.5 / (far / r); g.globalAlpha = 0.75 * (1 - far / (r * 5)); g.beginPath(); g.arc(x, y, far, a, a + l + 0.35 * push); g.stroke(); }
    g.lineCap = 'butt'; g.globalAlpha = 1;
  },
};
export const drawBody = (g, kind, o) => BODIES[kind](g, { time: 0, ...o });

// ---- the sky
// heave: how a hit lifts a place. combo: 0 to 6. flat: 1 after a miss. star: 0 to 4, the stage, eased.
const STARS = [[32, 0.012, 1.5, 0.75, 0.02], [20, 0.035, 2.1, 0.9, 0.07], [11, 0.09, 2.8, 1, 0.16]]; // how many, how near, how big, how bright, how long at full speed
const farSky = document.createElement('canvas');
let farKey = '';
function paintFar(star, full, color) {
  const key = `${color[0]}${color[1]}${Math.round(star * 24)} ${Math.round(full * 2)} ${grey > 0.5}`;
  if (key === farKey) return;
  farKey = key;
  if (farSky.width !== NW) { farSky.width = NW; farSky.height = NH; }
  const g = farSky.getContext('2d', { alpha: false }), low = clamp(Math.floor(star), 0, 4), part = star - low;
  g.globalAlpha = 1; g.fillStyle = color[0]; g.fillRect(0, 0, NW, NH);
  for (const [n, much] of [[low, 1 - part], [low + 1, part]]) { // in the colours of the two stages the ball is between
    if (much < 0.03 || n > 4) continue;
    g.globalAlpha = clamp(much * (0.62 + 0.04 * full + 0.04 * star));
    g.drawImage(grey > 0.5 ? gas(GREY, '#ffffff') : gas(n ? HEAT[n - 1] : COLD, n ? CORE[n - 1] : '#ffffff'), 0, -NH * 0.1, NW, NH * 0.86);
  }
  g.globalAlpha = 1;
  const air = g.createLinearGradient(0, NH * 0.42, 0, NH * 0.8);
  air.addColorStop(0, see(color[1], 0)); air.addColorStop(1, see(color[1], 0.85));
  g.fillStyle = air; g.fillRect(0, NH * 0.42, NW, NH * 0.6);
}
const edge = new Float32Array(200);
let world = '', swapped = 9;
export function resetSpace() { world = ''; }
export function drawSky(g, { w, h, foot, grey: gone = 0, bx, by, left, k, lift, dt, time, combo, flat, star, dash, vy, color, glow, land, depth, heave }) {
  grey = gone;
  const kind = worldOf(land), side = Math.min(w, h);
  if (kind !== world) { swapped = world ? 0 : 9; world = kind; }
  swapped += dt;
  // What hardly moves is painted small, only when its colours change, and copied once.
  const wide = Math.max(w, h * 0.95) * 1.7, push = heave(w * 0.5, 5), up0 = Math.max(0, push);
  paintFar(star, combo * (1 - flat) - 3 * flat, color);
  for (let x = -wrap(left * 0.0035, wide); x < w; x += wide) g.drawImage(farSky, x, -h * 0.3 * up0, wide + 1, h * (1 + 0.5 * up0));

  const fast = rate(dash), angle = 0.4 * Math.atan2(-vy, Math.max(600, dash)), white = streak('#ffffff', '#ffffff');
  STARS.forEach(([count, near, size, much, long], n) => lightsBy(g, white, { w, seed: n * 60, count: Math.round(count * clamp(Math.sqrt(w / 412), 1, 1.8)), near, left, k: 0.2, dash, angle, size, reach: w * long * fast * (1 + 0.16 * star * star), alpha: much, y: (v, px) => v * h * 0.7 + lift * 0.03 - 0.35 * h * heave(px, 5) }));

  currents();
  g.globalAlpha = 1;
  const shown = (o) => ({ time, to: Math.atan2(by - o.y, bx - o.x), lit: clamp(star / 4), body: color[3], shade: color[1], bright: color[2], glow, push: heave(o.x, 3), ...o });
  const grow = 0.6 + 0.4 * clamp(swapped / 0.8) ** 0.5, up = lift * 0.1;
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
  function currents() { // long bodies of light that taper out. A combo makes them fuller
    const full = (0.7 + 0.22 * combo) * (1 - 0.85 * flat), count = Math.min(edge.length - 1, Math.ceil(w / 14)), step = w / count;
    for (let n = 0; n < 2; n++) {
      const pass = left * (0.008 + 0.007 * n), base = h * (0.17 + 0.17 * n) + lift * (0.05 + 0.03 * n);
      const thick = (px) => clamp(Math.sin((px + pass) / (170 + 50 * n) + n * 2.4) * 0.75 + 0.35) * (0.7 + 0.3 * Math.sin((px + pass) / 61 + n));
      for (let i = 0; i <= count; i++) { const px = i * step; edge[i] = base + h * 0.03 * (Math.sin((px + pass) / 120 + n * 2) + 0.4 * Math.sin((px + pass) / 47 + n)) - (px - w / 2) * 0.12 - h * 0.6 * heave(px, 4 - n); }
      for (const [slice, much] of [[1, 0.34], [0.3, 0.42]]) {
        g.fillStyle = slice < 1 ? color[2] : color[1]; g.globalAlpha = Math.min(0.75, much * (0.7 + 0.12 * combo));
        g.beginPath();
        for (let i = 0; i <= count; i++) g.lineTo(i * step, edge[i]);
        for (let i = count; i >= 0; i--) g.lineTo(i * step, edge[i] + h * 0.035 * full * slice * thick(i * step));
        g.fill();
      }
    }
  }
}
// The light on the edge of a ridge, strongest near the ball.
export function lightEdge(g, w, bx, color, y, many, from, step, much) {
  const f = g.createLinearGradient(bx - w * 0.3, 0, bx + w * 0.9, 0);
  f.addColorStop(0, see(color, 0.12)); f.addColorStop(0.25, color); f.addColorStop(1, see(color, 0.12));
  g.strokeStyle = f; g.globalAlpha = much; g.lineWidth = 1.5; g.lineJoin = 'round';
  g.beginPath();
  for (let i = 0; i < many; i++) g.lineTo(from + i * step, y[i]);
  g.stroke();
  g.globalAlpha = 1;
}

// ---- the ground: dark, with a bright edge. Light runs in it, as fast as the ball goes
export function drawGround(g, { course, dash, left, right, k, w, h, bx, sx, sy, color, light, star, sag }) {
  const a = Math.max(0, Math.floor((left - course.from) / GRID)), b = Math.ceil((right - course.from) / GRID);
  course.build(right + GRID * 2);
  const px = (i) => sx(course.from + i * GRID);
  const surface = (down) => { for (let i = a; i <= b; i++) g.lineTo(px(i), sy(course.height(i)) + down); };
  g.fillStyle = color[5];
  g.beginPath(); surface(0); g.lineTo(px(b), h); g.lineTo(px(a), h); g.fill();
  g.lineJoin = 'round'; g.strokeStyle = color[6];
  for (const [deep, wide, much] of [[20, 40, 0.8], [66, 54, 0.45], [135, 84, 0.22]]) { // lit from above, a little way down
    g.lineWidth = wide * k; g.globalAlpha = much;
    g.beginPath(); surface(deep * k); g.stroke();
  }
  // Craters, each with its far rim in the light.
  const far = 1100;
  for (let n = Math.floor(left / far) - 1; n * far < right + far; n++) {
    const at = (n + 0.7 * hash(n + 0.3)) * far, size = (80 + 170 * hash(n + 0.7) ** 2) * k, x = sx(at), y = sy(course.ground(at) - 300 - 560 * hash(n + 0.1)) + sag(sx(at), h);
    if (y - size > h) continue;
    const slope = Math.atan((course.ground(at + 90) - course.ground(at - 90)) / 180);
    g.fillStyle = color[6]; g.globalAlpha = 0.3; g.beginPath(); g.ellipse(x, y, size * 1.2, size * 0.36, -slope, 0, TAU); g.fill();
    g.globalAlpha = 0.9; g.lineWidth = Math.max(1.2, 11 * k); g.beginPath(); g.ellipse(x, y, size * 1.2, size * 0.36, -slope, 0.15, Math.PI - 0.15); g.stroke();
  }
  // Streaks under the surface, still in the land: these show how fast you go.
  const gap = 150, m = g.getTransform().a, p = beam(light);
  for (let n = Math.floor((left - 900) / gap); n * gap < right; n++) {
    const at = (n + 0.8 * hash(n + 0.2)) * gap, v = hash(n + 0.6), y = sy(course.ground(at) - 46 - 520 * v * v), x = sx(at);
    if (y > h + 10) continue;
    const slope = -Math.atan((course.ground(at + 200) - course.ground(at)) / 200), long = (90 + dash * 0.05) * (0.5 + hash(n + 0.4)) * k, size = (30 - 14 * v) * k, c = Math.cos(slope), s = Math.sin(slope);
    g.globalAlpha = (0.65 - 0.45 * v) * (0.55 + 0.11 * star);
    g.setTransform(m * c, m * s, -m * s, m * c, m * x, m * y);
    g.drawImage(p, 0, -size, long, size * 2);
  }
  g.setTransform(m, 0, 0, m, 0, 0);
  g.globalAlpha = 1;
  // The ball lights the ground it is over.
  g.strokeStyle = color[2]; g.lineWidth = 2.2;
  g.beginPath(); surface(0); g.stroke();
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
const LEAN = 0.42, SLOPE = -0.16; // the way of the fall, and how the dust lies
const SHEETS = Array.from({ length: 16 }, (_, i) => ({ at: 0.34 + (0.58 * (i + 0.5 * hash(i))) / 16, x: hash(i + 30), size: 0.6 + 1.3 * hash(i + 60), id: i })).sort((a, b) => a.size - b.size);
const PITS = Array.from({ length: 26 }, (_, i) => ({ a: (hash(i + 5) - 0.5) * 0.8, deep: 0.02 + 0.75 * hash(i + 25) ** 1.4, size: 0.02 + 0.07 * hash(i + 45) ** 2 }));
const COVER = '#1c1d24';
function lens(g, x, y, long, thick) { // a strand of dust, a point at both ends
  const ex = x + long, ey = y + long * SLOPE, mx = (x + ex) / 2, my = (y + ey) / 2;
  g.moveTo(x, y); g.quadraticCurveTo(mx, my - thick, ex, ey); g.quadraticCurveTo(mx, my + thick * 0.7, x, y);
}
// s: 0 to 1, the way down. v: how fast, 0 to 1. far: how far it fell, in pixels.
export function fallBack(g, w, h, { s, v, far, bx, by, warm }) {
  grey = 1; // only the ball has a colour until you land
  g.fillStyle = '#030306'; g.fillRect(0, 0, w, h);
  const gasUp = h * 0.1 - far * 0.02;
  g.globalAlpha = 0.34; g.drawImage(gas(GREY, '#ffffff'), -w * 0.6, gasUp, w * 2.4, h * 0.75); g.globalAlpha = 1;
  const white = streak('#ffffff', '#ffffff'), down = Math.atan2(1, LEAN);
  drops(g, white, w, h, far, [[40, 0.02, 1.4, 0.7, 26], [26, 0.05, 2, 0.85, 70], [14, 0.11, 2.7, 1, 150]], v, down, 0, 1 - 0.8 * smooth((s - 0.35) / 0.4));
  // The planet stays where the run will find it. Its light is the ball.
  const x = w * 0.24, y = h * 0.2;
  const high = far * 0.012; // it falls behind
  drawBody(g, 'moon', { x, y: y - high * 0.3, r: Math.min(w, h) * 0.1, tilt: -0.32, to: Math.atan2(by - y, bx - x), lit: 0.15 + 0.2 * warm, body: '#0d0d13', shade: '#4a4a56', bright: '#dcdce6', glow: GREY });
  // The moon, growing.
  const near = 1 + 3.2 * smooth(s / 0.7), R = Math.max(w, h) * 1.5 * near, top = h * 0.86 - h * 1.1 * smooth(s / 0.62), cx = w * 0.42;
  const f = g.createLinearGradient(0, top, 0, Math.max(top + 10, top + h * 0.5 * near));
  f.addColorStop(0, '#34343e'); f.addColorStop(0.35, '#17171d'); f.addColorStop(1, '#0a0a0e');
  if (s < 0.6) {
    const wide = w * 1.1;
    g.globalAlpha = 0.35; g.drawImage(soft('#9a9aac'), cx - wide, top - h * 0.13, wide * 2, h * 0.26); g.globalAlpha = 1;
  }
  g.fillStyle = f; g.beginPath(); g.arc(cx, top + R, R, 0, TAU); g.fill();
  const l = g.createLinearGradient(0, 0, w, 0); l.addColorStop(0, '#fff4'); l.addColorStop(0.5, '#fff'); l.addColorStop(1, '#fff4');
  g.strokeStyle = l; g.lineWidth = 2; g.stroke();
  for (const rim of [false, true]) {
    g.beginPath();
    for (const p of PITS) {
      const deep = p.deep * h * near, turn = (p.a * 1.6 * w * near) / (R - deep), d = R - deep, px = cx + d * Math.sin(turn), py = top + R - d * Math.cos(turn);
      const a = Math.min(w * 0.2, p.size * h * near), b = a * (0.12 + 0.62 * clamp(deep / (h * 0.8)));
      if (px < -a || px > w + a || py - b > h || py + b < 0) continue;
      if (rim) { g.moveTo(px + a * Math.cos(turn + 0.2), py + b * 0.2); g.ellipse(px, py, a, b, turn, 0.2, Math.PI - 0.2); } else { g.moveTo(px + a, py); g.ellipse(px, py, a, b, turn, 0, TAU); }
    }
    if (rim) { g.strokeStyle = '#8c8c9a'; g.globalAlpha = 0.6 * (1 - smooth((s - 0.35) / 0.25)); g.lineWidth = 1 + 0.5 * near; g.stroke(); } else { g.fillStyle = '#08080c'; g.globalAlpha = 0.6 * (1 - smooth((s - 0.35) / 0.25)); g.fill(); }
  }
  g.globalAlpha = 1;
  sheets(g, w, h, s, false);
  if (v > 0.1) drops(g, white, w, h, far, [[12, 0.8, 2.6, 0.6, 190], [6, 1.5, 5, 0.75, 420]], v, down, 400, v); // dust, going past
}
function sheets(g, w, h, s, front) {
  for (const c of SHEETS) {
    if (c.size > 1.3 !== front) continue;
    const y = h * 0.45 + (c.at - s) * h * 8 * (0.5 + 0.55 * c.size), wide = w * 1.5 * c.size, x = c.x * w - wide * 0.5 - (s - c.at) * w * 1.6;
    if (y > h + 240 || y < -160) continue;
    const m = g.getTransform().a, cos = Math.cos(SLOPE), sin = Math.sin(SLOPE), tall = 90 * c.size;
    g.setTransform(m * cos, m * sin, -m * sin, m * cos, m * x, m * y); // a glowing layer, with fine strands in it
    g.globalAlpha = 0.5; g.drawImage(soft(GREY), 0, -tall, wide, tall * 2);
    g.setTransform(m, 0, 0, m, 0, 0);
    g.fillStyle = '#e6e6f0'; g.globalAlpha = 0.6;
    g.beginPath();
    for (let i = 0; i < 4; i++) lens(g, x + wide * 0.4 * hash(c.id * 7 + i), y + (i - 1.5) * 13 * c.size, wide * (0.35 + 0.3 * hash(c.id * 5 + i)), 1.6 * c.size);
    g.fill();
  }
  g.globalAlpha = 1;
}
// The last sheet is so thick that nothing shows through. up: -1 seen from its other side.
function cover(g, w, y, up, h) {
  const at = (x) => y + (x - w / 2) * SLOPE;
  g.fillStyle = COVER;
  g.beginPath(); g.moveTo(-10, at(-10)); g.lineTo(w + 10, at(w + 10)); g.lineTo(w + 10, up > 0 ? h + 10 : -10); g.lineTo(-10, up > 0 ? h + 10 : -10); g.fill();
  for (const part of [0, 1, 2]) {
    g.fillStyle = [COVER, '#3a3b46', '#a4a4b2'][part];
    g.globalAlpha = [1, 0.8, 0.7][part];
    g.beginPath();
    for (let i = 0; i < 14; i++) { const x = w * (1.5 * hash(i + 9 * part) - 0.55), long = w * (0.5 + 0.7 * hash(i + 40)), off = part ? 230 * (hash(i + 70 * part) - 0.12) : -24 * hash(i + 3); lens(g, x, at(x) + up * off, long, [20, 7, 1.8][part]); }
    g.fill();
  }
  g.globalAlpha = 1;
}
export function fallFront(g, w, h, s) {
  sheets(g, w, h, s, true);
  const y = h * 1.1 + (0.86 - s) * h * 9;
  if (y < h + w * 0.2) cover(g, w, y, 1, h);
}
export function fallOut(g, w, h, part) { cover(g, w, h * 1.15 - part * h * 1.4, -1, h); }
