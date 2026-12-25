// Echo: everything leaves copies of itself behind, each one step darker.
// The fire is read from the land: its copies light up one by one, from the
// surface upward, four for every level.
import { TAU, FIRE, clamp, hash, mix, mod, hsl, coolHue, fireColor, fillDisc, line, surface, ground, wake, ropeEnd } from './kit.js';

const COPIES = 12;
let key = '';
let c = null;
function colors(v) {
  const { floor, above } = v.run;
  const now = `${floor.seed} ${above.seed}`;
  if (now === key) return;
  key = now;
  const set = ({ hue, night }) => {
    const a = coolHue(hue);
    return { dark: hsl(a - 20, 0.55, night ? 0.05 : 0.11), mid: hsl(a, 0.75, night ? 0.5 : 0.6), top: hsl(a + 25, 0.9, 0.88) };
  };
  c = { ...set(floor), next: { ...set(above), kind: above.shape.indexOf(1) } };
}

// The far shape and its copies: a disc, a slab or a triangle, by the kind of floor.
function far(g, kind, x, y, r) {
  g.beginPath();
  if (kind === 0) g.arc(x, y, r, 0, TAU);
  else if (kind === 1) g.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6);
  else { g.moveTo(x, y - r); g.lineTo(x + r * 1.05, y + r * 0.8); g.lineTo(x - r * 1.05, y + r * 0.8); g.closePath(); }
  g.fill();
}

