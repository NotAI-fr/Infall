// The charge, and the way down into the next land.
//
// Light rises through cracks in the ground, from deep down towards the surface.
// How high it stands under the ball is how full the charge is: no meter. Full,
// it stands right under the surface, and any more makes it wider and brighter.
// A miss lets it all sink back.
//   While a hold is about to break through, the land splits open where the rope
//   is tied, wider the closer you get. An ordinary throw never does that.
//   Then the fall: broken rock and light rush up past the ball.
// Its colour belongs to nothing else: not to the fire, nor to the sign for a skip.
import { BALL } from './run.js';

export const CHARGE = '#5dffc8';
const CORE = '#eafff7', ROCK = '#0c0a14';
const CELL = 430, BENDS = 5; // one crack every so many units, and its corners
const DRIFT = 0.7; // they lie deep, so they pass this much slower than the land. At its speed they would flicker
const DEEP = 1150, SHALLOW = 170; // where the light starts, and how close to the surface it gets: the skip sign lies above
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (n) => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); };

let light = CHARGE, core = CORE; // follow the ball where the whole scene does
export function tint(a = CHARGE, b = CORE) { light = a; core = b; }
let slant = 0; // how far the cracks lean forward, eased
let pulse = 9, pulseX = 0, pulseHard = 0; // seconds since the last hit, where, and how hard
export function knock(x, force) { pulse = 0; pulseX = x; pulseHard = force; }
let along = [1, 1]; // the way the rope pulls, down into the land
let shown = 0; // the charge, eased
let ring = 9, ringX = 0; // seconds since it got full, and where
let split = 0; // how far the land has opened, 0 to 1
let splitX = 0;
let torn = 9, tornFrom = [0, 0], tornTo = [0, 0]; // seconds since the rope tore, and where it hung
let falling = 0; // seconds of fall left to show
let hard = 0;
let time = 0;
const rocks = Array.from({ length: 34 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0, size: 0 }));

export function resetCharge() {
  shown = split = falling = 0;
  ring = torn = pulse = 9;
  slant = 0;
}
export function full(run) { ring = 0; ringX = run.x; }
export function tear(run) {
  torn = 0;
  tornFrom = [run.x, run.y];
  if (run.aim) tornTo = [run.aim.x, run.aim.y];
  else tornTo = [run.x + 300, run.land.ground(run.x + 300)];
}
export function open(run, strength) { // through the ground
  falling = 1.5;
  hard = strength;
  split = shown = 0;
  ring = torn = 9;
  for (const [i, r] of rocks.entries()) { // spread below the ball too, so they keep coming up past it
    r.x = run.x + run.dash * (0.1 + 1.5 * hash(i)) * (i % 3 ? 1 : 0.3) + 500 * (hash(i + 9) - 0.5);
    r.y = run.y - 200 - 3600 * hash(i + 20) ** 1.3;
    r.vx = run.dash * (0.1 + 0.35 * hash(i + 30));
    r.vy = -300 * hash(i + 40);
    r.turn = 6 * hash(i + 50);
    r.spin = 9 * (hash(i + 60) - 0.5);
    r.size = (45 + 130 * hash(i + 70)) * (0.7 + 0.5 * strength);
  }
}

