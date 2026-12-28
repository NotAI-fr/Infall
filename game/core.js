// The fire inside a world, and the way through it.
//
// Every world has a core, and the charge brings it up: the fuller the charge, the
// higher it stands under the ground, until it glows right below the surface.
//   Then a hold from high up opens the ground where the rope is tied: a well of
//   light with the core at the bottom, and all light around runs into it.
//   The ball goes in, and for a moment there is nothing but the light rushing past.
//   Then the far side opens, and it shoots out into the sky of the next world. The
//   one it went through hangs behind it, burning where the ball came out.
// The start ends the same way, so passing through light always means: a new world.
import { beam, soft, lamp, setGrey, pull } from './space.js';
import { HEAT, CORE } from './heat.js';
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
export function resetCore() { pull.much = 0; shown = open = 0; ring = 9; gone = null; }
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
    const px = sx(wellX), half = (40 + 230 * open) * k, slope = Math.atan((land.ground(wellX + 120) - land.ground(wellX - 120)) / 240), mouth = sy(land.ground(wellX)), top = mouth + 0.3 * open * Math.min(w, h) * 0.42, deep = (500 + 1500 * open) * k;
    const lean = clamp((px - sx(x)) / Math.max(60, top - sy(y)), -0.2, 0.9);
    Object.assign(pull, { x: px, y: mouth, wide: Math.min(w, h) * 0.42 });
    const p = beam(light);
    for (let i = 0; i < 9; i++) { // light down into it, towards the core
      const part = (i - 4) / 4, from = px + part * half * 0.85, a = Math.PI / 2 - lean * 0.6 - part * 0.28;
      g.globalAlpha = open * (0.9 - 0.4 * Math.abs(part)); ray(g, p, from, top - part * half * Math.sin(slope), a, deep * (1 - 0.45 * Math.abs(part)) * (0.8 + 0.2 * Math.sin(time * 23 + i * 2)), half * 0.22);
    }
    // Its mouth, an opening seen from the side.
    g.globalAlpha = 1; g.fillStyle = core; g.beginPath(); g.ellipse(px, top, half, half * 0.16, -slope, 0, TAU); g.fill();
    g.strokeStyle = light; g.lineWidth = 3; g.beginPath(); g.ellipse(px, top, half * 1.12, half * 0.22, -slope, 0, TAU); g.stroke();
    glowAt(g, px, top, half * 2.6, light, 0.75);
    // Light runs into it, along the ground and out of the sky.
    for (let i = 0; i < 22; i++) {
      const side = i % 2 ? 1 : -1, t = (time * (1.6 + hash(i)) + hash(i + 9)) % 1, a = i < 10 ? -slope + (side > 0 ? 0 : Math.PI) : -Math.PI / 2 + side * (0.25 + 1.1 * hash(i + 3)), far = half * (0.9 + 3.6 * (1 - t) ** 1.5) * (i < 10 ? 1.4 : 1), long = half * (0.6 + 1.3 * hash(i + 5)) * (0.4 + (1 - t));
      g.globalAlpha = open * Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.9;
      ray(g, p, px + Math.cos(a) * far, top + Math.sin(a) * far, a, long, 5 + 5 * hash(i + 6));
    }
    // Light caught by it goes round before it falls in.
    g.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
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

// After the land: the light, then the world it leaves behind.
const INSIDE = 0.3, OPENS = 0.34; // seconds: in the light, and until its far end is wide open
export function drawLeaving(g, { w, h, bx, by, dx, dy, dt }) {
  if (!gone) return;
  const o = gone, side = Math.min(w, h);
  o.t += dt;
  const out = o.t - INSIDE;
  if (out > 1.5) { gone = null; return; }
  if (out > 0) { // it falls back behind the ball, and gets round again as it gets smaller
    const u = 1 - (1 - clamp(out / 1.25)) ** 2.2, r = side * (2.3 - 1.75 * u), foot = by - 46 + (h * 0.05 - by + 46) * u ** 1.4, last = 1 - smooth((out - 1) / 0.5), x = bx + (w * 0.3 - bx) * u, y = foot - r, light = pale(o.light, 0);
    glowAt(g, x, y, r * 1.28, light, 0.75 * last);
    g.globalAlpha = last; g.fillStyle = o.body; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    const at = Math.PI * 0.5 - 0.15, hx = x + Math.cos(at) * r, hy = y + Math.sin(at) * r, cool = 1 - 0.55 * u;
    for (const [far, much] of [[0.985, 0.55], [0.95, 0.3], [0.89, 0.16]]) { g.strokeStyle = light; g.globalAlpha = last * (much); g.lineWidth = r * 0.05; g.beginPath(); g.arc(x, y, r * far, 0.1, Math.PI - 0.1); g.stroke(); }
    g.strokeStyle = o.core; g.globalAlpha = last * (1); g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, r, -0.3, Math.PI + 0.3); g.stroke();
    // Where the ball came out: still open, its fire pouring after the ball.
    const p = beam(light), wide = side * 0.15;
    for (let i = 0; i < 9; i++) { g.globalAlpha = last * (0.85 * cool); ray(g, p, hx, hy - 4, at + (i - 4) * 0.2 + 0.05 * Math.sin(o.t * 20 + i), side * (0.55 - 0.08 * Math.abs(i - 4)) * cool * (0.8 + 0.4 * hash(i)), wide * 0.16); }
    for (let i = 0; i < 7; i++) { g.globalAlpha = last * (0.9 * cool); ray(g, p, hx, hy, at + Math.PI + (i - 3) * 0.33, r * (0.12 + 0.12 * hash(i + 3)), wide * 0.09); }
    glowAt(g, hx, hy, wide * 1.7 * cool, light, last);
    g.fillStyle = o.core; g.beginPath(); g.ellipse(hx, hy - 2, wide * 0.55 * cool, wide * 0.13, at - Math.PI / 2, 0, TAU); g.fill();
    // The shock it sends out into the open.
    const s = clamp(out / 0.75);
    if (s < 1) { g.strokeStyle = o.core; g.globalAlpha = (1 - s) ** 1.3; g.lineWidth = 9 * (1 - s) + 1; g.beginPath(); g.ellipse(hx, hy + 10, side * (0.12 + 1.3 * s ** 0.7), side * (0.03 + 0.3 * s ** 0.7), at - Math.PI / 2, 0, TAU); g.stroke(); }
    g.globalAlpha = 1;
  }
  const far = side * 0.2;
  drawPassage(g, { w, h, x: bx + dx * far, y: by + dy * far, t: o.t, into: smooth(o.t / 0.06), mouth: clamp(out / OPENS), light: o.light, core: o.core, deep: o.deep });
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
