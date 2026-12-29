// Events: now and then a land does something for about ten seconds that changes
// which move is best. At most one per land, never the same twice in a row, and it
// always shows ahead of the ball before it begins. None of them can end a run.
//
// roof: another world hangs overhead in arches. Where two of them meet it hangs
//   low, so be low there: a short arch fits one swing, a tall one a skip with a
//   throw back down. Every low place you get under kicks harder than the last.
//   Touching the roof ends that row and costs a little pace, never a stage: it is
//   no miss, you slide along under it and play on.
// wind: a stream of light high above. Rise into it and it carries you, up and on.
//   The longer you ride it the more it winds itself round the ball, and a throw
//   out of it spends all of that on the dive. A clean skip or swing at the
//   bottom keeps it as pace. Ride too long and it is gone, until you have
//   touched down again.
// collapse: the land behind falls away, as fast as you have been going. If it
//   catches you, you lose a stage. Get to solid land first and it throws you on.
//
// They ask the land for places that suit them, and never change its shape otherwise.
import { GRID } from './land.js';

export const KINDS = ['roof', 'wind', 'collapse'];
const BALL = 62; // as in run.js, which needs this file first
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const SUITS = { roof: ['shelf', 'slide'], wind: ['slide', 'shelf'], collapse: null }; // places the land may bring until it is over

// Chance of its own, so the land of a seed stays the land it was.
function random(run) {
  run.luck = (run.luck * 1664525 + 1013904223) >>> 0;
  return run.luck / 4294967296;
}
const usual = (run) => Math.max(run.feel.events.least, run.lately); // how fast you have been going, high and low together

export function begin(run) { // a run, and every land after it
  const { wait } = run.feel.events;
  run.lately ||= run.dash;
  run.eventAt = run.landedAt + wait[0] + (wait[1] - wait[0]) * random(run);
}

function plan(run) {
  const { land, feel: { events: f } } = run, pick = f.kinds.length > 1 ? f.kinds.filter((k) => k !== run.lastEvent) : f.kinds;
  const kind = pick[Math.floor(random(run) * pick.length)], pace = usual(run);
  // Where the land is not built yet, and after the last charged ground.
  const from = Math.max(land.from + land.level.length * GRID, land.charged.at(-1)?.to ?? 0, run.x + 1.6 * Math.max(pace, run.dash)); // a dive can be far faster than you usually are
  run.lastEvent = kind;
  land.event = { kind, from, to: from + f.lasts * pace, pace, told: false, on: 0, over: false, row: 0, hits: 0, front: -Infinity, holds: 0, necks: [], hangs: [], under: 1 };
  if (kind === 'roof') {
    land.event.to = Infinity; // it goes on arch by arch
    land.event.necks = [from];
    arches(run, land.event);
  }
  land.only = SUITS[kind];
}

// Every step of a run, before the ball moves.
export function age(run, dt) {
  if (!run.combo) return; // a run that only looks ahead shares the land
  const { land, feel: { events: f } } = run, e = land.event;
  run.lately += (run.dash - run.lately) * dt / 3;
  if (!e) {
    if (run.time > run.eventAt && !land.edge && run.time - run.landedAt < f.latest) plan(run);
    return;
  }
  const { x } = run;
  if (!e.told && e.from - x < f.shows * run.dash) {
    e.told = true;
    run.say('omen', KINDS.indexOf(e.kind) / 2);
  }
  if (!e.on && x > e.from) {
    e.on = run.time;
    if (e.kind === 'collapse') { e.pace = usual(run); e.front = x - f.collapse.lag * e.pace; }
    run.say('omenOn', KINDS.indexOf(e.kind) / 2);
  }
  if (e.on && e.kind === 'collapse') chase(run, e, dt);
  if (e.on && !e.over && e.kind === 'roof') {
    run.bare = false; // a miss costs what it always costs, but two in a row in here do not end the run
    thread(run, e);
  }
  if (e.on && !e.over && x > e.to) {
    e.over = true;
    land.only = null;
    if (e.kind === 'collapse' && !e.hits) {
      run.burst += f.collapse.kick;
      run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + f.collapse.pace));
      run.say('clear', 1);
      run.light();
    }
  }
  if (e.over && x > e.to + 9000) { // out of sight
    land.event = null;
    run.eventAt = run.time + (f.again ?? Infinity);
  }
}

