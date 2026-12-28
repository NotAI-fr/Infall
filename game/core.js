// The fire inside a world, and the way through it.
//
// Every world has a core, and the charge brings it up: the fuller the charge, the
// higher it stands under the ground, until it glows right below the surface.
//   Then a hold from high up makes the ground give way under it, like a cloth.
//   Going through is one curve of speed. DRAG: time almost stops, and the world itself, its
//   land, its stars and its planet, is stretched back into one point and loses its colour. Only
//   the ball keeps its own. SNAP: the cloth lets go. It whips up past the ball, light tears past,
//   and the next world is there. Only the picture and the clock do this, the movement knows nothing of it.
// The start ends in light: that one is timed by the thumb, so nothing goes dark there.
import { beam, soft, lamp, setGrey, pull, lance, sink } from './space.js';
import { HEAT, CORE } from './heat.js';
import { OPENS_AT } from './depth.js';

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const hash = (n) => { const v = Math.sin(n * 74.7) * 43758.5453; return v - Math.floor(v); };
const glowAt = (g, x, y, r, color, much, flat = 1) => { g.globalAlpha = clamp(much); g.drawImage(soft(lamp(color)), x - r, y - r * flat, r * 2, r * 2 * flat); g.globalAlpha = 1; };
function ray(g, picture, x, y, angle, long, size) { // a streak that starts here and thins out that way
  const m = g.getTransform().a, c = Math.cos(angle), s = Math.sin(angle);
  g.setTransform(m * c, m * s, -m * s, m * c, m * x, m * y);
  lance(g, picture, 0, long, size);
  g.setTransform(m, 0, 0, m, 0, 0);
}

let shown = 0; // the charge, eased
let ring = 9; // seconds since it got full
let open = 0; // how far the ground has opened, 0 to 1
let wellX = 0, time = 0;
let gone = null; // the world that was just left
export function resetCore() { pull.much = pull.deep = pull.drag = 0; shown = open = 0; ring = 9; gone = null; }
export function fullCore() { ring = 0; }
export function leaveWorld(run, hard, look) { gone = { t: 0, hard, ...look }; shown = open = 0; }

