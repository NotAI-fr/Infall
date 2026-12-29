// Items: what the ball turns into, one at a time, a new one in place of the old.
// Each favours one move, makes a second the way into it, and spoils the third.
//
// heavy: a throw into a skip slams, pays far more and bounces back up, the higher
//   the deeper it fell, so the next throw can follow. Low swings carry it up there.
//   A plain skip barely leaves the land and hardly pays. It falls faster, too.
// light: skips like a flat stone, each hop lower, quicker and harder than the
//   last, and the fifth skip flings it off. After that it takes a throw or a low swing
//   to begin a new row. A throw only brings it down: it has no weight to hit with.
//   During a row one rule alone moves the ball: it runs along the arc of its hop,
//   a curve laid out from touch to touch. Nothing else pulls at it, no rope and no
//   hover, and a press is always the next skip. The row ends with the fling, with
//   no press, or where the land drops away, and then all is as it always is.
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
  run.spent = run.skims = false;
  run.hop = null;
  run.kick = 1; // what the last throw paid does not go on
}

export function begin(run) {
  const { first, start } = run.feel.items;
  run.item = ''; // the one you have,
  run.thing = null; // and the one that lies ahead: { kind, x, y }
  run.row = 0; // skips of light in a row, 0 to 5,
  run.spent = false; // whether a row is over and none has begun,
  run.skims = false; // whether one is going on,
  run.hop = null; // and the arc it is on: { land, from, to, at(x), lean(x), pressed }
  run.itemAt = first;
  run.tookAt = -9;
  run.wasUp = false;
  if (start) wear(run, start);
}

export function age(run) {
  if (!run.combo) return; // a run that only looks ahead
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

export function hear(run, event, strength) {
  if (!run.item || !run.combo) return;
  const { skim, slam } = run.feel;
  if (slam && event === 'blow') run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + slam.pace * strength));
  if (skim && (event === 'tumble' || event === 'scrape' || (event === 'good' && !run.skipped))) { run.row = 0; run.spent = run.skims = false; }
}

// Heavy bounces off a slam, the higher the deeper it fell, seen from the land it flies over.
export function leave(run, thrown) {
  const { slam, throwAngle } = run.feel;
  if (!slam || !thrown) return;
  up(run, Math.min(slam.most, Math.max(slam.least, slam.keep * run.drop)), throwAngle);
}
function up(run, rise, least) {
  const all = run.speed + run.burst, speed = (all + Math.min(all, run.feel.fastest)) / 2, g = run.pull, fast = Math.sqrt(2 * g * rise);
  const far = (fast / g) * 1.75 * speed * run.stride, lean = Math.atan(((run.land.ground(run.x + far) - run.land.ground(run.x)) / far) * run.stride);
  run.bendTo = Math.max(Math.atan(run.slope(run.x)) + (least * Math.PI) / 180 /* never back into the land it just left */, lean + Math.asin(Math.min(0.7, fast / speed)));
}

// ---- a row of light
// A skip of light: the next hop of the row, or the fling. False if it is no part of one.
export function stone(run) {
  const { skim } = run.feel, last = skim.kick.length;
  if (!run.skims) {
    if (run.leap || (run.spent && !run.dropped)) return false;
    run.row = 0;
  }
  const { row } = run, wind = climbTo(run);
  run.row++;
  run.spent = false;
  run.skims = true;
  run.skipped = true;
  run.edge = 1;
  run.fell = run.peak = 0;
  run.taps = 0;
  run.freeAt = run.time;
  run.armed = run.hooked = run.diving = run.scraped = run.tapping = run.lifting = false;
  run.skid = run.bending = 0;
  run.sure = run.time + 0.12; // it leaves at once, as after any skip
  run.say('skip', Math.min(1, run.skips / 6));
  run.burst += skim.kick[row] * run.sharp;
  run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + skim.pace[row] * run.sharp));
  run.judge(true, Math.max(run.pace, run.feel.skipFull));
  run.say('good', 1);
  run.say('stone', run.row / last);
  run.light();
  run.skipped = false;
  run.hop = run.row < last && !wind ? arc(run, skim.hop[row]) : null;
  if (run.hop) return true;
  // Off it goes: up into the tunnel of wind, over a place where the land drops or climbs, or after the last.
  run.skims = false;
  run.spent = !wind;
  const angle = flingTo(run, wind ? wind + 200 /* well inside */ : run.row === last ? skim.fling : skim.off), { speed } = run;
  run.vx = Math.cos(angle) * speed;
  run.vy = Math.sin(angle) * speed;
  return true;
}