// After the land and before everything on it.
export function drawCharge(g, { run, x, y, w, h, k, left, right, dt, sx, sy, color }) {
  const { land } = run, want = run.charge || 0;
  time += dt;
  ring += dt;
  pulse += dt;
  const { mood } = run.feel;
  slant += ((mood ? 0.15 + 0.75 * clamp(run.dash / 9000) : 0) - slant) * (1 - Math.exp(-dt * 4));
  shown += (want - shown) * (1 - Math.exp(-dt * (want > shown ? 9 : 14)));
  const opens = run.breaking && run.aim;
  if (opens) {
    splitX = run.aim.x;
    const dx = splitX - x, dy = Math.max(200, y - run.aim.y), d = Math.hypot(dx, dy);
    if (d > 700) along = [dx / d, dy / d];
  }
  split += ((opens ? 0.35 + 0.65 * clamp(1 - (run.height - 400) / 2200) : torn < 1 ? 1 : 0) - split) * (1 - Math.exp(-dt * (opens ? 16 : 10)));
  if (shown > 0.01 || ring < 1) veins();
  if (split > 0.02) (mood ? rift : chasm)();

  function veins() {
    const fill = clamp(shown), more = clamp(shown - 1);
    const reach = 700 + 1700 * fill + 2500 * more, front = ring * 9000; // the wave when it gets full
    const beat = 1 + (0.1 + 0.12 * more) * Math.sin(time * (7 + 5 * more));
    const thick = (32 + 14 * fill + 16 * more) * beat; // of a crack at its foot
    const step = (DEEP - SHALLOW) / BENDS;
    // A crack is a splinter of light: broad where it comes from, a point where it ends.
    const splinter = (points, foot) => {
      const n = points.length - 1;
      if (n < 1) return;
      const wide = (i) => foot * (1 - i / n) * (i % 2 ? 0.7 : 1);
      const foothold = points[0][0] - (slant * Math.max(0, h + 20 - sy(points[0][1]))) / k;
      g.moveTo(sx(foothold - foot * 1.1), h + 20); // up from under the screen
      for (let i = 0; i <= n; i++) g.lineTo(sx(points[i][0] - wide(i)), sy(points[i][1]));
      for (let i = n - 1; i >= 0; i--) g.lineTo(sx(points[i][0] + wide(i)), sy(points[i][1]));
      g.lineTo(sx(foothold + foot * 1.1), h + 20);
    };
    // A hit sends a push through them, as strong as it was.
    const struck = (at) => (mood && pulse < 0.6 ? pulseHard * clamp(1 - Math.abs(Math.abs(at - pulseX) - pulse * 8000) / 1300) * (1 - pulse / 0.6) : 0);
    const cracks = (much) => { // the hot middle, much < 1, leaves out the side cracks
      g.beginPath();
      for (let n = Math.floor((left - DRIFT * x) / CELL) - 1; n * CELL < right - DRIFT * x; n++) {
        const at = (n + 0.7 * hash(n)) * CELL + DRIFT * x, far = Math.abs(at - x) / reach;
        const wave = ring < 0.7 ? clamp(1 - Math.abs(Math.abs(at - ringX) - front) / 1100) : 0;
        const high = Math.max(clamp(1 - far * far) * Math.max(0.15, fill) * (0.7 + 0.3 * hash(n + 8)) * (1 + 0.5 * struck(at)), wave); // how far up this one is lit
        if (high < 0.05) continue;
        const foot = thick * much * (0.5 + 0.8 * hash(n + 4)) * (0.4 + 0.6 * high), deep = land.ground(at) - DEEP, lean = (hash(n + 6) - 0.5) * 60;
        const points = [[at - 60 * slant, deep - 60]], up = high * BENDS;
        if (mood) for (const i of [1, 2]) points.unshift([at - slant * step * i + (i % 2 ? -1 : 1) * CELL * (0.08 + 0.14 * hash(n * 9 + i)), deep - step * i]); // jagged from further down
        for (let i = 1; i < up + 1; i++) {
          const part = Math.min(1, up - i + 1), [lx, ly] = points.at(-1);
          const nx = at + lean * i + slant * step * i + (i % 2 ? 1 : -1) * CELL * (0.1 + 0.16 * hash(n * 7 + i)), ny = deep + step * i;
          points.push([lx + (nx - lx) * part, ly + (ny - ly) * part]);
          if (much === 1 && part === 1 && i > 1 && hash(n * 5 + i) > 0.35) { // a thinner one off its side
            const side = i % 2 ? 1 : -1, off = CELL * (0.3 + 0.5 * hash(n + i * 3));
            const s = foot * 0.45;
            g.moveTo(sx(nx), sy(ny + s));
            g.lineTo(sx(nx + side * off * 0.5), sy(ny + step * 0.12 + s * 0.4));
            g.lineTo(sx(nx + side * off), sy(ny + step * 0.5));
            g.lineTo(sx(nx + side * off * 0.5), sy(ny + step * 0.12 - s * 0.4));
            g.lineTo(sx(nx), sy(ny - s));
          }
        }
        splinter(points, foot);
      }
      g.fill();
    };
    // Its glow, from far below.
    const glow = g.createLinearGradient(0, sy(land.ground(x) - 250), 0, h);
    glow.addColorStop(0, `${light}00`);
    glow.addColorStop(1, light);
    g.fillStyle = glow;
    g.globalAlpha = 0.16 * fill + 0.14 * more;
    g.beginPath();
    const gap = Math.max(14, w / 30);
    for (let px = 0; px < w + gap; px += gap) g.lineTo(px, sy(land.ground(left + px / k) - 250));
    g.lineTo(w + gap, h); g.lineTo(0, h);
    g.fill();
    g.fillStyle = light;
    g.globalAlpha = 0.6 + 0.4 * fill;
    cracks(1);
    if (fill > 0.97) { // full: white-hot inside
      g.fillStyle = core;
      cracks(0.45);
    }
    g.globalAlpha = 1;
  }

  // The land breaks along the pull of the rope: a rift that runs on the way you
  // are going, with the crust beside it lifting off.
  function rift() {
    const top = land.ground(splitX), deep = 600 + 1100 * split, half = 45 + 190 * split, [ax, ay] = along, go = Math.min(1.3, ax / ay);
    const side = (s, i) => { // one edge of the rift, i of 6 down
      const t = i / 6;
      return [splitX + go * deep * t + s * half * (1 - t) ** 1.3 * (0.65 + 0.7 * hash(i * 3 + s)) + (i % 2 ? 1 : -1) * 38 * split * (i > 0), top - deep * t];
    };
    // Light comes out of it, back up along the rope.
    const far = 1300 * split, bx = splitX - ax * far, by = top + ay * far;
    const beam = g.createLinearGradient(sx(splitX), sy(top), sx(bx), sy(by));
    beam.addColorStop(0, light);
    beam.addColorStop(1, `${light}00`);
    g.fillStyle = beam;
    g.globalAlpha = 0.4 * split;
    g.beginPath();
    g.moveTo(sx(splitX - half * 0.9), sy(land.ground(splitX - half * 0.9)));
    g.lineTo(sx(bx - ay * half * 1.5), sy(by - ax * half * 1.5));
    g.lineTo(sx(bx + ay * half * 1.5), sy(by + ax * half * 1.5));
    g.lineTo(sx(splitX + half * 0.9), sy(land.ground(splitX + half * 0.9)));
    g.fill();
    g.globalAlpha = 1;
    const fill = g.createLinearGradient(0, sy(top), 0, sy(top - deep));
    fill.addColorStop(0, core);
    fill.addColorStop(0.3, light);
    fill.addColorStop(1, `${light}30`);
    g.fillStyle = fill;
    g.beginPath();
    for (let i = 0; i <= 6; i++) { const [px, py] = side(-1, i); g.lineTo(sx(px), sy(i ? py : land.ground(px))); }
    for (let i = 5; i >= 0; i--) { const [px, py] = side(1, i); g.lineTo(sx(px), sy(i ? py : land.ground(px))); }
    // Splinters off it, more and longer on the far side.
    for (let i = 0; i < 6; i++) {
      const s = i % 3 ? 1 : -1, [px, py] = side(s, 1 + (i % 4)), long = (s > 0 ? 620 : 300) * split * (0.6 + 0.6 * hash(i + 2)), turn = s > 0 ? 0.15 + 0.5 * hash(i + 7) : 2.4 + 0.4 * hash(i);
      const ex = px + Math.cos(turn) * long, ey = Math.min(land.ground(px + Math.cos(turn) * long) - 60, py - Math.sin(turn) * long);
      const mx = (px + ex) / 2, my = (py + ey) / 2 + 45 * split * (i % 2 ? 1 : -1), wide = 26 * split;
      g.moveTo(sx(px), sy(py + wide)); g.lineTo(sx(mx), sy(my + wide * 0.5)); g.lineTo(sx(ex), sy(ey)); g.lineTo(sx(mx), sy(my - wide * 0.5)); g.lineTo(sx(px), sy(py - wide));
    }
    g.fill();
    // The crust: slabs of this land, tipping away from the rift, lit from below.
    g.fillStyle = color[5];
    g.strokeStyle = light;
    g.lineWidth = 1.5;
    g.lineJoin = 'miter';
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const near = (1 - i / 3) * split, long = 120 + 90 * hash(i + s * 4), cx = splitX + s * (half + 70 + i * 185), a = -s * 0.75 * near, up = 120 * near;
      const cy = land.ground(cx) + up, thick = 70 + 50 * hash(i + 5);
      g.beginPath();
      for (const [u, v] of [[-long * 0.5, 0], [long * 0.5, 8], [long * 0.36, -thick], [-long * 0.1, -thick * 1.25], [-long * 0.44, -thick * 0.7]]) {
        g.lineTo(sx(cx + u * Math.cos(a) - v * Math.sin(a)), sy(cy + u * Math.sin(a) + v * Math.cos(a)));
      }
      g.closePath();
      g.fill();
      g.globalAlpha = near;
      g.stroke();
      g.globalAlpha = 1;
    }
  }

  // The land splits: a jagged gap of light, and cracks that run out from it.
  function chasm() {
    const half = 70 + 330 * split, deep = 400 + 750 * split, top = land.ground(splitX);
    const fill = g.createLinearGradient(0, sy(top), 0, sy(top - deep));
    fill.addColorStop(0, core);
    fill.addColorStop(0.35, light);
    fill.addColorStop(1, `${light}00`);
    // The light that comes out of it.
    const beam = g.createLinearGradient(0, sy(top), 0, sy(top + 1500 * split));
    beam.addColorStop(0, light);
    beam.addColorStop(1, `${light}00`);
    g.fillStyle = beam;
    g.globalAlpha = 0.45 * split;
    g.beginPath();
    g.moveTo(sx(splitX - half * 0.9), sy(land.ground(splitX - half * 0.9)));
    g.lineTo(sx(splitX - half * 1.7), sy(top + 1500 * split));
    g.lineTo(sx(splitX + half * 1.7), sy(top + 1500 * split));
    g.lineTo(sx(splitX + half * 0.9), sy(land.ground(splitX + half * 0.9)));
    g.fill();
    g.globalAlpha = 1;
    g.fillStyle = fill;
    g.beginPath();
    for (let i = 0; i <= 6; i++) { // down one side and up the other
      const t = i / 6, wx = splitX - half * (1 - t) * (0.6 + 0.8 * hash(i + 3));
      g.lineTo(sx(wx), sy((i ? top - deep * t : land.ground(wx)) ));
    }
    for (let i = 5; i >= 0; i--) {
      const t = i / 6, wx = splitX + half * (1 - t) * (0.6 + 0.8 * hash(i + 13));
      g.lineTo(sx(wx), sy((i ? top - deep * t : land.ground(wx)) ));
    }
    g.fill();
    g.strokeStyle = light;
    g.lineWidth = Math.max(1.5, 22 * k * split);
    g.lineJoin = 'miter';
    g.beginPath();
    for (const side of [-1, 1]) for (let b = 0; b < 3; b++) {
      let wx = splitX + side * half * 0.8, down = 25 + 90 * b;
      g.moveTo(sx(wx), sy(land.ground(wx) - down));
      for (let i = 1; i <= 4; i++) {
        wx += side * (110 + 130 * hash(b * 5 + i)) * split;
        down = Math.max(25, down + (hash(b * 9 + i + side) - 0.4) * 130);
        g.lineTo(sx(wx), sy(land.ground(wx) - down));
      }
    }
    g.stroke();
  }
}

