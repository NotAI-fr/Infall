// Exposure: a photo with the shutter left open. Things only leave light behind.
// Soft lights are pictures made once and stretched, never blurred while
// playing, which is what keeps this look possible on a weak phone.
// The fire is read from the amount of light: more lines run along the land and
// your trail splits into more strands, the faster the pace.
import { FIRE, clamp, hash, mix, mod, hsl, fireColor, line, surface, ground, wake } from './kit.js';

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
const place = (hue) => ({ dark: hsl(hue - 25, 0.5, 0.035), haze: hsl(hue, 0.65, 0.16), a: hsl(hue, 0.7, 0.92), b: hsl(hue + 10, 0.85, 0.58), c: hsl(hue + 60, 0.75, 0.62) });
function colors(v) {
  const now = `${v.hue} ${v.hueNext} ${Math.round(v.blend * 8)}`; // in steps, as each colour needs its own picture
  if (now === key) return;
  key = now;
  const a = place(v.hue), b = place(v.hueNext), t = Math.round(v.blend * 8) / 8;
  c = {};
  for (const name in a) c[name] = mix(a[name], b[name], t);
}
// The light of the fire takes over as it grows. In steps, so few pictures are made.
const warm = (cold, v, last) => mix(cold, fireColor(clamp(Math.round(v.hot * 6) / 6, 1, last)), Math.round(v.burn * 4) / 4);

export const exposure = {
  id: 'exposure',
  name: 'Exposure',

  back(g, v) {
    colors(v);
    const { w, h } = v;
    const horizon = h * 0.62 + v.lift * 0.3, blue = clamp(v.hot - 2), dark = mix(c.dark, mix('#170503', '#030a17', blue), v.burn);
    g.fillStyle = dark;
    g.fillRect(0, 0, w, h);
    // The haze is flat strips, each a shade apart. A soft light this large
    // costs more to paint than everything else in the picture.
    const haze = warm(c.haze, v, 3), strip = Math.ceil(h * 0.014), most = 0.5 - 0.27 * v.burn;
    for (let i = -18; i < 18; i++) {
      g.fillStyle = mix(dark, haze, most * (1 - Math.abs(i + 0.5) / 18) ** 1.6);
      g.fillRect(0, Math.round(horizon) + i * strip, w, strip);
    }
    g.globalCompositeOperation = 'lighter';
    const A = c.a, B = warm(c.b, v, 3), C = warm(c.c, v, 2);
    // Lights far away, pulled wide by speed. Shaken or doubled on some floors.
    const pull = 1.3 + 3 * v.rush;
    for (let i = 0; i < 12; i++) {
      const near = hash(i + 7), span = w + 260;
      const x = mod(hash(i) * span - v.travel * (0.03 + near * 0.16), span) - 130, y = horizon - 300 * hash(i + 31) ** 1.9 + near * 18, r = 6 + 13 * near;
      smear(g, [A, B, C][i % 3], x, y, r * pull * (1 + near * 2), r * 0.7, 0.2 + 0.38 * near);
      if (v.kind === 2) smear(g, [A, B, C][i % 3], x + 13, y - 10, r * pull, r * 0.7, 0.2);
    }
    const n = 4 + Math.round(4 * v.rush);
    for (let i = 0; i < n; i++) smear(g, i % 2 ? A : C, mod(hash(i + 60) * (w + 460) - v.travel * (0.9 + 0.5 * hash(i)), w + 460) - 230, h * (0.06 + 0.5 * hash(i + 70)), 60 + 130 * v.rush, 2, 0.3 * v.rush + 0.08);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },

  land(g, v) {
    g.fillStyle = mix(mix(c.dark, '#000000', 0.4), mix('#120302', '#02070f', clamp(v.hot - 2)), v.burn);
    g.beginPath();
    ground(g, v);
    g.fill();
    g.globalCompositeOperation = 'lighter';
    const count = 3 + v.heat * 2.5; // lines of light running along the land
    const shake = v.kind === 1 ? 3 : 0;
    for (let i = 0; i < count && i < 14; i++) {
      const own = i < 3 ? [c.b, c.c, c.b][i] : FIRE[Math.min(2, Math.floor((i - 3) / 3))];
      if (v.kind === 2) g.setLineDash([2 + 8 * hash(i), 12 + 8 * hash(i + 2)]);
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
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },

  trail(g, v) {
    const { bx, by, r, heat } = v, own = v.hot >= 1 ? fireColor(Math.round(v.hot * 4) / 4) : mix(c.b, FIRE[0], Math.round(heat * 8) / 8);
    g.globalCompositeOperation = 'lighter';
    if (v.hooked) for (let i = Math.min(8, Math.floor(v.held / 0.035)); i >= 1; i--) { // everywhere the rope was while the shutter was open
      g.globalAlpha = 0.26 * (1 - i / 9);
      line(g, v.pastX(i * 2), v.pastY(i * 2), v.hookX, v.hookY, 2, own);
    }
    g.globalAlpha = 0.16;
    g.fillStyle = own;
    g.beginPath();
    wake(g, v, r * (2.2 + 0.4 * heat), 34 + 7 * heat);
    g.fill();
    // Strands lie next to each other. Where they met they used to add up to white.
    const strands = 1 + Math.floor(heat * 1.2);
    g.globalAlpha = 0.6;
    for (let i = 0; i < strands; i++) {
      const off = i - (strands - 1) / 2;
      g.fillStyle = v.hot >= 1 ? FIRE[i % Math.floor(v.hot)] : own;
      g.beginPath();
      wake(g, v, r * 0.6, 40 + 6 * heat - Math.abs(off) * 5, off * 15);
      g.fill();
    }
    smear(g, own, bx, by, r * (2.8 + 0.5 * heat), r * (2.8 + 0.5 * heat), 0.55);
    // A good release is one flat streak of light, wide but thin, so it covers nothing.
    for (const p of v.pulses) { const t = 1 - p.age / 0.8; smear(g, c.a, p.sx, p.sy, 90 + 260 * p.size * (1 - t * t), 2 + 3 * t, 0.6 * t); }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  },

  edge(g, v) {
    g.lineJoin = 'round';
    g.strokeStyle = c.a;
    g.beginPath();
    surface(g, v);
    g.globalAlpha = 0.2; g.lineWidth = 8; g.stroke();
    g.globalAlpha = 1; g.lineWidth = 3; g.stroke();
  },

  colors: (v) => [c.b, c.dark, v.hot >= 1 ? fireColor(v.hot) : c.a],
};
