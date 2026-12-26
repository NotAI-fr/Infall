// The ball and its energy: one thing, drawn in one go.
//
// Cold, the ball is asleep: dark and closed. Speed wakes it. Light shows inside
// it, it opens stage by stage, and what trails behind is that same light,
// leaving from exactly where the ball is open. Never flames: clean shapes that
// fit any look.
//
// It knows nothing of the camera or the rules: drawBall gets everything it needs.
import { HEAT, CORE } from './heat.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// Where the ball was, in world units, with the time. Read at even steps of time
// between the points, so the fire is as smooth on a slow phone as on a fast one.
const KEEP = 64;
const pastX = new Float64Array(KEEP), pastY = new Float64Array(KEEP), pastT = new Float64Array(KEEP), pastS = new Float64Array(KEEP);
let head = 0, kept = 0, time = 0;
function follow(x, y, dt, spin) {
  time += dt;
  if (kept && time - pastT[head] < 0.012) return;
  head = (head + 1) % KEEP;
  pastX[head] = x; pastY[head] = y; pastT[head] = time; pastS[head] = spin;
  kept = Math.min(KEEP, kept + 1);
}

const STEPS = 18;
const px = new Float32Array(STEPS + 1), py = new Float32Array(STEPS + 1); // the way back, on screen
const nx = new Float32Array(STEPS + 1), ny = new Float32Array(STEPS + 1); // and across it,
const turn = new Float32Array(STEPS + 1); // and how far the ball had turned there
function wayBack(b, long) { // long: seconds
  let n = 0;
  px[0] = b.x; py[0] = b.y; turn[0] = b.spin;
  for (let i = 1; i <= STEPS; i++) {
    const at = time - (long * i) / STEPS;
    while (n < kept - 1 && pastT[(head - n + KEEP) % KEEP] > at) n++;
    const p = (head - n + KEEP) % KEEP, q = n ? (p + 1) % KEEP : p;
    const span = pastT[q] - pastT[p], t = span > 0 ? clamp((at - pastT[p]) / span) : 0;
    px[i] = b.sx(pastX[p] + (pastX[q] - pastX[p]) * t);
    py[i] = b.sy(pastY[p] + (pastY[q] - pastY[p]) * t) - b.up;
    turn[i] = pastS[p] + (pastS[q] - pastS[p]) * t;
  }
  nx[0] = -Math.sin(b.angle); ny[0] = Math.cos(b.angle);
  for (let i = 1; i <= STEPS; i++) {
    const m = Math.min(STEPS, i + 1), dx = px[i - 1] - px[m], dy = py[i - 1] - py[m], d = Math.hypot(dx, dy);
    if (d < 0.01) { nx[i] = nx[i - 1]; ny[i] = ny[i - 1]; } else { nx[i] = -dy / d; ny[i] = dx / d; }
  }
}
const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
// Dying energy sputters: gaps run back through the trail. 1 is whole.
const whole = (b, i) => (b.sputter < 0.02 ? 1 : clamp(1.15 - b.sputter * 1.5 * (0.5 + 0.5 * Math.sin(b.clock * 60 + i * 1.7) + 0.6 * hash(Math.floor(b.clock * 24) + i * 3))));
const length = (b) => 0.075 + 0.03 * b.pace + 0.035 * b.burn + 0.1 * b.gust; // seconds of trail

