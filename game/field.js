// Charged ground: land under tension, where every skip in a row kicks harder.
//
// Five smooth strands run through it below the surface, like the lines of a
// magnet. They reach out ahead of it, so you see it coming in the land itself.
// Each skip in a row lights one more, from the top down. Over the land float
// short filings of light, never touching it, that turn towards the ball and are
// thrown up at every hit. After a miss they are gone and the strands go dark.
// Everything is smooth and runs along the land: the cracks of a full charge are
// jagged and climb. The surface itself stays free for the sign for a skip.
const STRANDS = 5, TOP = 200, APART = 105; // how deep the first lies, and the space between them
const FILING = 170, TAIL = 500;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (n) => { const v = Math.sin(n * 53.3) * 43758.5453; return v - Math.floor(v); };

let hit = 9, hitX = 0, hard = 0; // seconds since the last skip on it, where, and how hard
let dead = 0; // 1 after a miss, then fading
let last = 0; // the row in the last frame,
let lit = 0; // and how many strands are lit, eased
let time = 0;
const seen = new WeakMap(); // when each stretch came up, so none pops in

export function resetField() { hit = 9; dead = last = lit = 0; }
export function zapField(x, strength) { hit = 0; hitX = x; hard = strength; }

export function drawField(g, { run, x, y, k, left, right, dt, sx, sy, light, core }) {
  const { land } = run;
  time += dt;
  hit += dt;
  dead *= Math.exp(-dt * 1.4);
  const here = land.charged.find((c) => c.to + TAIL > x);
  const row = Math.min(STRANDS, here?.row ?? 0);
  if (row < last && here && x > here.from) dead = 1;
  last = row;
  lit += (row - lit) * (1 - Math.exp(-dt * (row > lit ? 20 : 30)));
  for (const c of land.charged) {
    if (!seen.has(c)) seen.set(c, time);
    const lead = Math.max(3000, run.dash * 1.2), shown = clamp((time - seen.get(c)) / 0.5);
    if (c.to + TAIL < left || c.from - lead > right) continue;
    const mine = c === here ? lit : 0;
    strands(c, lead, shown, mine);
    if (!run.feel.space) filings(c, shown, mine);
  }
  g.globalAlpha = 1;

  // A hit runs outwards along the land.
  function wave(at) { return hit < 0.7 ? hard * clamp(1 - Math.abs(Math.abs(at - hitX) - hit * 9000) / 1100) * (1 - hit / 0.7) : 0; }

  function strands(c, lead, shown, mine) {
    const step = Math.max(90, 13 / k), from = Math.max(c.from - lead, left - step), to = Math.min(c.to + TAIL, right + step);
    // They follow the land less the deeper they lie, and swell where a hit passes.
    const body = (n, much) => {
      const on = clamp(mine - n), many = Math.max(2, Math.ceil((to - from) / step));
      const at = (i) => from + ((to - from) * i) / many;
      const thick = (wx) => {
        const near = wx < c.from ? ((wx - c.from + lead) / lead) ** 1.3 : clamp((c.to + TAIL - wx) / TAIL);
        return Math.max(0, near) * shown * much * (11 + 15 * on + 26 * wave(wx)) * (1 - 0.6 * dead);
      };
      const deep = (wx) => land.ground(wx) - TOP - APART * n + (run.feel.space ? 0 : 16) * Math.sin(wx / 420 + n * 1.3 - time * 5);
      for (let i = 0; i <= many; i++) g[i ? 'lineTo' : 'moveTo'](sx(at(i)), sy(deep(at(i)) + thick(at(i))));
      for (let i = many; i >= 0; i--) g.lineTo(sx(at(i)), sy(deep(at(i)) - thick(at(i))));
    };
    g.fillStyle = light;
    g.globalAlpha = 0.65 * (1 - 0.7 * dead); // waiting
    g.beginPath();
    for (let n = Math.ceil(mine - 0.02); n < STRANDS; n++) body(n, 1);
    g.fill();
    if (mine < 0.02) return;
    g.globalAlpha = 1;
    g.beginPath();
    for (let n = 0; n < mine - 0.02; n++) body(n, 1);
    g.fill();
    g.fillStyle = core;
    g.beginPath();
    for (let n = 0; n < mine - 0.02; n++) body(n, 0.45);
    g.fill();
  }

  function filings(c, shown, mine) {
    const power = mine / STRANDS;
    g.strokeStyle = power > 0.5 ? core : light;
    g.lineWidth = 1.6 + 0.8 * power;
    g.lineCap = 'round';
    g.globalAlpha = (0.55 + 0.35 * power) * (1 - dead) * shown;
    g.beginPath();
    for (let n = Math.ceil(Math.max(c.from, left - 300) / FILING); n * FILING < Math.min(c.to, right + 300); n++) {
      const at = (n + 0.8 * hash(n)) * FILING, push = wave(at);
      const high = land.ground(at) + 70 + 260 * hash(n + 0.5) ** 1.5 * (0.6 + 0.6 * power) + 260 * push + 14 * Math.sin(time * 4 + n * 2.1);
      const dx = x - at, dy = y - high, d = Math.hypot(dx, dy) || 1;
      const edge = clamp(Math.min(at - c.from, c.to - at) / 500), room = clamp((d - 220) / 350);
      const long = (16 + 16 * power + 30 * push) * edge * room;
      if (long < 3) continue;
      // Far from the ball they lie along the land, close to it they point at it.
      const pull = clamp(1.3 - d / 1500), slope = (land.ground(at + 60) - land.ground(at - 60)) / 120;
      const ax = 1 - pull + (Math.abs(dx) / d) * pull, ay = slope * (1 - pull) + (Math.sign(dx) * dy / d) * pull, a = Math.hypot(ax, ay) || 1;
      g.moveTo(sx(at - (ax / a) * long), sy(high - (ay / a) * long));
      g.lineTo(sx(at + (ax / a) * long), sy(high + (ay / a) * long));
    }
    g.stroke();
  }
}
