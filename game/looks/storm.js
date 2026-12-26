// Storm: one kind of mark, a black line cut into a deep tone that gets thicker or
// thinner. The rope strikes like lightning, and for a moment the cuts in the land
// near it catch the light. Only those thin cuts do, so nothing flashes.
// Pace shows as a ragged ember that spreads from the ball until it fills the sky.
import { TAU, clamp, hash, mix, mod, hsl, fireColor, fillDisc, surface, ground, wake } from './kit.js';

const INK = '#0a0a0c';
const PAPER = '#efeadf';
const EMBER = ['#4c1512', '#3e1a14', '#0b2054']; // darker with every stage
const cool = (hue) => hsl(hue, 0.3, 0.25);
const tone = (v) => mix(cool(v.hue), cool(v.hueNext), v.blend);
const ember = (v) => (v.hot < 2 ? mix(EMBER[0], EMBER[1], v.hot - 1) : mix(EMBER[1], EMBER[2], v.hot - 2));

const HILLS = [
  (p) => Math.sqrt(Math.abs(Math.sin(Math.PI * p))),
  (p) => 1 / (1 + Math.exp(-11 * (Math.sin(TAU * p) + 0.1))),
  (p) => { const t = Math.abs(mod(p, 1) * 2 - 1); return 0.8 * t + 0.2 * t * t; },
];

// The part of the sky that burns: a ragged star around the ball, dragged out behind it.
function burning(g, v, size) {
  const turn = Math.atan2(v.dirY, v.dirX), cos = Math.cos(turn), sin = Math.sin(turn), n = 26;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU, back = Math.max(0, -Math.cos(t));
    const wave = 0.5 + 0.5 * Math.sin(v.clock * (3 + 2 * hash(i)) + i * 2.4); // it licks, it does not flicker
    const r = size * (i % 2 ? 0.76 : 1 + 0.2 * wave) * (1 + 0.9 * back * back);
    const x = Math.cos(t) * r, y = Math.sin(t) * r * (1 - 0.35 * back);
    if (i) g.lineTo(v.bx + x * cos - y * sin, v.by + x * sin + y * cos); else g.moveTo(v.bx + x * cos - y * sin, v.by + x * sin + y * cos);
  }
  g.closePath();
}

const MOST = 26; // points along a line; soft shapes need fewer
const up = new Float32Array(MOST * 2 + 2);
function lines(g, v) { // the sky: lines that thin out towards the land and part for the ball
  const { w, h, kind, grown, bx, by } = v, COLS = kind === 2 ? MOST : 17, dx = (w + 40) / COLS, drift = v.travel * 0.08, gap = 30;
  for (let i = kind === 1 ? -4 : 0; i * gap < h * 0.7; i++) {
    for (let n = 0; n <= COLS; n++) {
      const x = n * dx - 20, u = x + drift;
      let y = i * gap + v.lift * 0.04;
      if (kind === 0) y += (Math.sin(u * 0.021 + i * 0.42) * 9 + Math.sin(u * 0.009 + i * 0.2) * 7) * grown;
      else if (kind === 1) y += x * 0.2 * grown + Math.sin(u * 0.01 + i) * 2;
      else y += (Math.abs(mod(u / 78 + (i % 2) * 0.12, 1) * 2 - 1) - 0.5) * 34 * grown;
      const ax = x - bx, ay = y - by, near = ax * ax * (ax < 0 ? 0.25 : 1) + ay * ay;
      if (near < 9000) y += (ay < 0 ? -1 : 1) * 17 * Math.exp(-near / 1700);
      const thick = Math.max(0.7, 8.6 * (1.05 - 0.75 * clamp(y / (h * 0.62))));
      up[n * 2] = x; up[n * 2 + 1] = y + thick;
      if (n) g.lineTo(x, y - thick); else g.moveTo(x, y - thick);
    }
    for (let n = COLS; n >= 0; n--) g.lineTo(up[n * 2], up[n * 2 + 1]);
    g.closePath();
  }
}

