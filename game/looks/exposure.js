// Exposure: a photo with the shutter left open. Things only leave light behind.
// Soft lights are pictures made once and stretched, never blurred while
// playing, which is what keeps this look possible on a weak phone.
// The fire is read from the amount of light: more lines run along the land and
// your trail splits into more strands, one for every third of a level.
import { FIRE, TAU, clamp, hash, mix, mod, hsl, coolHue, fireColor, fillDisc, line, surface, ground, wake, ropeEnd } from './kit.js';

const made = new Map();
function glow(color) { // one soft round light per colour
  if (!made.has(color)) {
    if (made.size > 40) made.clear();
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const p = c.getContext('2d'), f = p.createRadialGradient(32, 32, 0, 32, 32, 32);
    f.addColorStop(0, color);
    f.addColorStop(0.35, `${color}66`);
    f.addColorStop(1, `${color}00`);
    p.fillStyle = f;
    p.fillRect(0, 0, 64, 64);
    made.set(color, c);
  }
  return made.get(color);
}
function smear(g, color, x, y, wide, tall, much) {
  if (much <= 0.01) return;
  g.globalAlpha = Math.min(1, much);
  g.drawImage(glow(color), x - wide, y - tall, wide * 2, tall * 2);
}

let key = '';
let c = null;
function colors(v) {
  const { floor, above } = v.run, now = `${floor.seed} ${above.seed}`;
  if (now === key) return;
  key = now;
  const set = ({ hue, night, shape }) => {
    const a = coolHue(hue);
    return { dark: hsl(a - 25, 0.5, 0.035), haze: hsl(a, 0.65, night ? 0.12 : 0.2), a: hsl(a, 0.7, 0.94), b: hsl(a + 10, 0.9, 0.6), c: hsl(a + 70, 0.8, 0.66), kind: shape.indexOf(1) };
  };
  c = { ...set(floor), next: set(above) };
}
// Warm light takes over as the fire grows. In steps, so few pictures are made.
const warm = (cold, v, i) => mix(cold, FIRE[i], Math.round(v.burn * 4) / 4);

