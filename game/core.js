// The fire inside a world, and the way through it.
//
// Every world has a core, and the charge brings it up: the fuller the charge, the
// higher it stands under the ground, until it glows right below the surface.
//   Then a hold from high up opens the ground where the rope is tied, and all light
//   around is drawn to that place.
//   Going through is one curve of speed. DRAG: time almost stops, and the light of the
//   old world is pulled out backwards, into a point far behind the ball. DARK: it is
//   gone, and only a thin edge of the ball is left. SNAP: the next world bursts open
//   ahead, all at once. Only the picture and the clock do this, the movement knows nothing of it.
// The start ends in light: that one is timed by the thumb, so nothing goes dark there.
import { beam, soft, lamp, setGrey, pull, edge } from './space.js';
import { HEAT, CORE } from './heat.js';
import { DRAG, OPENS_AT } from './depth.js';
import { pale } from './mood.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const hash = (n) => { const v = Math.sin(n * 74.7) * 43758.5453; return v - Math.floor(v); };
const glowAt = (g, x, y, r, color, much, flat = 1) => { g.globalAlpha = clamp(much); g.drawImage(soft(lamp(color)), x - r, y - r * flat, r * 2, r * 2 * flat); g.globalAlpha = 1; };
// The core itself, painted once: a bright limb, and paths of fire that go round in it.
const cores = new Map();
export function coreOf(color) {
  if (cores.has(color)) return cores.get(color);
  const c = document.createElement('canvas'), size = c.width = c.height = 640, g = c.getContext('2d'), mid = size / 2, R = mid / 1.28, n = HEAT.indexOf(color), hot = n < 0 ? '#ffffff' : CORE[n];
  const f = g.createRadialGradient(mid, mid, 0, mid, mid, mid);
  for (const [at, tone, a] of [[0, color, '70'], [0.5, color, '3c'], [0.7, color, '58'], [0.755, color, 'c0'], [0.774, hot, 'ff'], [0.784, hot, 'ff'], [0.79, color, '90'], [0.86, color, '3a'], [0.93, color, '10'], [1, color, '00']]) f.addColorStop(at, tone + a);
  g.fillStyle = f; g.fillRect(0, 0, size, size);
  g.lineCap = 'round';
  for (let i = 0; i < 110; i++) {
    const far = R * (0.3 + 0.66 * Math.sqrt(hash(i))), a = TAU * hash(i + 0.4), long = 0.15 + 0.7 * hash(i + 0.7) ** 2;
    for (let q = 0; q < 6; q++) { g.strokeStyle = q > 3 ? hot : color; g.globalAlpha = 0.12 + 0.13 * q; g.lineWidth = 0.6 + 0.35 * q * hash(i + 0.2); g.beginPath(); g.arc(mid, mid, far, a + (long * q) / 6, a + (long * (q + 1)) / 6 + 0.01); g.stroke(); }
  }
  cores.set(color, c);
  return c;
}
function ray(g, picture, x, y, angle, long, size) { // a streak that starts here and thins out that way
  const m = g.getTransform().a, c = Math.cos(angle), s = Math.sin(angle);
  g.setTransform(m * c, m * s, -m * s, m * c, m * x, m * y);
  g.drawImage(picture, 0, -size, long, size * 2);
  g.setTransform(m, 0, 0, m, 0, 0);
}

let shown = 0; // the charge, eased
let ring = 9; // seconds since it got full
let open = 0; // how far the ground has opened, 0 to 1
let wellX = 0, time = 0;
let gone = null; // the world that was just left
export function resetCore() { traced = 0; pull.much = 0; shown = open = 0; ring = 9; gone = null; }
export function fullCore() { ring = 0; }
export function leaveWorld(run, hard, look) { gone = { t: 0, hard, ...look }; shown = open = 0; }

