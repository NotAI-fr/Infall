// What an item looks like: the ball itself takes its shape, and before you take
// it, it lies in the world as that same shape. Lines and planes, like the rest
// of the ball, in the light of the stage. Nothing about it moves without a reason.
//   heavy  a thick closed block that rolls. Its spokes fill with light the
//          further it falls, and its glowing rim gets thicker with every slam stored.
//   light  a flat, empty shell of thin lines, not closed behind, along the way it flies.
//          Every skip stored draws it out longer and flatter and lights a line in it.
//          After five the inside fills with light too, until it can hold no more.
const TAU = Math.PI * 2, DARK = '#07040c';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const outward = (t) => 1 - (1 - clamp(t)) ** 3;
const R = [1, 0.86, 1.06, 0.92, 1.04, 0.88];

// s: the radius of the plain ball. o: { turn, full: 0 to 1, row: how much is stored, 0 to 8 or 4, white: 0 to 1, light, core }
export const SHAPES = {
  heavy(g, x, y, s, { turn = 0.52, full = 0.4, row = 0, white = 0, light, core }) {
    const at = (i, d) => { const a = turn + (i * TAU) / 6; return [x + Math.cos(a) * s * d * R[i % 6], y + Math.sin(a) * s * d * R[i % 6]]; };
    const block = (d, color) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i < 6; i++) g.lineTo(...at(i, d)); g.fill(); };
    block(2.02, DARK); block(1.9 + 0.06 * row, core); block(1.5 - 0.18 * row, DARK);
    if (white) block(1.1 * white, '#fff');
    g.lineCap = 'butt';
    g.strokeStyle = full > 0.85 ? core : light;
    g.lineWidth = s * (0.14 + 0.3 * full);
    g.beginPath();
    for (const i of [0, 2, 4]) { g.moveTo(x, y); g.lineTo(...at(i, 1.46)); }
    g.stroke();
  },
  light(g, x, y, s, { turn = 0, row: stored = 0, white = 0, light, core }) {
    const row = Math.min(5, stored), glow = clamp((stored - 5) / 3);
    const c = Math.cos(turn), n = Math.sin(turn), long = 1 + 0.12 * row, slim = 1 - 0.06 * row;
    const to = (u, v) => [x + (u * c - v * n) * s * long, y + (u * n + v * c) * s * slim];
    // Pointed at both ends. The line round it is not closed behind: the air goes through.
    const edge = () => { g.moveTo(...to(-2.05, -0.32)); for (const [u, v] of [[-1.05, -0.95], [1.05, -0.95], [2.5, 0], [1.05, 0.95], [-1.05, 0.95], [-2.05, 0.32]]) g.lineTo(...to(u, v)); };
    g.fillStyle = white > 0.5 ? '#fff' : DARK;
    g.beginPath(); edge(); g.fill();
    if (glow) { g.globalAlpha = 0.25 + 0.55 * glow; g.fillStyle = core; g.fill(); g.globalAlpha = 1; }
    g.lineCap = 'butt'; g.lineJoin = 'miter';
    g.strokeStyle = DARK; g.lineWidth = Math.max(3, s * 0.5); g.beginPath(); edge(); g.stroke();
    if (row) {
      g.strokeStyle = white > 0.5 ? DARK : light; g.lineWidth = Math.max(1.2, s * 0.17); g.beginPath(); // one line for each skip, from the middle out
      for (let i = 0; i < row; i++) { const v = [0, -0.34, 0.34, -0.66, 0.66][i]; g.moveTo(...to(1.75 - 1.1 * Math.abs(v), v)); g.lineTo(...to(-2.6 + 1.3 * Math.abs(v), v)); }
      g.stroke();
    }
    g.strokeStyle = core; g.lineWidth = Math.max(1.4, s * 0.2); g.beginPath(); edge(); g.stroke();
  },
};