export const exposure = {
  id: 'exposure',
  name: 'Exposure',

  back(g, v) {
    colors(v);
    const { w, h } = v;
    const horizon = h * 0.62 + v.lift * 0.3, dark = mix(c.dark, '#170503', v.burn);
    g.fillStyle = dark;
    g.fillRect(0, 0, w, h);
    // The haze is flat strips, each a shade apart. A soft light this large
    // costs more to paint than everything else in the picture.
    const haze = warm(c.haze, v, 0), strip = Math.ceil(h * 0.009), most = 0.5 - 0.27 * v.burn;
    for (let i = -28; i < 28; i++) {
      g.fillStyle = mix(dark, haze, most * (1 - Math.abs(i + 0.5) / 28) ** 1.6);
      g.fillRect(0, Math.round(horizon) + i * strip, w, strip);
    }
    g.globalCompositeOperation = 'lighter';
    const A = c.a, B = warm(c.b, v, 0), C = warm(c.c, v, 1);
    // Lights far away, pulled wide by speed. Shaken or doubled on some floors.
    const pull = 1.3 + 3 * v.rush;
    for (let i = 0; i < 16; i++) {
      const near = hash(i + 7), span = w + 260;
      const x = mod(hash(i) * span - v.travel * (0.03 + near * 0.16), span) - 130, y = horizon - 300 * hash(i + 31) ** 1.9 + near * 18, r = 6 + 13 * near;
      smear(g, [A, B, C][i % 3], x, y, r * pull * (1 + near * 2), r * 0.7, 0.2 + 0.38 * near);
      if (c.kind === 2) smear(g, [A, B, C][i % 3], x + 13, y - 10, r * pull, r * 0.7, 0.2);
    }
    const n = 4 + Math.round(4 * v.rush);
    for (let i = 0; i < n; i++) smear(g, i % 2 ? A : C, mod(hash(i + 60) * (w + 460) - v.travel * (0.9 + 0.5 * hash(i)), w + 460) - 230, h * (0.06 + 0.5 * hash(i + 70)), 60 + 130 * v.rush, 2, 0.3 * v.rush + 0.08);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },

  // The next floor's light leaks through a gap, and through more of it once fire can break it.
  roof(g, v) {
    g.fillStyle = c.next.dark;
    g.beginPath();
    g.moveTo(-9, -9); g.lineTo(-9, v.roofL); g.lineTo(v.w + 9, v.roofR); g.lineTo(v.w + 9, -9);
    g.fill();
    g.globalCompositeOperation = 'lighter';
    const n = 2 + Math.round(5 * v.open);
    for (let i = 0; i < n; i++) {
      g.globalAlpha = (0.45 + 0.5 * v.open) * (1 - i / (n + 1));
      const up = i * i * 1.6 + i * 4;
      line(g, 0, v.roofL - up, v.w, v.roofR - up, 3 - i * 0.25, [c.next.a, c.next.b, c.next.c][i % 3]);
    }
    smear(g, c.next.b, v.w / 2, (v.roofL + v.roofR) / 2, v.w, 26 + 26 * v.open, 0.25 + 0.5 * v.open);
    if (v.hit) { const s = v.hit.near; smear(g, c.next.a, v.hit.x, v.hit.y, 30 + 260 * s, 5 + 10 * s, s); smear(g, c.next.a, v.hit.x, v.hit.y, 26, 26 + 60 * s, s); }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },

  land(g, v) {
    g.fillStyle = mix(mix(c.dark, '#000000', 0.4), '#120302', v.burn);
    g.beginPath();
    ground(g, v);
    g.fill();
    g.globalCompositeOperation = 'lighter';
    g.lineCap = 'round';
    const count = 3 + v.heat * 3; // lines of light running along the land
    const shake = c.kind === 1 ? 3 : 0;
    for (let i = 0; i < count && i < 14; i++) {
      const own = i < 3 ? [c.b, c.c, c.b][i] : FIRE[Math.min(2, Math.floor((i - 3) / 3))];
      if (c.kind === 2) g.setLineDash([2 + 8 * hash(i), 12 + 8 * hash(i + 2)]);
      else g.setLineDash([120 + 240 * hash(i), 40 + 110 * hash(i + 3)]);
      g.lineDashOffset = v.travel + v.landX[0] + i * 91;
      g.globalAlpha = clamp(count - i) * (0.85 - i * 0.03);
      g.strokeStyle = own;
      g.lineWidth = 1.6 + 2.2 * hash(i + 5);
      g.beginPath();
      surface(g, v, 9 + i * (7 + i * 0.7) + shake * Math.sin(v.clock * 40 + i * 2));
      g.stroke();
    }
    g.setLineDash([]);
    g.lineCap = 'butt';
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },

  trail(g, v) {
    const { r, heat } = v, own = heat > 1 ? fireColor(heat) : mix(c.b, FIRE[0], heat);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.22 * (1 - v.flicker * 0.6);
    g.fillStyle = own;
    g.beginPath();
    wake(g, v, r * (2.6 + 0.7 * heat), 34 + 7 * heat);
    g.fill();
    const strands = 1 + Math.floor(heat * 1.5);
    g.globalAlpha = 0.75;
    for (let i = 0; i < strands; i++) {
      g.fillStyle = heat > 1 ? FIRE[i % Math.min(3, Math.floor(heat))] : own;
      g.beginPath();
      wake(g, v, r * 0.85, 40 + 6 * heat - Math.abs(i - (strands - 1) / 2) * 5, (i - (strands - 1) / 2) * 13);
      g.fill();
    }
    g.globalAlpha = 0.95;
    g.fillStyle = c.a;
    g.beginPath();
    wake(g, v, r * 0.8, 20);
    g.fill();
    // A good release is one flat flash, wide but thin, so it covers nothing.
    for (const p of v.pulses) { const t = 1 - p.age / 0.8; smear(g, c.a, p.sx, p.sy, 120 + 420 * p.size * (1 - t * t), 3 + 5 * t, t); }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },

  edge(g, v) {
    g.lineJoin = 'round';
    g.strokeStyle = c.a;
    g.beginPath();
    surface(g, v);
    g.globalAlpha = 0.25; g.lineWidth = 10; g.stroke();
    g.globalAlpha = 1; g.lineWidth = 3; g.stroke();
  },

  rope(g, v) {
    const [ex, ey] = ropeEnd(v), own = v.heat > 1 ? fireColor(v.heat) : c.b;
    g.globalCompositeOperation = 'lighter';
    const n = Math.min(8, Math.floor(v.held / 0.035));
    for (let i = n; i >= 1; i--) { // everywhere the rope was while the shutter was open
      const x = v.pastX(i * 2), y = v.pastY(i * 2), dx = v.hookX - x, dy = v.hookY - y, d = Math.hypot(dx, dy) || 1;
      g.globalAlpha = 0.3 * (1 - i / (n + 1));
      line(g, x, y, x + (dx / d) * v.h * 1.3, y + (dy / d) * v.h * 1.3, 2, own);
    }
    const good = v.grip === 'cut';
    g.globalAlpha = good ? 0.4 : 0.15;
    line(g, v.bx, v.by, ex, ey, good ? 13 : 8, own);
    g.globalAlpha = v.grip === 'late' ? 0.35 : 1;
    line(g, v.bx, v.by, ex, ey, good ? 4.5 : 2.2, c.a);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },

  ball(g, v) {
    const { bx, by, r, heat } = v, own = heat > 1 ? fireColor(Math.round(heat * 4) / 4) : mix(c.b, FIRE[0], Math.round(heat * 8) / 8);
    g.globalCompositeOperation = 'lighter';
    const size = r * (3.6 + 0.9 * heat) * (1 - v.flicker * 0.4);
    smear(g, own, bx, by, size, size, 0.75);
    if (heat > 1) smear(g, own, bx, by, size * 2.6, r * 0.5, 0.7);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(bx, by, r * 1.15, 0, TAU);
    g.fill();
  },

  glass: () => c.a,
  ink: () => ['#ffffff', c.dark],
};
