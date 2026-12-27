// Mirror ground: still water in the land, where every low swing in a row pays more.
//
// Its surface is level with the land and shows what is above it: the sun, and
// the ball with its light, brighter the lower the ball passes. A good low swing
// sends calm rings out over it and leaves it clearer, up to five in a row.
// A touch breaks the picture: it goes dull and rough until it lies still again.
// Everything lies flat and still: the strands of charged ground run along and
// glow by themselves, and the cracks of a full charge climb and are jagged.
const DEEP = 620, SHORE = 700, MOST = 5; // how far down it shows something, how its ends run out, and the most that counts
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const hash = (n) => { const v = Math.sin(n * 71.9) * 43758.5453; return v - Math.floor(v); };

let time = 0;
let since = 9, at = 0, hard = 0; // the last low swing over it: seconds ago, where, how good
let rough = 0; // 1 when it is touched, then settling
let clear = 0, last = 0; // how many in a row, eased, and in the last frame

export function resetMirror() { since = 9; rough = clear = last = 0; }
export const isMirror = (land, x) => Boolean(land.mirrors?.some((m) => x > m.from && x < m.to));
export function skimMirror(x, strength) { since = 0; at = x; hard = strength; }

// sun: [x on screen, radius], or null. sky, light, core: colours of the scene.
export function drawMirror(g, { run, x, y, bx, r, k, left, right, dt, sx, sy, sun, sky, light, core }) {
  const { land } = run;
  time += dt;
  since += dt;
  rough *= Math.exp(-dt * 1.5);
  const here = land.mirrors.find((m) => m.to + SHORE > x), row = Math.min(MOST, here?.row ?? 0);
  if (row < last && here && x > here.from) rough = 1;
  last = row;
  clear += (row - clear) * (1 - Math.exp(-dt * (row > clear ? 12 : 20)));
  for (const m of land.mirrors) if (m.to > left && m.from < right) water(m, (m === here ? clear : 0) / MOST);
  g.globalAlpha = 1;

  function water(m, still) {
    const from = Math.max(m.from, left - 20), to = Math.min(m.to, right + 20), many = Math.max(2, Math.ceil(((to - from) * k) / 12));
    const px = (i) => from + ((to - from) * i) / many;
    const shore = (wx) => clamp(Math.min(wx - m.from, m.to - wx) / SHORE);
    const depth = (wx) => DEEP * Math.sqrt(shore(wx));
    const top = (wx) => sy(land.ground(wx));
    g.beginPath();
    for (let i = 0; i <= many; i++) g.lineTo(sx(px(i)), top(px(i)));
    for (let i = many; i >= 0; i--) g.lineTo(sx(px(i)), sy(land.ground(px(i)) - depth(px(i))));
    g.closePath();
    g.fillStyle = sky;
    g.globalAlpha = (0.62 + 0.2 * still) * (1 - 0.45 * rough);
    g.fill();
    // Its edge is a thin line of light, so the surface you must not touch is always clear.
    g.strokeStyle = core;
    g.globalAlpha = (0.75 + 0.25 * still) * (1 - 0.3 * rough);
    g.lineWidth = 1.8 + still;
    g.beginPath();
    for (let i = 0; i <= many; i++) g.lineTo(sx(px(i)), top(px(i)));
    g.stroke();
    // What is mirrored is cut into flat strips, wider apart and shakier further down.
    const strip = (cx, half, down, color, alpha, seed) => {
      const wx = left + cx / k, s = shore(wx);
      if (s <= 0) return;
      g.fillStyle = color;
      g.beginPath();
      const y0 = top(wx), end = Math.min(down, depth(wx) * k * 0.94), slope = (top(wx + 200) - top(wx - 200)) / (400 * k);
      for (let d = 5, n = 0; d < end; n++) {
        const thick = 2.2 + d * 0.035, t = d / down;
        const shake = Math.sin(time * 5 + n * 1.9 + seed) * (0.6 + d * 0.05) + rough * 26 * (hash(n + seed + Math.floor(time * 14)) - 0.5);
        const wide = half * (1 - 0.55 * t) * (0.75 + 0.25 * Math.sin(time * 7 + n * 2.6 + seed)) * (1 - 0.6 * rough * hash(n + 3));
        g.moveTo(cx + shake - wide, y0 + d - slope * wide);
        g.lineTo(cx + shake + wide, y0 + d + slope * wide);
        g.lineTo(cx + shake + wide * 0.86, y0 + d + thick + slope * wide);
        g.lineTo(cx + shake - wide * 0.86, y0 + d + thick - slope * wide);
        d += thick * 1.75;
      }
      g.globalAlpha = alpha;
      g.fill();
    };
    if (sun) strip(sun[0], sun[1] * 0.8, DEEP * k, core, (0.16 + 0.16 * still) * (1 - rough), 4);
    // The ball's light, brighter and longer the lower it flies.
    if (x > m.from && x < m.to) {
      const up = Math.max(0, y - land.ground(x)), low = clamp(1 - up / 1500), much = low * low * (0.55 + 0.45 * still) * (1 - 0.7 * rough);
      if (much > 0.02) {
        strip(bx, r * (2.2 + 4.2 * low + 2 * still), DEEP * k * (0.45 + 0.55 * low), light, 0.85 * much, 0);
        strip(bx, r * (1 + 1.6 * low), DEEP * k * (0.35 + 0.5 * low), core, much, 0.6);
        for (let n = 1; n < 5; n++) strip(bx - n * r * 5, r * 3.2, DEEP * k * 0.4 * (1 - n / 6), light, 0.4 * much * (1 - n / 6), n * 7); // and its trail
      }
    }
    // Glints that lie along the water and pass as fast as the land. One more line of them for each in a row.
    g.fillStyle = core;
    g.globalAlpha = (0.32 + 0.4 * still) * (1 - 0.6 * rough);
    g.beginPath();
    const gap = 430;
    for (let line = 0; line < 2 + Math.ceil(still * 4); line++) {
      const down = 120 + line * 88;
      for (let n = Math.ceil(from / gap); n * gap < to; n++) {
        const wx = (n + 0.8 * hash(n + line * 13)) * gap, long = (90 + 230 * hash(n + line * 7 + 0.5)) * (0.6 + 0.4 * Math.sin(time * 3 + n + line));
        if (down > depth(wx) * 0.9) continue;
        g.moveTo(sx(wx), sy(land.ground(wx) - down));
        g.lineTo(sx(wx + long), sy(land.ground(wx + long) - down));
        g.lineTo(sx(wx + long), sy(land.ground(wx + long) - down) + 1.6);
        g.lineTo(sx(wx), sy(land.ground(wx) - down) + 1.6);
      }
    }
    g.fill();
    // A low swing presses calm rings into it. Seen from the side they are flat.
    if (since < 0.8) {
      const t = since / 0.8;
      g.strokeStyle = core;
      for (const n of [0, 1, 2]) {
        const out = (t - n * 0.13) * (2600 + 1500 * hard);
        if (out <= 0) continue;
        g.globalAlpha = (1 - t) * (0.9 - 0.25 * n) * (0.4 + 0.6 * hard);
        g.lineWidth = (3.4 - n) * (1 - 0.6 * t);
        g.beginPath();
        for (let i = 0; i <= 24; i++) {
          const a = (i / 24) * Math.PI, wx = at + Math.cos(a) * out;
          if (wx < m.from || wx > m.to) continue;
          g.lineTo(sx(wx), sy(land.ground(wx) - 30 - Math.sin(a) * Math.min(out * 0.2, depth(wx) * 0.8)));
        }
        g.stroke();
      }
    }
  }
}
