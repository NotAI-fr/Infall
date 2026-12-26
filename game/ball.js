// The ball and its light: one thing, drawn in one go.
//
// A dark disc with a rim of light. The rim is dragged along like in a photo
// with the shutter left open, so every hair of the trail starts on its edge.
// Around it turns a tilted ring of dust, which fills up as the ball wakes: that
// is how you see your pace. Dust that falls off the ring stays in the trail.
//
// It only draws, and knows nothing of the camera or the rules. drawBall gets
// all it needs, so every view and every look can use it.
import { BALL } from './run.js';
import { HEAT, CORE } from './heat.js';

const TAU = Math.PI * 2;
const HAIRS = 21;
const DARK = '#07040c', PALE = '#fff4e2', SCORCH = '#0b0309';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
const half = (a, b) => `#${[1, 3, 5].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, '0')).join('')}`;
const HOT = HEAT.map((c, i) => [c, half(c, CORE[i]), CORE[i]]); // three shades of light for each stage
const COLD = [PALE, PALE, '#ffffff'], GOOD = [CORE[1], CORE[1], '#ffffff'];

let time = 0;
let level = 0; // the stage in the last frame, 0 to 3
let burn = 0; // the same, eased
let gust = 0; // 1 when a stage is reached, then fading
let sputter = 0; // 1 when one is lost, then fading
let turned = 0; // how far the disc has turned
let tilt = 0; // of the ring, slow to follow the way it flies

// Where the ball was, with the time. Read at even steps of time in between, so
// the trail is as steady with uneven frames as with even ones.
const KEEP = 64;
const pastX = new Float64Array(KEEP), pastY = new Float64Array(KEEP), pastT = new Float64Array(KEEP), pastA = new Float64Array(KEEP);
let head = 0, kept = 0;
const STEPS = 12;
const px = new Float32Array(STEPS + 1), py = new Float32Array(STEPS + 1), turn = new Float32Array(STEPS + 1); // the way back, on screen

function follow(x, y) {
  if (kept && time - pastT[head] < 0.012) return;
  head = (head + 1) % KEEP;
  pastX[head] = x; pastY[head] = y; pastT[head] = time; pastA[head] = turned;
  kept = Math.min(KEEP, kept + 1);
}
function wayBack(bx, by, long, sx, sy) { // long: seconds
  px[0] = bx; py[0] = by; turn[0] = turned;
  for (let i = 1, n = 0; i <= STEPS; i++) {
    const at = time - (long * i) / STEPS;
    while (n < kept - 1 && pastT[(head - n + KEEP) % KEEP] > at) n++;
    const p = (head - n + KEEP) % KEEP, q = n ? (p + 1) % KEEP : p, span = pastT[q] - pastT[p];
    const t = span > 0 ? clamp((at - pastT[p]) / span) : 0;
    px[i] = sx(pastX[p] + (pastX[q] - pastX[p]) * t);
    py[i] = sy(pastY[p] + (pastY[q] - pastY[p]) * t);
    turn[i] = pastA[p] + (pastA[q] - pastA[p]) * t;
  }
}

// The land it skimmed while awake glows for a moment and stays black.
const SCARS = 80, APART = 90;
const scarX = new Float64Array(SCARS), scarT = new Float64Array(SCARS), scarDeep = new Float32Array(SCARS);
let scarAt = 0;

export function flare() { gust = 1; } // the trail blows out behind it, as when a stage lights
export function douse() { sputter = 1; gust = 0; } // the light goes out for a moment
export function resetBall() {
  burn = gust = sputter = level = kept = tilt = 0;
  scarDeep.fill(0);
}

// Call it after the land is drawn. ground(x): height of the land.
export function drawScorch(g, k, sx, sy, ground) {
  for (const glows of [false, true]) {
    g.fillStyle = glows ? HOT[clamp(Math.round(burn) - 1, 0, 2)][1] : SCORCH;
    g.beginPath();
    for (let n = 1; n < SCARS - 1; n++) {
      const a = (scarAt + n) % SCARS, b = (a + 1) % SCARS;
      const deep = (i) => scarDeep[i] * k * (glows ? 36 * Math.max(0, 1 - (time - scarT[i]) / 0.25) : 80 + 30 * Math.sin(scarX[i] / 53));
      const da = deep(a), db = deep(b), gap = scarX[b] - scarX[a];
      if ((da < 0.3 && db < 0.3) || gap <= 0 || gap > 4 * APART) continue;
      const xa = sx(scarX[a]), xb = sx(scarX[b]);
      if (xb < 0) continue;
      const ya = sy(ground(scarX[a])) - 1, yb = sy(ground(scarX[b])) - 1;
      g.moveTo(xa, ya); g.lineTo(xb + 0.5, yb); g.lineTo(xb + 0.5, yb + db); g.lineTo(xa, ya + da);
    }
    g.fill();
  }
}