let turn = 0, full = 0, row = 0, lean = 0, old = null, seen = 0;
export function reset() { turn = full = row = lean = 0; old = null; seen = 0; }
const SHUT = 0.24; // seconds in which it closes around the ball

// In place of the plain disc. Says whether it drew.
export function body(g, { run, bx, by, r, dt, angle, white, colors }) {
  if (!run.item) return false;
  const ease = (rate) => 1 - Math.exp(-dt * rate), age = run.time - run.tookAt, [light, , core] = colors;
  turn += dt * 2.2;
  const fallen = run.item === 'heavy' && run.vy < 0 ? clamp((run.peak - (run.y - run.land.levelAt(run.x)) - run.feel.throwFall[0]) / (run.feel.throwFall[1] - run.feel.throwFall[0])) : 0;
  full += (fallen - full) * ease(fallen > full ? 14 : 8);
  row += (run.row - row) * ease(18);
  lean += (angle - lean) * ease(20);
  const pop = age < 0 || age > 2 ? 1 : age < SHUT ? 0.75 + 0.25 * outward(age / SHUT) : 1 + 0.4 * Math.exp(-(age - SHUT) * 11);
  const o = { turn: run.item === 'light' ? lean : turn, full, row, white, light, core };
  if (age >= 0 && age < SHUT) closing(g, run, bx, by, r, age / SHUT, core);
  SHAPES[run.item](g, bx, by, r * pop, { ...o, row: Math.round(o.row) });
  return true;
}
// Its lines rush in from where it lay, and lock.
function closing(g, run, x, y, r, t, core) {
  const left = 1 - t * t, many = run.item === 'heavy' ? 6 : 8;
  g.strokeStyle = core; g.lineCap = 'butt'; g.lineWidth = r * (run.item === 'heavy' ? 0.5 : 0.18); g.globalAlpha = 0.4 + 0.6 * t;
  g.beginPath();
  for (let i = 0; i < many; i++) {
    const a = turn + (i * TAU) / many, d = r * (1.9 + 9 * left), b = 0.55 * (1 - 0.6 * left);
    g.moveTo(x + Math.cos(a - b) * d, y + Math.sin(a - b) * d); g.lineTo(x + Math.cos(a + b) * d, y + Math.sin(a + b) * d);
  }
  g.stroke(); g.globalAlpha = 1;
}

// The one ahead, and the one you just gave up, which falls behind. After the land, before the ball.
export function things(g, { run, r, w, soft, dt, sx, sy, light, core }) {
  const { thing, land } = run;
  seen += dt;
  if (thing && thing.land === land) {
    const x = sx(thing.x);
    if (x < w + 200 && x > -200) {
      const foot = sy(land.ground(thing.x)), s = r * 1.55, wide = s * 6.5, y = foot - s * (thing.kind === 'heavy' ? 1.25 : 3);
      g.globalAlpha = 0.9; g.drawImage(soft(light), x - wide, y - wide, wide * 2, wide * 2); g.globalAlpha = 1; // its light, so it is seen from afar
      if (thing.kind === 'heavy') SHAPES.heavy(g, x, y, s, { light, core }); // it has sunk in a little
      else SHAPES.light(g, x, y - 3 * Math.sin(seen * 4), s, { turn: -0.25, row: 2, light, core }); // the air holds it up
    }
  }
  if (run.lost && run.tookAt > 0 && run.time - run.tookAt < 0.03 && old?.at !== run.tookAt) old = { at: run.tookAt, kind: run.lost, x: run.x, y: run.y, vx: run.dash * 0.7, vy: 1700, age: 0 };
  if (!old) return;
  old.age += dt; old.x += old.vx * dt; old.y += old.vy * dt; old.vy -= 4200 * dt;
  if (old.age > 0.9) { old = null; return; }
  SHAPES[old.kind](g, sx(old.x), sy(old.y), r, { turn: -old.age * 7, light, core });
}
