// Dusk: flat layers of land under one big sun. The art of version 0.4.0, where
// David said you can tell what is happening, so nothing here may get in the way
// of three things: the ball, the rope and the surface of the land.
// The fire is read from the ball and its trail first, then from the sky, which
// turns to embers, and from the light the ball throws on the land.
import { TAU, FIRE, clamp, hash, mix, mod, fireColor, fillDisc, line, surface, ground, wake } from './kit.js';

const SHAPES = [ // outlines of the distant hills
  (p) => 0.5 - 0.5 * Math.cos(TAU * (p + 0.09 * Math.sin(TAU * p))),
  (p) => 1 / (1 + Math.exp(-9 * (Math.sin(TAU * p) + 0.25))),
  (p) => { const t = Math.abs(mod(p, 1) * 2 - 1); return 0.85 * t + 0.15 * t * t; },
];
// Sky top, sky bottom, sun, far hills, near hills, land, lines in the land, accent.
// None is red or orange up close, so those always mean fire.
const PLACES = [
  ['#33235f', '#ea6a83', '#ffd3b5', '#a04a7e', '#5c2f66', '#1a0f2e', '#3a2356', '#ffc86b'], // peaks
  ['#12606b', '#e3b98f', '#fff0cf', '#6f9a90', '#33686a', '#0d2529', '#1c4247', '#ffe07a'], // canyon
  ['#050b1f', '#1f6480', '#e8f4ff', '#174a66', '#0d2c47', '#030a16', '#113650', '#7ff0e6'], // night
  ['#2c3f8f', '#b9c6e8', '#fff8e2', '#7f93cf', '#465aa5', '#141b44', '#28336e', '#fff0a0'], // morning
  ['#1d4a3c', '#d8d48a', '#fffbd9', '#6fa374', '#33694f', '#0c2620', '#1d4538', '#fff3a6'], // moss
];
const place = (floor, seed) => PLACES[(floor.number - 1 + (seed % 3)) % PLACES.length];

let key = '';
let c = null;
let next = null;
let sky = null;
let kind = 0;
function colors(g, v) {
  const { floor, above, seed } = v.run, burn = Math.round(v.burn * 8) / 8;
  const now = `${floor.seed} ${floor.number} ${burn} ${v.h}`;
  if (now === key) return;
  key = now;
  c = place(floor, seed).slice();
  next = place(above, seed);
  // Fire warms the air, not the land, so the surface keeps its contrast.
  c[0] = mix(c[0], '#3b0d12', 0.75 * burn);
  c[1] = mix(c[1], '#ff7a2e', 0.7 * burn);
  c[3] = mix(c[3], '#b8402a', 0.6 * burn);
  c[4] = mix(c[4], '#6d1f26', 0.6 * burn);
  sky = g.createLinearGradient(0, 0, 0, v.h * 0.75);
  sky.addColorStop(0, c[0]);
  sky.addColorStop(1, c[1]);
  kind = floor.shape.indexOf(1);
}

// A row of distant hills. shift: how far it has moved.
function ridge(g, v, shift, wave, base, tall) {
  const { w, h } = v;
  g.beginPath();
  g.moveTo(0, h);
  for (let px = 0; ; px += 9) {
    const p = (px + shift) / wave + 50;
    g.lineTo(px, base - tall * (0.65 + 0.35 * Math.sin(p * 2.1)) * SHAPES[kind](p));
    if (px > w) break;
  }
  g.lineTo(w + 9, h);
  g.fill();
}

const accent = (v) => (v.heat > 1 ? fireColor(v.heat) : c[7]);

