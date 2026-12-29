// Events: now and then a land does something for about ten seconds that changes
// which move is best. At most one per land, never the same twice in a row, and it
// always shows ahead of the ball before it begins. None of them can end a run.
//
// roof: another world hangs overhead in arches. Where two of them meet it hangs
//   low, so be low there: a short arch fits one swing, a tall one a skip with a
//   throw back down. Every low place you get under kicks harder than the last.
//   Touching the roof ends that row and costs a little pace, never a stage: it is
//   no miss, you slide along under it and play on.
// wind: a tunnel of wind that weaves ahead of you, from the land up and back down,
//   in bends that each follow the flight of one move: a low swing, a skip, or a
//   skip with a throw back down. The longer you stay in it the more it drives
//   you on. Out of it that fades, and costs nothing else. It lifts you where it
//   rises, but the way down is yours. At its end it rises high, for one big throw.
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
  if (kind === 'wind') {
    Object.assign(land.event, { to: Infinity, flow: 0, inside: 0, steps: 0, bends: [{ kind: 'mouth', from: from - 0.8 * pace, to: from }] });
    bends(run, land.event);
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
  if (e.on && !e.over && e.kind === 'wind') bends(run, e);
  if (e.on && !e.over && x > e.to) {
    e.over = true;
    land.only = null;
    if (e.kind === 'wind' && e.flow > 0.6) { // out at the far end: up you go
      run.burst += f.wind.last * e.flow;
      run.say('clear', 1);
      run.light();
    }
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
  if (run.combo && e?.kind === 'roof' && e.on && !e.over && (event === 'tumble' || event === 'scrape')) { e.row = 0; e.missed = true; }
}

// ---- high wind
// The bends come as you go, at the speed you have by then. Two ahead of you they no longer move.
const ROUND = ['skip', 'swing', 'throw', 'swing', 'swing', 'throw', 'skip'];
function bends(run, e) {
  if (e.to < Infinity) return;
  const w = run.feel.events.wind, all = e.bends, pace = Math.max(run.feel.events.least, (run.lately + run.dash) / 2);
  const add = (kind) => { const { to } = all.at(-1); all.push({ kind, from: to, to: to + w[kind][0] * pace }); };
  if (e.on && run.time - e.on > run.feel.events.lasts - 3) {
    add('rise');
    e.to = all.at(-1).to;
    return;
  }
  while (all.at(-3)?.from === undefined || run.x > all.at(-3).from) add(ROUND[(all.length - 1) % ROUND.length]);
}
const bendAt = (e, x) => { let n = e.bends.length - 1; while (n > 0 && x < e.bends[n].from) n--; return e.bends[n]; };
export function middle(run, x) { // the height of its middle
  const { land, feel: { events: { wind: w } } } = run, b = bendAt(land.event, x), q = clamp((x - b.from) / (b.to - b.from)), low = even(land, x) + w.low;
  if (b.kind === 'mouth') return low;
  const [, tall, top] = w[b.kind]; // round at the foot, so a throw can turn into a swing there, or go on through and skip back in
  return low + tall * smooth(q < top ? q / top : (1 - q) / (1 - top));
}
export function room(run, x) { // from there to its edges. It opens like a funnel, and the end of it frays
  const { bends: all, to } = run.land.event, { wide } = run.feel.events.wind, [{ from, to: neck }] = all;
  if (x < from || x > to) return 0;
  return wide * (1 + 0.8 * (1 - smooth((x - from) / (neck - from))));
}
export function windAt(run, x, y) { // 0 outside, 1 well inside
  if (run.land.event?.kind !== 'wind') return 0;
  const wide = room(run, x);
  return wide && smooth((wide - Math.abs(y - middle(run, x))) / 140);
}
export function blow(run, dt) {
  const e = run.land.event;
  if (e?.kind !== 'wind' || e.over) return;
  const w = run.feel.events.wind, { x, y } = run, much = windAt(run, x, y);
  if (run.combo) follow(run, e, w, much, dt);
  if (run.hooked || run.skid > 0) return;
  const wide = room(run, x);
  if (!wide) return;
  const at = middle(run, x), climb = ((middle(run, x + 80) - at) / 80) * run.dash, near = smooth((w.reach * wide - Math.abs(y - at)) / 250); // it draws you in from a little way off
  if (climb > 0) run.vy += near * Math.max(0, Math.min(w.lift, w.grip * (climb - run.vy) + 2 * w.grip * (at - y))) * dt; // it carries you up with it, and only up
  run.vx += much * (0.3 + 0.7 * e.flow) * Math.max(0, Math.min(w.most, (1 + w.faster * e.flow ** 2) * run.topSpeed) - run.vx) * w.push * dt;
}
function follow(run, e, w, much, dt) {
  const was = e.flow;
  if (much > 0.2) {
    if (e.out !== 0) { e.out = 0; if (was < 0.05) run.say('gust', 1); }
    e.flow = Math.min(1, was + dt / w.grows);
    e.inside += dt;
    run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + w.pace * e.flow ** 2 * dt));
    const step = Math.floor(3 * e.flow + 1e-6);
    if (step > e.steps) { run.burst += w.kick * step; run.say('gather', step / 3); run.light(); }
    e.steps = Math.max(e.steps, step);
  } else {
    e.out = (e.out || 0) + dt;
    if (e.out > w.grace) e.flow = Math.max(0, was - dt / w.fades); // a graze costs nothing
    if (!e.flow && was) { e.steps = 0; run.say('spill', 1); }
  }
}
