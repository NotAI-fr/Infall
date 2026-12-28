// The moment of breaking through a ceiling. The last picture of the old floor
// cracks like glass around the ball, hangs for a moment and flies apart, with
// the new floor behind it. It knows nothing about the art: it breaks whatever
// was on screen, and takes one colour for the edges.

const LIFE = 0.8; // seconds until the last shard is gone
const HOLD = 0.09; // seconds the cracked picture hangs before it flies
const SHARP = 0.8; // detail kept of the old picture, per screen point
const SPOKES = 8;
const RINGS = [0, 0.16, 0.45, 1.3]; // distances of the cracks from the hit

const still = document.createElement('canvas'); // the old picture, at reduced size
const pen = still.getContext('2d', { alpha: false });
let shards = [];
let age = LIFE;
let edge = '#fff';
let screenW = 0;
let screenH = 0;
let rises = false; // the pieces fly up past a ball that falls, instead of down
let calm = false; // the person asked their phone for less motion

export function shatter(canvas, w, h, x, y, color, up = false) {
  rises = up;
  calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  still.width = Math.round(w * SHARP);
  still.height = Math.round(h * SHARP);
  canvas.flush?.();
  pen.drawImage(canvas, 0, 0, still.width, still.height);
  still.fresh = true;
  if (up) { // light where the ball went in, over its own picture, which would stay behind
    const s = SHARP, r = 62 * s, light = pen.createRadialGradient(x * s, y * s, 0, x * s, y * s, r);
    light.addColorStop(0, '#fff');
    light.addColorStop(0.42, color);
    light.addColorStop(1, `${color}00`);
    pen.fillStyle = light;
    pen.fillRect(x * s - r, y * s - r, 2 * r, 2 * r);
  }
  edge = color;
  screenW = w;
  screenH = h;
  const size = Math.hypot(w, h);
  age = 0;

  const turn = Math.random();
  const angle = (i) => ((i + turn) / SPOKES) * 2 * Math.PI;
  const corners = RINGS.map((r) => Array.from({ length: SPOKES }, (_, i) => {
    const a = angle(i + (r ? (Math.random() - 0.5) * 0.55 : 0));
    const d = r * size * (r && r < 1 ? 0.75 + 0.5 * Math.random() : 1);
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  }));
  shards = [];
  for (let ring = 1; ring < RINGS.length; ring++) {
    for (let i = 0; i < SPOKES; i++) {
      const j = (i + 1) % SPOKES;
      const points = ring === 1
        ? [[x, y], corners[1][i], corners[1][j]]
        : [corners[ring - 1][i], corners[ring][i], corners[ring][j], corners[ring - 1][j]];
      const xs = points.map((p) => p[0]);
      const ys = points.map((p) => p[1]);
      // Only the part of the shard that is on screen is ever drawn.
      const left = Math.max(0, Math.min(...xs));
      const top = Math.max(0, Math.min(...ys));
      const right = Math.min(w, Math.max(...xs));
      const bottom = Math.min(h, Math.max(...ys));
      if (right - left < 2 || bottom - top < 2) continue;
      const cx = (left + right) / 2;
      const cy = (top + bottom) / 2;
      const away = Math.atan2(cy - y, cx - x);
      const push = (900 - ring * 190) * (0.7 + 0.6 * Math.random());
      shards.push({
        points: points.map((p) => [p[0] - cx, p[1] - cy]),
        cx, cy, left, top, wide: right - left, high: bottom - top,
        vx: Math.cos(away) * push - 160, // the ball flies on, the glass stays behind
        vy: Math.sin(away) * push * 0.7 - (up ? 500 : 0),
        spin: (Math.random() - 0.5) * 5,
        late: (ring - 1) * 0.05, // the break runs outward
      });
    }
  }
}

export const clear = () => { age = LIFE; };

export function drawShatter(g, dt) {
  if (age >= LIFE) return;
  age += dt;
  const scale = SHARP;
  g.lineJoin = 'round';
  g.strokeStyle = edge;
  for (const s of shards) {
    const t = Math.max(0, age - HOLD - s.late);
    const fade = Math.min(1, Math.max(0, (LIFE - age) / 0.45));
    if (calm && t > 0) continue;
    const y = s.cy + s.vy * t + (rises ? -2200 : 1300) * t * t;
    const x = s.cx + s.vx * t;
    const reach = (s.wide + s.high) / 2;
    if (y - reach > screenH || x + reach < 0 || x - reach > screenW) continue; // out of sight
    const shrink = 1 - 0.35 * Math.min(1, t);
    g.save();
    g.globalAlpha = fade;
    g.translate(x, y);
    g.rotate(s.spin * t);
    g.scale(shrink, shrink);
    g.beginPath();
    s.points.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    g.closePath();
    g.lineWidth = 2.5;
    g.stroke();
    g.clip();
    g.drawImage(still, s.left * scale, s.top * scale, s.wide * scale, s.high * scale,
      s.left - s.cx, s.top - s.cy, s.wide, s.high);
    g.restore();
  }
  g.globalAlpha = 1;
}
