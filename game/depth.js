// Going deeper. Clean links charge the ball. Once it is full, a hold from high
// up that is not let go tears the rope and goes through the ground, into the
// next land far below. A land also ends by itself, at an edge.
import { Land, planOf } from './land.js';
import { begin } from './events.js';

// It takes more of them in every land deeper, up to a limit.
const full = ({ depth, feel: { lands: f } }) => f.full + (f.more ? Math.min(f.more[1], f.more[0] * (depth - 1)) : 0);

// Every land deeper lifts the speed of a slow ball, up to a limit. A fast one
// is no faster for it: nobody could see what comes.
export const lift = (run) => {
  const { per, upTo } = run.feel.lands.lift;
  return Math.min(upTo, per * (run.depth - 1)) * Math.max(0, 1 - run.pace / run.feel.mostPace);
};

// Every link counts for the charge what it counted for the combo. A miss empties it.
export function hear(run, link) {
  if (!link) return;
  if (link.lost !== undefined) {
    run.charge = run.counted = 0;
    return;
  }
  const was = run.charge;
  run.charge = Math.min(run.feel.lands.most, was + (run.combo.sum - run.counted) / full(run));
  run.counted = run.combo.sum;
  if (was < 1 && run.charge >= 1) run.say('charged', run.charge / run.feel.lands.most);
}

// Whether this hold goes through the ground if you do not let go.
export const canBreak = (run) => run.charge >= 1 && run.winds && run.height > run.feel.lands.from;

// Close above the land the rope tears, and from there letting go changes nothing.
// Never in the first moment of a hold, so a tap or a short throw cannot do it.
export function watch(run) {
  if (run.torn || run.vy >= 0 || run.time - run.heldAt < run.feel.lands.sure || run.height > -run.vy * run.feel.lands.snap) return;
  run.torn = true;
  run.say('snap', run.charge / run.feel.lands.most);
}

export function smash(run) {
  const { feel: f, land: old, x } = run, size = run.charge, { deep, push } = f.lands;
  run.say('smash', size / f.lands.most); // while the old land is still there to be seen
  run.depth++;
  run.land = Land.below(old, x, run.y - deep, planOf(run.depth, f.lands.endless, old.state, old.name));
  run.landedAt = run.time;
  run.kept = Boolean(f.near?.loose) && run.held;
  run.breaking = run.torn = run.held = run.hooked = run.diving = run.armed = false;
  run.charge = run.stored = run.bending = 0;
  run.counted = run.combo?.sum ?? 0;
  const speed = Math.max(run.speed, run.topSpeed), angle = -0.35;
  run.vx = Math.cos(angle) * speed;
  run.vy = Math.sin(angle) * speed;
  run.burst += push * size;
  run.first = true;
  run.threw = run.slung = true; // the whole fall is a throw: a tap at the landing pays
  run.bonus += Math.round(300 * run.depth * size);
  if (f.events) begin(run);
}

// A land that has lasted long enough ends at an edge, built far ahead of the ball.
export function age(run) {
  if (!run.combo) return; // a run that only looks ahead shares the land, and must not end it
  const { land, feel: f } = run;
  if (!land.edge && run.time - run.landedAt > f.lands.lasts) land.end(planOf(run.depth + 1, f.lands.endless, land.state, land.name));
  if (land.edge?.to && run.x > land.edge.from) {
    land.edge = null;
    run.depth++;
    run.landedAt = run.time;
    run.threw = true;
    if (f.events) begin(run);
    run.say('deeper', 0.3);
  }
}

// The way through in space, on the clock on the wall, for the picture, the sound and the
// speed of time. Once the rope has torn, the last moment before the ground is stretched over DRAG
// seconds: it starts slow and gets faster. Then the world lets go, OPENS_AT seconds after the hit.
export const DRAG = 0.5, OPENS_AT = 0.07;
// How fast time runs. age: seconds since the rope tore, left: seconds of play until the ground.
export const drag = (age, left) => (age < DRAG ? Math.min(1, Math.max(0.02, (0.45 * left) / (DRAG - age))) : 1);
export const letGo = (t) => (t < OPENS_AT ? 0.1 : 0.1 + 0.9 * Math.min(1, (t - OPENS_AT) / 0.14) ** 1.5); // t: seconds since the hit