export const dusk = {
  id: 'dusk',
  name: 'Dusk',

  back(g, v) {
    colors(g, v);
    const { w, h, run } = v, [sx, sy, size] = run.floor.sun;
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    fillDisc(g, w * sx, h * (sy + 0.06) + v.lift * 0.1, Math.min(w, h) * (size + 0.03), c[2]);
    g.fillStyle = c[3];
    ridge(g, v, v.travel * 0.1, 170, h * 0.66 + v.lift * 0.2, h * 0.17);
    g.fillStyle = c[4];
    ridge(g, v, v.travel * 0.28, 260, h * 0.77 + v.lift * 0.45, h * 0.16);
    // Wind: thin lines that stream back along the path.
    if (v.rush > 0.08) {
      g.strokeStyle = '#ffffff';
      g.lineWidth = 1.2;
      g.globalAlpha = 0.34 * Math.min(1, v.rush * 1.6);
      g.beginPath();
      const span = w + 260;
      for (let i = 0; i < 9 + 4 * v.heat; i++) {
        const x = mod(hash(i + 9) * span - v.travel * (1.25 + 0.3 * hash(i)), span) - 60, y = h * (0.1 + 0.6 * hash(i + 77)), long = (40 + 110 * hash(i + 5)) * Math.min(1, v.rush * 1.6);
        g.moveTo(x, y);
        g.lineTo(x + v.dirX * long, y + v.dirY * long);
      }
      g.stroke();
      g.globalAlpha = 1;
    }
  },

  // The ground of the next floor, seen from below, with its own sky above it.
  // Closed and dark while the ball is cold; it glows through its cracks when fire can break it.
  roof(g, v) {
    const { w, roofL, roofR } = v, thick = Math.max(16, 220 * v.k);
    g.fillStyle = next[1];
    g.beginPath();
    g.moveTo(-9, -9); g.lineTo(-9, roofL); g.lineTo(w + 9, roofR); g.lineTo(w + 9, -9);
    g.fill();
    g.fillStyle = next[5];
    g.beginPath();
    g.moveTo(-9, roofL - thick);
    g.lineTo(w + 9, roofR - thick);
    g.lineTo(w + 9, roofR);
    // Stones hang from the underside and pass at the speed of the land.
    const gap = 46, first = Math.floor(v.travel / gap) - 1;
    for (let i = first + Math.ceil(w / gap) + 3; i >= first; i--) {
      const x = i * gap - v.travel, y = roofL + ((roofR - roofL) * x) / w, r = hash(i);
      g.lineTo(x + 15, y); g.lineTo(x + 4, y + 4 + 11 * r); g.lineTo(x - 9, y);
    }
    g.lineTo(-9, roofL);
    g.fill();
    line(g, 0, roofL - thick, w, roofR - thick, 2, next[6]);
    if (v.open > 0.02) {
      g.strokeStyle = next[7];
      g.globalAlpha = v.open;
      g.lineWidth = 2.5;
      g.beginPath();
      for (let i = first; i < first + w / gap + 3; i++) {
        const x = i * gap - v.travel, y = roofL + ((roofR - roofL) * x) / w;
        g.moveTo(x, y + 1); g.lineTo(x + 7, y - thick * 0.4); g.lineTo(x + 2, y - thick * 0.62); g.lineTo(x + 12, y - thick);
      }
      g.stroke();
      line(g, 0, roofL, w, roofR, 3, next[7]);
      g.globalAlpha = 1;
    }
    if (v.hit) { // where you will break it
      g.globalAlpha = 0.35 + 0.65 * v.hit.near;
      fillDisc(g, v.hit.x, v.hit.y, 8 + 26 * v.hit.near, next[7]);
      g.globalAlpha = 1;
    }
  },

  land(g, v) {
    const { landX: xs, landY: ys, points: n, k } = v;
    g.fillStyle = c[5];
    g.beginPath();
    ground(g, v);
    g.fill();
    g.strokeStyle = c[6];
    for (let i = 0; i < 3; i++) { // layers in the land, following its surface
      g.lineWidth = Math.max(1, (26 - i * 6) * k);
      g.beginPath();
      surface(g, v, (70 + i * 190) * k);
      g.stroke();
    }
    // Flecks in the land, drawn out by speed, and stones on it.
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const r = hash(v.firstPoint + i * v.step + 0.5);
      if (r < 0.7) g.rect(xs[i], ys[i] + (40 + r * 700) * k, (20 + 110 * v.rush) * k, 2.2);
    }
    g.fillStyle = c[6];
    g.fill();
    g.beginPath();
    for (let i = 0; i < n; i++) {
      const r = hash(v.firstPoint + i * v.step), s = (12 + r * 50) * k;
      if (r > 0.45) continue;
      g.moveTo(xs[i] - s, ys[i] + 3); g.lineTo(xs[i] - s * 0.2, ys[i] + 1 - s); g.lineTo(xs[i] + s, ys[i] + 3);
    }
    g.fillStyle = c[5];
    g.fill();
  },

  // One clean flame: longer, wider and hotter with every bit of heat.
  trail(g, v) {
    const { r, heat } = v, fade = 1 - 0.5 * v.flicker;
    g.fillStyle = heat > 1 ? FIRE[0] : heat > 0.15 ? mix('#ffffff', c[7], heat) : '#ffffff';
    g.globalAlpha = (0.4 + 0.25 * Math.min(1, heat)) * fade;
    g.beginPath();
    wake(g, v, r * (1.3 + 0.75 * heat), 16 + 12 * heat);
    g.fill();
    if (heat <= 1) { g.globalAlpha = 1; return; }
    g.globalAlpha = 0.9 * fade;
    g.fillStyle = FIRE[1];
    g.beginPath();
    wake(g, v, r * (0.9 + 0.5 * heat), 8 + 10 * heat);
    g.fill();
    g.fillStyle = FIRE[2];
    g.beginPath();
    wake(g, v, r * (0.6 + 0.3 * heat), 5 + 6 * heat);
    g.fill();
    g.globalAlpha = 1;
  },

  // The surface stays readable at all times. The ball lights it from close by, more with heat.
  edge(g, v) {
    g.lineJoin = 'round';
    g.strokeStyle = c[6];
    g.lineWidth = 2;
    g.beginPath();
    surface(g, v);
    g.stroke();
    if (v.heat < 0.15) return;
    const reach = 60 + 70 * v.heat, { landX: xs, landY: ys, points: n } = v;
    g.strokeStyle = accent(v);
    g.globalAlpha = Math.min(1, 0.35 + 0.35 * v.heat);
    g.lineWidth = 2 + v.heat;
    g.beginPath();
    let on = false;
    for (let i = 0; i < n; i++) {
      if (Math.abs(xs[i] - v.bx) > reach) continue;
      if (on) g.lineTo(xs[i], ys[i]); else g.moveTo(xs[i], ys[i]);
      on = true;
    }
    g.stroke();
    g.globalAlpha = 1;
  },

  // The swing a hold would give right now. Bright when it passes low enough to score.
  aim(g, v) {
    const { path, pathPoints: n, pathLow } = v;
    if (n < 2) return;
    g.strokeStyle = pathLow ? accent(v) : '#ffffff';
    g.globalAlpha = pathLow ? 0.9 : 0.3;
    g.lineWidth = 2;
    g.setLineDash([5, 7]);
    g.beginPath();
    g.moveTo(v.bx, v.by);
    for (let i = 0; i < n; i++) g.lineTo(path[i * 2], path[i * 2 + 1]);
    g.stroke();
    g.setLineDash([]);
    g.globalAlpha = 1;
  },

  // It bows while it loads, then snaps straight, and lights up while letting go would cut the arc.
  rope(g, v) {
    const cut = v.grip === 'cut', loose = 1 - Math.min(1, v.held / 0.15);
    g.strokeStyle = cut ? accent(v) : '#ffffff';
    g.globalAlpha = v.grip === 'late' ? 0.5 : 1;
    g.lineWidth = 2 + v.pull * 0.7 + (cut ? 2 : 0);
    g.beginPath();
    g.moveTo(v.bx, v.by);
    g.quadraticCurveTo((v.bx + v.hookX) / 2 + loose * 40, (v.by + v.hookY) / 2 + loose * 50, v.hookX, v.hookY);
    g.stroke();
    fillDisc(g, v.hookX, v.hookY, 5, accent(v));
    g.globalAlpha = 1;
  },

  ball(g, v) {
    const { bx, by, r, heat } = v;
    if (heat > 1) {
      g.globalAlpha = 0.35;
      fillDisc(g, bx, by, r * (1.7 + 0.3 * heat) * (1 - 0.25 * v.flicker), FIRE[0]);
      g.globalAlpha = 1;
      fillDisc(g, bx, by, r * 1.3, fireColor(heat));
      fillDisc(g, bx, by, r * 0.85, '#fffbe6');
    } else {
      fillDisc(g, bx, by, r, '#ffffff');
      if (heat > 0.05) fillDisc(g, bx, by, r * 0.92 * Math.sqrt(heat), mix(c[7], FIRE[1], clamp(heat)));
    }
  },

  grit: (v) => (v.heat > 1 ? FIRE[2] : c[7]),
  dust: () => c[4],
  glass: () => next[7],
  ink: () => ['#ffffff', c[5]],
};
