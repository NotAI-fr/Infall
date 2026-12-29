// Items: what the ball turns into, one at a time, a new one in place of the old.
// Each favours one move, makes a second the way into it, and spoils the third.
//
// heavy: a throw into a skip slams, pays far more and bounces back up, the higher
//   the deeper it fell, so the next throw can follow. Low swings carry it up there.
//   A plain skip barely leaves the land and hardly pays. It falls faster, too.
// light: skips like a flat stone, each one lower, quicker and harder than the
//   last, and the fifth flings it off. After that it takes a throw or a low swing
//   to begin a new row. A throw only brings it down: it has no weight to hit with.
//
// An item lies on the land where the flight you are on comes down. Touch it and you have it.
// The numbers of a run are changed by laying a few new ones over them, so the
// sliders and every version without items stay as they are.
import { climbTo } from './events.js';

export const KINDS = ['heavy', 'light'];
const BALL = 62; // as in run.js, which needs this file first
const LOW = 90; // how high over the land one lies

// Lays what the item changes over the numbers of the game, which are in feel.js.
function wear(run, kind) {
  const base = run.unworn ??= run.feel, { gravity, ...rest } = base.items[kind];
  run.feel = Object.assign(Object.create(base), rest, gravity ? { gravity: base.gravity * gravity } : null);
  run.item = kind;
  run.row = 0;
  run.spent = false;
  run.kick = 1; // what the last throw paid does not go on
}

export function begin(run) {
  const { first, start } = run.feel.items;
  run.item = ''; // the one you have,
  run.thing = null; // and the one that lies ahead: { kind, x, y }
  run.row = 0; // skips of light in a row, 0 to 5,
  run.spent = false; // and whether a row is over and none has begun
  run.itemAt = first;
  run.tookAt = -9;
  run.lifted = false; // on the way back up into the tunnel of wind
  run.wasUp = run.hugs = false; // hugs: on a flight that keeps to the land
  if (start) wear(run, start);
}

export function age(run) {
  if (!run.combo) return; // a run that only looks ahead
  const { items: f } = run.feel, up = !run.hooked && !run.held && run.skid <= 0 && run.vy > 0 && !run.opening && !run.coming;
  if (run.vy < 0 || run.hooked) run.lifted = false;
  const { thing } = run;
  if (thing && (thing.land !== run.land || run.x > thing.x + 900)) { // passed by, or left in the land above
    run.thing = null;
    run.itemAt = run.time + f.missed;
  } else if (thing && Math.hypot((run.x - thing.x) / 1.2, run.y - thing.y) < f.reach) take(run);
  if (up && !run.wasUp && !run.thing && run.time > run.itemAt) lay(run);
  run.wasUp = up;
}
function lay(run) {
  const { items: f } = run.feel, spot = run.landing(2);
  if (!spot || spot.time < f.ahead) return; // it would appear before your eyes
  const kinds = f.kinds.filter((kind) => kind !== run.item);
  if (!kinds.length) return;
  run.thing = { kind: kinds.length > 1 ? kinds[Math.floor(run.time * 7) % kinds.length] : kinds[0], x: spot.x, y: run.land.ground(spot.x) + LOW, land: run.land, from: run.time };
}
function take(run) {
  const { kind } = run.thing, had = run.item;
  run.thing = null;
  wear(run, kind);
  run.lost = had;
  run.tookAt = run.time;
  run.itemAt = run.time + run.feel.items.every;
  run.say('take', KINDS.indexOf(kind));
}

export function hear(run, event, strength) {
  if (!run.item || !run.combo) return;
  const { skim, slam } = run.feel;
  if (slam && event === 'blow') run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + slam.pace * strength));
  if (!skim) return;
  if (event === 'tumble' || event === 'scrape' || (event === 'good' && !run.skipped)) { run.row = 0; run.spent = false; }
  if (event !== 'skip' || run.leap) return;
  if (run.dropped) run.spent = false;
  if (run.row === skim.kick.length) { run.row = 0; run.spent = !run.dropped; }
  if (run.spent) return;
  run.row++;
  run.burst += skim.kick[run.row - 1] * run.sharp;
  run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + skim.pace[run.row - 1] * run.sharp));
  run.say('stone', run.row / skim.kick.length);
  run.light();
}

// Where the item has a say in how high it bounces off a skip, that is seen from
// the land it flies over, up hill and down, so the beat you get used to holds.
export function leave(run, thrown) {
  const { slam, skim, throwAngle } = run.feel, here = Math.atan(run.slope(run.x));
  let rise = 0;
  if (slam && thrown) rise = Math.min(slam.most, Math.max(slam.least, slam.keep * run.drop));
  if (skim && !thrown && run.row) rise = skim.rise[run.row - 1];
  const into = run.item && !thrown ? climbTo(run) : 0;
  const lifted = run.lifted = into > Math.max(rise, 300); // in the tunnel of wind a skip takes you back up into it, whatever you are
  if (lifted) rise = Math.max(rise, into);
  if (!rise) return;
  run.hugs = Boolean(skim) && run.row < skim.rise.length && !lifted;
  if (run.hugs) rise = Math.max(20, rise - (run.height - BALL)); // it is on its way up already
  const all = run.speed + run.burst, speed = run.hugs ? all : (all + Math.min(all, run.feel.fastest)) / 2, g = run.pull, up = Math.sqrt(2 * g * rise);
  const far = (up / g) * 1.75 * speed * run.stride, lean = Math.atan(((run.land.ground(run.x + far) - run.land.ground(run.x)) / far) * run.stride);
  const least = here + ((run.hugs ? 1 : throwAngle) * Math.PI) / 180; // never back into the land it just left
  run.bendTo = Math.max(least, (run.hugs ? here : lean) + Math.asin(Math.min(0.7, up / speed)));
}

// Between two skips of a row the stone keeps to the land: its path turns
// with it, up hill and down, so the flight takes as long as over even ground. It only turns, and gives no speed.
export function hug(run, dt) {
  if (!run.hugs) return;
  if (run.hooked || run.skid > 0 || run.item !== 'light') { run.hugs = false; return; }
  const away = Math.atan(run.slope(run.x)) - Math.atan(run.slope(run.x + run.dash * dt));
  const most = (run.feel.followMost * Math.PI * 240 * dt) / 180, turn = Math.max(-most, Math.min(most, away));
  if (run.bending) { run.bendTo -= turn; return; }
  const { speed } = run, to = Math.atan2(run.vy, run.vx) - turn;
  run.vx = Math.cos(to) * speed;
  run.vy = Math.sin(to) * speed;
}
