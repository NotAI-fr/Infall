// Draws the events in the space look. All of it is made of what the look already
// has: the sharp edge of a world, streaks of light, and black land.
import { roofAt, windAt } from './events.js';
import { beam, lance, drawOver, hide, part } from './space.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (n) => { const v = Math.sin(n * 74.7) * 43758.5453; return v - Math.floor(v); };

let time = 0, flash = 0, row = 0, inside = 0, wound = 0, lost = 0;
export function reset() { flash = row = inside = wound = lost = 0; }
export function lit() { flash = 1; } // something touched the roof, or used it well

export function draw(g, o) {
  const e = o.run.land.event;
  time += o.dt;
  flash *= Math.exp(-o.dt * 5);
  row += (e.row / o.run.feel.events.roof.most - row) * (1 - Math.exp(-o.dt * 12));
  if (e.kind === 'roof') roof(g, o, e);
  else if (e.kind === 'wind') wind(g, o, e);
  else collapse(g, o, e);
  g.globalAlpha = 1;
}

// Before the sky: how much of it a roof covers from side to side.
export function cover({ run, w, k, left, sy }) {
  let top = 0;
  if (run.land.event?.kind === 'roof') { top = Infinity; for (let i = 0; i <= 12; i++) top = Math.min(top, sy(roofAt(run, left + (w * i) / 12 / k)) - 6); }
  hide(top);
}

// How far along the rope the roof is, 0 to 1. 1 where there is none in its way.
export function grip(run, bx, by, tx, ty, sx, sy) {
  if (run.land.event?.kind !== 'roof') return 1;
  const k = (sx(1) - sx(0)), at = (t) => { const px = bx + (tx - bx) * t, wx = run.x + (px - bx) / k; return by + (ty - by) * t - sy(roofAt(run, wx)); };
  if (!(at(1) < 0)) return 1;
  let a = 0, b = 1;
  for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (at(m) < 0) b = m; else a = m; }
  return b;
}

function roof(g, { run, w, h, k, left, sy, color, light, star }, e) {
  if (left + w / k < e.from - 2 * e.pace) return;
  const y = (px) => { const v = roofAt(run, left + px / k); return v === Infinity ? -300 : sy(v); };
  drawOver(g, { w, h, bx: 0, y, color: color[5], light, star, dash: run.dash, left, k, row: clamp(row), flash });
}

// Light that streams past overhead, faster than you. It starts where the lines run,
// and it bends down to them, so you see how high you have to get.
export const streams = (run) => run.land.event?.kind === 'wind' && run.x > run.land.event.from + 0.2 * run.land.event.pace && run.x < run.land.event.to - 0.2 * run.land.event.pace; // once they are there, its own streaks take the place of the usual ones
function wind(g, { run, w, core, k, left, right, sx, sy, light, dt }, e) {
  if (right < e.from || left > e.to) return;
  const { from, top } = run.feel.events.wind, { land } = run, m = g.getTransform().a, p = beam(light), white = beam('#ffffff');
  const shown = (wx) => clamp(Math.min(wx - e.from, e.to - wx) / (0.25 * e.pace)), full = clamp(e.ride / run.feel.events.wind.winds || 0);
  inside += (windAt(run, run.x, run.y) * (e.spent ? 0.4 : 1) - inside) * (1 - Math.exp(-dt * 7)); // eased: nothing in the picture jumps as you cross the line
  const many = Math.round(22 * Math.min(1.8, Math.sqrt(w / 412))), wide = w / k + 2600, go = 5200; // it overtakes you by this much
  drift += (run.dash * 0.12 + go) * dt;
  for (let i = 0; i < many; i++) {
    const up = hash(i + 0.3) ** 1.6, at = ((((hash(i) * wide + drift * (0.7 + 0.6 * hash(i + 0.6))) % wide) + wide) % wide) - 1300, wx = left + at, much = shown(wx);
    if (much <= 0) continue;
    const high = from + 160 + (top - from) * up, y = sy(land.levelAt(wx) + high), slope = -Math.atan((land.levelAt(wx + 400) - land.levelAt(wx - 400)) / 800);
    if (y < -20) continue;
    const c = Math.cos(slope + Math.PI), s = Math.sin(slope + Math.PI), size = 3 + 5 * hash(i + 0.9) + 2 * inside;
    g.globalAlpha = much * (0.5 + 0.35 * hash(i + 0.5) + 0.15 * inside);
    g.setTransform(m * c, m * s, -m * s, m * c, m * sx(wx), m * y);
    lance(g, i % 3 ? p : white, 0, w * (0.22 + 0.3 * hash(i + 0.8)) * (1 + 0.4 * inside), size);
  }
  g.setTransform(m, 0, 0, m, 0, 0);
  // It has a surface like water, seen from below: a clear line, and a thin light over it.
  const under = (px) => { const wx = left + px / k; return sy(land.levelAt(wx) + from + 60 + 34 * Math.sin((wx - drift * 0.6) / 640) + 3200 * (1 - shown(wx)) ** 2); };
  const line = under(w * 0.5), high = 340 + 120 * inside + 200 * full * inside, air = g.createLinearGradient(0, line, 0, line - high);
  air.addColorStop(0, part(light, 0.26 + 0.1 * inside)); air.addColorStop(1, part(light, 0));
  g.fillStyle = air; g.globalAlpha = 1;
  g.beginPath(); g.moveTo(w + 20, line - high); g.lineTo(-20, line - high); for (let px = -20; px <= w + 20; px += 14) g.lineTo(px, Math.max(-5, under(px))); g.fill();
  g.strokeStyle = core; g.lineWidth = 2.4 + 1.2 * inside; g.globalAlpha = 0.9; g.lineJoin = 'round';
  g.beginPath(); for (let px = -20; px <= w + 20; px += 14) g.lineTo(px, Math.max(-9, under(px))); g.stroke();
  g.lineJoin = 'miter';
  // Threads that run along in it.
  g.strokeStyle = light; g.lineCap = 'round';
  for (let n = 1; n < 6; n++) {
    g.lineWidth = 3.4 - 0.4 * n; g.globalAlpha = (0.8 - 0.1 * n) * (0.7 + 0.3 * inside);
    g.beginPath();
    let open = false;
    for (let px = -20; px <= w + 20; px += 14) {
      const wx = left + px / k, much = shown(wx);
      if (much <= 0) { open = false; continue; }
      const y = sy(land.levelAt(wx) + from + 60 + 330 * n + (34 + 22 * n) * Math.sin((wx - drift * 0.6) / (620 + 160 * n) + 2 * n) + 700 * (1 - much));
      g[open ? 'lineTo' : 'moveTo'](px, y); open = true;
    }
    g.stroke();
  }
  g.lineCap = 'butt';
}
let drift = 0;