// A band along the way back. off, wide: across it, in screen points, per step.
function band(g, last, off, wide) {
  for (let i = 0; i <= last; i++) { const s = off(i) + wide(i) / 2; const x = px[i] + nx[i] * s, y = py[i] + ny[i] * s; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
  for (let i = last; i >= 0; i--) { const s = off(i) - wide(i) / 2; g.lineTo(px[i] + nx[i] * s, py[i] + ny[i] * s); }
  g.closePath();
}
const none = () => 0;
function paint(g, color, alpha, path) { g.fillStyle = color; g.globalAlpha = alpha; g.beginPath(); path(); g.fill(); g.globalAlpha = 1; }
// The moment a stage is reached: a thin front of light, thrown off to the sides.
function burst(g, b) {
  if (b.gust < 0.08) return;
  const far = b.r * (1.4 + 2.6 * (1 - b.gust)), half = 1.2 * b.gust + 0.15, thick = b.r * 0.2 * b.gust;
  paint(g, b.hot[1], Math.min(1, b.gust * 1.5), () => {
    g.arc(b.x, b.y, far, b.angle - half, b.angle + half);
    g.quadraticCurveTo(b.x + Math.cos(b.angle) * (far - thick * 2), b.y + Math.sin(b.angle) * (far - thick * 2), b.x + Math.cos(b.angle - half) * far, b.y + Math.sin(b.angle - half) * far);
  });
}

// Slit: a dark ball with one line of light in it, which opens like an eye. The
// trail is the blade of light that comes out, as wide as the slit is open.
function slit(g, b) {
  const { r } = b, awake = Math.min(1, b.burn), flutter = 1 - 0.7 * b.sputter * hash(Math.floor(b.clock * 22));
  const open = r * clamp(0.1 + 0.1 * b.pace + 0.23 * b.burn + 0.3 * b.gust, 0, 0.72) * flutter;
  wayBack(b, length(b));
  const blade = (much, to, power) => () => { const n = Math.round(STEPS * to); band(g, n, none, (i) => 2 * open * much * (1 - i / n) ** power * whole(b, i)); };
  if (awake < 1) paint(g, b.wake, (0.35 + 0.3 * b.pace) * (1 - awake), blade(1.3, 1, 0.9));
  burst(g, b);
  g.fillStyle = b.ink; g.strokeStyle = b.rim; g.lineWidth = Math.max(1.4, r * 0.15);
  g.beginPath(); g.arc(b.x, b.y, r, 0, TAU); g.stroke(); g.fill();
  // The light in the ball and the light behind it are one shape, in three layers.
  const c = Math.cos(b.angle), s = Math.sin(b.angle), at = (u, v) => [b.x + c * u - s * v, b.y + s * u + c * v];
  const tip = (much, far) => { g.moveTo(...at(0, open * much)); g.quadraticCurveTo(...at(r * far * 0.7, open * much), ...at(r * far, 0)); g.quadraticCurveTo(...at(r * far * 0.7, -open * much), ...at(0, -open * much)); g.closePath(); };
  if (awake < 1) paint(g, b.glow, 1 - awake, () => { tip(1, 0.8); g.moveTo(...at(0.5, open)); g.lineTo(...at(-r * 0.95, open * 0.5)); g.lineTo(...at(-r * 0.95, -open * 0.5)); g.lineTo(...at(0.5, -open)); });
  if (awake > 0.02) {
    for (const [i, much, to, power, far] of [[0, 1.2, 1, 0.75, 0.97], [1, 0.92, 0.8, 0.9, 0.86], [2, 0.6, 0.6, 1, 0.72]]) {
      paint(g, b.hot[i], awake, () => { blade(much, to, power)(); tip(much, far); });
    }
  }
}

// Braid: three plates close around a light. They part as it wakes, and each
// one draws its own line behind it as it turns, so the trail is a braid.
function braid(g, b) {
  const { r } = b, awake = Math.min(1, b.burn), out = 0.8 + 0.09 * b.burn + 0.7 * b.gust;
  wayBack(b, length(b) * 1.25);
  const swell = (i) => (1 - i / STEPS) ** 0.6 * (1 + 0.5 * Math.sin((i / STEPS) * Math.PI));
  if (awake > 0.02) paint(g, b.hot[0], 0.72 * awake, () => band(g, STEPS, none, (i) => 2 * r * out * swell(i) * whole(b, i)));
  const strand = (n) => { const a = (i) => turn[i] + (n / 3) * TAU + Math.PI / 3 - b.angle; return [(i) => Math.sin(a(i)) * r * out * swell(i), (i) => r * (0.2 + 0.09 * b.burn) * (1 - i / STEPS) ** 0.5 * (0.75 + 0.35 * Math.cos(a(i))) * (0.35 + 0.65 * Math.max(b.pace, awake)) * whole(b, i)]; };
  for (let n = 0; n < 3; n++) {
    const [off, wide] = strand(n);
    if (awake < 1) paint(g, b.wake, (0.25 + 0.4 * b.pace) * (1 - awake), () => band(g, STEPS, off, wide));
    if (awake > 0.02) paint(g, b.hot[n % 2 ? 2 : 1], awake, () => band(g, STEPS, off, wide));
  }
  burst(g, b);
  const open = 0.1 + 0.11 * b.burn + 0.2 * b.gust;
  paint(g, awake > 0.4 ? b.hot[1] : b.lit, 1, () => g.arc(b.x, b.y, r * 0.8, 0, TAU));
  paint(g, b.glow, 1, () => g.arc(b.x, b.y, r * (0.3 + 0.08 * b.burn) * (1 - 0.5 * b.sputter), 0, TAU));
  g.lineCap = 'butt';
  // Asleep, its pale rim is wider, or a dark ball would be lost on a dark look.
  const rim = Math.max(0.2 + 0.24 * (1 - awake), 2.6 / r);
  for (const [wide, color] of [[0.42 + rim, b.rim], [0.42, b.ink]]) {
    const edge = color === b.rim ? 0.1 : 0;
    g.strokeStyle = color; g.lineWidth = r * wide;
    g.beginPath();
    for (let i = 0; i < 3; i++) { const t = b.spin + (i / 3) * TAU; g.moveTo(b.x + Math.cos(t + open - edge) * r * out, b.y + Math.sin(t + open - edge) * r * out); g.arc(b.x, b.y, r * out, t + open - edge, t + TAU / 3 - open + edge); }
    g.stroke();
  }
}

// Stone: a dark rock. The light inside splits it, its pieces lift apart, and
// what trails behind is hard-edged, like splinters of light.
const CORNERS = [1, 0.92, 1, 0.9, 1.03, 0.91];
function stone(g, b) {
  const { r } = b, awake = Math.min(1, b.burn), apart = r * (0.02 + 0.09 * b.burn + 0.6 * b.gust);
  wayBack(b, length(b) * 1.1);
  for (let n = 0; n < 5; n++) {
    const lane = (n - 2) * r * (0.36 + 0.04 * b.burn), long = 1 - Math.abs(n - 2) * 0.24, slip = (b.clock * (3 + n * 0.7) + n * 0.4) % 1;
    const last = Math.round(STEPS * long);
    const wide = (i) => r * (0.34 + 0.12 * b.burn) * (0.4 + 0.6 * b.pace) * Math.min(1, (1 - i / last) * 1.6) * whole(b, i) * (0.55 + 0.45 * Math.abs(((i / 7 + 1 - slip) % 1) * 2 - 1));
    if (awake < 1) paint(g, b.wake, (0.2 + 0.4 * b.pace) * (1 - awake), () => band(g, last, () => lane, wide));
    if (awake > 0.02) paint(g, b.hot[n === 2 ? 2 : n % 2 ? 1 : 0], awake, () => band(g, last, () => lane, (i) => wide(i) * 1.25));
  }
  burst(g, b);
  if (awake > 0.02) paint(g, b.hot[1], awake, () => g.arc(b.x, b.y, r * 0.78 + apart * 0.8, 0, TAU));
  paint(g, b.glow, Math.max(awake, 0.8 * b.pace), () => g.arc(b.x, b.y, r * 0.66, 0, TAU));
  g.lineJoin = 'round';
  for (let i = 0; i < 6; i += 2) { // three pieces
    const p = (n, m) => { const t = b.spin + (n / 6) * TAU, d = r * CORNERS[n % 6] * m; return [Math.cos(t) * d, Math.sin(t) * d]; };
    const [ox, oy] = p(i + 1, apart / r), gap = 0.05 + 0.02 * b.burn;
    g.beginPath();
    for (const [q, m] of [[i + gap * 0, 1], [i + 1, 1], [i + 2, 1]]) { const [x, y] = p(q, m); g.lineTo(b.x + x + ox, b.y + y + oy); }
    g.lineTo(b.x + ox * 1.2, b.y + oy * 1.2);
    g.closePath();
    g.strokeStyle = b.rim; g.lineWidth = Math.max(1, r * 0.12); if (awake < 0.5) g.stroke();
    g.fillStyle = [b.ink, b.mid, b.lit][i / 2]; g.fill();
  }
}
const DESIGNS = { slit, braid, stone };

const mix = (a, b) => `#${[1, 3, 5].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('')}`;
const HOT = HEAT.map((c, i) => [c, mix(c, CORE[i]), CORE[i]]); // rim, body and middle of the light
const BODY = { ink: '#1d0f22', mid: '#45283f', lit: '#7a4a66', pale: '#fff4e2' };

let burn = 0, gust = 0, sputter = 0, spin = 0, seen = 0, scorched = 0;
const SCARS = 90; // the charred land, as places along it
const scarX = new Float64Array(SCARS), scarHot = new Float32Array(SCARS), scarT = new Float64Array(SCARS);
let scarAt = 0;

export function resetBall() {
  burn = gust = sputter = seen = kept = 0;
  scarHot.fill(0);
}

// The land it skimmed while awake: it glows for a moment and stays black. Call
// it after the land is drawn. ground(x): height of the land there.
export function drawScorch(g, { k, sx, sy, ground }) {
  for (const glow of [false, true]) {
    g.fillStyle = glow ? HOT[Math.max(0, Math.min(2, Math.round(burn) - 1))][1] : '#0b0309';
    g.beginPath();
    for (let n = 1; n < SCARS; n++) {
      const a = (scarAt + n) % SCARS, b = (a + 1) % SCARS;
      if (n === SCARS - 1 || !scarHot[a] || !scarHot[b] || scarX[b] - scarX[a] > 260) continue;
      const deep = (i) => scarHot[i] * k * (glow ? 34 * Math.max(0, 1 - (time - scarT[i]) / 0.25) : 80 + 30 * Math.sin(scarX[i] / 53));
      const da = deep(a), db = deep(b);
      if (da < 0.3 && db < 0.3) continue;
      const xa = sx(scarX[a]), xb = sx(scarX[b]) + 0.5, ya = sy(ground(scarX[a])), yb = sy(ground(scarX[b]));
      if (xb < 0) continue;
      g.moveTo(xa, ya - 1); g.lineTo(xb, yb - 1); g.lineTo(xb, yb + db); g.lineTo(xa, ya + da);
    }
    g.fill();
  }
}

// now: { x, y, vx, vy } in the world, height over the land, dt, playing, k and
// sx, sy to the screen, r its radius there, stage 0 to 3, pace 0 to 1, weak
// (the next hit ends the run), flash 0 to 1 (a good release).
export function drawBall(g, now, design = 'braid') {
  const { x, y, vx, vy, dt, playing, k, r, stage, pace, weak, flash = 0 } = now;
  const ease = (rate) => 1 - Math.exp(-dt * rate);
  if (stage > seen) gust = 1;
  if (stage < seen) sputter = 1;
  seen = stage;
  burn += (stage - burn) * ease(stage > burn ? 14 : 2.5);
  if (burn < 0.004) burn = 0;
  gust *= Math.exp(-dt * 2.4);
  sputter *= Math.exp(-dt * 1.4);
  if (playing) {
    spin += dt * (7 + 8 * pace + 7 * burn);
    follow(x, y, dt, spin);
    if (x - scorched > 90 || x < scorched) { // a place every 90 units
      scorched = x;
      scarAt = (scarAt + 1) % SCARS;
      scarX[scarAt] = x; scarT[scarAt] = time;
      scarHot[scarAt] = Math.min(1, burn) * clamp(1 - (now.height - 62) / 330);
    }
  }
  const on = burn > 0.5, hot = HOT[Math.max(0, Math.min(2, Math.round(burn) - 1))], up = r - 62 * k; // drawn larger than it is, still standing on the land
  const asleep = weak && Math.sin(time * 40) > 0; // almost out: its light flickers
  DESIGNS[design](g, {
    x: now.sx(x), y: now.sy(y) - up, up, r, angle: Math.atan2(-vy, vx), sx: now.sx, sy: now.sy,
    burn, gust, sputter, pace, spin, clock: time, hot, ...BODY,
    wake: flash > 0.1 ? CORE[1] : BODY.pale, rim: on ? hot[2] : BODY.pale, glow: asleep ? BODY.mid : on ? hot[2] : BODY.pale,
  });
}
