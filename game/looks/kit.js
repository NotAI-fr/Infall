// Small tools shared by the looks.
//
// A look draws the world: back, land, edge and trail, in that order, each given
// the canvas and the frame `v` from stage.js. The rope, the line ahead of the
// ball, dust, sparks and the ball with its own trail (ball.js) are always drawn on
// top, so a look's trail is only what its world does around the ball. They take
// the look's colours, so what tells you when to hold is the same everywhere.
// colors gives those: dust, dark and accent.
// dims: true for a look that darkens with every stage by itself; for the others
// ball.js lays the dark over the background.
//
// No look may blind. Large areas stay dark, and only thin things (the edge of
// the land, the ball, sparks) are bright. Large areas never swap light for dark, and
// colours change over about half a second. No numbers, words or rings.
// A look only draws: it changes nothing in the run.

import { HEAT } from '../heat.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
export const mod = (a, n) => ((a % n) + n) % n;

const parsed = new Map();
const rgb = (hex) => {
  if (!parsed.has(hex)) parsed.set(hex, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  return parsed.get(hex);
};
const two = (n) => Math.round(n).toString(16).padStart(2, '0');
// Mixes are rounded to 32 steps and remembered, so play creates almost nothing.
const mixed = new Map();
export function mix(a, b, t) {
  const step = Math.round(clamp(t) * 32);
  if (step === 0) return a;
  if (step === 32) return b;
  const key = a + b + step;
  let c = mixed.get(key);
  if (!c) {
    const p = rgb(a), q = rgb(b);
    c = `#${p.map((v, i) => two(v + ((q[i] - v) * step) / 32)).join('')}`;
    if (mixed.size > 4000) mixed.clear();
    mixed.set(key, c);
  }
  return c;
}
export function hsl(hue, s, l) {
  const a = s * Math.min(l, 1 - l);
  return `#${[0, 8, 4].map((n) => {
    const k = (n + hue / 30 + 12) % 12;
    return two(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  }).join('')}`;
}

// The colours of heat, for a stage from 1 to 4. The hues of places keep clear of them.
export const FIRE = HEAT;
// It turns quickly halfway between two stages, as gold and blue mix to grey.
export function fireColor(stage) {
  const from = clamp(Math.floor(stage), 1, FIRE.length - 1);
  return mix(FIRE[from - 1], FIRE[from], (stage - from) * 3 - 1);
}

// The same for a look's own colours of the stages, but evenly.
export function between(colors, stage) {
  const from = clamp(Math.floor(stage), 1, colors.length - 1);
  return mix(colors[from - 1], colors[from], stage - from);
}

export const disc = (g, x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); };
export function fillDisc(g, x, y, r, color) {
  if (r <= 0) return;
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
}
export function line(g, x1, y1, x2, y2, wide, color) {
  g.strokeStyle = color;
  g.lineWidth = wide;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x2, y2);
  g.stroke();
}
// A straight bar as four corners, for looks that fill everything in one go.
export function bar(g, x1, y1, x2, y2, wide) {
  const d = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = ((y1 - y2) / d) * (wide / 2), ny = ((x2 - x1) / d) * (wide / 2);
  g.moveTo(x1 + nx, y1 + ny);
  g.lineTo(x2 + nx, y2 + ny);
  g.lineTo(x2 - nx, y2 - ny);
  g.lineTo(x1 - nx, y1 - ny);
  g.closePath();
}

// The surface of the land on screen, moved down by `down`.
export function surface(g, v, down = 0) {
  const { landX: xs, landY: ys, points: n } = v;
  g.moveTo(xs[0], ys[0] + down);
  for (let i = 1; i < n; i++) g.lineTo(xs[i], ys[i] + down);
}
export function ground(g, v, down = 0) { // all of it, down to the bottom of the screen
  surface(g, v, down);
  g.lineTo(v.landX[v.points - 1], v.h + 40);
  g.lineTo(v.landX[0], v.h + 40);
  g.closePath();
}

// Where the ball was, as a shape that narrows to a point. reach: how many
// remembered places it goes back.
export function wake(g, v, wide, reach, aside = 0) {
  const n = Math.min(v.past, Math.round(reach));
  if (n < 3) return;
  for (let side = -1; side <= 1; side += 2) {
    for (let q = 0; q <= n; q++) {
      const i = side < 0 ? n - q : q; // out along one side, back along the other
      const x = v.pastX(i), y = v.pastY(i);
      const j = Math.max(0, i - 1), m = Math.min(n, i + 1);
      const dx = v.pastX(j) - v.pastX(m), dy = v.pastY(j) - v.pastY(m), d = Math.hypot(dx, dy) || 1;
      const s = (side * wide * (1 - i / n)) / 2 + aside * (i / n);
      if (side < 0 && q === 0) g.moveTo(x - (dy / d) * s, y + (dx / d) * s); else g.lineTo(x - (dy / d) * s, y + (dx / d) * s);
    }
  }
  g.closePath();
}
