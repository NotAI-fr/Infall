// A pause, and the way back into the run. Everything but the ball and its rope goes
// dark. A touch starts the way back: a line of light shows where the ball is about
// to fly, and draws back into it. The moment it is gone, time runs again.
import { write, glow } from './type.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const IN = 0.18, BACK = 1.2, EASE = 0.35; // seconds: to go dark, to come back, and until time runs at full speed again
const SHOWS = 0.6; // how many seconds of flight the line shows

let on = false, down = false, shade = 0, left = 0, eased = 0, path = null, hint = '', holds = false;
export const counting = () => left > 0;
export const speaks = () => on;
export const settled = () => shade === 1 && !left;
export function begin(run, tip) { on = true; shade = left = eased = 0; path = null; hint = tip; holds = Boolean(run?.held); }
export function count(run) { left = BACK; path = run && ahead(run, SHOWS); }
export function stop() { left = 0; } // it was interrupted, and waits again
export function end(ease) { on = false; shade = left = 0; path = null; eased = ease ? EASE : 0; }
// Moves the pause itself on. thumb: one is on the screen. Whether it is over.
export function step(dt, thumb) {
  down = thumb;
  if (!left) { shade = Math.min(1, shade + dt / IN); return false; }
  left = Math.max(0, left - dt);
  return left === 0;
}
// How fast time runs just after it, 0 to 1.
export function pass(dt) {
  if (!eased) return 1;
  eased = Math.max(0, eased - dt);
  return 1 - 0.55 * smooth(eased / EASE);
}

// Where the ball goes from here if the thumb stays as it is, until it touches the land.
export function ahead(run, seconds) {
  const o = Object.assign(Object.create(Object.getPrototypeOf(run)), run, { tell: null, combo: null, touch() { this.dead = true; }, breakThrough() { this.dead = true; }, end() { this.dead = true; } });
  for (const key in o) if (key !== 'land' && key !== 'feel' && o[key]?.constructor === Object) o[key] = { ...o[key] }; // what it changes must stay its own
  const points = [[o.x, o.y]];
  for (let i = 1; i <= seconds * 120 && !o.dead; i++) { o.step(1 / 120); if (i % 3 === 0 || o.dead) points.push([o.x, o.y]); }
  return points;
}

export function dim(g, w, h) { // all that is drawn so far
  const much = 0.6 * smooth(shade) * (left ? smooth(left / BACK) : 1);
  if (!on || much < 0.01) return;
  g.globalAlpha = much; g.fillStyle = '#050507'; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
}
// ink: the sharp layer. at(x, y): where a place in the world is on the screen.
export function draw(ink, { w, h, light, at, line = path?.map(([x, y]) => at(x, y)) }) {
  if (!on) return;
  if (left && line?.length > 1) {
    const long = [0];
    for (let i = 1; i < line.length; i++) long.push(long[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const end = long.at(-1) * (left / BACK);
    ink.globalAlpha = smooth((BACK - left) / 0.12);
    ink.beginPath(); ink.moveTo(...line[0]);
    for (let i = 1; i < line.length; i++) {
      if (long[i] <= end) { ink.lineTo(...line[i]); continue; }
      const t = (end - long[i - 1]) / (long[i] - long[i - 1] || 1);
      ink.lineTo(line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t);
      break;
    }
    glow(ink, light, 4); ink.strokeStyle = '#fff'; ink.lineWidth = 2.5; ink.stroke();
  }
  const words = smooth(shade) * (left ? clamp(1 - (BACK - left) / 0.15) : 1);
  if (words > 0.01) {
    ink.globalAlpha = words;
    write(ink, 'Paused', w / 2, h * 0.26, 44, { weight: 300, space: 0.03 });
    if (hint) { ink.globalAlpha = 0.65 * words; write(ink, hint, w / 2, h * 0.26 + 32, 16); }
  }
  ink.globalAlpha = left ? (holds && !down ? 1 : words) : words; // on the rope it keeps asking for the thumb
  if (ink.globalAlpha > 0.01) write(ink, holds ? 'Hold to go on' : 'Tap to go on', w / 2, h - 40, 19, { weight: 500 });
  ink.globalAlpha = 1;
}