// The ride: the wind piles up in front of the ball, one shell of it after another,
// until it glows. At the end of a ride they flicker, and then they fly apart.
// A throw takes them down with it, like something falling through air.
export function spill() { lost = 1; }
export function coil(g, { run, bx, by, r, dt, light, core }) {
  const e = run.land.event, { winds, holds } = run.feel.events.wind, goal = e.wound || (e.cash ? Math.sqrt(e.cash) : 0);
  if (goal > 0) lost = 0;
  if (!lost) wound += (goal - wound) * (1 - Math.exp(-dt * (goal > wound ? 14 : 7)));
  else { lost = Math.max(0, lost - 2.6 * dt); if (!lost) wound = 0; }
  if (wound < 0.04) return;
  const late = e.wound ? clamp((e.ride - winds) / holds) : 0, dim = late > 0.35 && Math.sin(time * 60) > 0 ? 0.3 : 1, off = lost ? 1 - lost : 0;
  const angle = Math.atan2(-run.vy, run.vx), c = Math.cos(angle), s = Math.sin(angle), to = (a, b) => g.lineTo(bx + a * c - b * s, by + a * s + b * c);
  for (let n = 0; n < 3; n++) {
    const much = clamp(wound * 3 - n);
    if (much <= 0) continue;
    const nose = r * (2.3 + 1.25 * n + 0.12 * Math.sin(time * 31 + n * 2) + 5 * off), wide = r * (2.7 + 1.25 * n + 4 * off), long = r * (4.6 + 2 * n), thick = r * (0.75 - 0.08 * n) * (0.5 + 0.5 * wound);
    g.globalAlpha = much * dim * (lost || 1) * (1 - 0.1 * n);
    g.fillStyle = n < 2 || wound > 0.97 ? core : light;
    g.beginPath(); // thick at the nose, and running out to nothing on both sides
    for (let i = -10; i <= 10; i++) { const t = i / 10; to(nose - long * t * t, wide * t); }
    for (let i = 10; i >= -10; i--) { const t = i / 10; to(nose - long * t * t - thick * (1 - t * t) * 1.6, wide * t * (1 - 0.06 * (1 - t * t))); }
    g.fill();
  }
  g.globalAlpha = 1;
}

