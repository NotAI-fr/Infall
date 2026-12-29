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
//   in bends made for the flight you are on: some you fly, some fall away and ask for a
//   throw, some stay low, and all come down to the land in between. It only
//   ever drives you on, harder the longer you stay in it: up and down are yours,
//   as they are everywhere. Out of it that fades, and costs nothing else.
//   There are other tunnels of the same wind, see "other tunnels" below.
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
    if (f.wind.tunnels) choose(run, land.event);
    Object.assign(land.event, { to: Infinity, flow: 0, inside: 0, steps: 0, bends: [{ kind: 'mouth', from: from - 0.8 * pace, to: from, goal: { to: from } }] });
    bends(run, land.event, 0);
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
  if (!e.over && e.kind === 'wind') bends(run, e, dt);
  if (e.on && !e.over && e.w?.keeps) run.bare = false; // nor do two misses in a row end the run in there
  if (e.on && !e.over && x > e.to) {
    e.over = true;
    land.only = null;
    if (e.kind === 'wind' && e.flow > 0.6) { // out at the far end
      run.burst += winds(run).last * e.flow;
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

// How much of your speed a miss leaves you: more in these tunnels than elsewhere. It takes from the boost instead.
export function keeps(run) {
  const e = run.land.event, w = winds(run);
  if (e?.kind !== 'wind' || !e.on || e.over || !w.keeps || !run.combo) return null;
  e.flow *= 0.5;
  return w.keeps;
}
export function hear(run, event) {
  const e = run.land.event;
  if (run.combo && e?.leap && ['skip', 'tumble', 'scrape', 'razor'].includes(event) && gapAt(run, run.x)) e.leap.clean = false;
  if (run.combo && e?.kind === 'roof' && e.on && !e.over && (event === 'tumble' || event === 'scrape')) { e.row = 0; e.missed = true; }
}

// ---- high wind
const winds = (run) => run.land.event?.w || run.feel.events.wind; // the numbers of the tunnel you are in
// fly: go the way you go. throw: it falls away at the top of your flight. quick: it
// stays low. The bends come as you go, sized to the speed you have by then. When you
// leave the land inside it, the next one settles on the flight you just began, and the
// rest moves along with it: no two flights are alike, and this way every bend can be flown.
const ROUND = ['fly', 'throw', 'fly', 'quick', 'throw', 'fly', 'throw', 'quick'];
const shape = (w, kind) => { const [, tall, top] = w[kind]; return { tall, top }; };
function bends(run, e, dt) {
  const w = winds(run), round = w.round || ROUND, all = e.bends, pace = Math.max(run.feel.events.least, (run.lately + run.dash) / 2), quick = 1 - Math.exp(-dt * 9);
  for (const b of all) if (b.goal) for (const key of Object.keys(b.goal)) b[key] += (b.goal[key] - b[key]) * quick;
  if (e.last) { e.to = all.at(-1).to; return; }
  if (e.on && run.time - e.on > run.feel.events.lasts - 3) e.last = true; // it lets go of you at a dip
  while (all.at(-3)?.from === undefined || run.x > all.at(-3).from) {
    const kind = round[(all.length - 1) % round.length], old = all.at(-1), long = w[kind][0] * pace;
    all.push({ kind, from: old.to, to: old.to + long, ...shape(w, kind), goal: { from: old.goal.to, to: old.goal.to + long, ...shape(w, kind) } });
    if (w.lanes || w.gaps) mark(e, w, all.length - 1);
  }
}
// The flight from here on if nothing is done: where its top is and where it comes down.
function ahead(run) {
  const o = Object.assign(Object.create(Object.getPrototypeOf(run)), run, { tell: null, combo: null, held: false, swing: { ...run.swing }, touch() { this.dead = true; }, breakThrough() { this.dead = true; }, end() { this.dead = true; } });
  let high = 0, top = run.x;
  for (let t = 0; t < 2.6 && !o.dead; t += 1 / 60) {
    o.step(1 / 60);
    const h = o.y - run.land.levelAt(o.x);
    if (h > high) { high = h; top = o.x; }
  }
  return { high, top, down: o.x };
}
function settle(run, e, w) {
  const all = e.bends, { x, dash } = run;
  let n = all.indexOf(bendAt(e, x));
  if (n && (x - all[n].from) / (all[n].to - all[n].from) < 0.4) n--;
  const next = all[n + 1];
  if (!next) return;
  const fly = ahead(run), up = fly.top - x;
  if (next.kind === 'throw' && fly.high < w.steep) Object.assign(next, { kind: 'fly', lane: null, gap: null }); // too low to throw from
  let { long, tall, top } = { long: fly.down - x, tall: fly.high - w.low, top: 0 };
  if (next.kind === 'throw') long = up + w.falls * dash;
  if (next.gap === 'far') long *= w.gaps.far;
  if (next.kind === 'quick') { long = w.quick[0] * dash; tall = w.quick[1]; }
  long = Math.max(0.6 * dash, Math.min((next.gap ? 3.2 : 2.4) * dash, long));
  tall = Math.max(w.lowest || w.quick[1], Math.min(w.tallest, tall));
  top = next.kind === 'quick' ? 0.5 : Math.max(0.3, Math.min(0.75, up / long));
  const moved = x + long - next.goal.to;
  all[n].goal.to = x;
  Object.assign(next.goal, { from: x, to: x + long, tall, top });
  for (const b of all.slice(n + 2)) { b.goal.from += moved; b.goal.to += moved; }
}
export const bendAt = (e, x) => { let n = e.bends.length - 1; while (n > 0 && x < e.bends[n].from) n--; return e.bends[n]; };
export function middle(run, x) { // the height of its middle
  const { land } = run, w = winds(run), b = bendAt(land.event, x), q = clamp((x - b.from) / (b.to - b.from)), low = even(land, x) + w.low;
  if (b.kind === 'mouth') return low;
  const part = q < b.top ? q / b.top : (1 - q) / (1 - b.top);
  return low + b.tall * (0.5 * smooth(part) + 0.5 * (1 - (1 - part) ** 2)); // the way a ball flies, a little rounder at the foot
}
export function room(run, x, blows) { // from there to its edges. It opens like a funnel, and the end of it frays
  const { bends: all, to } = run.land.event, { wide, gaps, clear } = winds(run), [{ from, to: neck }] = all;
  if (x < from || x > to || (gaps && gapAt(run, x)) || (clear && !blows && isOpen(run, x))) return 0;
  return wide * (1 + 0.8 * (1 - smooth((x - from) / (neck - from))));
}
export function windAt(run, x, y) { // 0 outside, 1 well inside
  if (run.land.event?.kind !== 'wind') return 0;
  const wide = room(run, x, true); // over open land it still blows, though there is nothing to see
  return wide && smooth((wide - Math.abs(y - middle(run, x))) / 140);
}
// How much land it carries you over, as a multiple. High up a ball covers less land
// than low down: in the wind it does not. And it drives you on towards the next dip,
// hardest when you are about to come down short of it, so a throw in here is a surge.
export function blow(run, dt) {
  const e = run.land.event;
  if (e?.kind !== 'wind' && !run.lofted && run.gust === 1) return;
  const w = winds(run), much = e?.kind === 'wind' && !e.over ? windAt(run, run.x, run.y) : 0;
  let gust = 1, slow = 0;
  if (much) {
    gust = w.least + (w.most - w.least) * e.flow;
    if (!run.held && run.skid <= 0) {
      const { to } = bendAt(e, run.x), g = run.pull, fall = (run.vy + Math.sqrt(run.vy ** 2 + 2 * g * Math.max(0, run.height))) / g; // seconds until it is down
      if (fall > 0.15) gust = Math.max(gust, Math.min(gust * w.surge, (run.gust * (to - run.x)) / (fall * run.dash)));
    }
    gust = 1 + (gust - 1) * much;
  }
  if (w.calm && e?.kind === 'wind' && !e.over && much) gust += (w.calm - gust) * (slow = nearBreak(run, e, w));
  if (w.lanes && e?.kind === 'wind' && !e.over && run.combo) gust += lanes(run, e, w);
  run.gust += (gust - run.gust) * (1 - Math.exp(-dt * (gust > run.gust || slow ? 7 : 3)));
  run.lofted += (much - run.lofted) * (1 - Math.exp(-dt * 6));
  if (!much && run.lofted < 0.001 && Math.abs(run.gust - 1) < 0.001) { run.lofted = 0; run.gust = 1; }
  if (e?.kind === 'wind' && !e.over && run.combo) {
    if (w.gaps) leap(run, e, w, much);
    follow(run, e, w, much, dt);
  }
}
function follow(run, e, w, much, dt) {
  const free = !run.hooked && !run.armed && run.skid <= 0 && run.height > 80;
  if (free && !e.air && run.vy > 0 && much > 0) settle(run, e, w);
  e.air = free;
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
    if (e.leap?.clean) return; // on the way over a gap it keeps
    e.out = (e.out || 0) + dt;
    if (e.out > w.grace) e.flow = Math.max(0, was - dt / w.fades); // a graze costs nothing
    if (!e.flow && was) { e.steps = 0; run.say('spill', 1); }
  }
}

// ---- other tunnels
// The same wind and the same flight, laid out to ask for something else.
// clear: none of them runs along the land. Before it gets that low the tunnel opens, and
//   goes on once you have skipped or swung off the land there. The boost stays with you.
// boost: stretches of it are far faster. Low ones lie along the land, for a low swing.
//   Steep ones fall away, for a throw. Ride one through and it throws you on, harder
//   for each in a row.
// broken: it breaks off and goes on further ahead. Get across without touching the land.
//   Most flights cross a short gap, a far one asks for a long swing.
// rapids: narrow, sharp and faster still. Only in deeper lands.
// hooks: a hold throws or swings by the same rule as ever, only measured from a line this far
//   under the middle of the tunnel instead of from the land, while you are in it. So in its
//   lower half it swings, and in the upper one, where you are when it drops away under you,
//   it throws. Both are the usual ones.
export function footing(run) {
  const { hooks } = winds(run);
  if (!hooks || !(windAt(run, run.x, run.y) > 0)) return undefined;
  return (x) => Math.max(run.land.ground(x), room(run, x, true) ? middle(run, x) - hooks : -Infinity);
}
function choose(run, e) {
  const { wind: w } = run.feel.events, open = w.tunnels.filter((t) => t !== run.lastTunnel && run.depth >= (w[t]?.deep || 0));
  const name = open.length ? open[Math.floor(random(run) * open.length)] : w.tunnels[0];
  run.lastTunnel = e.tunnel = name;
  e.w = { ...w, ...w[name] };
  e.row = 0;
}
// Where a bend opens to the land on its way in and out: the wind there would hang lower than w.clear.
export function openOf(run, b) {
  const w = winds(run), need = Math.min(0.85, (w.wide + w.clear - w.low) / Math.max(1, b.tall)), long = b.to - b.from;
  if (!w.clear || b.kind === 'mouth') return null;
  let part = 0, up = 1;
  for (let i = 0; i < 12; i++) { const m = (part + up) / 2; if (0.5 * smooth(m) + 0.5 * (1 - (1 - m) ** 2) < need) part = m; else up = m; }
  return { from: b.from + part * b.top * long, to: b.to - part * (1 - b.top) * long }; // the tunnel is between these
}
// The tunnel carries you as fast as ever, but it slows towards a place where it opens, so you come
// down on the land there at a speed you can steer. 1: over the open land, 0: well inside.
function nearBreak(run, e, w) {
  const { x, dash } = run, b = bendAt(e, x), o = openOf(run, b), g = gapOf(run, b);
  if (!o) return 0;
  if (g && x < g.to) return x < o.from ? 1 : 0; // over a gap it lets go of you by itself
  if (x < o.from) return 1;
  const end = o.to;
  return clamp(1 - (end - x) / (w.eases * dash));
}
function isOpen(run, x) {
  const o = openOf(run, bendAt(run.land.event, x));
  return o && (x < o.from || x > o.to);
}
function mark(e, w, n) { // what a bend has to it
  const b = e.bends[n];
  if (w.lanes) b.lane = b.kind === 'throw' ? { steep: true } : b.kind === 'fly' ? { steep: false } : null;
  if (w.gaps && n > 1) b.gap = b.kind === 'throw' ? 'short' : b.kind === 'far' ? 'far' : null;
}
// Where a fast stretch is. It follows its bend until you are in it, then it stays.
export function laneOf(run, b) {
  const l = b.lane, { lanes: w } = winds(run), long = b.to - b.from, pace = Math.max(run.feel.events.least, run.dash);
  if (!l || l.fixed) return l;
  if (l.steep) { l.from = b.from + long * (b.top + 0.1); l.to = b.to - 0.1 * long; }
  else { l.from = b.to - w.low[0] * pace; l.to = b.to + w.low[1] * pace; }
  return l;
}
export function laneAt(run, l, x) { // its lower and upper edge there
  const { lanes: w } = winds(run), low = run.land.ground(x);
  if (!l.steep) return [low + 20, low + w.tall];
  const at = middle(run, x);
  return [Math.max(low + 20, at - w.wide), at + w.wide];
}
function lanes(run, e, w) { // the low ones drive you less: they lie where you come down
  let more = 0;
  for (const b of e.bends) {
    const l = b.lane;
    if (!l || l.done || run.x < laneOf(run, b).from) continue;
    if (!l.fixed) { l.fixed = true; l.got = 0; l.last = l.from; }
    const [low, high] = laneAt(run, l, run.x), inside = run.x <= l.to && run.y > low && run.y < high;
    if (inside) { l.got += run.x - l.last; more = l.steep ? w.lanes.push : w.lanes.push / 2; }
    l.on = inside;
    l.last = run.x;
    if (run.x < l.to) continue;
    l.done = true;
    l.on = false;
    if (l.got / (l.to - l.from) < w.lanes.share) { e.row = 0; continue; }
    const n = Math.min(w.lanes.most, ++e.row);
    l.won = true;
    run.burst += w.lanes.kick * n;
    run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + w.lanes.pace * n));
    run.say('squeeze', n / w.lanes.most);
    run.light();
  }
  return more;
}
export function gapOf(run, b) { // from, to: where the wind is gone
  if (!b.gap) return null;
  const { gaps: g } = winds(run), long = b.to - b.from;
  return b.gap === 'short' ? { from: b.from + long * g.short[0], to: b.from + long * g.short[1] } : { from: b.from + long * g.long[0], to: b.from + long * g.long[1] };
}
export function gapAt(run, x) {
  const b = bendAt(run.land.event, x), g = gapOf(run, b);
  return g && x > g.from && x < g.to ? b : null;
}
function leap(run, e, w, much) {
  const over = gapAt(run, run.x);
  if (over && !e.leap && !over.tried) { over.tried = true; e.leap = { b: over, clean: e.flow > 0 }; }
  if (!e.leap) return;
  const touch = run.skid > 0 || run.height < 25;
  if (touch && over) e.leap.clean = false;
  if (over) return;
  if (much > 0.2) {
    if (e.leap.clean) {
      const n = Math.min(w.gaps.most, ++e.row);
      run.burst += w.gaps.kick * n;
      run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + w.gaps.pace * n));
      e.leap.b.won = true;
      run.say('squeeze', n / w.gaps.most);
      run.light();
    } else e.row = 0;
    e.leap = null;
  } else if (touch || run.x > gapOf(run, e.leap.b).to + (e.leap.b.gap === 'short' ? 0.18 : 0.5) * run.dash) { e.row = 0; e.leap = null; }
}
