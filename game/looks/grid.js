// Grid: a board of identical marks that never move. They only swell and shrink as
// the world passes behind them. The marks are deep tones on near black; only the
// edge of the land is bright.
// Pace shows as marks that catch fire around the ball, further out the faster you go.
import { FIRE, clamp, mix, hsl, fireColor, fillDisc, line, ground, surface, wake } from './kit.js';

const CELL = 20;
const PAPER = '#eeeae0';
let key = '';
let c = null;
const place = (hue) => ({ back: hsl(hue, 0.4, 0.045), air: hsl(hue, 0.4, 0.3), land: hsl(hue, 0.5, 0.38) });
function colors(v) {
  const now = `${v.hue} ${v.hueNext} ${Math.round(v.blend * 32)}`;
  if (now === key) return;
  key = now;
  const a = place(v.hue), b = place(v.hueNext);
  c = {};
  for (const name in a) c[name] = mix(a[name], b[name], v.blend);
}

function mark(g, kind, x, y, z) {
  if (kind === 0) { g.moveTo(x + z, y); g.arc(x, y, z, 0, 6.2832); }
  else if (kind === 1) g.rect(x - z * 0.9, y - z * 0.9, z * 1.8, z * 1.8);
  else { g.moveTo(x, y - z * 1.15); g.lineTo(x + z * 1.15, y); g.lineTo(x, y + z * 1.15); g.lineTo(x - z * 1.15, y); g.closePath(); }
}

const tops = new Float32Array(200); // the land's surface above every column
const sizes = new Float32Array(9000); // of every mark, worked out once and drawn in three colours
export const grid = {
  id: 'grid',
  name: 'Grid',

  back(g, v) {
    colors(v);
    g.fillStyle = c.back;
    g.fillRect(0, 0, v.w, v.h);
  },

  land(g, v) {
    const { w, h, bx, by, heat, rush, kind, grown } = v;
    const cols = Math.min(199, Math.ceil(w / CELL)), rows = Math.min(Math.ceil(h / CELL), Math.floor(9000 / cols));
    for (let i = 0, n = 0; i < cols; i++) {
      const x = i * CELL + CELL / 2;
      while (n < v.points - 2 && v.landX[n + 1] < x) n++;
      const t = clamp((x - v.landX[n]) / (v.landX[n + 1] - v.landX[n] || 1));
      tops[i] = v.landY[n] + (v.landY[n + 1] - v.landY[n]) * t;
    }
    g.fillStyle = mix(c.back, '#000000', 0.5);
    g.beginPath();
    ground(g, v);
    g.fill();

    const reach = heat > 0.15 ? 40 * heat + 22 * heat * heat : 0;
    const calm = 0.55 + 0.45 * grown; // marks shrink while they change their shape
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = i * CELL + CELL / 2, y = j * CELL + CELL / 2, deep = y - tops[i];
      let s;
      if (deep > CELL * 0.45) { // bands in the land, passing at its real speed
        const u = x + v.travel;
        s = 0.3 + 0.55 * (0.5 + 0.5 * Math.sin(u * 0.036 + deep * 0.05));
      } else if (deep > -CELL * 0.5) s = 0; // the edge itself is a line
      else { // slow weather in the air, and the ball pushing through it
        const u = x + v.travel * 0.22, slow = Math.sin(u * 0.017 + Math.sin(y * 0.012 + 1) * 2.2) * Math.cos(y * 0.016 - v.clock * 0.3);
        s = 0.12 + 0.34 * clamp(0.5 + 0.5 * slow) ** 2;
        const dx = x - bx, dy = y - by, behind = dx < 0 ? 0.12 + 0.3 * (1 - rush) : 1;
        const d = Math.sqrt(dx * dx * behind + dy * dy);
        if (d < 80) s += 0.5 * Math.exp(-((d - 34) ** 2) / 300);
      }
      for (const p of v.pulses) { // a good release runs over the board as a wave
        const o = Math.hypot(x - p.sx, y - p.sy) - p.age * 620;
        if (o < 44 && o > -44) s += (deep > 0 ? -0.35 : 0.4) * p.size * (1 - p.age / 0.8) * Math.exp(-(o * o) / 420);
      }
      sizes[j * cols + i] = clamp(s) * calm * (CELL / 2);
    }
    // Which marks burn: around the ball, and further back along its path.
    const zone = (x, y) => {
      if (!reach) return 0;
      const dx = x - bx, dy = y - by, d = Math.sqrt(dx * dx * (dx < 0 ? 0.35 : 1) + dy * dy) + 14 * Math.sin(x * 0.09 + v.clock * 4) * Math.cos(y * 0.08);
      return d < reach * 0.45 ? 2 : d < reach ? 1 : 0;
    };
    const paints = [c.air, mix(FIRE[0], c.back, 0.42), mix(fireColor(Math.max(1, v.hot)), c.back, 0.36), c.land];
    for (let paint = 0; paint < 4; paint++) {
      if (!reach && (paint === 1 || paint === 2)) continue;
      g.fillStyle = paints[paint];
      g.beginPath();
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const z = sizes[j * cols + i];
        if (z < 0.8) continue;
        const x = i * CELL + CELL / 2, y = j * CELL + CELL / 2;
        if ((zone(x, y) || (y > tops[i] ? 3 : 0)) === paint) mark(g, kind, x, y, z);
      }
      g.fill();
    }
  },

  trail(g, v) {
    if (v.hooked) for (let i = Math.min(3, Math.floor(v.held / 0.07)); i >= 1; i--) line(g, v.pastX(i * 4), v.pastY(i * 4), v.hookX, v.hookY, 2, mix(c.air, c.back, i * 0.2)); // the rope where it was
    g.fillStyle = c.back;
    g.beginPath();
    wake(g, v, v.r * (2.2 + 0.4 * v.heat), 16 + 9 * v.heat);
    g.fill();
    g.fillStyle = v.hot >= 1 ? fireColor(v.hot) : mix(PAPER, FIRE[0], v.heat);
    g.beginPath();
    wake(g, v, v.r * (1.1 + 0.3 * v.heat), 14 + 8 * v.heat);
    g.fill();
    fillDisc(g, v.bx, v.by, v.r * 1.7, c.back); // dark around the ball, so it stands out from anything
  },

  edge(g, v) {
    g.strokeStyle = PAPER;
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.beginPath();
    surface(g, v);
    g.stroke();
  },

  colors: (v) => [c.land, c.back, v.hot >= 1 ? mix(fireColor(v.hot), PAPER, 0.3) : PAPER],
};