// Below the surface, after the land.
export function drawCore(g, { run, x, y, w, h, k, dt, sx, sy, light, core, color }) {
  const { land } = run, want = run.charge || 0, opens = run.breaking && run.aim;
  time += dt; ring += dt;
  shown += (want - shown) * (1 - Math.exp(-dt * (want > shown ? 7 : 14)));
  open += ((run.torn && run.breaking ? 1 : opens ? 0.3 + 0.6 * clamp(1 - (run.height - 300) / 2400) : 0) - open) * (1 - Math.exp(-dt * (opens ? 15 : 10)));
  if (opens) wellX = run.aim.x;
  const full = clamp(shown);
  if (shown > 0.02) {
    // As near to the surface as it can be, on every slope: a ball of light under the land.
    const bx = sx(x) + w * 0.24, R = Math.max(w, h * 0.7) * 0.62, foot = (px) => sy(land.ground(x + (px - sx(x)) / k));
    let top = -1e9;
    for (let i = -4; i <= 4; i++) { const px = bx + (i / 4) * R * 0.9; if (px > -20 && px < w + 20) top = Math.max(top, foot(px) - (R - Math.sqrt(R * R - (px - bx) ** 2))); }
    top += 34;
    const beat = 1 + 0.012 * Math.sin(time * (4 + 3 * full)), up = h + 30 + (top - h - 30) * (0.18 + 0.82 * full ** 0.8), cy = up + R;
    if (up < h) {
      const hot = clamp((full - 0.75) * 4), more = clamp(shown - 1), m = g.getTransform().a, turn = time * (0.12 + 0.25 * hot), co = Math.cos(turn) * beat, si = Math.sin(turn) * beat;
      g.globalAlpha = 0.45 + 0.35 * full + 0.2 * hot;
      g.setTransform(m * co, m * si, -m * si, m * co, m * bx, m * cy);
      const half = (R * 1.28);
      g.drawImage(coreOf(lamp(light)), -half, -half, half * 2, half * 2);
      if (more > 0.02) { g.globalAlpha = 0.5 * more; g.drawImage(coreOf(lamp(light)), -half * 1.02, -half * 1.02, half * 2.04, half * 2.04); }
      g.setTransform(m, 0, 0, m, 0, 0);
      const wave = ring < 0.6 ? ring / 0.6 : 0; // it got full: a ring of light runs out from it
      if (wave) { g.strokeStyle = core; g.globalAlpha = 1 - wave; g.lineWidth = 7 * (1 - wave); g.beginPath(); g.arc(bx, cy, R * (1 + 0.5 * wave), -3, -0.1); g.stroke(); }
      if (hot > 0) { // full: tongues of it reach for the surface
        const p = beam(light);
        for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.13 + 0.03 * Math.sin(time * 2 + i * 2); g.globalAlpha = hot * (0.35 + 0.35 * Math.sin(time * 6 + i * 2.4)); ray(g, p, bx + Math.cos(a) * R * 0.97, cy + Math.sin(a) * R * 0.97, a, R * (0.1 + 0.1 * hash(i)), 8); }
      }
      g.globalAlpha = 1;
    }
  }
  pull.much = open > 0.02 ? open : 0;
  if (open > 0.02) well();

  function well() {
    const px = sx(wellX), half = (40 + 230 * open) * k, slope = Math.atan((land.ground(wellX + 120) - land.ground(wellX - 120)) / 240), mouth = sy(land.ground(wellX)), top = mouth + 0.3 * open * Math.min(w, h) * 0.42;
    Object.assign(pull, { x: px, y: mouth, wide: Math.min(w, h) * 0.42 });
    const p = beam(light);
    // Its mouth, an opening seen from the side: dark inside, with one sharp edge.
    glowAt(g, px, top, half * 1.9, light, 0.5);
    g.globalAlpha = 1; g.fillStyle = '#000'; g.beginPath(); g.ellipse(px, top, half, half * 0.2, -slope, 0, TAU); g.fill();
    g.strokeStyle = core; g.lineWidth = 3; g.stroke();
    // Light runs into it, along the ground and out of the sky.
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1, t = (time * (1.6 + hash(i)) + hash(i + 9)) % 1, a = i < 10 ? -slope + (side > 0 ? 0 : Math.PI) : -Math.PI / 2 + side * (0.25 + 1.1 * hash(i + 3)), far = half * (0.9 + 3.6 * (1 - t) ** 1.5) * (i < 10 ? 1.4 : 1), long = half * (0.6 + 1.3 * hash(i + 5)) * (0.4 + (1 - t));
      g.globalAlpha = open * Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.9;
      ray(g, p, px + Math.cos(a) * far, top + Math.sin(a) * far, a, long, 5 + 5 * hash(i + 6));
    }
    // Light caught by it goes round before it falls in.
    g.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const t = (time * (0.7 + 0.5 * hash(i + 2)) + hash(i + 21)) % 1, start = -Math.PI * hash(i + 4), much = open * Math.sin(Math.PI * t);
      let ox = 0, oy = 0;
      for (let q = 0; q <= 9; q++) { // a spiral that gets thinner towards its tail
        const at = clamp(t * 1.25 - q * 0.035), far = pull.wide * (0.25 + 1.5 * (1 - at) ** 1.4), a = start + (hash(i) > 0.5 ? 1 : -1) * 2.6 * at * at, qx = px + Math.cos(a) * far, qy = top + Math.sin(a) * far * 0.85;
        if (q) { g.strokeStyle = q < 4 ? core : light; g.globalAlpha = much * (1 - q / 10); g.lineWidth = 3.4 * (1 - q / 11); g.beginPath(); g.moveTo(ox, oy); g.lineTo(qx, qy); g.stroke(); }
        ox = qx; oy = qy;
      }
    }
    g.lineCap = 'butt';
    // The way up to the ball.
    g.globalAlpha = 0.5 * open;
    ray(g, p, px, top, Math.atan2(sy(y) - top, sx(x) - px), Math.hypot(sy(y) - top, sx(x) - px) * 1.05, half * 0.7);
    g.globalAlpha = 1;
  }
}