// run: the rules. x, y: the ball between two steps. bx, by, r: on screen.
// flash: 1 at a good release, then fading.
export function drawBall(g, { run, x, y, bx, by, r, dt, playing, sx, sy, flash }) {
  const pace = clamp(run.pace), ease = (rate) => 1 - Math.exp(-dt * rate);
  time += dt;
  let stage = run.stage;
  if (!run.feel.fire.length) { // nothing in the rules: the stages are only seen
    stage = level;
    while (stage < 3 && run.pace >= run.feel.wakes[stage]) stage++;
    while (stage && run.pace < run.feel.wakes[stage - 1] - 0.08) stage--;
  }
  if (stage > level) gust = 1;
  if (stage < level) sputter = 1;
  level = stage;
  burn += (stage - burn) * ease(stage > burn ? 14 : 3);
  gust *= Math.exp(-dt * 2.6);
  sputter *= Math.exp(-dt * 1.6);
  const awake = Math.min(1, burn), angle = Math.atan2(-run.vy, run.dash);
  tilt += (angle * 0.6 - tilt) * ease(6);
  if (playing) {
    turned += dt * (7 + 8 * pace + 7 * burn);
    follow(x, y);
    const at = scarX[scarAt];
    if (x - at > APART || x < at) {
      scarAt = (scarAt + 1) % SCARS;
      scarX[scarAt] = x;
      scarT[scarAt] = time;
      scarDeep[scarAt] = awake * clamp(1 - (run.height - BALL) / 330);
    }
  }
  if (!kept) follow(x, y); // no way back yet
  const c = burn > 0.5 ? HOT[clamp(Math.round(burn) - 1, 0, 2)] : flash > 0.12 ? GOOD : COLD;
  const gone = (n) => sputter > 0.05 && hash(Math.floor(time * 20) + n * 3.7) < sputter * 0.8; // dying light flickers
  const light = Math.max(pace, awake);
  wayBack(bx, by, 0.07 + 0.06 * clamp(run.pace, 0, 1.8) + 0.035 * burn + 0.08 * gust, sx, sy);
  g.lineCap = 'butt';
  g.lineJoin = 'bevel'; // round ends cost more to paint than the lines

  // The trail: hairs of light, bright near the ball.
  for (const near of [false, true]) {
    g.globalAlpha = (near ? 0.6 : 0.4) + 0.4 * light;
    g.lineWidth = Math.max(near ? 1.2 : 0.9, r * (near ? 0.12 + 0.02 * burn : 0.09));
    for (let shade = 0; shade < 3; shade++) {
      g.strokeStyle = c[shade];
      g.beginPath();
      for (let n = shade; n < HAIRS; n += 3) {
        if (gone(n)) continue;
        const long = Math.max(1, Math.round(STEPS * (0.3 + 0.7 * hash(n + 5)) * (0.4 + 0.6 * light) * (near ? 0.4 : 1)));
        for (let i = 0; i <= long; i++) {
          const a = (n / HAIRS) * TAU + turn[i] * 0.22, d = r * (1.02 + 0.5 * gust * hash(n)) * (1 - 0.3 * (i / STEPS));
          const hx = px[i] + Math.cos(a) * d, hy = py[i] + Math.sin(a) * d;
          if (i) g.lineTo(hx, hy); else g.moveTo(hx, hy);
        }
      }
      g.stroke();
    }
  }
  g.globalAlpha = 1;

  g.lineCap = 'round';
  dust(false);
  // The disc. Its rim is thickest where it flies to, and flickers when the next hit ends the run.
  const rim = r * (0.12 + 0.02 * burn + 0.16 * gust);
  g.fillStyle = run.bare && playing && Math.sin(time * 45) > 0 ? DARK : c[2];
  g.beginPath(); g.arc(bx, by, r + rim, 0, TAU); g.fill();
  g.fillStyle = DARK;
  g.beginPath(); g.arc(bx - Math.cos(angle) * rim * 0.45, by - Math.sin(angle) * rim * 0.45, r, 0, TAU); g.fill();
  dust(true);

  // The ring, first the half behind the disc, then the half in front.
  function dust(front) {
    const ct = Math.cos(tilt - 0.4), st = Math.sin(tilt - 0.4), many = Math.round(5 + 13 * pace + 15 * burn);
    g.lineWidth = Math.max(1.2, r * (0.13 + 0.025 * burn));
    g.globalAlpha = 0.5 + 0.5 * light;
    for (let shade = 0; shade < 3; shade++) {
      g.strokeStyle = c[shade];
      g.beginPath();
      for (let n = shade; n < many; n += 3) {
        if (gone(n + 40)) continue;
        const h = hash(n), loose = hash(n + 50) > 0.8 ? (time * (1.2 + h) + h * 7) % 1 : 0; // fallen off, on its way down the trail
        const wide = r * (1.5 + 0.7 * h + 1.6 * gust * hash(n + 3)) * (1 - 0.5 * loose), a = n * 2.39996 + (time * 7.5) / (1 + h);
        if (Math.sin(a - 0.1) > 0 !== front) continue;
        const i = Math.round(loose * STEPS);
        for (let q = 0; q <= 3; q++) {
          const b = a - q * (0.1 + 0.05 * burn), u = Math.cos(b) * wide, v = Math.sin(b) * wide * 0.27;
          const dx = px[i] + u * ct - v * st, dy = py[i] + u * st + v * ct;
          if (q) g.lineTo(dx, dy); else g.moveTo(dx, dy);
        }
      }
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  g.lineCap = 'butt';
}