export const storm = {
  id: 'storm',
  name: 'Storm',
  dims: true, // its sky darkens by itself

  back(g, v) {
    const { w, h, kind, grown } = v;
    const size = 26 * v.heat + 34 * v.heat * v.heat;
    const all = size * 0.72 > Math.hypot(w - v.bx, Math.max(v.by, h * 0.76 - v.by)); // it burns to the corners
    g.fillStyle = all ? ember(v) : tone(v);
    g.fillRect(0, 0, w, h);
    if (v.heat > 0.3 && !all) {
      g.fillStyle = ember(v);
      g.beginPath();
      burning(g, v, size);
      g.fill();
    }
    g.fillStyle = INK;
    g.beginPath();
    lines(g, v);
    // Far land, solid.
    const shift = v.travel * 0.1, base = h * 0.76 + v.lift * 0.3;
    g.moveTo(-9, h);
    for (let x = -9; x <= w + 9; x += 9) {
      const p = (x + shift) / 230;
      g.lineTo(x, base - h * 0.15 * grown * (0.65 + 0.35 * Math.sin(p * 1.3)) * HILLS[kind](p));
    }
    g.lineTo(w + 9, h);
    g.fill();
  },

  land(g, v) {
    g.fillStyle = INK;
    g.beginPath();
    ground(g, v);
    g.fill();
    const own = v.hot >= 1 ? mix(tone(v), fireColor(v.hot), 0.6 * v.burn) : tone(v);
    const cut = (from, to, count) => {
      for (let n = 0; n < count; n++) {
        g.lineWidth = 1.6 + n * 0.8;
        g.setLineDash([(40 + 50 * hash(n)) * (1 + v.rush), 6 + 6 * hash(n + 4)]);
        g.lineDashOffset = v.travel + v.landX[0] + n * 37;
        g.beginPath();
        let on = false;
        for (let i = 0; i < v.points; i += 2) {
          if (v.landX[i] < from || v.landX[i] > to) continue;
          let y = v.landY[i] + 12 + n * (9 + n * 2);
          for (const p of v.pulses) { // a good release runs along the cuts
            const d = Math.abs(v.landX[i] - p.sx) - p.age * 620;
            y += 12 * p.size * (1 - p.age / 0.8) * Math.exp(-(d * d) / 900);
          }
          if (on) g.lineTo(v.landX[i], y); else g.moveTo(v.landX[i], y);
          on = true;
        }
        g.stroke();
      }
    };
    g.strokeStyle = own;
    cut(-99, v.w + 99, 4 + Math.round(v.heat / 2));
    const lit = v.hooked ? Math.exp(-v.held * 7) : 0;
    if (lit > 0.05) {
      g.strokeStyle = PAPER;
      g.globalAlpha = 0.7 * lit;
      cut(v.bx - 110, v.bx + 150, 3);
      g.globalAlpha = 1;
    }
    g.setLineDash([]);
  },

  trail(g, v) {
    const lit = v.hooked ? Math.exp(-v.held * 6) : 0;
    if (lit > 0.08) { // the strike: branches that leave the rope and die at once
      g.strokeStyle = PAPER;
      g.globalAlpha = lit;
      g.lineWidth = 2;
      g.beginPath();
      const seed = Math.round(v.hookX - v.travel);
      for (let b = 0; b < 4; b++) {
        const at = 0.12 + 0.2 * b, side = b % 2 ? 1 : -1;
        let x = v.bx + (v.hookX - v.bx) * at, y = v.by + (v.hookY - v.by) * at;
        g.moveTo(x, y);
        for (let i = 0; i < 4; i++) {
          x += side * (8 + 18 * hash(b * 9 + i + (seed % 7)));
          y += 20 * hash(b * 5 + i * 3 + (seed % 5)) - 3;
          g.lineTo(x, y);
        }
      }
      g.stroke();
      g.globalAlpha = 1;
    }
    g.fillStyle = INK;
    g.beginPath();
    wake(g, v, v.r * (2.4 + 0.5 * v.heat), 16 + 9 * v.heat);
    g.fill();
    fillDisc(g, v.bx, v.by, v.r * 1.6, INK); // dark around the ball, so it stands out from anything
  },

  edge(g, v) {
    g.lineJoin = 'bevel';
    g.beginPath();
    surface(g, v);
    g.strokeStyle = INK; g.lineWidth = 9; g.stroke();
    if (v.burn < 0.95) { g.strokeStyle = PAPER; g.lineWidth = 3; g.stroke(); } // on fire, ball.js lights it
  },

  colors: (v) => [mix(tone(v), PAPER, 0.35), INK, v.hot >= 1 ? mix(fireColor(v.hot), PAPER, 0.3) : PAPER],
};
