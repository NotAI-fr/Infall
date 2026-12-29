// Items: what the ball turns into, one at a time, a new one in place of the old.
// Each is a bet on one move: do it well again and again and the ball stores more,
// which gets harder each time. A swing cashes it in, a mistake loses it, and only that.
// None has a rule of its own for how the ball flies: it leaves the land another way,
// and from there on it flies as always.
//
// light: how long do you dare to stay low. Every skip is a low one and the next comes
//   a little sooner, down to a fixed least. Going up a hold is a swing, coming down
//   a press is a skip, and one too early or none at all ends the chain.
// heavy: how high do you dare to climb. A throw into a well-timed skip bounces up
//   again, higher each time, so the next falls further and hits harder, and has to be
//   timed closer. A miss, or any other skip, ends the climb.
//
// Three tries at light went wrong: twice by moving the ball near the land by rules of
// its own, and once by making every press a skip, which left nothing to miss.
//
// An item lies on the land where the flight you are on comes down. Touch it and you have it.
// The numbers of a run are changed by laying a few new ones over them, so the
// sliders and every version without items stay as they are.

export const KINDS = ['heavy', 'light'];
const STEP = 1 / 240; // as in run.js, which needs this file first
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
  run.row = 0; // how much is stored: low skips, or slams, in a row,
  run.low = false; // whether it is between two low skips
  run.bounce = 0; // how high a slam sends it
  run.itemAt = first;
  run.tookAt = -9;
  run.wasUp = false;
  if (start) wear(run, start);
}

export function age(run) {
  if (!run.combo) return; // a run that only looks ahead
  if (run.hooked || (run.height > run.feel.items.far && !run.armed)) run.low = false; // the land fell away: there is room to swing again, unless a skip is booked
  if (run.hooked && !run.skipped) run.timed = 1;
  run.flung = Math.max(0, run.flung - STEP * run.feel.items.fades);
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
  if (had) cash(run); // the old one gives up what it stored
  run.row = 0;
  run.low = false;
  wear(run, kind);
  run.lost = had;
  run.tookAt = run.time;
  run.itemAt = run.time + run.feel.items.every;
  run.say('take', KINDS.indexOf(kind));
}

// A miss, or a knock from an event, loses what was stored.
export function hear(run, event) {
  if (['tumble', 'scrape', 'dig', 'caught', 'bump'].includes(event)) { lose(run); run.low = false; }
}
export function lose(run) {
  if (run.row > 1) run.say('fizzle', Math.min(1, run.row / 5));
  run.row = 0;
}
// No press at all on a low skip: the chain is over, but the ball bounces on with its speed.
export function lapse(run) {
  lose(run);
  run.low = run.held = false;
  run.skips = run.skid = 0;
  run.freeAt = run.time;
  run.sure = run.time + 0.12;
  run.bendTo = Math.atan(run.slope(run.x)) + Math.asin(Math.min(0.5, Math.sqrt(2 * run.pull * run.feel.flat.lapse) / run.speed));
  run.bending = 9;
}
// A swing is through its bottom: all that was stored goes into speed.
export function cash(run) {
  if (!run.row || !run.combo) return;
  const { kick, pace, over } = (run.feel.flat || run.feel.slam).cash, n = run.row - 1; // a single one is not worth it yet
  run.row = 0;
  if (!n) return;
  run.burst += kick * n;
  run.flung = over * n;
  run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + pace * n));
  run.say('cash', Math.min(1, n / 5));
}

// A skip begins. blow: how hard it was thrown into the land, 0 to 1.
export function touch(run, blow) {
  const { flat, slam, throwSharp: [all, none] } = run.feel, { event } = run.land;
  run.low = false;
  run.timed = 1;
  run.bounce = 0;
  if (!run.combo || run.leap) return;
  if (slam) {
    const off = run.armed ? run.time - run.armedAt : run.skid > 0 ? run.window.late - run.skid : 0, sharp = (none - off) / (none - all), next = Math.min(run.row, slam.rises.length - 1);
    if (!blow || sharp < slam.sharp[next]) return lose(run);
    run.row = next + 1;
    run.bounce = slam.rises[next];
    run.say('stone', run.row / slam.rises.length);
  }
  if (!flat) return;
  run.row = Math.min(flat.most, run.row + 1);
  run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + flat.pace * run.timed));
  run.say('stone', Math.min(1, run.row / 5));
  if (event?.kind === 'wind' && event.on && !event.over) return; // the tunnel is higher up than that
  run.low = true;
  run.kick = 0; // no bursts, which the view would lurch after
}

// The angle at which a skip leaves, instead of the usual one.
export function leave(run, up) {
  const { flat, throwAngle, fallWeight, fade } = run.feel, { pull: g, land, x, y } = run, all = run.speed;
  const lean = (rise, far) => Math.atan(((land.ground(x + far) - land.ground(x)) / far) * run.stride) + Math.asin(Math.min(0.7, Math.sqrt(2 * g * rise) / all));
  const least = Math.atan(run.slope(x)) + (throwAngle * Math.PI) / 180; // never back into the land it just left
  if (run.bounce) return Math.max(least, lean(run.bounce, Math.sqrt((2 * run.bounce) / g) * 1.75 * run.dash));
  if (!run.low) return up;
  // Down again after so many seconds: the lowest way up that lasts as long over the land ahead, as the ball will fly it.
  const time = Math.max(flat.time[1], flat.time[0] - flat.time[2] * (run.row - 1)), lasts = (angle) => {
    const dt = time / 24, { topSpeed } = run;
    let u = Math.cos(angle) * all, v = Math.sin(angle) * all, h = y, at = x;
    for (let t = dt; t < time - dt / 2; t += dt) {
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
