// Simulated players. They see the ball and the land, decide like a person,
// and their thumb acts late by a random amount.
import { newRun, STEP, BALL } from '../game/run.js';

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

// Angle between path and slope where the ball would land.
function landing(run, held) {
  let { x, y, vx, vy } = run;
  const g = run.feel.gravity * (held ? run.feel.holdWeight : 1);
  const dt = 1 / 40;
  for (let i = 0; i < 120; i++) {
    vy -= g * dt;
    x += vx * dt;
    y += vy * dt;
    if (y < run.land.ground(x) + BALL) return Math.abs(Math.atan2(vy, vx) - Math.atan(run.land.slopeAt(x)));
  }
  return 3;
}

const wants = {
  rope(run, margin) {
    if (run.held) return run.hooked && (run.angle < 0 || run.angle < Math.atan(run.land.slopeAt(run.x)) + 0.1);
    return run.vy < 0 && run.gap(run.reach) < margin;
  },
  slopes(run) {
    if (run.grounded) return run.land.slopeAt(run.x + run.vx * 0.06) < -0.04;
    return landing(run, true) < landing(run, false);
  },
};

// timing: typical lateness of the thumb in seconds.
export function play(mode, feel, seed, { timing, maxTime = 300, watch }) {
  const run = newRun(mode, feel, seed);
  const r = rng(seed * 7919 + 13);
  let due = -1; // when the decided change happens
  let look = 0;
  run.press();
  while (!run.dead && run.time < maxTime) {
    if (due < 0 && run.time >= look) {
      look = run.time + 1 / 60;
      // People leave more room when they know their timing is loose.
      if (wants[mode](run, 90 + run.speed * timing) !== run.held) due = run.time + Math.abs(gauss(r)) * timing;
    }
    if (due >= 0 && run.time >= due) {
      if (run.held) run.release(); else run.press();
      due = -1;
    }
    run.step(STEP);
    watch?.(run);
  }
  return run;
}

const copy = (run) => Object.assign(Object.create(Object.getPrototypeOf(run)), run);

// Replays a lost run and asks: how long before the crash could one or two
// changes of the thumb still have carried the ball past it? Null if never.
export function lastEscape(mode, feel, seed, player) {
  const past = [];
  let n = 0;
  play(mode, feel, seed, { ...player, watch: (r) => {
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