// Off a row and well clear of the land: the flattest way up that takes the ball so far above whatever land comes next.
function flingTo(run, rise) {
  const { land, x, y, pull: g, stride } = run, fast = Math.min(run.speed + run.burst, run.feel.fastest || Infinity);
  let angle = Math.atan(run.slope(x)) + (run.feel.throwAngle * Math.PI) / 180;
  for (; angle < 0.75; angle += 0.03) {
    const over = Math.cos(angle) * fast * stride, vy = Math.sin(angle) * fast;
    let top = 0, clear = true;
    for (let t = 0.08; t < 1.2 && top < rise; t += 0.08) {
      const h = y + vy * t - (g * t * t) / 2 - land.ground(x + over * t) - BALL;
      if (h < 0) clear = false;
      top = Math.max(top, h);
      if (t > 0.3 && h < 0.35 * rise) clear = false;
    }
    if (clear && top >= rise) break;
  }
  return angle;
}

// A hop: so many seconds long, so high over the line from touch to touch. Null where the land does not let it.
function arc(run, [seconds, high]) {
  const { land, x: from, topSpeed: top } = run, { fade, fastest } = run.feel, begins = Math.min(run.speed + run.burst, fastest || Infinity), fades = fade * seconds;
  const fast = begins > top && fades ? top + ((begins - top) * (1 - Math.exp(-fades))) / fades : begins; // what a kick adds is soon gone
  const to = from + fast * run.stride * seconds, y = Math.max(run.y, land.ground(from) + BALL), drop = land.ground(to) + BALL - y, far = to - from;
  for (let h = high; h <= 3 * high; h += 0.25 * high) {
    const at = (x) => { const q = (x - from) / far; return y + drop * q + 4 * h * q * (1 - q); };
    let clear = true, most = 0;
    for (let q = 1 / 16; q < 1; q += 1 / 16) { // a real hop over all of the land in between, never a slide along a bump of it
      const room = at(from + far * q) - BALL - land.ground(from + far * q);
      if (room < 0.55 * 4 * high * q * (1 - q)) clear = false;
      most = Math.max(most, room);
    }
    if (most > 3 * high) return null;
    if (clear) return { land, from, to, at, lean: (x) => (drop + 4 * h * (1 - (2 * (x - from)) / far)) / far, seconds, pressed: false };
  }
  return null;
}
// A press on a hop: the ball comes straight down to the land for the next skip, from
// where it is and without a kink. Never so soon that it would only tremble over the land.
export function tap(run) {
  const { hop, x, y, dash } = run, { skim } = run.feel;
  if (!hop || hop.pressed) return;
  const left = (hop.to - x) / dash, gone = (x - hop.from) / dash, [full, none, least] = skim.early;
  run.sharp = 1 - (1 - least) * Math.min(1, Math.max(0, (left / hop.seconds - full) / (none - full)));
  const soon = Math.max(0.07 + Math.max(0, run.height - BALL) / skim.down, skim.beat * hop.seconds - gone);
  if (soon >= left) { run.hop = { ...hop, pressed: true }; return; }
  const far = dash * soon, to = x + far, end = run.land.ground(to) + BALL, m0 = hop.lean(x) * far, m1 = Math.min(1.7 * (end - y), 0.8 * run.land.slopeAt(to) * far) , d = end - y;
  const a = m0 + m1 - 2 * d, b = 3 * d - 2 * m0 - m1; // the one curve that leaves and arrives like this
  run.hop = { ...hop, to, pressed: true, at: (at) => { const q = (at - x) / far; return y + q * (m0 + q * (b + q * a)); }, lean: (at) => { const q = (at - x) / far; return (m0 + q * (2 * b + 3 * q * a)) / far; } };
}
// One step along it.
export function ride(run, dt) {
  const { hop, speed, land } = run;
  if (hop.land !== land) { run.hop = null; run.skims = false; return; }
  run.x = Math.min(hop.to, run.x + run.dash * dt);
  run.y = Math.max(hop.at(run.x), land.ground(run.x) + BALL);
  const angle = Math.atan(hop.lean(run.x) * run.stride);
  run.vx = Math.cos(angle) * speed;
  run.vy = Math.sin(angle) * speed;
  if (run.x < hop.to) return;
  run.hop = null;
  run.armed = hop.pressed;
  run.touch();
}
// No press came: the row is over, and the ball bounces on without a loss.
export function lapse(run) {
  run.skims = false;
  run.spent = true;
  run.row = run.skid = 0;
  run.freeAt = run.time;
  run.hop = null;
  run.bendTo = flingTo(run, run.feel.skim.off);
  run.bending = 14;
  run.sure = run.time + 0.12;
}
