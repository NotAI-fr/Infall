// A simulated thumb. hold(run) decides when to press, go(run) when to let go.
// thumb is its usual timing error in seconds.
import { Run, STEP, BALL } from '../game/run.js';

function rng(seed) { // mulberry32
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Seconds until the ball touches the land if nothing is done.
export function untilLand(run) {
  const f = run.feel, d = 0.01, { pull } = run;
  let { x, y, vy } = run, t = 0;
  while (t < 3 && (vy > 0 || y > run.land.ground(x) + BALL)) {
    vy -= pull * (vy < 0 ? f.fallWeight : 1) * d;
    x += run.vx * d;
    y += vy * d;
    t += d;
  }
  return t;
}

const after = (angle) => (r) => r.lowest >= 0 && r.angle > angle;
// lead: holds this many seconds before the land. Lets go about 7 degrees past the bottom.
export const timed = (lead) => ({ hold: (r, off) => r.vy < 0 && untilLand(r) < lead + off, go: after(0.12) });
// Swings until there is some pace to lose, then skips off the land every time.
export const skipping = {
  hold: (r, off, free) => {
    if (r.pace < 0.3 || !r.feel.skip) return timed(0.26).hold(r, off, free);
    if (r.skid > 0) return r.window.late - r.skid >= off - 0.01;
    const spot = r.landing(0.15);
    return spot && spot.time <= 0.01 - off;
  },
  go: after(0.12),
};
// Core: taps where the land lets it skip, swings where it does not.
export const reading = {
  hold: (r, off, free) => {
    if (r.skid > 0) return skipping.hold(r, off, free);
    const spot = r.landing(0.4);
    return spot && (spot.steep ? timed(0.22).hold(r, off, free) : spot.time <= 0.02 - off);
  },
  go: (r, held) => (r.dug || r.skipped ? held > 0.06 : after(0.12)(r)),
};
// Taps at every touch, whatever the land.
export const tapping = {
  hold: (r, off) => r.skid > 0 || (r.landing(0.15)?.time ?? 1) <= 0.02 - off,
  go: (r, held) => (r.dug || r.skipped ? held > 0.06 : after(0.12)(r)),
};
// The three moves of Swing, each alone and the way they are meant: a throw from
// high up, a swing when low, a skip in between. Every call gives a fresh thumb.
const touching = (r, off) => (r.skid > 0 ? r.window.late - r.skid >= off - 0.01 : (r.landing(0.2)?.time ?? 1) <= 0.01 - off);
const swinging = (r, off) => (r.vy < 0 ? untilLand(r) < 0.16 + off : touching(r, off)); // land that comes up at you leaves only a tap
const mover = (pick) => () => {
  let throwing = false;
  return {
    hold: (r, off) => {
      const move = throwing ? 'skip' : pick(r);
      if (move === 'throw') return (throwing = true);
      if (move === 'swing') return swinging(r, off);
      if (!touching(r, off)) return false;
      throwing = false;
      return true;
    },
    go: (r, held) => (throwing && r.hooked && r.lowest < 0 ? held > 0.14 : r.skipped ? held > 0.07 : after(0.12)(r)),
  };
};
export const MOVES = {
  skips: mover(() => 'skip'),
  swings: mover(() => 'swing'),
  mixed: mover((r) => (r.vy < 0 && r.height > 950 && r.peak - (r.y - r.land.levelAt(r.x)) < 250 ? 'throw' : r.peak < 900 ? 'swing' : 'skip')),
};
// The odd things thumbs do.
export const SLOPPY = {
  'very early hold': { hold: (r) => r.vy < 0, go: after(0.12) },
  'hold while rising': { hold: (r, off, free) => free > 0.05, go: after(0.12) },
  'very late hold': timed(0.15),
  'late release': { hold: timed(0.24).hold, go: after(0.55) },
  'holds right through': { hold: timed(0.24).hold, go: (r) => r.lowest >= 0 && !r.hooked },
  'never lets go': { hold: () => true, go: () => false },
  'quick taps': { hold: timed(0.3).hold, go: (r, held) => held > 0.08 },
  mashing: { hold: (r, off, free) => free > 0.1, go: (r, held) => held > 0.12 },
};

export function play(feel, seed, { hold, go }, { thumb = 0, maxTime = 60, watch } = {}) {
  const run = new Run(feel, seed), random = rng(seed * 7919 + 13);
  const error = () => thumb * Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  let off = error(), since = 0;
  run.press();
  run.release();
  while (!run.dead && run.time < maxTime) {
    since += STEP;
    if (!run.opening) {
      if (run.held ? go(run, since) : !run.hooked && hold(run, off, since)) {
        if (run.held) run.release(); else run.press();
        since = 0;
        off = error();
      }
    }
    run.step();
    watch?.(run);
  }
  return run;
}
