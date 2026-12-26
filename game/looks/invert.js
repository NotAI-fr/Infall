// Invert: two tones, and every shape in the air flips whatever it lands on. The
// air is one single path, filled where an odd number of shapes overlap, so
// this is also the cheapest look to draw.
// The lighter tone is deep, never white: it covers half the screen. Only the
// edge of the land is bright. Pace shows in that tone, which heats up, and in the
// number of stripes in the land.
import { clamp, hash, mix, hsl, fireColor, disc, fillDisc, bar, ground, surface, wake } from './kit.js';

const BLACK = '#0b0b0d';
const PAPER = '#ece7dc';
const HOT = ['#8a2413', '#94500f', '#17567f']; // the colours of heat, as dark as the cool tones
const cool = (hue) => hsl(hue, 0.24, 0.36);
function tone(v) {
  const own = mix(cool(v.hue), cool(v.hueNext), v.blend);
  const hot = v.hot < 2 ? mix(HOT[0], HOT[1], v.hot - 1) : mix(HOT[1], HOT[2], v.hot - 2);
  return mix(own, hot, v.burn);
}

function scenery(g, v) {
  const { w, h, kind, grown } = v, y0 = v.lift * 0.12;
  const row = (pace, gap, draw) => { const s = v.travel * pace; for (let i = Math.floor(s / gap) - 1; i * gap - s < w + gap; i++) draw(i * gap - s, i); };
  if (kind === 0) {
    row(0.04, 270, (x, i) => disc(g, x, h * (0.26 + 0.14 * hash(i)) + y0, 100 * grown));
    row(0.1, 190, (x, i) => disc(g, x, h * (0.36 + 0.2 * hash(i + 3)) + y0 * 2, 44 * grown));
  } else if (kind === 1) {
    row(0.04, 260, (x) => g.rect(x, -20, 104 * grown, h + 60));
    row(0.1, 240, (x, i) => g.rect(x, h * (0.16 + 0.3 * hash(i)) + y0 * 2, 150 * grown, 66 * grown));
  } else {
    row(0.04, 260, (x) => { const s = 130 * grown; g.moveTo(x - s, h * 0.7 + y0); g.lineTo(x, h * (0.7 - 0.56 * grown) + y0); g.lineTo(x + s, h * 0.7 + y0); g.closePath(); });
    row(0.1, 190, (x, i) => { const y = h * (0.26 + 0.22 * hash(i)) + y0 * 2, s = 100 * grown; g.moveTo(x, y); g.lineTo(x + s, y); g.lineTo(x + s / 2, y + s * 0.8); g.closePath(); });
  }
}

export const invert = {
  id: 'invert',
  name: 'Invert',

  back(g, v) {
    g.fillStyle = BLACK;
    g.fillRect(0, 0, v.w, v.h);
    g.beginPath();
    scenery(g, v);
    if (v.hooked) for (let i = Math.min(3, Math.floor(v.held / 0.07)); i >= 1; i--) bar(g, v.pastX(i * 4), v.pastY(i * 4), v.hookX, v.hookY, 7 - i); // the rope where it was
    for (const p of v.pulses) { // a good release, or a new stage of heat, runs ahead as a wedge that flips all it crosses
      const t = p.age / 0.8, x = p.sx + 1100 * p.age, long = 150 * p.size * (1 - t), tall = 34 * p.size * (1 - t);
      g.moveTo(x - long, p.sy); g.lineTo(x, p.sy - tall); g.lineTo(x + 30, p.sy); g.lineTo(x, p.sy + tall); g.closePath();
    }
    g.fillStyle = tone(v);
    g.fill('evenodd');
  },

  // The land is solid, so nothing in the air can ever break up its shape.
  land(g, v) {
    g.fillStyle = BLACK;
    g.beginPath();
    ground(g, v);
    g.fill();
    g.beginPath();
    const stripes = 1 + v.heat * 2.5; // the newest one grows in
    for (let i = 0, y = 24; i < stripes && i < 11; i++) {
      const tall = (8 + i * 1.2) * clamp(stripes - i);
      ground(g, v, y);
      ground(g, v, y + tall);
      y += tall + 13 + i;
    }
    g.fillStyle = tone(v);
    g.fill('evenodd');
  },

  trail(g, v) {
    g.fillStyle = v.hot >= 1 ? fireColor(v.hot) : PAPER;
    g.beginPath();
    wake(g, v, v.r * (0.8 + 0.25 * v.heat), 12 + 9 * v.heat);
    g.fill();
    fillDisc(g, v.bx, v.by, v.r * 1.6, BLACK); // dark around the ball, so it stands out from anything
  },

  edge(g, v) {
    g.lineJoin = 'round';
    g.beginPath();
    surface(g, v);
    g.strokeStyle = BLACK; g.lineWidth = 9; g.stroke();
    g.strokeStyle = PAPER; g.lineWidth = 3.5; g.stroke();
  },

  colors: (v) => [mix(tone(v), PAPER, 0.3), BLACK, v.hot >= 1 ? mix(fireColor(v.hot), PAPER, 0.3) : PAPER],
};
