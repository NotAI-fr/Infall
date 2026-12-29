// Items: what the ball turns into, one at a time, a new one in place of the old.
// Each changes one move and nothing else. None has a rule of its own for how the
// ball moves: it leaves the land another way, and from there on it flies as always.
//
// heavy: a throw into a skip slams and bounces back up, the higher the deeper it
//   fell, so the next throw can follow.
// light: skips stay low, so the next one comes sooner. Each in a row pays more, in
//   speed that stays, and the fifth leaves as high as any skip. A press between two
//   of them books the next, and the closer to the land it comes the more it pays.
//
// Two tries at light went wrong by moving the ball themselves near the land, with a
// path drawn from touch to touch and a pull down at every press. See the changelog.
//
// An item lies on the land where the flight you are on comes down. Touch it and you have it.
// The numbers of a run are changed by laying a few new ones over them, so the
// sliders and every version without items stay as they are.

export const KINDS = ['heavy', 'light'];
const LOW = 90; // how high over the land one lies

// Lays what the item changes over the numbers of the game, which are in feel.js.
function wear(run, kind) {
  const base = run.unworn ??= run.feel;
  run.feel = Object.assign(Object.create(base), base.items[kind]);
  run.item = kind;
  run.row = 0;
  run.low = false;
}

export function begin(run) {
  const { first, start } = run.feel.items;
  run.item = ''; // the one you have,
  run.thing = null; // and the one that lies ahead: { kind, x, y }
  run.row = 0; // skips of light in a row, 0 to 5,
  run.low = false; // and whether it is between two of them
  run.clean = 0; // how well they were timed, 0 to 1
  run.bounce = 0; // how high a slam sends it
  run.itemAt = first;
  run.tookAt = -9;
  run.wasUp = false;
  if (start) wear(run, start);
}

export function age(run) {
  if (!run.combo) return; // a run that only looks ahead
  if (run.hooked || (run.height > run.feel.items.far && !run.armed)) run.low = false; // the land fell away: there is room to swing again, unless a skip is booked
  if (run.hooked && !run.skipped) { run.row = 0; run.timed = 1; }
  const { items: f } = run.feel, up = !run.hooked && !run.held && run.skid <= 0 && run.vy > 0 && !run.opening && !run.coming;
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

// A miss, or a knock from an event, ends the row.
export function hear(run, event) {
  if (['tumble', 'scrape', 'dig', 'caught', 'bump'].includes(event)) { run.row = 0; run.low = false; }
}

// A skip begins. blow: how hard it was thrown into the land, 0 to 1.
export function touch(run, blow) {
  const { flat, slam } = run.feel;
  run.low = false;
  run.timed = 1;
  run.bounce = 0;
  if (slam && blow) {
    run.bounce = Math.min(slam.most, Math.max(slam.least, slam.keep * (run.peak - (run.y - run.land.levelAt(run.x)))));
    run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + slam.pace * blow));
  }
  if (!flat || run.leap || !run.combo) return;
  const { event } = run.land;
  if (event?.kind === 'wind' && event.on && !event.over) { run.row = 0; return; } // the tunnel is higher up than that
  const early = run.armed ? run.time - run.armedAt : 0, [all, least, much] = flat.early;
  const timed = run.timed = 1 - (1 - much) * Math.min(1, Math.max(0, (early - all) / (least - all)));
  run.row %= flat.pace.length;
  run.clean = (run.row ? run.clean : 0) + timed / flat.pace.length;
  run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + flat.pace[run.row++] * timed));
  run.low = run.row < flat.pace.length;
  if (run.low) run.kick = 0; // no bursts, which the view would lurch after
  else run.burst += flat.last * run.clean ** 2; // but one at the end, for how well the whole row was timed
  run.say('stone', run.row / flat.pace.length);
}

// The angle at which a skip leaves, instead of the usual one.
export function leave(run, up) {
  const { flat, throwAngle, fallWeight, fade } = run.feel, { pull: g, land, x, y } = run, all = run.speed;
  const lean = (rise, far) => Math.atan(((land.ground(x + far) - land.ground(x)) / far) * run.stride) + Math.asin(Math.min(0.7, Math.sqrt(2 * g * rise) / all));
  const least = Math.atan(run.slope(x)) + (throwAngle * Math.PI) / 180; // never back into the land it just left
  if (run.bounce) return Math.max(least, lean(run.bounce, Math.sqrt((2 * run.bounce) / g) * 1.75 * run.dash));
  if (!run.low) return up;
  // Down again after so many seconds: the lowest way up that lasts as long over the land ahead, as the ball will fly it.
  const lasts = (angle) => {
    const dt = flat.time / 24, { topSpeed } = run;
    let u = Math.cos(angle) * all, v = Math.sin(angle) * all, h = y, at = x;
    for (let t = dt; t < flat.time - dt / 2; t += dt) {
      const k = 1 - Math.max(0, 1 - topSpeed / Math.hypot(u, v)) * fade * dt;
      u *= k;
      v = v * k - g * (v < 0 || v < u * run.slope(at) ? fallWeight : 1) * dt;
      h += v * dt; at += u * run.strideAt(at, h) * dt;
      if (h < land.ground(at) + run.height) return false;
    }
    return true;
  };
  let low = least, high = least + 0.8;
  if (lasts(low)) return low;
  for (let i = 0; i < 7; i++) { const mid = (low + high) / 2; if (lasts(mid)) high = mid; else low = mid; }
  return high;
}
