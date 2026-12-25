// Small tools shared by the looks.
//
// A look is an object of drawing steps. draw.js calls them in this order, each
// with the canvas and the frame `v`, and adds nothing of its own during play:
//   back, roof, land, trail, edge, rope or aim, ball
// aim (the swing a hold would give), grit and dust (colours of sparks and dust)
// are optional.
// Nothing is written or pointed out during a run: no numbers, rings around the
// ball or arrows. A dotted aim line is fine, since 0.4.0 has it and reads well. Fire shows in the ball, the trail and the world.
// edge draws the surface of the land again on top of everything loud, so
// no effect ever hides where the ground is. A look only draws: the frame
// holds everything it may show, and it changes nothing in the run.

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

// The colours of fire, by level. Floors never use them, so they always mean fire.
export const FIRE = ['#ff3d1a', '#ff9412', '#ffe83d'];
export const fireColor = (heat) => (heat < 2 ? mix(FIRE[0], FIRE[1], heat - 1) : mix(FIRE[1], FIRE[2], heat - 2));
export const coolHue = (hue) => 75 + (mod(hue, 360) / 360) * 255; // keeps clear of red and orange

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

// The rope runs from the ball through the point it holds and out of the picture.
export function ropeEnd(v) {
  const dx = v.hookX - v.bx, dy = v.hookY - v.by, d = Math.hypot(dx, dy) || 1;
  const far = Math.max(d, (v.h * 1.3));
  return [v.bx + (dx / d) * far, v.by + (dy / d) * far];
}