// ---- collapse
const SLAB = 760; // how wide the pieces are
// Where the land ends on the left, for the picture: always between two pieces.
export function edgeOf(run) {
  const e = run.land.event;
  return e?.kind === 'collapse' && e.on ? Math.ceil(Math.min(e.to, e.front) / SLAB) * SLAB : -Infinity;
}
function collapse(g, { run, x, h, k, left, right, dt, sx, sy, color, light, core }, e) {
  if (!e.on) return;
  const { land } = run, edge = edgeOf(run), speed = Math.max(3000, e.pace), close = clamp(1 - (x - e.front) / (0.45 * e.pace));
  g.lineJoin = 'round';
  const brink = land.ground(edge), torn = (i) => [sx(edge + (i ? (hash(i + edge) - 0.25) * 150 + 26 * i : 0)), sy(brink - i * 170)]; // the face of the break, undercut
  if (sx(edge) > -300) { // where it was there is nothing
    g.fillStyle = '#000'; g.globalAlpha = 1; g.beginPath(); g.moveTo(-5, h + 5);
    for (let wx = left - 20; wx < edge; wx += 200) g.lineTo(sx(wx), sy(land.ground(wx)) - 1);
    for (let i = 0; i < 15; i++) g.lineTo(...torn(i));
    g.lineTo(torn(14)[0], h + 5); g.fill();
  }
  // The pieces: they tip over and drop, each a little later than the one before it.
  for (let n = Math.floor(left / SLAB) - 1; n * SLAB < Math.min(right, edge); n++) {
    const a = n * SLAB, t = Math.max(0, (e.front - a) / speed) + (e.done || 0), fall = 24000 * t * t + 1600 * t, turn = (hash(n) - 0.35) * 7 * t, deep = 700 + 600 * hash(n + 0.4);
    const cx = a + SLAB / 2, cy = land.ground(cx) - 250, c = Math.cos(turn), s = Math.sin(turn), at = (wx, wy) => { const dx = wx - cx, dy = wy - cy; return [sx(cx + dx * c - dy * s), sy(cy + dx * s + dy * c - fall)]; };
    const face = [0, 0.25, 0.5, 0.75, 1].map((p) => at(a + SLAB * p, land.ground(a + SLAB * p)));
    if (Math.min(...face.map((p) => p[1])) > h + 200) continue;
    g.fillStyle = color[5]; g.globalAlpha = 1;
    g.beginPath();
    for (const p of face) g.lineTo(p[0], p[1]);
    for (const [p, d] of [[0.94, 0.55], [0.7, 0.8], [0.45, 1], [0.2, 0.7], [0.05, 0.4]]) { const q = at(a + SLAB * p, land.ground(cx) - deep * d); g.lineTo(q[0], q[1]); }
    g.closePath(); g.fill();
    g.strokeStyle = light; g.lineWidth = 1.4; g.globalAlpha = 0.75 * clamp(1 - t); g.stroke(); // hot where it broke
    g.strokeStyle = core; g.lineWidth = 2.6; g.globalAlpha = clamp(1.3 - t);
    g.beginPath(); for (const p of face) g.lineTo(p[0], p[1]); g.stroke();
  }
  if (e.front >= e.to) { e.done = (e.done || 0) + dt; }
  // The break in the land itself, and the cracks that run on ahead of it: the closer, the further.
  const reach = Math.max(900, x + 500 - edge) + 3800 * close, far = Math.min(e.to, edge + reach); // always under the ball, too
  g.strokeStyle = core; g.lineWidth = 2 + 2 * close; g.globalAlpha = 1;
  g.beginPath();
  for (let i = 0; i < 7; i++) g.lineTo(...torn(i));
  g.stroke();
  if (e.over) return;
  g.fillStyle = close > 0.5 ? core : light;
  for (let n = Math.floor(edge / 310) + 1; n * 310 < far; n++) {
    const wx = (n + 0.5 * hash(n)) * 310, much = clamp((far - wx) / reach) ** 0.7, deep = (160 + 420 * hash(n + 0.5)) * much, y = land.ground(wx), lean = (hash(n + 0.8) - 0.5) * 260 * much, wide = (10 + 22 * much) * (0.6 + 0.8 * hash(n + 0.2));
    g.globalAlpha = 0.5 + 0.5 * much;
    g.beginPath(); // a wedge with a kink, thin at its foot
    g.moveTo(sx(wx - wide), sy(land.ground(wx - wide))); g.lineTo(sx(wx + wide), sy(land.ground(wx + wide)));
    g.lineTo(sx(wx + lean * 0.7 + wide * 0.5), sy(y - deep * 0.5)); g.lineTo(sx(wx + lean * 0.4), sy(y - deep)); g.lineTo(sx(wx + lean * 0.7 - wide * 0.5), sy(y - deep * 0.45));
    g.fill();
  }
}
