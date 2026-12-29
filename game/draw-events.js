// Draws the events in the space look. All of it is made of what the look already
// has: the sharp edge of a world, streaks of light, and black land.
import { gapOf, laneAt, laneOf, middle, openOf, roofAt, room, windAt } from './events.js';
import { beam, lance, drawOver, hide, part } from './space.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (n) => { const v = Math.sin(n * 74.7) * 43758.5453; return v - Math.floor(v); };

let time = 0, flash = 0, row = 0, inside = 0, wound = 0, lost = 0;
export function reset() { flash = row = inside = wound = lost = rush = 0; }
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

// The tunnel: two clear edges with light between them. All that is in it tears past
// you, faster than the land does, and more of it the longer you have been in there:
// streaks, the rings it is made of, and the light that runs along its edges.
let rush = 0; // how far the land has gone by, on the screen
export const riding = () => inside; // how deep you are in it, 0 to 1, eased
function wind(g, { run, w, core, k, left, right, sx, sy, light, dt }, e) {
  const start = e.bends[0].from;
  if (right < start || left > e.to) { inside = 0; return; }
  const goal = e.over ? 0 : windAt(run, run.x, run.y);
  inside += (goal - inside) * (1 - Math.exp(-dt * (goal > inside ? 9 : 5))); // eased: nothing in the picture jumps as you cross the edge
  const { land } = run, m = g.getTransform().a, p = beam(light), white = beam('#ffffff'), flow = e.over ? 0 : e.flow, step = 14, go = inside * (0.45 + 0.55 * flow);
  rush += run.dash * k * dt;
  const a = Math.max(-step, Math.floor(sx(start) / step) * step), b = Math.min(w + step, sx(e.to)), parts = []; // more than one where it is broken
  let up = null, down;
  const put = (px, wx, wide) => { const at = middle(run, wx); up.push([px, Math.max(-9, sy(at + wide))]); down.push([px, sy(Math.max(at - wide, land.ground(wx) + 6))]); };
  const breaks = e.w?.clear ? holes(run, e) : []; // from, to: where there is nothing of it
  for (let px = a; px <= b; px += step) {
    const wx = left + px / k, wide = room(run, wx), gap = breaks.find((n) => wx > n.from && wx < n.to);
    if (!wide) {
      if (up && gap) put(sx(gap.from - 1), gap.from - 1, room(run, gap.from - 1));
      up = null;
      continue;
    }
    if (!up) {
      parts.push([up = [], down = []]);
      const last = breaks.find((n) => wx >= n.to && wx - n.to < step / k);
      if (last) put(sx(last.to + 1), last.to + 1, room(run, last.to + 1));
    }
    put(px, wx, wide);
  }
  if (!parts.length) return;
  g.fillStyle = light; g.globalAlpha = 0.13 + 0.1 * inside + 0.14 * flow;
  const line = (l) => { g.beginPath(); for (const q of l) g.lineTo(q[0], q[1]); g.stroke(); };
  for (const [top, foot] of parts) { g.beginPath(); for (const q of top) g.lineTo(q[0], q[1]); for (let i = foot.length - 1; i >= 0; i--) g.lineTo(foot[i][0], foot[i][1]); g.fill(); }
  if (e.w?.lanes) for (const b of e.bends) lane(g, { run, light, left, right, sx, sy, go }, b);
  // Its rings, standing in the world, so they show how fast you go.
  const apart = 1500;
  g.strokeStyle = core; g.lineWidth = 2 + 4 * go;
  for (let n = Math.ceil(Math.max(start, left - 300) / apart); n * apart < Math.min(e.to, right + 300); n++) {
    const wx = n * apart, at = middle(run, wx), wide = room(run, wx), bow = (0.35 + 0.35 * go) * wide;
    if (!wide) continue;
    g.globalAlpha = 0.12 + 0.6 * go;
    g.beginPath();
    for (let i = -6; i <= 6; i++) { const t = i / 6, y = at + wide * t; if (y > land.ground(wx)) g.lineTo(sx(wx - bow * (1 - t * t)), sy(y)); }
    g.stroke();
  }
  // Streaks, each on a line of its own between the edges.
  const more = Math.min(1.8, Math.sqrt(w / 412)), many = Math.round(26 * more), most = 0.65 * w / more, span = w + most + 80; // how fast they go never changes with the ride, or they would jump about
  for (let i = 0; i < many; i++) {
    const long = w * (0.14 + 0.2 * hash(i + 0.8)) * (0.8 + 1.1 * go) / more, near = 1.15 + 0.85 * hash(i + 0.6), some = i % 2 ? go : 1;
    if (some < 0.05) continue;
    const px = (((hash(i) * 3 * span - rush * near) % span) + span) % span - most - 40, wx = left + px / k;
    if (wx < start || wx > e.to) continue;
    const part = 1.7 * hash(i + 0.3) - 0.85, at = (x) => middle(run, x) + part * room(run, x), y = sy(at(wx));
    if (y < -20 || !room(run, wx) || at(wx) < land.ground(wx)) continue;
    const slope = Math.atan2(sy(at(wx + 0.5 * long / k)) - y, 0.5 * long), c = Math.cos(slope), s = Math.sin(slope);
    g.globalAlpha = some * Math.min(1, 0.4 + 0.3 * hash(i + 0.5) + 0.3 * go);
    g.setTransform(m * c, m * s, -m * s, m * c, m * px, m * y);
    lance(g, i % 3 ? p : white, 0, long, 3 + 4 * hash(i + 0.9) + 2.5 * go);
  }
  g.setTransform(m, 0, 0, m, 0, 0);
  // Where it comes down the land lights up: there you skip or swing on into the next bend.
  for (const b of e.bends) {
    const half = 0.16 * (b.to - b.from), px = sx(b.to);
    if (b.to < start || px < -half * k || px > w + half * k) continue;
    g.strokeStyle = core; g.globalAlpha = 0.9; g.lineWidth = 5; g.beginPath();
    for (let i = -8; i <= 8; i++) { const wx = b.to + (i / 8) * half; g.lineTo(sx(wx), sy(land.ground(wx)) - 1); }
    g.stroke();
  }
  g.lineJoin = 'round'; g.strokeStyle = core; g.globalAlpha = 0.95; g.lineWidth = 2.2 + 1.2 * inside + 1.4 * flow;
  for (const [top, foot] of parts) { line(top); line(foot); }
  for (const hole of breaks) lips(g, { run, w, core, sx, sy }, hole);
  if (go > 0.05) { // light that runs along them
    g.strokeStyle = '#ffffff'; g.globalAlpha = 0.35 + 0.6 * go; g.lineWidth = 3 + 4 * go;
    g.setLineDash([50 + 110 * go, 230 - 110 * go]); g.lineDashOffset = (rush * 1.2) % 280;
    for (const [top, foot] of parts) { line(top); line(foot); }
    g.setLineDash([]);
  }
  g.lineJoin = 'miter';
}