// Below the surface, after the land.
export function drawCore(g, { run, x, y, w, h, k, dt, sx, sy, light, core, drag }) { // drag: 0 to 1, how far the world is stretched
  const { land } = run, want = run.charge || 0, opens = run.breaking && run.aim;
  time += dt; ring += dt;
  shown += (want - shown) * (1 - Math.exp(-dt * (want > shown ? 7 : 14)));
  open += ((run.torn && run.breaking ? 1 : opens ? 0.3 + 0.6 * clamp(1 - (run.height - 300) / 2400) : 0) - open) * (1 - Math.exp(-dt * (opens ? 15 : 10)));
  if (opens) wellX = run.aim.x;
  const full = clamp(shown);
  if (shown > 0.02) { // the light in the ground stands as high as the charge, with one sharp edge that has the shape of the land
    const bx = sx(x), hot = clamp((full - 0.94) * 17), deep = 12 + (1 - full ** 0.85) * h * 0.3, step = 20, beat = 0.5 + 0.5 * Math.sin(time * 9);
    const at = (px) => sy(land.ground(x + (px - bx) / k)) + deep + sink(px) + (1 - full) * 5 * Math.sin(px / 70 + time * 1.5);
    const surface = (from, to) => { g.beginPath(); for (let px = from; px < to + step; px += step) g.lineTo(px, at(px)); };
    g.fillStyle = light; g.globalAlpha = 0.1 + 0.14 * full + hot * (0.1 + 0.05 * beat);
    surface(0, w); g.lineTo(w + step, h); g.lineTo(0, h); g.fill();
    g.strokeStyle = core; g.lineJoin = 'round'; g.lineWidth = 1.6 + 1.8 * full; g.globalAlpha = 0.45 + 0.55 * full;
    surface(0, w); g.stroke();
    if (ring < 0.6) { // it got full: light runs out along it from the ball
      const far = (ring / 0.6) * w, long = w * 0.22;
      g.strokeStyle = '#fff'; g.lineWidth = 6 * (1 - ring / 0.6); g.globalAlpha = 1;
      surface(bx + far, bx + far + long); g.stroke();
      surface(bx - far - long, bx - far); g.stroke();
    }
    g.globalAlpha = 1;
  }
  const side = Math.min(w, h), q = drag * drag * (3 - 2 * drag), bx = sx(x);
  pull.much = open > 0.02 ? open : 0;
  pull.drag = q; pull.deep = h * 0.42 * drag ** 1.8;
  if (!pull.much) return;
  pull.wide = side * 0.42;
  pull.x = sx(wellX) + (bx - side * 0.05 * q - sx(wellX)) * smooth(drag * 1.6); // it ends up behind the ball
  pull.y = sy(land.ground(wellX)) + pull.deep;
  // Light runs down the cloth, from both sides.
  const cloth = (px) => sy(land.ground(x + (px - bx) / k)) + sink(px);
  g.lineCap = g.lineJoin = 'round';
  for (let i = 0; i < 10; i++) {
    const way = i % 2 ? 1 : -1, t = (time * (1.1 + 0.8 * hash(i)) + drag * 1.5 + hash(i + 9)) % 1, far = side * 1.1 * (1 - t) ** 1.4, long = side * (0.05 + 0.16 * hash(i + 5)) * (1 - 0.6 * t);
    g.strokeStyle = i % 3 ? core : '#ffffff'; g.lineWidth = 1.5 + 2.5 * hash(i + 6); g.globalAlpha = open * Math.sin(Math.PI * t) * 0.9;
    g.beginPath(); for (let n = 0; n <= 6; n++) { const px = pull.x + way * (far + (long * n) / 6); g.lineTo(px, cloth(px)); } g.stroke();
  }
  g.lineCap = 'butt'; g.lineJoin = 'miter';
  if (drag > 0) { // the light goes out of everything but the ball, whose own is drawn off it
    g.globalAlpha = 0.6 * q; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const by = sy(y), dx = pull.x - bx, dy = pull.y - by;
    g.globalAlpha = 0.9; ray(g, beam(run.stage ? HEAT[run.stage - 1] : light), bx, by, Math.atan2(dy, dx), Math.hypot(dx, dy) * smooth(drag * 1.4), 20 * k / 0.2 * (1 - 0.6 * q));
  }
  g.globalAlpha = 1;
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
const RUSH = 0.65, WHIP = 0.34; // how long light tears past after it, and how long the cloth takes to fly by
// Over everything, the ball too. dx, dy: the way it flies. Returns true once, when it lets go.
export function drawVoid(g, { w, h, bx, by, dx, dy, r, dt, light, core }) {
  if (!gone) return false;
  gone.t += dt;
  const { t, light: old, core: white } = gone, side = Math.min(w, h), size = Math.hypot(w, h), way = Math.atan2(dy, dx), after = t - OPENS_AT;
  if (after > RUSH) { gone = null; return false; }
  const dark = 0.75 * (1 - smooth(after / 0.16));
  if (dark > 0.01) {
    g.globalAlpha = dark; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.globalAlpha = 1; g.beginPath(); g.arc(bx, by, r, 0, TAU); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1.6, r * 0.2); g.stroke();
  }
  const up = clamp(t / WHIP);
  if (up < 1) { // the old land, let go: it whips up past the ball and swings through
    const level = by + h * (0.12 - 1.25 * up ** 1.5), deep = h * 0.42 * Math.cos(up * 7) * (1 - up) ** 0.8;
    const line = () => { g.beginPath(); for (let px = -20; px < w + 24; px += 12) g.lineTo(px, level + deep * Math.exp(1 - Math.sqrt(1 + ((px - bx + side * 0.05) / (side * 0.13)) ** 2))); g.stroke(); };
    g.lineJoin = 'round';
    for (const [c, wide, much] of [[old, 34, 0.28], [old, 14, 0.8], [white, 5, 1]]) { g.strokeStyle = c; g.lineWidth = wide * (1 - 0.5 * up); g.globalAlpha = much * (1 - up ** 3); line(); }
    g.lineJoin = 'miter';
  }
  if (after > 0) { // light tears back past it, along the way it flies
    const rush = after / RUSH, p = beam(light), shine = beam('#ffffff'), c = Math.cos(way), s = Math.sin(way);
    for (let i = 0; i < 56; i++) {
      const off = (hash(i + 40) - 0.5) * size * 1.1, at = size * (1.0 - 2.9 * clamp(rush * 2.3 - 0.6 * hash(i + 60) ** 2)), px = bx + c * at - s * off, py = by + s * at + c * off;
      if (Math.abs(off) < r * 2.5) continue; // never over the ball
      g.globalAlpha = 0.95 * (1 - rush) ** 0.7; ray(g, i % 3 ? p : shine, px, py, way, size * (1.1 - 0.7 * rush) * (0.4 + 0.6 * hash(i + 50)), 3 + 9 * hash(i + 45) * (1 - 0.5 * rush));
    }
  }
  g.globalAlpha = 1;
  if (after < 0 || gone.opened) return false;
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
