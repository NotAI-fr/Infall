// Simulated players. They see the ball and the land, decide like a person,
// and their thumb acts late by a random amount.
import { Run, STEP } from '../game/run.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x9e3779b9) >>> 0;
    let t = Math.imul(s ^ (s >>> 16), 0x21f0aaad);
    t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

// climb: how often this player, once on fire, launches instead of cutting low, 0 to 1.
function wantsHold(run, margin, up) {
  if (run.held) return run.hooked && (run.angle < 0 || run.angle < Math.atan(run.land.slopeAt(run.x)) + (up ? (run.window + 8) / 57.3 : 0.1));
  return run.vy < 0 && run.trace(run.reach) < margin;
}

// timing: typical lateness of the thumb in seconds.
export function play(feel, seed, { timing, climb = 0, maxTime = 300, watch }) {
  const run = new Run(feel, seed);
  const r = rng(seed * 7919 + 13);
  let due = -1; // when the decided change happens
  let look = 0;
  let up = false;
  run.press();
  while (!run.dead && run.time < maxTime) {
    if (due < 0 && run.time >= look) {
      look = run.time + 1 / 60;
      // People leave more room when they know their timing is loose.
      if (wantsHold(run, 90 + run.speed * timing, up) !== run.held) due = run.time + Math.abs(gauss(r)) * timing;
    }
    if (due >= 0 && run.time >= due) {
      if (run.held) run.release(); else {
        run.press();
        up = r() < climb && run.heat;
      }
      due = -1;
    }
    run.step(STEP);
    watch?.(run);
  }
  return run;
}

const copy = (run) => Object.assign(Object.create(Run.prototype), run, run.swing && { swing: { ...run.swing } },
  { fire: Object.assign(Object.create(Object.getPrototypeOf(run.fire)), run.fire) });

// Replays a lost run and asks: how long before the crash could one or two
// changes of the thumb still have carried the ball past it? Null if never.
export function lastEscape(feel, seed, player) {
  const past = [];
  let n = 0;
  play(feel, seed, { ...player, watch: (r) => {
    if (n++ % 24 === 0) { past.push(copy(r)); if (past.length > 31) past.shift(); }
  } });
  const end = past.at(-1).time;
  for (const start of past.reverse()) {
    for (let first = 0; first <= 1; first += 0.1) {
      for (const second of [0.05, 0.1, 0.2, 0.3, 0.5, 0.8, 99]) {
        const run = copy(start);
        const t0 = run.time;
        let stage = 0;
        while (!run.dead && run.time < end + 0.7) {
          if (stage === 0 && run.time >= t0 + first) { stage = 1; if (run.held) run.release(); else run.press(); }
          if (stage === 1 && run.time >= t0 + first + second) { stage = 2; if (run.held) run.release(); else run.press(); }
          run.step(STEP);
        }
        if (!run.dead) return end - t0;
      }
    }
  }
  return null;
}