// ---- inside the light
// x, y: where it leads to. into: 0 to 1, how much there is of it. mouth: 0 while
// it is closed, 1 once its far end has opened over the whole screen.
export function drawPassage(g, { w, h, x, y, t, into, mouth, light, core, deep }) {
  const size = Math.hypot(w, h), hole = mouth > 0 ? size * 1.15 * mouth ** 1.7 : 0;
  if (into <= 0.01 || hole > size * 1.14) return;
  const wall = size * 2.4; // everything but the mouth: one broad ring
  g.globalAlpha = into; g.strokeStyle = g.fillStyle = deep;
  if (hole) { g.lineWidth = wall; g.beginPath(); g.arc(x, y, hole + wall / 2, 0, TAU); g.stroke(); } else g.fillRect(0, 0, w, h);
  g.globalAlpha = into * 0.8; g.strokeStyle = light; // rings of light that come towards you
  for (let i = 0; i < 4; i++) {
    const far = ((i / 4 + t * 1.7) % 1) ** 2.4 * size;
    if (far < hole + 4) continue;
    g.lineWidth = 1.5 + far * 0.018; g.globalAlpha = into * 0.6 * clamp(far / 90); g.beginPath(); g.arc(x, y, far, 0, TAU); g.stroke();
  }
  const hot = beam(light), white = beam('#ffffff');
  glowAt(g, x, y, size * 0.75, light, into * (1 - 0.6 * mouth));
  for (let i = 0; i < 84; i++) { // light past you, on every side
    const a = (i / 84) * TAU + 0.35 * hash(i), at = (hash(i + 5) + t * (1.3 + 1.2 * hash(i + 8))) % 1, far = hole + 14 + at ** 2 * size * 0.8, long = 50 + far * (0.7 + 0.8 * hash(i + 2));
    g.globalAlpha = into * clamp(0.25 + at * 1.4);
    const bent = a + 0.95 * (1 - at) * at; // it curls as it goes by
    ray(g, i % 4 ? hot : white, x + Math.cos(a) * far, y + Math.sin(a) * far, bent, long, 2.5 + far * (0.024 + 0.04 * hash(i + 4)));
  }
  g.globalAlpha = into;
  if (hole) { // its edge
    g.strokeStyle = light; g.lineWidth = 16; g.globalAlpha = into * 0.5; g.beginPath(); g.arc(x, y, hole, 0, TAU); g.stroke();
    g.strokeStyle = core; g.lineWidth = 4; g.globalAlpha = into; g.beginPath(); g.arc(x, y, hole, 0, TAU); g.stroke();
  } else glowAt(g, x, y, size * 0.26, light, into);
  if (!hole) glowAt(g, x, y, size * 0.09, '#ffffff', into * 0.8);
  g.globalAlpha = 1;
}