function chase(run, e, dt) {
  const { collapse: c } = run.feel.events, { x } = run;
  if (e.holds > 0) e.holds -= dt;
  else {
    const speed = e.pace * (c.slow + (c.fast - c.slow) * clamp((run.time - e.on) / run.feel.events.lasts));
    e.front = Math.min(e.to, Math.max(e.front + speed * dt, x - c.lag * e.pace));
  }
  if (e.over || e.holds > 0 || e.front < x - BALL) return;
  // Caught: the breaking land hurls the ball on, a stage colder.
  e.hits++;
  e.holds = c.holds;
  run.pace = run.stage ? run.lights(run.stage - 1) - run.feel.fireHold - 0.01 : run.pace / 2;
  run.hooked = run.diving = run.breaking = run.armed = run.bare = false;
  run.skid = 0;
  const now = Math.atan2(run.vy, run.vx), s = Math.max(run.speed, 0.6 * run.topSpeed);
  run.vx = Math.cos(now) * s;
  run.vy = Math.sin(now) * s;
  run.bendTo = Math.atan(run.slope(x)) + 0.45;
  run.bending = 9;
  run.sure = run.time + 0.1;
  run.say('caught', 1);
}
export const near = (run) => { // how close the breaking edge is: 0 far, 1 at the ball
  const e = run.land.event;
  return e?.on && e.kind === 'collapse' && !e.over && !(e.holds > 0) ? clamp(1 - (run.x - e.front) / (run.feel.events.collapse.lag * e.pace)) : 0;
};

// ---- low roof
// The land, evened out, so the roof runs along with it.
const even = (land, x) => (land.ground(x - 1200) + 2 * land.ground(x - 400) + 2 * land.ground(x + 400) + land.ground(x + 1200)) / 6;
const mouth = (e) => 1.5 * e.pace, exit = (e) => 0.8 * e.pace;
// How far it hangs over that at low place n: always the same room over the highest ground there, less and less as it goes on.
function hang(run, e, n) {
  if (e.hangs[n] !== undefined) return e.hangs[n]; // the land there never changes once it is built
  const { land, feel: { events: { roof } } } = run, x = e.necks[n], part = Math.min(1, n / 10);
  let ground = -Infinity;
  for (let d = -600; d <= 600; d += 300) ground = Math.max(ground, land.ground(x + d));
  return e.hangs[n] = ground + roof.low[0] + (roof.low[1] - roof.low[0]) * part - even(land, x);
}
export function roofAt(run, x) { // Infinity where there is none
  const { land, feel: { events } } = run, e = land.event;
  if (e?.kind !== 'roof') return Infinity;
  const { roof } = events, last = e.necks.length - 1;
  const p = x < e.from ? (e.from - x) / mouth(e) : x > e.to ? (x - e.to) / exit(e) : 0;
  if (p >= 1) return Infinity;
  if (p > 0) return even(land, x) + hang(run, e, x < e.from ? 0 : last) + roof.tall * p * p;
  let n = 0;
  while (n < last - 1 && x > e.necks[n + 1]) n++;
  const q = clamp((x - e.necks[n]) / (e.necks[n + 1] - e.necks[n])), a = hang(run, e, n), b = hang(run, e, n + 1);
  return even(land, x) + a + (b - a) * q + (n % 3 === 2 ? roof.high : roof.arch) * Math.sin(Math.PI * q) ** roof.round;
}
// The low places come in a beat you can fly to, two short arches and a long one,
// at the speed you have by then. Two arches ahead of you they no longer move.
function arches(run, e) {
  const { short, long } = run.feel.events.roof, pace = Math.max(run.feel.events.least, (run.lately + run.dash) / 2);
  while (e.necks.length < e.under + 3) e.necks.push(e.necks.at(-1) + ((e.necks.length - 1) % 3 === 2 ? long : short) * pace);
}
function thread(run, e) { // past a low place: it pays if nothing went wrong since the last one
  if (!(run.x > e.necks[e.under])) return;
  e.under++;
  const { lasts, roof: r } = run.feel.events;
  if (e.to === Infinity) {
    if (run.time - e.on < lasts - 2) arches(run, e);
    else e.to = e.necks.at(-1);
  }
  if (e.missed) { e.missed = false; return; }
  const n = Math.min(r.most, ++e.row);
  run.burst += r.kick * n;
  run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + r.pace * n));
  run.say('squeeze', n / r.most);
  run.light();
}
// After the ball has moved. It can only push the ball down.
export function press(run) {
  const roof = roofAt(run, run.x);
  if (run.y + BALL <= roof) return;
  const e = run.land.event, f = run.feel, { x } = run, lean = Math.atan((roofAt(run, x + 60) - roof) / 60 * run.stride), now = Math.atan2(run.vy, run.vx);
  run.y = roof - BALL;
  const along = (angle, s) => { run.vx = Math.cos(angle) * s; run.vy = Math.sin(angle) * s; run.swing.angle = angle; };
  if (now <= lean) return;
  run.sure = run.time + 0.02; // it turns at once, as at any touch
  // It slides on along the roof and keeps its speed, and so does a swing. The way in only leads
  // you down, and one arch charges you once, however long you lean on it.
  along(lean - 0.03, run.speed);
  if (!run.combo || x < e.from || x > e.to || e.bumped === e.under) return;
  e.bumped = e.under;
  run.bumpedAt = run.time;
  run.say('bump', Math.min(1, run.pace / f.mostPace));
  run.pace = Math.max(run.pace - f.events.roof.cost, Math.min(run.pace, run.stage ? run.lights(run.stage - 1) - f.fireHold + 0.02 : 0));
  run.first = true; // it comes down sooner than you meant: a tap may be as early as on land you have not seen yet
  e.row = 0;
  e.missed = true;
}