// A fast stretch: solid light between two hard edges, with arrows that run along it.
function lane(g, { run, light, left, right, sx, sy, go }, b) {
  const l = laneOf(run, b);
  if (!l || l.to < left || l.from > right) return;
  const y = [[], []], long = l.to - l.from, bright = l.on || l.won ? 1 : l.done ? 0.25 : 0.7;
  for (let i = 0; i <= 14; i++) { const wx = l.from + (long * i) / 14, [low, high] = laneAt(run, l, wx); y[0].push([sx(wx), sy(high)]); y[1].push([sx(wx), sy(low)]); }
  g.fillStyle = light; g.globalAlpha = 0.75 * bright;
  g.beginPath(); for (const q of y[0]) g.lineTo(q[0], q[1]); for (const q of y[1].slice().reverse()) g.lineTo(q[0], q[1]); g.fill();
  g.strokeStyle = '#ffffff'; g.globalAlpha = bright; g.lineWidth = 4 + 2 * go; g.lineJoin = 'round';
  for (const edge of y) { g.beginPath(); for (const q of edge) g.lineTo(q[0], q[1]); g.stroke(); }
  g.lineWidth = 5;
  const at = (part, up) => { const wx = l.from + long * part, [low, high] = laneAt(run, l, wx); return [sx(wx), sy(low + (high - low) * up)]; };
  const many = 5, moved = (time * 1.6) % 1;
  for (let i = 0; i < many; i++) {
    const p = (i + moved) / many, tip = at(Math.min(1, p + 0.06), 0.5), a = at(p, 0.85), c = at(p, 0.15);
    g.globalAlpha = bright * Math.sin(Math.PI * p);
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(tip[0], tip[1]); g.lineTo(c[0], c[1]); g.stroke();
  }
}

// Where it breaks off and where it goes on: an open mouth on each side of the gap.
function holes(run, e) {
  const all = [], { bends } = e;
  for (let i = 0; i < bends.length; i++) {
    const b = bends[i], o = openOf(run, b), next = bends[i + 1], n = next && openOf(run, next), gap = e.w.gaps && gapOf(run, b);
    if (gap && gap.to < (o?.to ?? b.to)) all.push({ ...gap, won: b.won });
    const from = Math.min(o?.to ?? b.to, gap?.from ?? Infinity);
    if (n && !(gap && gap.to < (o?.to ?? b.to))) all.push({ from, to: n.from, won: false });
    else if (n) all.push({ from: o?.to ?? b.to, to: n.from, won: false });
  }
  return all;
}
function lips(g, { run, w, core, sx, sy }, gap) {
  if (sx(gap.to) < -60 || sx(gap.from) > w + 60) return;
  g.strokeStyle = gap.won ? '#ffffff' : core; g.globalAlpha = 1; g.lineWidth = 6;
  for (const wx of [gap.from - 4, gap.to + 4]) {
    const at = middle(run, wx), wide = room(run, wx);
    if (!wide) continue;
    g.beginPath();
    for (let i = -8; i <= 8; i++) { const t = i / 8, y = Math.max(run.land.ground(wx) + 6, at + wide * t); g.lineTo(sx(wx - 0.35 * wide * (1 - t * t)), sy(y)); }
    g.stroke();
  }
}

// The ride: the wind piles up in front of the ball, one shell of it after another,
// until it glows. Outside the tunnel they flicker, and in the end they fly apart.
export function spill() { lost = 1; }
export function coil(g, { run, bx, by, r, dt, light, core }) {
  const e = run.land.event, goal = e.over ? 0 : e.flow;
  if (goal > 0) lost = 0;
  if (!lost) wound += (goal - wound) * (1 - Math.exp(-dt * (goal > wound ? 14 : 7)));
  else { lost = Math.max(0, lost - 2.6 * dt); if (!lost) wound = 0; }
  if (wound < 0.04) return;
  const dim = e.out > 0.25 && Math.sin(time * 60) > 0 ? 0.35 : 1, off = lost ? 1 - lost : 0;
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