// ---- through the ground
const OPENS = 0.2, RUSH = 0.6; // how long that takes, and how long light still tears past after it
// After the land: the world it leaves behind, falling back.
export function drawLeaving(g, { w, h, bx, by, dt }) {
  if (!gone) return;
  const o = gone, side = Math.min(w, h);
  o.t += dt;
  const out = o.t - OPENS_AT;
  if (out > 1.5) { gone = null; return; }
  if (out <= 0) return;
  const u = 1 - (1 - clamp(out / 1.25)) ** 2.6, r = side * (2.3 - 1.8 * u), foot = by - 46 + (h * 0.05 - by + 46) * u ** 1.2, last = 1 - smooth((out - 1) / 0.5), x = bx + (w * 0.3 - bx) * u, y = foot - r, light = pale(o.light, 0);
  edge(g, x, y, r, light, 0.8 * last);
  g.globalAlpha = last; g.fillStyle = o.body; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.strokeStyle = o.core; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, r, 0, Math.PI); g.stroke();
  // Where the ball came out: still open.
  const at = Math.PI * 0.5 - 0.15, hx = x + Math.cos(at) * r, hy = y + Math.sin(at) * r, cool = 1 - 0.55 * u, p = beam(light), wide = side * 0.15;
  for (let i = 0; i < 5; i++) { g.globalAlpha = last * cool; ray(g, p, hx, hy - 4, at + (i - 2) * 0.3, side * (0.5 - 0.1 * Math.abs(i - 2)) * cool, wide * 0.12); }
  g.globalAlpha = last; g.fillStyle = o.core; g.beginPath(); g.ellipse(hx, hy - 2, wide * 0.55 * cool, wide * 0.12, at - Math.PI / 2, 0, TAU); g.fill();
  g.globalAlpha = 1;
}
// The last picture of the old world, taken once, just before the ball goes in.
const trace = document.createElement('canvas');
let traced = 0; // seconds since then, or 0 when there is none
export function keepTrace(canvas) {
  const part = 720 / Math.max(canvas.width, canvas.height), g = trace.getContext('2d'), W = trace.width = Math.round(canvas.width * part), H = trace.height = Math.round(canvas.height * part);
  g.drawImage(canvas, 0, 0, W, H);
  g.globalCompositeOperation = 'destination-out'; // it has no border: it thins out
  for (const [x, y, u, v] of [[0, 0, W * 0.22, 0], [W, 0, W * 0.78, 0], [0, 0, 0, H * 0.16], [0, H, 0, H * 0.84]]) { const f = g.createLinearGradient(x, y, u || x, v || y); f.addColorStop(0, '#000'); f.addColorStop(1, '#0000'); g.fillStyle = f; g.fillRect(0, 0, W, H); }
  trace.fresh = true;
  traced = 1;
}
export const wantsTrace = (run) => Boolean(run.torn && run.breaking && !traced && run.height < -run.vy * 0.06);
// Over everything, the ball too. dx, dy: the way it flies. Returns true once, when the next world opens.
export function drawVoid(g, { w, h, bx, by, dx, dy, r, light, core }) {
  if (!gone || gone.t > OPENS_AT + RUSH) return false;
  const { t, light: old, core: white } = gone, side = Math.min(w, h), size = Math.hypot(w, h), way = Math.atan2(dy, dx);
  const open = clamp((t - OPENS_AT) / OPENS), mouth = size * 1.25 * open ** 1.8, ax = bx + dx * side * 0.14, ay = by + dy * side * 0.14;
  g.fillStyle = g.strokeStyle = '#000';
  const rush = clamp((t - OPENS_AT) / RUSH);
  if (rush > 0) { // straight back along the way it flies
    const p = beam(light), shine = beam('#ffffff'), c = Math.cos(way), s = Math.sin(way);
    for (let i = 0; i < 20; i++) {
      const off = (hash(i + 40) - 0.5) * size * 0.9, at = size * (0.9 - 2.6 * clamp(rush * 1.5 - 0.5 * hash(i + 60))), px = bx + c * at - s * off, py = by + s * at + c * off;
      if (Math.abs(off) < r * 2.5) continue; // never over the ball
      g.globalAlpha = 0.85 * (1 - rush); ray(g, i % 3 ? p : shine, px, py, way, size * (0.7 - 0.4 * rush) * (0.4 + 0.6 * hash(i + 50)), 3 + 4 * hash(i + 45));
    }
    g.globalAlpha = 1;
  }
  if (open === 1) return false;
  if (mouth > 0) { g.lineWidth = size * 2.6; g.beginPath(); g.arc(ax, ay, mouth + size * 1.3, 0, TAU); g.stroke(); } else { g.globalAlpha = smooth(t / 0.05); g.fillRect(0, 0, w, h); }
  g.lineCap = 'round';
  if (t < OPENS_AT) {
    // The point it all goes to falls back faster than the light can follow.
    const gonePart = clamp(t / DRAG), back = side * (0.3 + 1.0 * (1 - (1 - gonePart) ** 2)), hx = bx - dx * back, hy = by - dy * back;
    if (traced && gonePart < 1) { // the old world itself, pulled out long and wound up on its way there
      const q = gonePart, m = g.getTransform().a, c = Math.cos(way), s = Math.sin(way), small = (1 - q) ** 1.1, N = 8;
      for (let n = N - 1; n >= 0; n--) {
        const u = n / N, along = small * (1 + u * (0.25 + 2.6 * q)) * (1 + 0.8 * q), across = small * (1 + 0.12 * u) * (1 - 0.35 * q), turn = 0.55 * q * q * (1 - u) + 0.0001, ct = Math.cos(turn), st = Math.sin(turn);
        // Stretched along the way it flies, after a turn, all around the point.
        const p = c * ct + s * st, r1 = -c * st + s * ct, p2 = -s * ct + c * st, r2 = s * st + c * ct;
        const A = along * c * p - across * s * p2, B = along * s * p + across * c * p2, C = along * c * r1 - across * s * r2, D = along * s * r1 + across * c * r2;
        g.setTransform(m * A, m * B, m * C, m * D, m * (hx - A * hx - C * hy), m * (hy - B * hx - D * hy));
        g.globalAlpha = (1 - q ** 2.2) / (N - n) ** 0.85;
        g.drawImage(trace, 0, 0, w, h);
      }
      g.setTransform(m, 0, 0, m, 0, 0);
    }
    for (let i = 0; i < 30; i++) {
      const from = side * (0.12 + 1.9 * hash(i + 3)), q = clamp(gonePart * (1.05 + 0.5 * hash(i + 8))), head = from * (1 - q ** 1.6), tail = head + from * (0.1 + 0.9 * Math.sin(Math.PI * Math.min(1, q * 0.9 + 0.1))), a = TAU * hash(i), much = (1 - q) ** 0.7;
      if (much < 0.02) continue;
      g.strokeStyle = i % 4 ? old : white;
      let ox = 0, oy = 0;
      for (let n = 0; n <= 7; n++) { // bent round the point, more the nearer it is
        const far = tail + ((head - tail) * n) / 7, b = a + 1.5 * Math.exp(-far / (side * 0.45)) * (0.4 + q), px = hx + Math.cos(b) * far, py = hy + Math.sin(b) * far;
        if (n) { g.globalAlpha = much * (0.25 + 0.1 * n); g.lineWidth = (0.8 + 2.4 * hash(i + 5)) * (0.3 + 0.1 * n); g.beginPath(); g.moveTo(ox, oy); g.lineTo(px, py); g.stroke(); }
        ox = px; oy = py;
      }
    }
    // The edge of the old world, drawn out long, until it closes.
    for (let i = 0; i < 1; i++) {
      const q = clamp(gonePart * (1.15 - 0.15 * i)), far = side * (0.75 + 0.8 * i) * (1 - q) ** 1.3;
      if (far < 2) continue;
      g.strokeStyle = i ? old : white; g.lineWidth = 1 + 2.5 * (1 - q); g.globalAlpha = 1 - 0.5 * i;
      g.beginPath(); g.ellipse(hx, hy, far * (1 + 1.3 * q), far * (1 - 0.45 * q), way, 0, TAU); g.stroke();
    }
    // The ball's own light is pulled off it.
    const long = back * (1 - smooth((gonePart - 0.45) / 0.55));
    if (long > r) { g.globalAlpha = 0.9; ray(g, beam(old), bx, by, way + Math.PI, long, r * 1.1); }
  } else if (open < 1) { // it lets go: light tears past, away from where the ball is going
    const p = beam(light), shine = beam('#ffffff');
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * TAU + 0.15 * hash(i), far = mouth + side * (0.04 + 0.7 * hash(i + 4)) * open;
      g.globalAlpha = 0.9; ray(g, i % 3 ? p : shine, ax + Math.cos(a) * far, ay + Math.sin(a) * far, a, side * (0.15 + 1.1 * open) * (0.5 + 0.7 * hash(i + 6)), 3 + 5 * hash(i + 2));
    }
    g.globalAlpha = 1; g.strokeStyle = core; g.lineWidth = 5; g.beginPath(); g.arc(ax, ay, mouth, 0, TAU); g.stroke();
  }
  if (mouth < side * 0.14 + r * 3) { // all that is left of it in the dark
    g.globalAlpha = 1; g.fillStyle = '#000'; g.beginPath(); g.arc(bx, by, r, 0, TAU); g.fill();
    g.strokeStyle = t < OPENS_AT ? white : core; g.globalAlpha = 0.6 + 0.4 * Math.max(1 - t / DRAG, open); g.lineWidth = Math.max(1.3, r * 0.14); g.beginPath(); g.arc(bx, by, r, 0, TAU); g.stroke();
  }
  g.lineCap = 'butt'; g.globalAlpha = 1;
  if (t < OPENS_AT || gone.opened) return false;
  traced = 0;
  return gone.opened = true;
}

// ---- the start: out of open space, into the light of the first world
// s: 0 to 1, the way down.
export function fallInto(g, w, h, s, at, look) {
  setGrey(0);
  const into = smooth((s - 0.8) / 0.14);
  drawPassage(g, { w, h, x: at.x + w * 0.1, y: at.y + h * 0.12, t: s * 2.4, into, mouth: 0, ...look });
}
export function fallOutOf(g, w, h, part, at, look) {
  drawPassage(g, { w, h, x: at.x + w * 0.1, y: at.y + h * 0.12, t: 2.4 + part * 0.3, into: 1, mouth: clamp(part), ...look });
}
