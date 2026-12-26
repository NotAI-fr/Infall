// Echo: everything leaves copies of itself behind, each one step darker.
// The fire is read from the land: its copies light up one by one, from the
// surface upward, with the pace of the run.
import { TAU, FIRE, clamp, hash, mix, mod, hsl, fireColor, fillDisc, line, surface, ground } from './kit.js';

const COPIES = 12;
let key = '';
let c = null;
const place = (hue) => ({ dark: hsl(hue - 20, 0.55, 0.09), mid: hsl(hue, 0.6, 0.52), top: hsl(hue + 25, 0.8, 0.85) });
function colors(v) {
  const now = `${v.hue} ${v.hueNext} ${Math.round(v.blend * 32)}`;
  if (now === key) return;
  key = now;
  const a = place(v.hue), b = place(v.hueNext);
  c = { dark: mix(a.dark, b.dark, v.blend), mid: mix(a.mid, b.mid, v.blend), top: mix(a.top, b.top, v.blend) };
}

// The far shape and its copies: a disc, a slab or a triangle, by the kind of place.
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
    const { w, h, heat, kind } = v;
    g.fillStyle = c.dark;
    g.fillRect(0, 0, w, h);
    const r = Math.min(w, h) * 0.24 * v.grown;
    const tint = heat > 1 ? mix(c.mid, fireColor(v.hot), 0.6 * v.burn) : c.mid;
    const lag = 7 + 11 * v.rush;
    for (let i = 7; i >= 0; i--) {
      g.fillStyle = mix(mix(tint, c.dark, 0.55), c.dark, i / 8);
      far(g, kind, w * 0.68 - i * lag, h * 0.3 + v.lift * 0.1 + i * 3, r * (1 - i * 0.03));
    }
    // A distant ridge, echoed twice.
    for (let n = 2; n >= 0; n--) {
      g.fillStyle = mix(c.dark, c.mid, 0.2 - n * 0.055);
      g.beginPath();
      g.moveTo(-9, h);
      for (let x = -9; x <= w + 12; x += 12) {
        const p = (x + v.travel * 0.06 + n * lag * 1.5) * 0.013;
        const bump = kind === 0 ? Math.sin(p) : kind === 1 ? clamp(Math.sin(p) * 2.4, -1, 1) : Math.abs(mod(p / TAU, 1) * 2 - 1) * 2 - 1;
        g.lineTo(x, h * 0.66 + v.lift * 0.3 - n * 11 - bump * 30 * v.grown - 14 * Math.sin(p * 0.37));
      }
      g.lineTo(w + 9, h);
      g.fill();
    }
  },

  land(g, v) {
    const lit = v.heat * 3; // how many copies burn
    const lag = 3 + 9 * v.rush, rise = 5 + 0.5 * v.heat;
    const band = rise + 9 + lag * 0.5;
    for (let i = COPIES; i >= 1; i--) {
      const on = clamp(lit - i + 1);
      const cold = mix(c.mid, c.dark, 0.34 + 0.62 * (i / COPIES));
      g.fillStyle = on ? mix(cold, mix(FIRE[Math.floor((i - 1) / 4)], c.dark, 0.3 + 0.045 * i), on) : cold;
      let push = 0; // a good release runs through the copies as a wave
      for (const p of v.pulses) push += Math.exp(-(((p.age * 34 - i) / 2.2) ** 2)) * 5 * p.size;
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
    if (v.hooked) for (let i = Math.min(5, Math.floor(v.held / 0.05)); i >= 1; i--) { // the rope where it was
      line(g, v.pastX(i * 3), v.pastY(i * 3), v.hookX, v.hookY, 2, mix(c.mid, c.dark, 0.4 + i * 0.1));
    }
    // Heat catches the copies nearest the ball first, and there are more of them.
    const n = 7 + Math.round(heat * 2), step = 3;
    for (let i = n; i >= 1; i--) {
      if (i * step > v.past) continue;
      const warm = clamp(heat * 6 - i + 1), hot = v.hot >= 1 ? fireColor(Math.max(1, v.hot - (i / n) * 0.9)) : FIRE[0];
      fillDisc(g, v.pastX(i * step), v.pastY(i * step), r * (1.05 + 0.1 * heat) * (1 - (i / (n + 1)) * 0.75), mix(mix(c.mid, hot, warm), c.dark, 0.08 + (i / n) * 0.72));
    }
    fillDisc(g, v.bx, v.by, r * 1.6, c.dark); // dark around the ball, so it stands out from anything
  },

  edge(g, v) {
    g.strokeStyle = mix(c.top, FIRE[2], 0.5 * v.burn);
    g.lineWidth = 3.5;
    g.lineJoin = 'round';
    g.beginPath();
    surface(g, v);
    g.stroke();
  },

  colors: (v) => [mix(c.mid, c.dark, 0.3), c.dark, v.hot >= 1 ? fireColor(v.hot) : c.top],
};