export function hear(run, event) {
  const e = run.land.event;
  if (run.combo && e?.cash) {
    const { pays } = run.feel.events.wind;
    if (event === 'skip' || event === 'good') {
      run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + pays * e.cash));
      run.light();
    }
    if (['skip', 'good', 'tumble', 'scrape', 'smash'].includes(event)) e.cash = e.left = 0;
  }
  if (run.combo && e?.kind === 'roof' && e.on && !e.over && (event === 'tumble' || event === 'scrape')) { e.row = 0; e.missed = true; }
}

// ---- high wind
export function windAt(run, x, y) { // 0 to 1
  const e = run.land.event;
  if (e?.kind !== 'wind') return 0;
  const { from, soft } = run.feel.events.wind, ends = smooth(Math.min(x - e.from, e.to - x) / (0.25 * e.pace));
  return ends && ends * smooth((y - run.land.levelAt(x) - from) / soft);
}
export function blow(run, dt) {
  const e = run.land.event;
  if (e?.kind !== 'wind') return;
  const w = run.feel.events.wind, much = windAt(run, run.x, run.y), free = !run.hooked && run.skid <= 0;
  if (run.combo) ride(run, e, w, much, free, dt);
  if (!free || !much) return;
  // Every push eases in and out, by how deep you are in it, how fast you rise and how
  // much room is left above. A fall stays as heavy as ever.
  const high = run.y - run.land.levelAt(run.x), left = w.top - high - Math.max(0, run.vy) ** 2 / (2 * run.pull);
  run.vy += much * w.lift * smooth(run.vy / 900) * smooth(left / 900) * dt;
  run.vx += much * Math.max(0, Math.min(w.most, w.flow * run.topSpeed) - run.vx) * w.push * dt;
}
// What a ride stores, and the throw that spends it.
function ride(run, e, w, much, free, dt) {
  if (run.skid > 0 || run.height < 160) { e.ride = e.wound = 0; e.spent = false; } // touched down: the next ride starts from nothing
  if (run.diving && !run.breaking && e.wound > 0.1) {
    e.cash = e.wound ** 2; // so the last moment of a ride is worth the most
    e.left = w.kick * e.cash;
    e.wound = 0;
    e.spent = true;
    run.say('cash', e.cash);
  }
  if (e.left > 1 && run.vy < 0) { // all of it goes the way you dive
    const part = e.left * Math.min(1, 9 * dt), k = 1 + part / run.speed;
    e.left -= part;
    run.vx *= k;
    run.vy *= k;
  }
  if (!free || e.spent) return;
  if (much < 0.3) { e.wound = Math.max(0, (e.wound || 0) - 2 * dt); return; }
  if (!e.ride) run.say('gust', 1);
  const was = Math.floor(3 * (e.wound || 0) + 1e-6);
  e.ride = (e.ride || 0) + dt;
  e.wound = clamp(e.ride / w.winds);
  const now = Math.floor(3 * e.wound + 1e-6);
  if (now > was) run.say('gather', now / 3);
  if (e.ride > w.winds + w.holds) {
    e.wound = 0;
    e.spent = true;
    run.say('spill', 1);
  }
}