export const echo = {
  id: 'echo',
  name: 'Echo',

  back(g, v) {
    colors(v);
    const { w, h, run, heat } = v;
    g.fillStyle = c.dark;
    g.fillRect(0, 0, w, h);
    const [sx, sy, size] = run.floor.sun;
    const r = Math.min(w, h) * size * 1.25, kind = run.floor.shape.indexOf(1);
    const tint = heat > 1 ? mix(c.mid, fireColor(heat), 0.7) : c.mid;
    const lag = 7 + 11 * v.rush;
    for (let i = 7; i >= 0; i--) {
      g.fillStyle = mix(mix(tint, c.dark, 0.5), c.dark, i / 8);
      far(g, kind, w * sx - i * lag, h * sy + v.lift * 0.1 + i * 3, r * (1 - i * 0.03));
    }
    // A distant ridge, echoed twice.
    for (let n = 2; n >= 0; n--) {
      g.fillStyle = mix(c.dark, c.mid, 0.2 - n * 0.055);
      g.beginPath();
      g.moveTo(-9, h);
      for (let x = -9; x <= w + 12; x += 12) {
        const p = (x + v.travel * 0.06 + n * lag * 1.5) * 0.013;
        const bump = kind === 0 ? Math.sin(p) : kind === 1 ? clamp(Math.sin(p) * 2.4, -1, 1) : Math.abs(mod(p / TAU, 1) * 2 - 1) * 2 - 1;
        g.lineTo(x, h * 0.66 + v.lift * 0.3 - n * 11 - bump * 30 - 14 * Math.sin(p * 0.37));
      }
      g.lineTo(w + 9, h);
      g.fill();
    }
    // Speed: short echoes of nothing in particular, streaming past.
    if (v.rush > 0.1) {
      g.strokeStyle = tint;
      g.globalAlpha = 0.3 * v.rush;
      g.lineWidth = 2;
      g.beginPath();
      for (let i = 0; i < 9; i++) {
        const span = w + 240, x = mod(hash(i + 9) * span - v.travel * (1.1 + 0.4 * hash(i)), span) - 160, y = h * (0.08 + 0.5 * hash(i + 77)), long = 30 + 110 * v.rush * hash(i + 5);
        g.moveTo(x, y);
        g.lineTo(x + long * v.dirX, y + long * v.dirY);
      }
      g.stroke();
      g.globalAlpha = 1;
    }
  },

  // The next floor, echoed downward. Its copies part and brighten once fire can break it.
  roof(g, v) {
    const open = v.open, gap = 8 + 5 * open;
    for (let i = 5; i >= 0; i--) {
      g.fillStyle = i ? mix(c.next.mid, c.dark, 0.3 + (i / 6) * 0.62 - 0.2 * open) : c.next.dark;
      g.beginPath();
      g.moveTo(-9, -9);
      g.lineTo(-9, v.roofL + i * gap);
      g.lineTo(v.w + 9, v.roofR + i * gap);
      g.lineTo(v.w + 9, -9);
      g.fill();
    }
    // Its own far shape stands on it, already echoing.
    const y = (v.roofL + v.roofR) / 2, r = Math.min(v.w, v.h) * 0.2;
    if (y > 20) {
      g.save();
      g.beginPath();
      g.moveTo(0, 0); g.lineTo(0, v.roofL); g.lineTo(v.w, v.roofR); g.lineTo(v.w, 0);
      g.clip();
      for (let i = 6; i >= 0; i--) {
        g.fillStyle = mix(mix(c.next.mid, c.next.dark, 0.5 - 0.3 * open), c.next.dark, i / 7);
        far(g, c.next.kind, v.w * 0.64 - i * 9, y - r * 0.55 - i * 3, r);
      }
      g.restore();
    }
    line(g, 0, v.roofL, v.w, v.roofR, 2 + 3 * open, mix(c.next.mid, c.next.top, open));
    if (v.hit) for (let i = 4; i >= 0; i--) { // rings close in on the place you will break
      g.strokeStyle = mix(c.next.top, c.next.mid, i / 5);
      g.lineWidth = 3;
      g.beginPath();
      g.arc(v.hit.x, v.hit.y, 14 + (1 - v.hit.near) * 160 + i * 13, 0, Math.PI);
      g.stroke();
    }
  },

  land(g, v) {
    const lit = v.heat * 4; // how many copies burn
    // The copies fill at most part of the way to the ceiling, so the air stays clear.
    const mid = v.points >> 1, room = Math.max(60, v.landY[mid] - (v.roofL + v.roofR) / 2) * 0.26;
    const lag = 3 + 9 * v.rush, rise = Math.min(room / COPIES, (6 + 0.8 * v.heat) * (0.8 + 0.35 * (v.run.floor.weight - 0.85) / 0.4));
    const band = rise + 9 + lag * 0.5;
    for (let i = COPIES; i >= 1; i--) {
      const on = clamp(lit - i + 1);
      const cold = mix(c.mid, c.dark, 0.22 + 0.72 * (i / COPIES));
      g.fillStyle = on ? mix(cold, mix(FIRE[Math.floor((i - 1) / 4)], c.dark, 0.08 + 0.028 * i), on) : cold;
      let push = 0; // a good release runs through the copies as a wave
      for (const p of v.pulses) push += Math.exp(-(((p.age * 34 - i) / 2.2) ** 2)) * 7 * p.size;
      g.save();
      g.translate(-i * lag, -i * rise - push);
      g.beginPath();
      surface(g, v);
      for (let n = v.points - 1; n >= 0; n--) g.lineTo(v.landX[n], v.landY[n] + band);
      g.fill();
      g.restore();
    }
    g.fillStyle = mix(c.dark, '#000000', 0.35);
    g.beginPath();
    ground(g, v);
    g.fill();
    // Marks in the dark of the land, drawn out by speed.
    g.strokeStyle = mix(c.dark, c.mid, 0.32);
    g.lineWidth = 3;
    g.beginPath();
    for (let n = 1; n < v.points; n++) {
      const r = hash(v.firstPoint + n * v.step);
      if (r > 0.5) continue;
      const y = v.landY[n] + 20 + r * 260;
      g.moveTo(v.landX[n], y);
      g.lineTo(v.landX[n] + 6 + 26 * v.rush, y);
    }
    g.stroke();
  },

  trail(g, v) {
    const { r, heat } = v;
    // Heat catches the copies nearest the ball first. On fire there are more of them, and they are larger.
    const n = 7 + Math.round(heat * 2.6), step = 3;
    for (let i = n; i >= 1; i--) {
      if (i * step > v.past) continue;
      const warm = clamp(heat * 7 - i + 1), hot = heat > 1 ? fireColor(heat - (i / n) * 0.9) : FIRE[0];
      const near = mix(c.mid, hot, warm);
      fillDisc(g, v.pastX(i * step), v.pastY(i * step), r * (1.1 + 0.2 * Math.max(0, heat - 1)) * (1 - (i / (n + 1)) * 0.75), mix(near, c.dark, (i / n) * 0.72 + v.flicker * 0.2));
    }
  },

  edge(g, v) {
    g.strokeStyle = v.heat > 1 ? mix(c.top, FIRE[2], 0.5) : c.top;
    g.lineWidth = 3.5;
    g.lineJoin = 'round';
    g.beginPath();
    surface(g, v);
    g.stroke();
  },

  rope(g, v) {
    const [ex, ey] = ropeEnd(v), own = v.heat > 1 ? fireColor(v.heat) : c.mid;
    const n = Math.min(4 + Math.round(v.heat), Math.floor(v.held / 0.05));
    for (let i = n; i >= 1; i--) { // the rope where it was
      const x = v.pastX(i * 3), y = v.pastY(i * 3), dx = v.hookX - x, dy = v.hookY - y, d = Math.hypot(dx, dy) || 1;
      line(g, x, y, x + (dx / d) * v.h * 1.3, y + (dy / d) * v.h * 1.3, 2.5, mix(own, c.dark, 0.35 + (i / (n + 1)) * 0.6));
    }
    line(g, v.bx, v.by, ex, ey, v.grip === 'cut' ? 6 : 3, v.grip === 'late' ? mix(c.mid, c.dark, 0.5) : c.top);
  },

  ball(g, v) {
    fillDisc(g, v.bx, v.by, v.r * 1.55, c.dark);
    fillDisc(g, v.bx, v.by, v.r * 1.25, v.heat > 1 ? mix(fireColor(v.heat), '#ffffff', 0.55) : c.top);
    if (v.heat <= 1) fillDisc(g, v.bx, v.by, v.r * 0.95 * Math.sqrt(v.heat), FIRE[0]);
  },

  glass: () => c.top,
  ink: () => ['#ffffff', c.dark],
};