// The rope while it is about to break through: the colour of the light it leads to.
export function drawTear(g, dt, sx, sy) {
  torn += dt;
  if (torn > 0.28) return;
  const t = torn / 0.28; // both ends whip back
  g.strokeStyle = light;
  g.lineWidth = 5 * (1 - t);
  g.beginPath();
  for (const [a, b] of [[tornFrom, tornTo], [tornTo, tornFrom]]) {
    const ax = sx(a[0]), ay = sy(a[1]), long = 0.48 * (1 - t), dx = sx(b[0]) - ax, dy = sy(b[1]) - ay;
    g.moveTo(ax, ay);
    g.quadraticCurveTo(ax + dx * long * 0.5 - dy * 0.35 * t, ay + dy * long * 0.5 + dx * 0.35 * t, ax + dx * long, ay + dy * long);
  }
  g.stroke();
}

// The fall. Behind the ball, in front of the land.
export function drawFall(g, { run, w, h, k, left, dt, sx, sy }) {
  if (falling <= 0) return;
  falling -= dt;
  const much = clamp(falling / 0.4) * clamp((run.height - 300) / 900);
  if (much <= 0) return;
  // Light that stands still in the world, so it rushes past as fast as you fall.
  g.strokeStyle = light;
  g.lineWidth = 1.6;
  g.globalAlpha = 0.8 * much;
  g.beginPath();
  const gap = 260, smear = Math.abs(run.vy) * 0.035 + 60, lean = run.dash * 0.035;
  for (let n = Math.floor(left / gap); n * gap < left + w / k; n++) {
    const wx = (n + hash(n)) * gap, tall = 2600, high = sy(0) / k; // world height of the top of the screen
    const first = Math.floor((high - h / k) / tall);
    for (let row = first; row * tall < high; row++) {
      const wy = (row + hash(n * 3 + row)) * tall;
      g.moveTo(sx(wx), sy(wy));
      g.lineTo(sx(wx - lean), sy(wy + smear));
    }
  }
  g.stroke();
  g.fillStyle = ROCK;
  g.lineWidth = 1.5;
  g.lineJoin = 'miter';
  g.globalAlpha = much;
  g.beginPath();
  for (const r of rocks) {
    r.vy -= 1200 * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.turn += r.spin * dt;
    const px = sx(r.x), py = sy(r.y), s = r.size * k;
    if (px < -s || px > w + s || py < -s || py > h + s || Math.hypot(r.x - run.x, r.y - run.y) < r.size + BALL * 4) continue; // never over the ball
    for (let i = 0; i <= 4; i++) {
      const a = r.turn + i * 1.5708, d = s * (0.4 + 0.9 * hash(r.size + (i % 4)));
      g[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * d, py + Math.sin(a) * d);
    }
  }
  g.fill();
  g.stroke();
  g.globalAlpha = 1;
}
