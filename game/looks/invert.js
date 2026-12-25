// Invert: two tones, and every shape in the air flips whatever it lands on. The
// air is one single path, filled where an odd number of shapes overlap, so
// this is also a cheap look to draw.
// The fire is read from the two tones (black and white, then red, orange,
// yellow) and from the stripes in the land: one more for every third of a level.
import { FIRE, clamp, hash, mix, mod, disc, fillDisc, bar, ground, surface, wake, ropeEnd, fireColor } from './kit.js';

const tones = (v) => {
  const on = v.heat > 1 ? fireColor(v.heat) : '#ffffff';
  const lit = v.burn < 1 ? mix('#ffffff', on, v.burn) : on;
  const shade = v.flicker ? mix(lit, '#000000', v.flicker * 0.35) : lit;
  return v.run.floor.night ? [shade, '#000000'] : ['#000000', shade];
};

function scenery(g, v) {
  const { w, h, run } = v, { floor } = run, kind = floor.shape.indexOf(1), y0 = v.lift * 0.12, seed = floor.number * 31;
  const row = (pace, gap, draw) => { const s = v.travel * pace; for (let i = Math.floor(s / gap) - 1; i * gap - s < w + gap; i++) draw(i * gap - s, i + seed); };
  const big = 0.85 + (floor.weight - 0.85) * 0.9; // a heavier floor has larger shapes
  if (kind === 0) {
    row(0.05, 270, (x, i) => disc(g, x, h * (0.24 + 0.14 * hash(i)) + y0, 100 * big));
    row(0.13, 190, (x, i) => disc(g, x, h * (0.34 + 0.2 * hash(i + 3)) + y0 * 2, 44 * big));
  } else if (kind === 1) {
    row(0.05, 200, (x) => g.rect(x, -20, 88 * big, h + 60));
    row(0.13, 240, (x, i) => g.rect(x, h * (0.12 + 0.3 * hash(i)) + y0 * 2, 150 * big, 66));
  } else {
    row(0.05, 230, (x) => { g.moveTo(x, h * 0.7 + y0); g.lineTo(x + 115, h * 0.1 + y0); g.lineTo(x + 230, h * 0.7 + y0); g.closePath(); });
    row(0.13, 190, (x, i) => { const y = h * (0.22 + 0.22 * hash(i)) + y0 * 2, s = 100 * big; g.moveTo(x, y); g.lineTo(x + s, y); g.lineTo(x + s / 2, y + s * 0.8); g.closePath(); });
  }
}

export const invert = {
  id: 'invert',
  name: 'Invert',

  back(g, v) {
    const { w, h } = v, [back, front] = tones(v);
    g.fillStyle = back;
    g.fillRect(0, 0, w, h);
    g.beginPath();
    scenery(g, v);
    if (v.roofL > -40 || v.roofR > -40) {
      g.moveTo(-9, -9); g.lineTo(-9, v.roofL); g.lineTo(w + 9, v.roofR); g.lineTo(w + 9, -9); g.closePath();
      if (v.open > 0.02) { // fire can break it: the edge turns to teeth
        const n = 14, at = (x) => v.roofL + ((v.roofR - v.roofL) * x) / w;
        for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n) * w, s = w / n / 2; g.moveTo(x - s, at(x - s)); g.lineTo(x, at(x) - 24 * v.open); g.lineTo(x + s, at(x + s)); g.closePath(); }
      } else bar(g, -9, v.roofL - 14, w + 9, v.roofR - 14, 8); // shut
    }
    if (v.hit) { // one tooth grows where you will break it
      const s = v.hit.near, tall = 110 * s, wide = 12 + 44 * s;
      g.moveTo(v.hit.x - wide, v.hit.y - 6); g.lineTo(v.hit.x, v.hit.y + tall); g.lineTo(v.hit.x + wide, v.hit.y - 6); g.closePath();
    }
    if (v.rush > 0.25) for (let i = 0; i < 4; i++) { // speed
      const span = w + 260, x = mod(hash(i + 9) * span - v.travel * (1.1 + 0.4 * hash(i)), span) - 180, y = h * (0.1 + 0.46 * hash(i + 77)), long = 150 * v.rush * hash(i + 5) + 20;
      bar(g, x, y, x + long * v.dirX, y + long * v.dirY, 3);
    }
    wake(g, v, v.r * (2.2 + 0.7 * v.heat), 12 + 9 * v.heat);
    if (v.hooked) {
      const [ex, ey] = ropeEnd(v);
      bar(g, v.bx, v.by, ex, ey, v.grip === 'cut' ? 11 : v.grip === 'late' ? 2.5 : 5);
    }
    g.fillStyle = front;
    g.fill('evenodd');
  },
  roof() {},
  // The land is solid, so nothing in the air can ever break up its shape.
  land(g, v) {
    const [back, front] = tones(v);
    g.fillStyle = back;
    g.beginPath();
    ground(g, v);
    g.fill();
    g.beginPath();
    const stripes = 1 + v.heat * 3; // the newest one grows in
    for (let i = 0, y = 26; i < stripes && i < 13; i++) {
      const grown = clamp(stripes - i), tall = (9 + i * 1.3) * grown;
      ground(g, v, y);
      ground(g, v, y + tall);
      y += tall + 12 + i;
    }
    g.fillStyle = front;
    g.fill('evenodd');
  },
  trail() {},
  rope() {},

  edge(g, v) {
    const [back, front] = tones(v), rim = v.run.floor.night ? back : front, core = v.run.floor.night ? front : back;
    g.lineJoin = 'round';
    g.beginPath();
    surface(g, v);
    g.strokeStyle = core; g.lineWidth = 9; g.stroke();
    g.strokeStyle = rim; g.lineWidth = 4; g.stroke();
  },

  ball(g, v) {
    fillDisc(g, v.bx, v.by, v.r * 1.75, '#000000');
    fillDisc(g, v.bx, v.by, v.r * 1.4, '#ffffff');
    if (v.heat <= 1) fillDisc(g, v.bx, v.by, v.r * 1.2 * Math.sqrt(v.heat), FIRE[0]);
    else fillDisc(g, v.bx, v.by, v.r * 0.85, fireColor(v.heat));
  },

  glass: () => '#ffffff',
  ink: () => ['#ffffff', '#000000'],
};
