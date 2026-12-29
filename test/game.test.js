import { smash } from '../game/depth.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { FEEL, VERSIONS, SLIDERS, SWITCHES, SHOWN, numbers, tune } from '../game/feel.js';
import { SWING as SAVED } from '../versions/0.35.0-swing.js';
import { COMBO as SAVED_TOO } from '../versions/0.40.0-combo.js';
import { PLACES as SAVED_LAND } from '../versions/0.41.0-places.js';
import { REEL as SAVED_REEL } from '../versions/0.45.0-reel.js';
import { MAIN as SAVED_MAIN } from '../versions/0.46.0-main.js';
import { LANDS as SAVED_LANDS } from '../versions/0.46.0-lands.js';
import { CHARGED as SAVED_CHARGED } from '../versions/0.49.2-charged.js';
import { CLOSE as SAVED_CLOSE } from '../versions/0.58.0-close.js';
import { LOOSE as SAVED_LOOSE } from '../versions/0.62.0-loose.js';
import { ENDLESS as SAVED_ENDLESS } from '../versions/0.52.0-endless.js';
import { ROOF as SAVED_ROOF } from '../versions/0.66.0-roof.js';
import { WIND as SAVED_WIND } from '../versions/0.69.0-wind.js';
import { EVENTS as SAVED_EVENTS } from '../versions/0.71.0-events.js';
import { middle, roofAt, room, windAt } from '../game/events.js';
import { Combo } from '../game/combo.js';
import { Run, BALL, STEP } from '../game/run.js';
import { Land, KINDS, GRID, planOf } from '../game/land.js';
import { play, timed, untilLand, reading, tapping, skipping, SLOPPY, MOVES } from '../sim/player.js';

const feels = Object.values(VERSIONS).filter((v) => !v.heavy).map((v) => ({ ...FEEL, ...v })); // Weight does not swing, and has tests of its own
const start = (seed = 1) => new Run({ ...FEEL }, seed);
// Past the opening dive, with nothing going on.
const SWING = numbers('Swing');
const flying = (seed) => { const r = start(seed); Object.assign(r, { opening: false, x: 4000, y: r.land.ground(4000) + 700, vx: 3400, vy: 0 }); return r; };
const until = (run, done, limit = 2400) => { for (let i = 0; i < limit && !run.dead && !done(run); i++) run.step(); };
const swing = (lead, seed) => {
  const run = flying(seed);
  until(run, (r) => r.vy < 0 && untilLand(r) < lead);
  run.press();
  until(run, (r) => r.lowest >= 0);
  return run;
};
const total = (feel, thumb, options, get) => { let sum = 0; for (let seed = 1; seed <= 12; seed++) sum += get(play(feel, seed, thumb, options)); return sum / 12; };

test('the same seed gives the same land, always without gaps', () => {
  const a = new Land(5), b = new Land(5);
  for (let x = 0; x < 200000; x += 370) assert.equal(a.ground(x), b.ground(x));
  for (let x = 0; x < 200000; x += 60) assert.ok(Math.abs(a.ground(x + 60) - a.ground(x)) < 30);
});

test('hills grow longer with the speed of the run', () => {
  const steepest = (stretch) => {
    let sum = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const land = new Land(seed);
      land.stretch = stretch;
      let most = 0;
      for (let x = 30000; x < 200000; x += 100) most = Math.max(most, land.slopeAt(x));
      sum += most;
    }
    return sum;
  };
  assert.ok(steepest(2) < steepest(1) * 0.65);
});

test('a run opens fast, and any tap or hold swings low out of it', () => {
  for (const feel of feels) for (let seed = 1; seed <= 60; seed++) for (const hold of [0.02, 0.3, 99]) {
    const run = new Run(feel, seed);
    assert.ok(run.speed > 3000);
    run.press();
    until(run, (r) => { if (r.held && r.time > hold) r.release(); return r.lowest >= 0; });
    assert.ok(!run.dead && run.lowest < FEEL.close && run.time < 1.3, `seed ${seed}: ${run.lowest} ${run.time}`);
  }
});

test('letting go just past the bottom cuts low and fast', () => {
  const run = swing(0.22);
  const { speed } = run;
  run.release();
  assert.ok(run.speed > speed + 500 && run.streak === 1 && run.pace > 0);
});

test('the later you hold, the closer to the edge and the bigger the reward', () => {
  const [safe, close, edge] = [0.4, 0.22, 0.14].map((lead) => swing(lead));
  assert.ok(safe.edge < close.edge && close.edge < edge.edge && edge.edge > FEEL.razor);
  const gain = (r) => { const s = r.speed; r.release(); return r.speed - s; };
  assert.ok(gain(edge) > gain(safe) + 500);
  assert.ok(edge.pace > safe.pace && edge.bonus > safe.bonus);
});

test('without skipping, too late is the end, and the line warns before it', () => {
  const run = flying();
  run.feel.skip = 0;
  const seen = [];
  until(run, (r) => { if (r.vy < 0) seen.push(r.late); return untilLand(r) < 0.03; });
  assert.ok(seen.some((v) => v === 0) && seen.some((v) => v > 0.5 && v <= 1) && seen.at(-1) > 1);
  run.press();
  until(run, () => false);
  assert.ok(run.dead);
});

test('no thumb can stall the ball, jerk it or send it into the sky', () => {
  const close = numbers('Close'), deeper = [3, 5].map((start) => ({ ...close, lands: { ...close.lands, start } })); // steps, where the land drops away at once
  for (const feel of [...feels, ...deeper]) for (const [name, thumb] of Object.entries(SLOPPY)) for (let seed = 1; seed <= 8; seed++) {
    const bold = feel.lands?.endless === 'wild'; // here a dive goes almost straight down a cliff, and the way out of a swing uphill bends a little more
    let last = null, floor = 1, depth = 0, moves = 0, low = 0, landed = false, top = -Infinity; // a skip is a touch, and bends the path at once where it is clean
    play(feel, seed, thumb, { maxTime: 30, watch: (r) => {
      if (r.dead) return;
      const angle = (Math.atan2(r.vy, r.vx) * 180) / Math.PI;
      top = r.height < 300 ? r.land.levelAt(r.x) : Math.max(top, r.land.levelAt(r.x)); // highest land since it was last low
      if (r.height < 300) low = r.x; // what it flew over since then still counts
      const fell = bold ? top - r.land.levelAt(r.x) : r.land.places.filter((p) => r.x > p.from && (r.x < p.to + (p.dip ? 0 : 6000) || p.to > low)) // the land falling away is not the ball going up
        .reduce((sum, p) => sum + (p.kind === 'drop' || p.kind === 'step' ? p.tall : p.dip ?? 0), 0);
      assert.ok((bold ? r.speed : r.vx) > 1400, `${name}, seed ${seed}: slowed to ${r.vx}`);
      const falls = r.first && r.depth > 1 && r.vy < 0; // broken through, it falls all the way to the next land
      assert.ok(r.height - fell < (falls ? feel.lands.deep + 100 : feel.events ? 4600 /* the wind lifts it */ : feel.shapes ? 9000 : feel.drops ? 5000 : feel.sling ? 2900 /* a harder throw comes back up faster */ : 2600), `${name}, seed ${seed}: ${r.height} high`);
      if (last !== null && r.floor === floor && r.depth === depth /* breaking through sends it on its way down at once */ && !(feel.clean && r.moves !== moves) && r.height > BALL + 1 && !(feel.events && landed) && r.time > r.sure) assert.ok(Math.abs(angle - last) < (bold ? 5 : 4), `${name}, seed ${seed}: bent ${angle - last} degrees in one step`);
      last = angle;
      landed = r.height < BALL + 0.5; // a swing that brushes the land turns along it one step later
      moves = r.moves;
      floor = r.floor;
      depth = r.depth;
    } });
  }
});

test('a hold while rising or very high comes back down and still swings low', () => {
  for (const [height, vy] of [[1500, 0], [600, 1200], [300, 900]]) {
    const run = flying();
    Object.assign(run, { y: run.land.ground(run.x) + height, vy });
    run.press();
    until(run, (r) => r.lowest >= 0);
    assert.ok(!run.dead && run.lowest < FEEL.close, `${run.lowest}`);
  }
});

test('hanging on too long costs pace, and the rope hooks again by itself', () => {
  const run = swing(0.22);
  run.pace = 0.8;
  until(run, (r) => !r.hooked);
  assert.ok(run.pace < 0.5);
  until(run, (r) => r.hooked);
  assert.ok(run.hooked && !run.dead);
});

test('exact play on the edge is fastest, and hurrying cuts does not pay', () => {
  for (const feel of feels) {
    if (feel.lands) continue; // the swing of Slingshot, which is in here itself; falling off a land pays on top
    const rate = (thumb) => total(feel, thumb, { thumb: 0.02 }, (r) => r.score / r.time);
    const [edge, safe, hurried] = [timed(feel.heavier ? 0.11 : 0.17) /* it falls faster */ , timed(0.32), SLOPPY['hold while rising']].map(rate);
    assert.ok(edge > safe * (feel.steep || feel.sling?.reel /* an early hold is its throw */ ? 1 : 1.2) && safe * (feel.sling?.reel ? 1.1 /* being hauled down out of a rise is its move; mixing still beats it, see below */ : feel.glide || feel.swoop ? 1.1 : 1) > hurried, // an early hold is no mistake in Glide, and in Swing only a small one; in Core the fall pays, not the edge
       `${edge} ${safe} ${hurried}`);
  }
});

test('without skipping, bad timing on the edge ends runs, good timing does not have to', () => {
  const time = (error) => total({ ...FEEL, skip: 0 }, timed(0.2), { thumb: error }, (r) => r.time);
  assert.ok(time(0.02) > 50 && time(0.09) < time(0.02) * 0.6);
});

test('speed builds far beyond 0.4.0', () => {
  const speeds = [];
  play(FEEL, 2, timed(0.18), { thumb: 0.02, watch: (r) => { if (r.time > 20) speeds.push(r.speed); } });
  speeds.sort((a, b) => a - b);
  assert.ok(speeds[speeds.length >> 1] > 5000);
});

test('the line shows the swing a hold would give', () => {
  const run = flying();
  until(run, (r) => r.vy < 0 && untilLand(r) < 0.25);
  const said = run.plan();
  assert.ok(!run.held && !run.hooked);
  run.press();
  until(run, (r) => r.lowest >= 0);
  assert.ok(Math.abs(said - run.lowest) < 40 && run.lowest > BALL, `${said} ${run.lowest}`);
});

// Holds this many seconds after touching the land (before it, if negative).
const touchAt = (when, change) => {
  const run = flying();
  Object.assign(run, change);
  run.told = [];
  run.tell = (event) => run.told.push(event);
  if (when < 0) until(run, (r) => r.landing(-when));
  else { until(run, (r) => r.skid > 0); const t = run.time; until(run, (r) => r.time >= t + when || !(r.skid > 0)); }
  run.before = run.speed;
  run.press();
  return run;
};

test('a hold just before or after touching the land skips off it, faster', () => {
  for (const when of [-0.06, -0.02, 0, 0.03]) {
    const run = touchAt(when);
    until(run, (r) => r.skips > 0);
    assert.ok(run.speed > run.before + 400 && !run.dead, `held at ${when}`);
    until(run, (r) => r.angle > 0.1);
    run.release();
    assert.ok(run.told.includes('good') && run.pace > 0.2);
    until(run, (r) => r.vy < 0);
    assert.ok(!run.dead && run.height > 150);
  }
});

test('a tap is enough for a skip, tapping wildly is not', () => {
  const run = touchAt(-0.05);
  run.release();
  until(run, (r) => r.skips > 0);
  assert.ok(run.skips === 1 && !run.hooked);
  const wild = touchAt(-0.05, { freeAt: Infinity });
  until(wild, (r) => r.told.length > 1);
  assert.equal(wild.skips, 0);
});

test('every skip in a row shrinks the window, a normal swing ends the row', () => {
  const run = flying();
  const wide = run.window.early;
  run.skips = 3;
  assert.ok(run.window.early < wide * 0.75);
  run.skips = 99;
  assert.ok(run.window.early >= wide * FEEL.skipLeast);
  run.skipped = false;
  run.judge(true);
  assert.equal(run.skips, 0);
});

test('only skips take pace past full, and it drains', () => {
  const run = flying();
  Object.assign(run, { pace: 1, edge: 1, time: 10 });
  run.judge(true);
  assert.ok(run.pace <= 1);
  Object.assign(run, { skipped: true, time: 20 });
  run.judge(true);
  const { pace } = run;
  assert.ok(pace > 1.1 && run.topSpeed > FEEL.topSpeed + FEEL.paceSpeed);
  for (let i = 0; i < 100; i++) run.step();
  assert.ok(run.pace < pace);
});

test('a hit takes the pace you built, a second one at once ends the run', () => {
  const run = flying();
  run.pace = 1.5;
  until(run, (r) => r.bare);
  assert.ok(!run.dead && run.pace === 0 && run.vy > 0);
  until(run, () => false);
  assert.ok(run.dead);
  const late = touchAt(-0.05, { freeAt: Infinity, pace: 1 });
  until(late, (r) => r.told.includes('scrape'));
  assert.ok(!late.dead && late.pace === 0.5 && !late.bare);
});

test('the lit ground is where the ball touches down', () => {
  const run = flying();
  const spot = run.landing(3);
  until(run, (r) => r.skid > 0);
  assert.ok(spot.from < run.x && run.x < spot.to);
});

test('fire follows pace: each stage comes once, with a burst that carries on after the release', () => {
  const far = (stage) => {
    const run = flying();
    Object.assign(run, { pace: 0.7, stage, time: 10, edge: 0.5, vy: 2000 });
    run.judge(true);
    for (let i = 0; i < 130; i++) run.step();
    return run;
  };
  const lit = far(0), burning = far(1);
  assert.ok(lit.stage === 1 && burning.stage === 1);
  assert.ok(lit.speed > burning.speed + 1200, `${lit.speed} ${burning.speed}`);
});

test('fire holds a little below its stage, shrinks with lost pace and goes out in a fall', () => {
  const run = flying();
  const told = [];
  run.tell = (event) => told.push(event);
  Object.assign(run, { stage: 2, pace: 0.95 });
  run.step();
  assert.equal(run.stage, 2);
  run.pace = 0.7;
  run.step();
  assert.equal(run.stage, 1);
  until(run, (r) => r.bare);
  run.step();
  assert.ok(run.stage === 0 && told.includes('cool'));
});

const DROPS = { ...FEEL, ...VERSIONS.Drops };

test('drops only ever fall away, come one per set of hills, and are known well before they come', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const run = new Run(DROPS, seed);
    const known = new Map();
    let told = 0;
    for (let i = 0; i < 240 * 60 && !run.dead; i++) {
      Object.assign(run, { opening: false, y: run.land.ground(run.x) + 600, vx: 7000, vy: 0 });
      run.step();
      for (const d of run.land.falls) if (!known.has(d)) known.set(d, d.from - run.x);
    }
    for (const [d, ahead] of known) {
      if (d.from < 20000) continue;
      told++;
      assert.ok(ahead > 9000, `known only ${ahead} ahead`);
      const { from, to } = d;
      assert.ok(run.land.ground(from) - run.land.ground(to) > 2000);
      for (let x = from; x < to; x += 60) assert.ok(run.land.slopeAt(x) < 0.05 && run.land.slopeAt(x) > -1);
      assert.ok(Math.abs(run.land.slopeAt(from)) < 0.2 && Math.abs(run.land.slopeAt(to)) < 0.2);
    }
    assert.ok(told >= 3);
  }
});

test('with drops, a low swing keeps the skips in a row and the pace past full', () => {
  for (const [feel, keeps] of [[DROPS, true], [FEEL, false]]) {
    const run = new Run(feel, 1);
    Object.assign(run, { pace: 1.5, skips: 3, edge: 0.5, time: 10 });
    run.judge(true);
    assert.equal(run.skips === 3 && run.pace === 1.5, keeps);
    run.judge(null);
    assert.equal(run.skips, 0);
  }
});

const floors = { ...FEEL, ...VERSIONS.Floors }, chase = { ...FEEL, ...VERSIONS.Chase };
// Thrown up at the end of a swing with this much pace. Returns what happened until it came down.
const thrown = (pace, seed) => {
  const run = new Run(floors, seed), told = [];
  run.tell = (event) => told.push(event);
  Object.assign(run, { opening: false, pace, x: 20000, y: run.land.ground(20000) + 700, vx: 1.1 * (FEEL.topSpeed + FEEL.paceSpeed * pace) });
  until(run, (r) => { r.pace = pace; return r.vy < 0 && untilLand(r) < 0.24; });
  run.press();
  until(run, () => told.includes('launch'));
  run.release();
  until(run, (r) => r.floor > 1 || r.vy < 0);
  return { run, told };
};

test('holding on to the end throws you up: slow falls short, fast breaks the ceiling', () => {
  for (const seed of [1, 2, 3, 4]) {
    assert.equal(thrown(0.2, seed).run.floor, 1);
    const { run, told } = thrown(1.4, seed);
    assert.equal(run.floor, 2);
    assert.ok(told.includes('burst') && run.vy > 0 && run.height > 0 && run.pace >= 1.4 && !run.owed);
  }
});

test('a launch that falls short costs pace, once', () => {
  const { run, told } = thrown(0.4, 1);
  const { pace } = run;
  run.press();
  until(run, (r) => r.hooked);
  assert.ok(run.pace < pace && told.filter((e) => e === 'short').length === 1);
});

test('every floor is whole land with a ceiling far above it, also over drops', () => {
  let land = new Land(3);
  land.drops = floors.drops;
  land.ceiling = 3000;
  for (let floor = 1; floor <= 8; floor++) {
    const from = land.from + 41 * 60;
    for (let x = from; x < from + 60000; x += 60) {
      land.build(x + 9000);
      assert.ok(Math.abs(land.ground(x + 60) - land.ground(x)) < 90);
      assert.ok(land.roofAt(x) - land.ground(x) > 1500, `floor ${floor}`);
    }
    const x = from + 60000, y = land.roofAt(x);
    land = Land.above(land, x, y, KINDS[floor % KINDS.length]);
    Object.assign(land, { drops: floors.drops, ceiling: 3000 + 250 * floor });
    assert.ok(Math.abs(land.ground(x) - y) < 1);
  }
});

test('the chaser catches whoever stops, one mistake at good pace is survivable', () => {
  const still = new Run(chase, 1);
  still.opening = false;
  for (let i = 0; i < 240 * 20 && !still.dead; i++) { still.step(); still.vx = 300; still.vy = 0; still.y = still.land.ground(still.x) + 500; }
  assert.ok(still.dead && still.danger > 0.9);
  const fast = total(chase, timed(0.2), { maxTime: 30 }, (r) => (r.dead ? 0 : 1));
  assert.ok(fast > 0.9, `alive after 30 s: ${fast}`);
});

const core = { ...FEEL, ...VERSIONS.Core };
// Falls onto the land at this angle to it, in degrees, and taps just before the touch.
const tapAt = (degrees, bare) => {
  const run = new Run(core, 2), told = [];
  let x = 9000;
  run.land.build(400000);
  while (run.land.bareAt(x) !== bare || run.land.bareAt(x + 1500) !== bare || Math.abs(run.land.slopeAt(x)) > 0.1) x += 200;
  const angle = Math.atan(run.land.slopeAt(x)) - degrees / 57.2958;
  Object.assign(run, { opening: false, time: 5, pace: 0.8, x: x - 60, vx: 4500 * Math.cos(angle), vy: 4500 * Math.sin(angle) });
  run.y = run.land.ground(run.x) + BALL + 140;
  run.tell = (event) => told.push(event);
  until(run, () => run.landing(0.02));
  run.press();
  run.release();
  until(run, () => told.includes('skip') || told.includes('dig'), 100);
  return { run, told };
};

test('core: a shallow tap skips, harder the shallower, and a steep one on rock digs in without ending the run', () => {
  const flat = tapAt(14, false).run, less = tapAt(28, false).run;
  assert.ok(flat.kick > less.kick && flat.skips === 1 && less.skips === 1);
  const { run, told } = tapAt(55, true);
  assert.ok(told.includes('dig') && !run.dead && run.skips === 0 && run.pace < 0.8);
  assert.equal(run.landing(2).steep, false, 'the touch after a hit can always be a skip');
});

test('core: a swing out of a deep fall pays more', () => {
  const out = (fell) => { const run = swing(0.24, 3); Object.assign(run, { feel: core, fell, pace: 0.5 }); run.judge(true); return run; };
  assert.ok(out(1).pace > out(0).pace && out(1).speed > out(0).speed + 800);
});

test('core: reading the land beats only tapping and only swinging, also with a loose thumb', () => {
  for (const thumb of [0.02, 0.045]) {
    const early = SLOPPY['very early hold'], hurried = SLOPPY['hold while rising'];
    const pace = (player) => total(core, player, { thumb, maxTime: 45 }, ((r) => r.x / r.time));
    const both = pace(reading);
    assert.ok(both > pace(tapping) * 1.05, `tapping, ${thumb}`);
    for (const swings of [timed(0.22), early, hurried]) assert.ok(both > pace(swings) * 1.05, `swinging, ${thumb}`);
  }
});

test('core: the land brings slopes, shelves and drops, and stays smooth', () => {
  for (const speed of [3500, 7000]) {
    const land = new Land(4);
    Object.assign(land, { shapes: true, speed, dropAngle: core.dropAngle });
    let slopes = 0;
    for (let x = 0; x < 300000; x += 60) {
      assert.ok(Math.abs(land.slopeAt(x + 60) - land.slopeAt(x)) < 0.9 && land.slopeAt(x) < 0.3);
      if (!land.bareAt(x) && land.slopeAt(x) < -0.15) slopes++;
    }
    assert.ok(land.falls.length > 3 && slopes > 100);
  }
});

const LOW = { ...FEEL, ...VERSIONS.Low };
test('Low: flights take the same short time at any pace', () => {
  const flight = (pace) => {
    const run = new Run(LOW, 3);
    run.pace = pace;
    run.opening = false;
    run.y = run.land.ground(0) + 200;
    run.vx = run.topSpeed * Math.cos(0.35);
    run.vy = run.topSpeed * Math.sin(0.35);
    while (run.vy > -run.topSpeed * Math.sin(0.35)) run.step();
    return run.time;
  };
  const [slow, fast] = [flight(0), flight(1)];
  assert.ok(fast < 0.6, `${fast}`);
  assert.ok(Math.abs(fast - slow) < 0.12, `${slow} ${fast}`);
});
test('Low: a hold anywhere on the way down saves you until just before the land', () => {
  for (const lead of [0.4, 0.2, 0.12]) {
    for (let seed = 1; seed <= 5; seed++) assert.equal(play(LOW, seed, timed(lead), { maxTime: 20 }).dead, false, `${lead} ${seed}`);
  }
});
test('Low: the land is calm, with no slope that jumps out', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const { land } = new Run(LOW, seed);
    for (let x = 0; x < 300000; x += 200) assert.ok(Math.abs(land.slopeAt(x)) < 0.36, `${land.slopeAt(x)}`);
  }
});
test('Low: tapping never beats swinging', () => {
  const rate = (thumb) => total(LOW, thumb, { maxTime: 40 }, (r) => r.score / r.time);
  const swing = rate(timed(0.16));
  for (const name of ['quick taps', 'mashing', 'holds right through', 'late release']) assert.ok(rate(SLOPPY[name]) < swing * 0.8, name);
});
test('sliders: 100 changes nothing, and Low can be played at both ends of each', () => {
  const same = {};
  tune(same, LOW, {});
  assert.deepEqual(same, LOW);
  for (const { id, min, max } of SLIDERS) {
    for (const value of [min, max]) {
      const feel = {};
      tune(feel, LOW, { [id]: value });
      assert.ok(Object.values(feel).every((v) => typeof v !== 'number' || Number.isFinite(v)));
      assert.ok(total(feel, timed(0.2), { maxTime: 15 }, (r) => r.time) > 10, `${id} ${value}`);
    }
  }
});

const RUSH = { ...FEEL, ...VERSIONS.Rush };
const eye = (late) => ({ hold: (r) => r.vy < 0 && r.late > late, go: (r) => r.lowest >= 0 && r.angle > 0.12 }); // judges how close the land is
test('Rush: starts calm, and daring gets you far faster than playing safe', () => {
  const fastest = (thumb, from, to) => total(RUSH, thumb, { maxTime: to }, (r) => r.x) / to;
  const start = fastest(timed(0.26), 0, 4), safe = fastest(timed(0.26), 0, 30), daring = fastest(eye(0.7), 0, 30);
  assert.ok(safe > start * 1.2 && daring > safe * 1.4, `${start} ${safe} ${daring}`);
});
test('Rush: a good hold never hits the land, one that is too late costs pace before it ends the run', () => {
  let scrapes = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const run = play(RUSH, seed, eye(0.7), { maxTime: 25, watch: (r) => { r.tell ||= (event) => { if (event === 'scrape') scrapes++; }; } });
    assert.equal(run.dead, false);
  }
  assert.equal(scrapes, 0);
  const run = new Run(RUSH, 1);
  Object.assign(run, { opening: false, x: 4000, vx: 6000, vy: -3500, pace: 1 });
  run.y = run.land.ground(4000) + BALL + 30;
  run.press();
  until(run, (r) => r.scraped);
  assert.ok(run.scraped && !run.dead && run.pace < 0.6);
});
test('Rush: the same bounce at every pace, only longer, and a little lower than David\'s settings gave', () => {
  const feel = (version, thumb) => {
    const gaps = [], heights = [];
    for (let seed = 1; seed <= 5; seed++) {
      let last = 0;
      play(version, seed, thumb, { maxTime: 30, watch: (r) => {
        heights.push(r.height);
        r.tell ||= (event) => { if (event === 'bottom') { if (last) gaps.push(r.time - last); last = r.time; } };
      } });
    }
    const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];
    return [middle(gaps), middle(heights)];
  };
  const [beat, height] = feel(RUSH, timed(0.26));
  const [, before] = feel({ ...RUSH, cutAngle: 16.15, bend: 1.3, rest: 0.9 }, timed(0.26));
  assert.ok(height < before * 0.95 && height > before * 0.7, `${height} ${before}`);
  for (const thumb of [eye(0.4), eye(0.7)]) {
    const [b, h] = feel(RUSH, thumb);
    assert.ok(Math.abs(b / beat - 1) < 0.25 && Math.abs(h / height - 1) < 0.25, `${b} ${beat} ${h} ${height}`);
  }
});

// Coming down to the land at a good pace, a moment before the touch.
const gliding = (height) => {
  const run = new Run(RUSH, 3);
  Object.assign(run, { opening: false, x: 4000, vx: 6000, pace: 0.8 });
  run.y = run.land.ground(4000) + BALL + height;
  run.vy = 6000 * run.slope(4000) - 1500;
  return run;
};
const tap = (run, length = 0.08) => {
  run.press();
  for (let t = 0; t < length; t += 1 / 240) run.step();
  run.release();
};
test('Rush: a tap near the land lifts the ball a little and keeps pace and speed', () => {
  for (const height of [120, 200, 320]) {
    const run = gliding(height), { speed } = run;
    let top = 0;
    tap(run);
    until(run, (r) => { top = Math.max(top, r.height); return !r.lifting && r.falling; });
    assert.ok(!run.dead && top > 150 && top < 600, `${height}: ${top}`);
    assert.equal(run.pace, 0.8);
    assert.ok(run.speed > speed * 0.9);
  }
});
test('Rush: a tap on the way up or high in the air changes nothing much, and a longer hold is a swing', () => {
  const run = gliding(200);
  run.vy = 6000 * run.slope(run.x) + 1500;
  const { vx } = run;
  tap(run);
  assert.ok(!run.lifting && !run.hooked && run.vx === vx);
  const swing = gliding(200);
  swing.press();
  until(swing, (r) => r.lowest >= 0 && r.time - r.heldAt > RUSH.tapTime);
  swing.release();
  assert.ok(!swing.lifting && swing.moves === 1);
});
test('Rush: well-timed taps keep you gliding and keep your pace, but only swings build it', () => {
  const taps = (from) => {
    let glide = from === 0;
    return { hold: (r, off, free) => { if (r.pace > from) glide = true; return timed(0.12).hold(r, off, free); }, go: (r, held) => (glide ? held > 0.09 : r.lowest >= 0 && r.angle > 0.12) };
  };
  for (let seed = 1; seed <= 5; seed++) {
    const heights = [];
    const run = play(RUSH, seed, taps(0.6), { maxTime: 30, thumb: 0.015, watch: (r) => { if (r.taps > 2) heights.push(r.height); } });
    assert.ok(!run.dead && run.pace > 0.55, `${seed}: ${run.time} ${run.pace}`);
    assert.ok(Math.max(...heights) < 800);
  }
  const score = (thumb) => total(RUSH, thumb, { maxTime: 30 }, (r) => r.score);
  assert.ok(score(taps(0)) < score(timed(0.2)) * 0.5);
});

const BREAK = { ...FEEL, ...VERSIONS.Break };
// Swings low everywhere, and holds on in a bowl when wanted(run) says so.
const climber = (wanted, late = 0.4) => ({ hold: (r) => r.vy < 0 && !r.thrown && r.late > late, go: (r) => !(r.inBowl && wanted(r)) && r.lowest >= 0 && r.angle > 0.12 });
const told = (run, list) => { run.tell ||= (event) => list.push(event); };
test('Break: until the first bowl it is Rush', () => {
  for (let seed = 1; seed <= 3; seed++) {
    const [a, b] = [RUSH, BREAK].map((feel) => play(feel, seed, timed(0.2), { maxTime: 15, thumb: 0.02 }));
    assert.equal(a.x, b.x);
    assert.equal(a.score, b.score);
  }
});
test('Break: hot enough and holding on goes through, every time, to a faster floor', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const events = [];
    const run = play(BREAK, seed, climber((r) => r.ready), { maxTime: 60, watch: (r) => told(r, events) });
    assert.ok(!run.dead && run.floor >= 3, `floor ${run.floor}`);
    assert.equal(events.filter((e) => e === 'launch').length, run.floor - 1);
    assert.ok(run.topSpeed > new Run(BREAK, 1).topSpeed + 2 * BREAK.floorSpeed - 1);
  }
});
test('Break: letting go low never takes you up, and the next bowl comes', () => {
  const events = [], bowls = new Set();
  const run = play(BREAK, 2, climber(() => false), { maxTime: 60, watch: (r) => { told(r, events); if (r.inBowl) bowls.add(r.land.bowl.from); } });
  assert.ok(run.floor === 1 && bowls.size >= 3 && !events.includes('launch'));
});
test('Break: a ceiling that asks for more holds, cracks, costs pace and asks for less', () => {
  const run = play(BREAK, 3, climber((r) => r.ready), { maxTime: 90, watch: (r) => { if (r.floor === 2) r.dead = true; } });
  run.dead = false;
  assert.equal(run.asks, 2);
  Object.assign(run, { pace: 0.5, thrown: false });
  until(run, (r) => { r.pace = 0.5; if (!r.held && climber(() => true).hold(r)) r.press(); else if (r.held && climber(() => true).go(r)) r.release(); return r.dents || r.dead; }, 60 * 240);
  assert.ok(run.dents === 1 && run.floor === 2 && run.asks === 1);
  run.release();
  const { pace } = run;
  until(run, (r) => !r.thrown);
  assert.ok(run.pace < pace && !run.dead);
});
test('Break: the light is far off long before the bowl, and there is time to swing in it', () => {
  play(BREAK, 1, climber(() => false, 0.6), { maxTime: 60, watch: (r) => {
    const { bowl } = r.land;
    if (bowl.to) assert.ok((bowl.to - bowl.from) / (r.topSpeed * r.longest) > 1.5);
  } });
});

const GLIDE = { ...FEEL, ...VERSIONS.Glide };
// Swings until there is some pace, then glides on taps at this height, or at this beat.
const glider = (when, length = 0.1) => {
  let on = false;
  return {
    hold: (r, off, free) => { if (r.pace > 0.6) on = true; return on && r.gliding ? when(r, free) : timed(0.12).hold(r, off, free); },
    go: (r, held) => (on ? held > length : r.lowest >= 0 && r.angle > 0.12),
  };
};
const low = (r) => r.climb < 0 && r.height < BALL + 130;
// The hardest vertical pull after 6 seconds, as a multiple of gravity.
const pulls = (feel, thumb) => {
  const list = [];
  let before = 0;
  play(feel, 2, thumb, { maxTime: 25, watch: (r) => { if (r.time > 6) list.push(Math.abs(r.climb - before) * 240 / r.pull); before = r.climb; } });
  return Math.max(...list);
};
test('Glide: taps in time ride low over the land, softly and for as long as you like', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const heights = [], sinks = [];
    const run = play(GLIDE, seed, glider(low), { maxTime: 40, watch: (r) => { if (r.gliding && r.taps > 2) { heights.push(r.height - BALL); sinks.push(Math.abs(r.climb)); } } });
    assert.ok(!run.dead && run.pace > 0.5 && heights.length > 5000, `${seed}: ${run.time} ${run.pace}`);
    assert.ok(Math.max(...heights) < 480 && Math.max(...sinks) < 700, `${Math.max(...heights)} ${Math.max(...sinks)}`);
  }
  assert.ok(pulls(GLIDE, glider(low)) < pulls(RUSH, glider(low)));
});
test('Glide: timing matters: hurried or missing taps let the ball sink onto the land', () => {
  for (const thumb of [glider((r, free) => free > 0.06, 0.05), glider(() => false)]) {
    let scrapes = 0;
    const run = play(GLIDE, 2, thumb, { maxTime: 40, watch: (r) => { r.tell ||= (event) => { if (event === 'scrape') scrapes++; }; } });
    assert.ok(scrapes > 0 && run.pace < 0.6);
  }
});
test('Glide: no jerk at a good release and no yank down at an early hold', () => {
  const early = { hold: (r) => r.vy < 0, go: (r) => r.lowest >= 0 && r.angle > 0.12 };
  for (const thumb of [timed(0.24), early]) assert.ok(pulls(GLIDE, thumb) < 8 && pulls(GLIDE, thumb) < pulls(RUSH, thumb) * 0.7, `${pulls(GLIDE, thumb)} ${pulls(RUSH, thumb)}`);
});
test('Glide: a longer hold is a swing, only swings build speed, and sloppy thumbs never stall', () => {
  const run = play(GLIDE, 1, glider(low), { maxTime: 12 });
  if (!run.gliding) until(run, (r) => r.gliding);
  run.release();
  run.press();
  until(run, (r) => r.hooked);
  assert.ok(run.hooked && !run.gliding);
  const score = (thumb) => total(GLIDE, thumb, { maxTime: 30 }, (r) => r.score);
  assert.ok(score(glider(low)) < score(timed(0.12)) * 0.8);
  for (const name of Object.keys(SLOPPY)) play(GLIDE, 3, SLOPPY[name], { maxTime: 20, watch: (r) => { assert.ok(r.vx > 1000 && Number.isFinite(r.y), name); } });
});

const CURVE = { ...FEEL, ...VERSIONS.Curve };
// Holds this many seconds before the land, lets go at this angle above it.
const curver = (lead, up = 0.1) => ({ hold: (r, off) => r.climb < 0 && (r.height - BALL) / -r.climb < lead + off, go: (r) => r.angle - Math.atan(r.slope(r.x)) > up });
test('Curve: there is no rope, and a run opens by itself with a pull out of the first dive', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const run = play(CURVE, seed, { hold: () => false, go: () => true }, { maxTime: 6, watch: (r) => assert.ok(!r.hooked) });
    assert.ok(!run.opening && run.dead && run.time > 1.1, `${seed}: ${run.time}`); // and then it needs a thumb
  }
});
test('Curve: the later and lower the pull, the faster, and floating high is slow', () => {
  const score = (thumb) => total(CURVE, thumb, { maxTime: 30 }, (r) => r.score);
  const [safe, close, late] = [0.4, 0.2, 0.13].map((lead) => score(curver(lead)));
  assert.ok(late > close * 1.3 && close > safe * 1.3, `${safe} ${close} ${late}`);
  assert.ok(score({ hold: () => true, go: () => false }) < safe * 0.5);
  assert.ok(score(curver(0.3, 0.5)) < close);
});
test('Curve: holding bends the path without a jerk and cannot climb for ever', () => {
  for (const thumb of [curver(0.3), curver(0.13), { hold: () => true, go: () => false }]) {
    let before = null, most = 0, high = 0;
    play(CURVE, 3, thumb, { maxTime: 25, watch: (r) => {
      if (r.time > 3) {
        if (before !== null) most = Math.max(most, Math.abs(r.vy - before) * 240);
        high = Math.max(high, r.height);
      }
      before = r.vy;
    } });
    assert.ok(most < 9 * CURVE.gravity && high < 2600, `${most / CURVE.gravity} ${high}`);
  }
});
test('Curve: the air near the land lets a fast ball sink slowly, but not for ever', () => {
  const run = play(CURVE, 2, curver(0.25), { maxTime: 10 });
  run.release();
  run.y = run.land.ground(run.x) + BALL + 250;
  run.vy = run.vx * run.slope(run.x);
  let sink = 0, t = 0;
  run.tell = (event) => { if (event === 'scrape') t = run.time - 10; };
  until(run, (r) => { sink = Math.max(sink, -r.climb); return t; });
  assert.ok(sink < 900 && t > 0.35 && t < 2, `${sink} ${t}`);
});
test('Curve: a steep landing ends the run, a shallow one scrapes, and no odd thumb stalls the ball', () => {
  const run = play(CURVE, 2, curver(0.25), { maxTime: 8 });
  run.release();
  run.y = run.land.ground(run.x) + BALL + 400;
  run.vy = -5000;
  until(run, (r) => r.dead);
  assert.ok(run.dead);
  for (const name of Object.keys(SLOPPY)) play(CURVE, 3, SLOPPY[name], { maxTime: 20, watch: (r) => { assert.ok(r.dead || (r.vx > 1000 && Number.isFinite(r.y)), name); } });
});

const HEAVY = { ...FEEL, ...VERSIONS.Weight }, FIXED = { ...FEEL, ...VERSIONS.Fixed };
// Taps at every touch, and holds in between while hold(run, seconds since the skip) says so.
const heavy = (seed, hold, { maxTime = 40, watch, feel = HEAVY } = {}) => {
  const run = new Run(feel, seed);
  let since = 0, tap = 0, throwing = false, spent = false; // one hold for each flight, as a thumb would
  run.tell = (event) => { if (event === 'skip') { since = 0; spent = false; } };
  while (!run.dead && run.time < maxTime) {
    since += STEP;
    tap = Math.max(0, tap - STEP);
    const now = run.landing(0.02) && !run.riding;
    if (!run.opening) {
      if (now && !tap) { run.release(); run.press(); tap = 0.07; }
      const wish = !spent && Boolean(hold(run, since));
      if (throwing && !wish) spent = true;
      throwing = wish && !tap && !run.riding;
      const want = tap > 0 || wish;
      if (want !== run.held) { if (want) run.press(); else run.release(); }
    }
    run.step();
    watch?.(run);
  }
  return run;
};
const falling = (r) => r.vy < r.vx * r.slope(r.x) - 100 && r.height > 220;
// Lets go in time to tap.
const throwLate = (r, since) => !r.riding && since > 0.4 && since < 0.52;
const ride = (r, since) => (r.riding ? r.slope(r.x) < -0.03 : since > 0.25 && r.slope(r.x + r.vx * 0.3) < -0.1);
test('Weight: every run opens with a skip out of a steep dive', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const run = new Run(HEAVY, seed);
    run.press();
    run.release();
    until(run, (r) => r.skips === 1);
    assert.ok(run.time < 0.8 && !run.opening && run.vy > run.vx * run.slope(run.x) && !run.dead, `${seed}: ${run.time}`);
  }
});
test('Weight: throws lead further than plain skips, riding is worth it downhill, and holding for ever is not', () => {
  const pace = (hold) => { let sum = 0; for (let s = 1; s <= 5; s++) heavy(s, hold, { watch: (r) => { sum += r.x > r.far - 1 ? r.pace : 0; } }); return sum; };
  const far = (hold) => { let sum = 0; for (let s = 1; s <= 5; s++) sum += heavy(s, hold).x; return sum; };
  assert.ok(pace(throwLate) > pace(() => false) * 1.1);
  assert.ok(far(ride) > far(() => false) * 1.05);
  let held = 0;
  for (let s = 1; s <= 5; s++) {
    const run = new Run(HEAVY, s);
    run.press();
    while (!run.dead && run.time < 40) run.step();
    held += run.x;
  }
  assert.ok(held < far(() => false) * 0.7);
});
test('Weight: a throw comes down sooner and harder, and only when you ask', () => {
  let sooner = 0, harder = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const run = heavy(seed, () => false, { maxTime: 5 });
    run.release();
    until(run, (r) => r.skid > 0 || (falling(r) && !r.held && !r.landing(0.15)));
    if (run.skid > 0) continue;
    const go = (held) => {
      const r = Object.assign(Object.create(Run.prototype), run, { swing: { ...run.swing }, tell: null, combo: null });
      if (held) r.press();
      const from = r.time;
      until(r, () => r.riding || r.skid > 0);
      return [r.time - from, r.hit];
    };
    const [t, hit] = go(true), [t0, hit0] = go(false);
    sooner += t < t0 ? 1 : 0;
    harder += hit > hit0 ? 1 : 0;
    assert.ok(t <= t0);
  }
  assert.ok(sooner > 6 && harder > 6, `${sooner} ${harder}`);
});
test('Weight: nothing pulls the ball in the air unless you hold', () => {
  let most = 0, before = null;
  heavy(3, () => false, { watch: (r) => {
    const free = !r.held && r.load < 0.01 && r.skid <= 0 && r.burst < 1 && r.height > BALL + 5;
    if (free && before !== null) most = Math.max(most, Math.abs(r.vy - before) * 240 / r.pull);
    before = free ? r.vy : null;
  } });
  assert.ok(most > 1 && most < 2.5, `${most}`);
});
test('Weight and Fixed: the timing never tightens, one miss is never the end, two in a row are', () => {
  for (const feel of [HEAVY, FIXED]) {
    const run = new Run(feel, 2), { early, late } = run.window;
    run.skips = 12;
    assert.deepEqual(run.window, { early, late });
    const paced = heavy(2, () => false, { feel: HEAVY, maxTime: 20 });
    const was = paced.pace;
    paced.release();
    until(paced, (r) => r.pace < was * 0.7 || r.dead);
    assert.ok(!paced.dead && paced.pace > was * 0.45);
    until(paced, (r) => r.dead);
    assert.ok(paced.time < 40);
  }
});
test('Weight: tapping wildly does not pay, and no odd thumb breaks the ball', () => {
  const tapped = total(HEAVY, SLOPPY.mashing, { maxTime: 30 }, (r) => r.score);
  // Not lower: a stricter rule against tapping also cut the kick of honest throws.
  assert.ok(tapped < 0.7 * [1, 2, 3, 4, 5, 6].reduce((sum, seed) => sum + heavy(seed, () => false, { maxTime: 30 }).score, 0) / 6);
  for (const name of Object.keys(SLOPPY)) play(HEAVY, 3, SLOPPY[name], { maxTime: 20, watch: (r) => { assert.ok(r.dead || (r.vx > 1400 && r.height < 6000 && r.height > BALL - 1), `${name} ${r.vx} ${r.height}`); } });
});
test('Weight: after a miss there is time for a tap, and a hasty press does not take it away', () => {
  for (let seed = 1; seed <= 20; seed++) for (const hold of [0, 0.08, 9]) {
    const run = heavy(seed, () => false, { maxTime: 6 });
    run.release();
    let missed = 0;
    run.tell = (event) => { if (event === 'tumble') missed = run.time; };
    until(run, () => missed);
    const from = run.time;
    until(run, (r) => {
      const past = r.time - from;
      if (past > 0.12 && past < 0.12 + hold && !r.held) r.press();
      if (past >= 0.12 + hold && r.held) r.release();
      return past > 0.05 && (r.riding || r.skid > 0 || r.dead);
    });
    assert.ok(!run.dead && run.time - from > 0.6, `seed ${seed}, held ${hold}: ${run.time - from}`);
  }
});
test('Weight, Fixed and Swing: a tap after a throw skips, a little early or late, and never grabs the rope', () => {
  for (const feel of [HEAVY, FIXED, SWING]) for (const off of [-0.18, -0.1, 0, 0.09]) {
    let skips = 0, throws = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const run = new Run(feel, seed);
      let tap = 0, done = 0, result = '', thrown = 0, lands = 0, tapped = false;
      run.tell = (event) => { if (event === 'skip') done++; if (lands && !result && ['skip', 'hop', 'tumble', 'scrape', 'slam', 'good', 'cut', 'crash'].includes(event)) result = event; };
      run.press();
      run.release();
      while (!run.dead && run.time < 20 && !result) {
        tap -= STEP;
        if (tap <= 0 && run.held && !thrown) run.release();
        if (!thrown && done > 2 && !run.held && !run.hooked && run.skid <= 0 && run.vy < 0 && run.height > 350) {
          thrown = run.time;
          run.press();
        } else if (!thrown && !run.opening && !run.held && run.landing(0.02)) {
          run.press();
          tap = 0.07;
        } else if (thrown && !lands && run.time - thrown > 0.2) {
          if (run.riding || run.lowest >= 0) break; // too low for a throw of this length
          run.release();
          throws++;
          const free = Object.assign(Object.create(Run.prototype), run, { tell: null, combo: null, armed: false, swing: { ...run.swing }, touch() { this.dead = true; } });
          until(free, (r) => r.dead);
          lands = free.time;
        } else if (lands && !tapped && run.time >= lands + off) {
          run.press();
          tapped = true;
          tap = 0.07;
        } else if (tapped && tap <= 0 && run.held) run.release();
        run.step();
      }
      if (result === 'skip') skips++;
    }
    assert.ok(throws > 8 && skips >= throws * 0.9, `${feel === HEAVY ? 'Weight' : feel === FIXED ? 'Fixed' : 'Swing'} ${off}: ${skips} of ${throws}`);
  }
});
test('Weight: one motion is enough: hold to drop, let go as it lands, and it skips', () => {
  for (const off of [-0.05, 0, 0.08]) {
    let skips = 0, throws = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const run = heavy(seed, () => false, { maxTime: 6 });
      run.release();
      until(run, (r) => r.skid > 0 || r.riding || (r.vy < 0 && r.height > 300));
      if (run.skid > 0 || run.riding) continue;
      run.press();
      const copy = Object.assign(Object.create(Run.prototype), run, { tell: null, combo: null, swing: { ...run.swing } });
      until(copy, (r) => r.riding || r.skid > 0);
      const lands = copy.time, { skips: before } = run;
      if (lands - run.time < 0.2) continue;
      throws++;
      until(run, (r) => r.time >= lands + off);
      run.release();
      until(run, (r) => r.skips > before || r.time > lands + 0.3);
      if (run.skips > before) skips++;
    }
    assert.ok(throws > 5 && skips >= throws * 0.9, `${off}: ${skips} of ${throws}`);
  }
});
test('Weight and Fixed: drumming on the screen loses to well timed taps', () => {
  const drum = (feel, beat) => {
    let sum = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const run = new Run(feel, seed);
      while (!run.dead && run.time < 30) {
        const on = run.time % beat < beat / 2;
        if (on && !run.held) run.press();
        else if (!on && run.held) run.release();
        run.step();
      }
      sum += run.score;
    }
    return sum / 4;
  };
  const taps = [1, 2, 3, 4].reduce((sum, seed) => sum + heavy(seed, () => false, { maxTime: 30 }).score, 0) / 4;
  for (const beat of [0.12, 0.2, 0.24, 0.3]) for (const feel of [HEAVY, FIXED]) assert.ok(drum(feel, beat) < taps * 0.5, `${beat}`);
});
test('Fixed: a skip out of a throw beats a plain one at the touch, more the harder it hits, and leaves flatter', () => {
  // The same landing, once let go of on the way down and once not.
  const out = (seed, slung, into) => {
    const run = new Run(FIXED, seed);
    run.press();
    run.release();
    until(run, (r) => r.skips > 0 && !r.hooked && r.vy < 0 && r.height > 200);
    Object.assign(run, { slung, into, skid: 0, held: true }); // still down, so only the touch counts
    const was = run.speed, told = [];
    run.tell = (event, strength) => told.push([event, strength]);
    run.skip();
    const rise = run.vy - run.slope(run.x) * run.vx;
    return { gain: run.speed - was, rise, blow: told.find(([event]) => event === 'blow')?.[1] || 0 };
  };
  for (let seed = 1; seed <= 10; seed++) {
    const plain = out(seed, false, 40), soft = out(seed, true, 15), hard = out(seed, true, 60);
    assert.ok(plain.blow === 0 && soft.blow > 0 && hard.blow > soft.blow);
    assert.ok(soft.gain > plain.gain * 1.2 && hard.gain > soft.gain * 1.2, `${plain.gain} ${soft.gain} ${hard.gain}`);
    assert.ok(hard.rise < plain.rise * 1.05, `${plain.rise} ${hard.rise}`);
  }
});
test('Fixed: throwing into every skip is clearly faster than only tapping, and not higher', () => {
  const chain = (seed, throws) => {
    const run = new Run(FIXED, seed);
    let tap = 0, thrown = 0, used = false, high = 0;
    run.tell = (event) => { if (event === 'skip') used = false; };
    run.press();
    run.release();
    while (!run.dead && run.time < 40) {
      tap -= STEP;
      if (thrown) {
        if (run.time - thrown > 0.15 || run.lowest >= 0) { run.release(); thrown = 0; }
      } else if (run.held && tap <= 0) run.release();
      else if (!run.opening && !run.held && !run.hooked) {
        if (run.skid > 0 || run.landing(0.02)) { run.press(); tap = 0.08; }
        else if (throws && !used && run.vy < 0 && run.height > 300) { run.press(); thrown = run.time; used = true; }
      }
      run.step();
      high += run.height * STEP;
    }
    return [run.x / run.time, high / run.time];
  };
  let plain = [0, 0], thrown = [0, 0];
  for (let seed = 1; seed <= 6; seed++) {
    const a = chain(seed, false), b = chain(seed, true);
    plain = plain.map((v, i) => v + a[i]);
    thrown = thrown.map((v, i) => v + b[i]);
  }
  assert.ok(thrown[0] > plain[0] * 1.15 && thrown[1] < plain[1] * 1.15, `${thrown} ${plain}`);
});


test('Fixed: off the rope only one gravity acts, whatever was pressed before', () => {
  for (const [name, thumb] of [...Object.entries(SLOPPY), ['skipping', skipping]]) for (let seed = 1; seed <= 4; seed++) {
    let was = null;
    play(FIXED, seed, thumb, { maxTime: 30, watch: (r) => {
      const free = !r.dead && !r.hooked && !(r.skid > 0) && r.height > BALL + 1 && !(r.boost > 0);
      if (free && was && was.moves === r.moves && r.speed < was.top && was.speed < was.top) {
        const pull = (was.vy - r.vy) / STEP / r.pull;
        assert.ok(Math.abs(pull - 1) < 0.05, `${name}, seed ${seed}: ${pull} gravities`);
      }
      was = free ? { vy: r.vy, moves: r.moves, speed: r.speed, top: r.topSpeed } : null;
    } });
  }
});
test('Fixed: a hold always comes down until the rope can swing low, and the rope never pushes', () => {
  for (const [height, vy] of [[1500, 0], [600, 1200], [300, 900], [900, -1500]]) {
    const run = new Run(FIXED, 3);
    run.press();
    run.release();
    until(run, (r) => !r.opening && !r.hooked);
    Object.assign(run, { y: run.land.ground(run.x) + height, vy });
    run.press();
    let was = run.angle;
    until(run, (r) => {
      if (r.hooked && !r.diving) { assert.ok(r.angle >= was - 1e-6); was = r.angle; } else was = -9;
      return r.lowest >= 0;
    });
    assert.ok(!run.dead && run.lowest < FIXED.close, `${height}: ${run.lowest}`);
  }
});
test('Fixed: a swing on a rope longer than half the view builds pace', () => {
  const run = play(FIXED, 2, timed(0.24), { maxTime: 40 });
  assert.ok(!run.dead && run.pace > 0.6, `${run.pace}`);
  assert.ok(FIXED.ropeMax > FIXED.viewWide / 2);
});

const ALL_OFF = Object.fromEntries(SWITCHES.map(({ id }) => [id, false]));
test('Mix: with every switch off it is Old Fire, number for number and step for step', () => {
  assert.deepEqual(numbers('Mix', ALL_OFF), FEEL);
  assert.deepEqual(numbers('Mix', ALL_OFF), numbers('Fire'));
  for (const thumb of [skipping, ...Object.values(SLOPPY)]) for (let seed = 1; seed <= 3; seed++) {
    const path = (feel) => { const out = []; play(feel, seed, thumb, { thumb: 0.03, maxTime: 20, watch: (r) => out.push(r.x, r.y, r.score) }); return out; };
    assert.deepEqual(path(numbers('Mix', ALL_OFF)), path(numbers('Fire')));
  }
});
test('Mix: the camera and the effects never change how the ball moves', () => {
  for (const thumb of [skipping, ...Object.values(SLOPPY)]) for (let seed = 1; seed <= 3; seed++) {
    const path = (on) => { const out = []; play(numbers('Mix', { ...ALL_OFF, ...on }), seed, thumb, { thumb: 0.03, maxTime: 20, watch: (r) => out.push(r.x, r.y, r.score) }); return out; };
    assert.deepEqual(path({ steady: true, signs: true }), path({}));
  }
});
test('Mix: a throw into a skip is told apart from a plain skip', () => {
  const events = (throws) => {
    const run = new Run(numbers('Mix'), 1), told = [];
    run.press();
    run.release();
    until(run, (r) => !r.opening && !r.hooked && r.time > 2);
    Object.assign(run, { y: run.land.ground(run.x) + 1400, vx: 5000, vy: 0, bending: 0, apart: [9, 9], heldAt: -9 });
    run.tell = (event) => told.push(event);
    if (throws) {
      run.press();
      const { time } = run;
      until(run, (r) => r.time - time > 0.15);
      run.release();
    }
    until(run, (r) => r.landing(0.05));
    run.press();
    until(run, (r) => r.skips > 0);
    return told;
  };
  const plain = events(false), thrown = events(true);
  assert.ok(plain.includes('skip') && !plain.includes('blow'), `${plain}`);
  assert.equal(thrown[thrown.indexOf('skip') + 1], 'blow');
});
test('Mix: no switch, alone or with all the others, stalls the ball or bends its path at once', () => {
  for (const on of [{}, ...SWITCHES.map(({ id, on: start }) => ({ [id]: !start })), Object.fromEntries(SWITCHES.map(({ id }) => [id, true]))]) {
    for (const thumb of [skipping, ...Object.values(SLOPPY)]) for (let seed = 1; seed <= 2; seed++) {
      let last = null, moves = 0;
      play(numbers('Mix', on), seed, thumb, { maxTime: 20, watch: (r) => {
        if (r.dead) return;
        const angle = (Math.atan2(r.vy, r.vx) * 180) / Math.PI;
        assert.ok(r.vx > 1000, `${JSON.stringify(on)}: slowed to ${r.vx}`);
        if (last !== null && r.moves === moves && r.height > BALL + 1 && r.time > r.sure) assert.ok(Math.abs(angle - last) < 4, `${JSON.stringify(on)}: bent ${angle - last}`);
        last = angle;
        moves = r.moves;
      } });
    }
  }
});

// Swing

const moves = (name, feel = SWING, thumb = 0.02, seeds = 10) => {
  const all = { x: 0, time: 0, score: 0, pace: 0, steps: 0, blue: 0 };
  for (let seed = 1; seed <= seeds; seed++) {
    const run = play(feel, seed, MOVES[name](), { thumb, maxTime: 50, watch: (r) => { all.pace += r.pace; all.steps++; if (r.stage === 3) all.blue++; } });
    all.x += run.x;
    all.time += run.time;
    all.score += run.score;
  }
  return { speed: all.x / all.time, points: all.score / all.time, pace: all.pace / all.steps, blue: all.blue / all.steps };
};

test('Swing: no move wins alone, mixing them does, also with a sloppy thumb', () => {
  for (const thumb of [0.02, 0.05]) {
    const skips = moves('skips', SWING, thumb), swings = moves('swings', SWING, thumb), mixed = moves('mixed', SWING, thumb);
    for (const one of [skips, swings]) {
      assert.ok(mixed.speed > one.speed * (thumb > 0.03 ? 1.05 : 1.1), `${thumb}: ${mixed.speed | 0} against ${one.speed | 0}`);
      assert.ok(mixed.points > one.points * 1.2);
      assert.equal(one.blue, 0, 'the hottest fire takes more than one move');
    }
    assert.ok(mixed.blue > 0.03, `${mixed.blue}`);
  }
});

test('Swing: low is fast and high is slow, and only the way forward changes', () => {
  const run = new Run(SWING, 3), { x } = run, level = run.land.levelAt(x);
  let last = Infinity;
  for (const up of [0, 300, 700, 1500, 3000]) {
    const now = run.strideAt(x, level + up);
    assert.ok(now < last);
    last = now;
  }
  assert.ok(run.strideAt(x, level) > 1.5 * run.strideAt(x, level + 2000));
  // The same throw into the sky lasts as long and goes as high with it as without.
  const flight = (swoop) => {
    const r = new Run({ ...SWING, swoop }, 3);
    Object.assign(r, { opening: false, x: 4000, y: r.land.levelAt(4000) + 900, vx: 5000, vy: 1500 });
    const from = r.y;
    let top = 0;
    while (r.y > from - 100) { r.step(); top = Math.max(top, r.y - from); }
    return [r.time, top];
  };
  const [time, top] = flight(SWING.swoop), [plainTime, plainTop] = flight(null);
  assert.ok(Math.abs(time - plainTime) < 0.03 && Math.abs(top - plainTop) < 12);
});

test('Swing: a skip pops up, a swing and a throw leave low', () => {
  const tops = { skip: [], good: [], blow: [] };
  for (let seed = 1; seed <= 10; seed++) {
    let by = '', top = 0;
    play(SWING, seed, MOVES.mixed(), { thumb: 0.02, maxTime: 40, watch: (r) => {
      r.tell ??= (event) => { if (event === 'skip' || event === 'blow' || (event === 'good' && !r.skipped)) [by, top] = [event, 0]; };
      if (!by) return;
      top = Math.max(top, r.height);
      if (r.vy < 0 && !r.hooked) { tops[by].push(top); by = ''; }
    } });
  }
  const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];
  assert.ok(tops.blow.length > 40 && tops.good.length > 40 && tops.skip.length > 20);
  assert.ok(middle(tops.skip) > 1.3 * middle(tops.good) && middle(tops.skip) > 1.3 * middle(tops.blow), Object.values(tops).map(middle).join());
});

test('Swing: a throw pays by the height it uses up, and from low down not at all', () => {
  const kick = (peak) => {
    const run = new Run(SWING, 2);
    Object.assign(run, { opening: false, x: 4000, y: run.land.ground(4000) + BALL + 1, vx: 5000, vy: -2500, slung: true, armed: false });
    run.peak = run.y - run.land.levelAt(4000) + peak;
    const { speed } = run;
    run.held = true;
    run.touch();
    if (run.skid > 0) run.skip();
    return run.speed - speed;
  };
  assert.ok(kick(400) === kick(0));
  assert.ok(kick(1300) > kick(400) + 300 && kick(1800) > kick(1300) + 300);
});

test('Swing: nothing holds the ball to the land', () => {
  let longest = 0, touches = 0;
  for (const thumb of [MOVES.skips(), MOVES.mixed(), { hold: () => false, go: () => true }]) for (let seed = 1; seed <= 8; seed++) {
    let since = 0;
    play(SWING, seed, thumb, { thumb: 0.05, maxTime: 40, watch: (r) => {
      if (r.height > BALL + 2) since = 0; else { since += STEP; touches++; }
      longest = Math.max(longest, since);
    } });
  }
  assert.ok(touches > 0 && longest < 0.1, `${longest}`);
});

test('Swing: odd thumbs never stall the ball, and drumming on the screen does not pay', () => {
  const good = moves('mixed');
  for (const [name, thumb] of Object.entries(SLOPPY)) for (let seed = 1; seed <= 6; seed++) {
    let slow = 0, most = 0;
    const run = play(SWING, seed, thumb, { thumb: 0.03, maxTime: 30, watch: (r) => { slow = r.dash < 900 ? slow + STEP : 0; most = Math.max(most, slow); } });
    assert.ok(most < 0.5 && Number.isFinite(run.x + run.y), `${name} ${seed}: ${most}`);
  }
  assert.ok(total(SWING, SLOPPY.mashing, { maxTime: 40 }, (r) => r.x / r.time) < good.speed * 0.8);
});

// David likes this version. If one of these fails, the change belongs in a new
// version next to it, not in Swing, and never in the numbers below.
test('Swing: the versions David likes keep their numbers', () => {
  for (const [name, saved] of [['Swing', SAVED], ['Swing', SAVED_TOO], ['Swing', SAVED_LAND], ['Reel', SAVED_REEL], ['Main', SAVED_MAIN], ['Lands', SAVED_LANDS], ['Charged', SAVED_CHARGED], ['Endless', SAVED_ENDLESS], ['Close', SAVED_CLOSE], ['Loose', SAVED_LOOSE]]) {
    const now = numbers(name);
    for (const key in saved) assert.deepEqual(now[key], saved[key], `${name}: ${key}`);
  }
});

// Only the land is new since the first two: with the old hills they play as they did.
for (const [name, over, seconds, print, version = 'Swing'] of [
  ['0.35.0, without what the combo pays', { comboPays: false, places: null }, 415, 'cd965efd76773609'],
  ['0.40.0, combo and all', { places: null }, 415, '7eb80fa9c4b0eea7'],
  ['0.41.0, with land for each move', {}, 442, 'faf6a13a9606b5ca'],
  ['0.45.0, Reel', {}, 442, '777c0cfdd1679c09', 'Reel'], // some throws held on until they swing
  ['0.46.0, Main', {}, 442, '0314de77ef424765', 'Main'],
  ['0.46.0, Lands', {}, 442, '164102698ad31b87', 'Lands'], // goes through the ground now and then
  ['0.49.2, Charged', {}, 415, 'cb41bc8017d2aa28', 'Charged'],
  ['0.52.0, Endless', {}, 415, '1f619a84f42ab9c5', 'Endless'],
  ['0.58.0, Close', {}, 442, 'dd4ec4a80600cc9d', 'Close'],
  ['0.62.0, Loose', {}, 413, 'c81e06df153659c8', 'Loose'],
  ['0.71.0, with events', {}, 384, '158831b802a6dd18', 'Events'],
  ['0.52.0, Steps', {}, 442, 'fb39bb0bf0ca15a0', 'Steps'],
  ['0.52.0, Basins', {}, 442, '252141510bd13fa7', 'Basins'],
  ['0.52.0, Deep', {}, 410, '29307a5020f3e996', 'Deep'],
]) test(`${version}: it moves exactly as the version David likes: ${name}`, () => {
  // A thumb of its own, so that changes to the simulated players do not matter:
  // swings when low, throws from high up, taps at the touch, now and then too late or not at all.
  const path = (seed) => {
    const run = new Run({ ...numbers(version), ...over }, seed);
    let s = seed, throws = 0, from = 0, up = Infinity, throwing = false, marks = [], next = 1;
    const chance = () => (s = (s * 16807) % 2147483647) / 2147483647;
    run.press();
    run.release();
    let miss = 0;
    while (!run.dead && run.time < 40) {
      if (run.opening) { /* holds itself */ } else if (run.held) {
        const held = run.time - from;
        if (throwing && run.hooked && run.lowest < 0 ? held > 0.14 && !(run.feel.sling && throws % 3 === 0) : run.skipped ? held > 0.07 : (run.lowest >= 0 && run.angle > 0.12) || held > up) run.release();
      } else {
        const touch = run.skid > 0 || run.landing(0.03);
        const high = !throwing && run.vy < 0 && run.height > 1000, low = !throwing && run.vy < 0 && run.height < 330 && run.moves % 3 === 0;
        if ((touch || high || low) && run.time > miss) {
          if (touch && chance() < 0.06) miss = run.time + 0.3;
          else {
            throwing = high && !touch;
            if (throwing) throws++;
            run.press();
            from = run.time;
            up = 0.5 + chance();
          }
        }
      }
      run.step();
      if (run.time >= next) { marks.push([run.x, run.y, run.speed, run.pace * 1000, run.score].map(Math.round).join(' ')); next++; }
    }
    return marks;
  };
  const digest = createHash('sha256');
  let total = 0;
  for (let seed = 1; seed <= 12; seed++) { const marks = path(seed); total += marks.length; digest.update(marks.join('\n')); }
  assert.deepEqual([total, digest.digest('hex').slice(0, 16)], [seconds, print]);
});

// The combo

const combos = (name, thumb) => { // average level, and the highest
  let sum = 0, steps = 0, best = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const combo = new Combo();
    play({ ...SWING, comboPays: false }, seed, MOVES[name](), { thumb, maxTime: 45, watch: (r) => { r.tell ??= (e, v) => combo.hear(e, v, r); sum += combo.level; steps++; } });
    best = Math.max(best, combo.best);
  }
  return [sum / steps, best];
};
const fake = (over) => ({ time: 0, kick: 1, skipped: false, ...over });

// Plays the same thumb by the clock, so that both runs get the same presses for as long as they are the same.
const side = (over, seed, upTo) => {
  const run = new Run({ ...SWING, ...over }, seed), thumb = MOVES.mixed(), out = [];
  let since = 0;
  run.press();
  run.release();
  while (!run.dead && run.time < upTo) {
    since += STEP;
    if (!run.opening && (run.held ? thumb.go(run, since) : !run.hooked && thumb.hold(run, 0))) { if (run.held) run.release(); else run.press(); since = 0; }
    run.step();
    out.push([run.combo.best, run.x, run.y, run.pace, run.score]);
  }
  return out;
};

test('combo: until it reaches its first level a run is exactly the same, and then it is faster', () => {
  let paid = 0, plain = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const a = side({}, seed, 45), b = side({ comboPays: false }, seed, 45);
    const first = a.findIndex(([best]) => best > 0);
    assert.ok(first > 240, 'some of the run is without a combo');
    assert.deepEqual(a.slice(0, first), b.slice(0, first));
    paid += a.at(-1)[1];
    plain += b.at(-1)[1];
  }
  assert.ok(paid > plain * 1.05, `${paid} ${plain}`);
});

test('combo: each link pays at the hit, more with every level, and a plain tap hardly anything', () => {
  const gain = (level, kick, before) => {
    const run = new Run(SWING, 1);
    Object.assign(run.combo, { level, sum: [0, 3, 7, 12, 19, 28][level], move: before, before: '', touched: -9 });
    Object.assign(run, { vx: 6000, vy: 0, pace: 1, stage: 2, kick, time: 5 });
    run.say('skip', 0.5);
    return run.speed - 6000;
  };
  assert.equal(gain(0, 1.8, 'swing'), 0);
  for (let level = 2; level <= 5; level++) assert.ok(gain(level, 1.8, 'swing') > gain(level - 1, 1.8, 'swing'));
  assert.ok(gain(5, 1.8, 'swing') > 700);
  assert.ok(gain(5, 1, 'skip') < 80);
});

test('combo: the fourth stage needs a long combo, and one miss takes it away', () => {
  let reached = 0;
  for (let seed = 1; seed <= 5; seed++) {
    for (const pays of [true, false]) {
      let most = 0;
      const run = play({ ...SWING, comboPays: pays }, seed, MOVES.mixed(), { thumb: 0.02, maxTime: 55, watch: (r) => {
        if (r.stage === 4 && most < 4) assert.ok(r.combo.level >= 4);
        most = Math.max(most, r.stage);
      } });
      if (!pays) assert.ok(most <= 3); else if (most === 4) reached++;
      if (run.stage === 4 && !run.dead) {
        const before = run.pace;
        run.tumble();
        run.step();
        assert.ok(run.stage < 4 && run.pace < before * 0.6 && run.combo.level === 0);
      }
    }
  }
  assert.ok(reached >= 3, `${reached}`);
  for (const name of ['skips', 'swings']) for (let seed = 1; seed <= 4; seed++) play(SWING, seed, MOVES[name](), { thumb: 0.02, maxTime: 55, watch: (r) => assert.ok(r.stage < 4, name) });
});

test('combo: mixing moves builds it, the same move barely, tapping hardly at all, also with a sloppy thumb', () => {
  for (const thumb of [0.02, 0.05]) {
    const [mixed, top] = combos('mixed', thumb), [swings] = combos('swings', thumb), [skips, most] = combos('skips', thumb);
    assert.ok(mixed > Math.max(swings, skips) * (thumb > 0.03 ? 1.2 : 2) /* a sloppy swing now and then becomes a skip, which is mixing */ && skips < 1, `${mixed} ${swings} ${skips}`);
    assert.ok(top === 5 && most <= 2, `${top} ${most}`);
  }
});

test('combo: three moves build it faster than two, and hurried swings hardly at all', () => {
  const after = (moves) => { const combo = new Combo(); for (let i = 0; i < 24; i++) { const move = moves[i % moves.length]; combo.hear(move === 'swing' ? 'good' : 'skip', 0.4, fake({ time: i * 2, kick: move === 'throw' ? 1.5 : 1 })); } return combo.sum; };
  assert.ok(after(['swing', 'skip', 'throw']) > 1.6 * after(['skip', 'throw']));
  assert.ok(after(['skip', 'throw']) > 3 * after(['swing']));
});

test('combo: quick skips in a row count as a chain, and hit harder each time', () => {
  const run = (gap) => { const combo = new Combo(), hits = []; for (let i = 1; i <= 5; i++) hits.push(combo.hear('skip', 0.5, fake({ time: i * gap })).hit); return [combo, hits]; };
  const [quick, hits] = run(0.7), [slow, taps] = run(1.8);
  assert.ok(quick.level >= 2 && slow.level === 0);
  assert.ok(hits[2] > hits[1] && hits[2] >= 0.95 && hits[1] > 3 * taps[1]);
});

test('combo: every hit sends a shock, repeated or not, bigger for a harder hit and in a longer combo', () => {
  const combo = new Combo(), shocks = [];
  for (let i = 1; i <= 12; i++) { // plain taps, far apart
    assert.ok(combo.hear('skip', 0.5, fake({ time: i * 5, pace: 0.7 })).hit > 0);
    shocks.push(combo.shock);
  }
  assert.ok(shocks.every((s, i) => s > 0.2 && (!i || s >= shocks[i - 1])), shocks.join(' '));
  const one = (event, strength, kick, start = 0) => { const c = new Combo(); if (start) Object.assign(c, { level: start, sum: 19 }); c.hear(event, strength, fake({ kick, pace: 0.7 })); return c.shock; };
  assert.ok(one('skip', 0.5, 1) < one('skip', 0.5, 1.5) && one('skip', 0.5, 1.5) < one('skip', 0.5, 2));
  assert.ok(one('good', 0.3, 1) < one('good', 0.9, 1));
  assert.ok(one('skip', 0.5, 1, 4) > 2.5 * one('skip', 0.5, 1));
});

test('combo: a bigger throw hits harder, only a miss breaks it, and time does not', () => {
  const link = (kick) => { const combo = new Combo(); combo.hear('good', 0.4, fake()); return combo.hear('skip', 0.5, fake({ time: 5, kick })).hit; };
  assert.ok(link(2) > link(1.3) && link(1.3) > link(1));
  const combo = new Combo();
  let sum = 0;
  for (let i = 0; i < 20; i++) {
    combo.hear(i % 3 ? 'skip' : 'good', 0.4, fake({ time: i * 90, kick: i % 3 === 2 ? 1.5 : 1 })); // swing, skip, throw
    assert.ok(combo.sum > sum && combo.fill >= 0 && combo.fill <= 1);
    sum = combo.sum;
  }
  const { level } = combo;
  assert.ok(level >= 4);
  for (const event of ['slip', 'cut', 'hook', 'cool', 'bottom']) assert.equal(combo.hear(event, 1, fake({ time: 9999 })), null);
  assert.equal(combo.level, level);
  assert.ok(combo.hear('tumble', 1, fake()).lost > 0.6);
  assert.deepEqual([combo.level, combo.fill, combo.links], [0, 0, 0]);
  assert.equal(combo.hear('scrape', 1, fake()), null, 'nothing left to break');
});

// Places: land made for one move

const PLAYED = (() => { // lands as they are built while playing, at every kind of speed
  const all = [];
  for (let seed = 1; seed <= 8; seed++) all.push(play(SWING, seed, MOVES[seed % 2 ? 'mixed' : 'skips'](), { thumb: 0.02, maxTime: 50 }));
  return all;
})();

test('places: shelves, drops and slides keep coming, in changing order, with hills in between', () => {
  const orders = new Set();
  for (const { land, x } of PLAYED) {
    const seen = land.places.filter((p) => p.to < x);
    assert.ok(seen.length >= 5, `${seen.length}`);
    for (const kind of ['shelf', 'drop', 'slide']) assert.ok(seen.some((p) => p.kind === kind), kind);
    orders.add(seen.slice(0, 6).map((p) => p.kind).join(' '));
    for (let i = 1; i < seen.length; i++) {
      assert.notEqual(seen[i].kind, seen[i - 1].kind);
      if (!(seen[i - 1].kind === 'shelf' && seen[i].kind === 'drop')) assert.ok(seen[i].from - seen[i - 1].to > 4000);
    }
  }
  assert.ok(orders.size >= 5, `${orders.size}`);
});

test('places: the land runs smoothly into and out of every one, and no slope jumps out', () => {
  for (const { land, x } of PLAYED) for (const p of land.places) {
    if (p.to > x) continue;
    for (let at = p.from - 600; at < p.to + 600; at += GRID) {
      assert.ok(Math.abs(land.slopeAt(at + GRID) - land.slopeAt(at)) < 0.09, `${p.kind} ${land.slopeAt(at)} ${land.slopeAt(at + GRID)}`);
      if (p.kind !== 'drop') assert.ok(Math.abs(land.slopeAt(at)) < 0.5, p.kind);
    }
  }
});

test('places: skips come quicker on a shelf than on the hills, and tapping alone is still slow', () => {
  const gaps = { shelf: [], hills: [] };
  const speed = (name) => {
    let x = 0, time = 0;
    for (let seed = 1; seed <= 8; seed++) {
      let last = 0;
      const run = play(SWING, seed, MOVES[name](), { thumb: 0.02, maxTime: 40, watch: (r) => { r.tell ??= (event) => {
        if (event !== 'skip') return;
        const on = r.land.places.find((p) => r.x > p.from && r.x < p.to);
        if (name === 'mixed' && last && (!on || on.kind === 'shelf')) gaps[on ? 'shelf' : 'hills'].push(r.time - last);
        last = r.time;
      }; } });
      x += run.x;
      time += run.time;
    }
    return x / time;
  };
  const [skips, mixed] = [speed('skips'), speed('mixed')];
  const quick = (list) => list.filter((gap) => gap < 1.15).length / list.length; // counts as quick for the combo
  assert.ok(quick(gaps.shelf) > 2 * quick(gaps.hills) && quick(gaps.shelf) > 0.2, `${quick(gaps.shelf)} ${quick(gaps.hills)}`);
  assert.ok(mixed > 1.1 * skips, `${mixed} ${skips}`);
});

// The throw experiment

const HARDER = ['Fling', 'Reel', 'Slingshot', 'Main'];
// Holds in the first fall from high up, lets go after so many seconds, and reports the run at that moment and at the land.
const flung = (name, seed, held, high = name === 'Slingshot' ? 2400 : 1500) => {
  const run = new Run({ ...numbers(name), places: null }, seed);
  Object.assign(run, { opening: false, x: 9000, y: run.land.ground(9000) + high, vx: 6000, vy: -200 });
  run.time = run.freeAt = 5;
  run.press();
  const from = run.speed;
  for (let t = 0; t < held && run.diving; t += STEP) run.step();
  const diving = run.diving;
  run.release();
  let time = 0, steepest = 0, top = 0; // soon after letting go: in the end every fall gets steep
  while (run.skid <= 0 && !run.dead && time < 3) { run.step(); time += STEP; top = Math.max(top, run.speed); if (time < 0.1) steepest = Math.min(steepest, Math.atan2(run.vy, run.vx) * 180 / Math.PI); }
  return { diving, time, steepest, gained: run.speed - from, top };
};

test('harder throws: they go down steeper, sooner and faster than the usual one, more the longer the hold', () => {
  for (const name of HARDER) for (let seed = 1; seed <= 6; seed++) {
    const [usual, short, long] = [flung('Swing', seed, 0.22, name === 'Slingshot' ? 2400 : 1500), flung(name, seed, 0.12), flung(name, seed, 0.22)];
    assert.ok(long.diving, `${name}: the rope still has time to be let go`);
    assert.ok(long.time < usual.time && long.steepest < usual.steepest - 5 && long.gained > usual.gained + 500, `${name}: ${JSON.stringify([usual, long])}`);
    assert.ok(long.time < short.time && long.time > 0.12, `${name}: ${short.time} ${long.time}`); // and there is still time to tap
  }
});

test('harder throws: mixing moves stays clearly better than any one of them, and the usual throw is untouched', () => {
  const rate = (name, move) => { let x = 0, time = 0; for (let seed = 1; seed <= 6; seed++) { const r = play(numbers(name), seed, MOVES[move]?.() ?? SLOPPY[move], { thumb: 0.02, maxTime: 40 }); x += r.x; time += r.time; } return x / time; };
  for (const name of HARDER) {
    const mixed = rate(name, 'mixed');
    for (const [one, by] of [['skips', 1.1], ['swings', 1.1], ['hold while rising', 1.05]]) assert.ok(mixed > by * rate(name, one), `${name}, ${one}: ${mixed} ${rate(name, one)}`);
    const { sling, climbs, holds, comboSteps, ...rest } = numbers(name), { sling: none, climbs: _climbs, holds: _holds, comboSteps: _steps, ...usual } = numbers('Swing');
    if (name !== 'Main') assert.deepEqual(numbers(name), { ...numbers('Swing'), sling });
    else assert.deepEqual({ ...rest, comboPace: usual.comboPace, mood: usual.mood }, usual); // mood is only the colours
    assert.equal(none, null);
  }
});

test('slingshot: the higher the hold the more it stores, near the land it is the usual throw, and holding on gives back only what it took', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const [low, mid, high] = [900, 1600, 2400].map((h) => flung('Slingshot', seed, 0.22, h).top - flung('Swing', seed, 0.22, h).top);
    assert.ok(Math.abs(low) < 150 && mid > low + 200 && high > mid + 200, `${low} ${mid} ${high}`);
  }
  const held = (name) => { let x = 0, time = 0; for (let seed = 1; seed <= 8; seed++) { const r = play(numbers(name), seed, { hold: MOVES.mixed().hold, go: (r, t) => r.lowest >= 0 && t > 0.12 }, { thumb: 0.02, maxTime: 30 }); x += r.x; time += r.time; } return x / time; };
  assert.ok(held('Slingshot') < 1.05 * held('Swing'));
});

// Main: the faults David found in Reel

test('main: a low swing on a climb takes off as clearly as anywhere, and leaves quick skips quick', () => {
  const tops = (name) => { // how high the ball gets over the land after each low swing that ends on a climb
    const list = [];
    for (let seed = 1; seed <= 16; seed++) {
      let now = null;
      play(numbers(name), seed, MOVES.swings(), { thumb: 0.03, maxTime: 50, watch: (r) => {
        if (now) now.top = Math.max(now.top, r.height);
        r.tell ??= (event) => {
          if (!['good', 'skip', 'cut'].includes(event)) return;
          if (now) list.push(now.top);
          now = event === 'good' && !r.skipped && r.land.places.some((p) => p.kind === 'shelf' && r.x > p.from && r.x < p.to) ? { top: 0 } : null;
        };
      } });
    }
    return list.sort((a, b) => a - b);
  };
  const [was, now] = [tops('Reel'), tops('Main')];
  assert.ok(now.length > 20 && now[now.length >> 1] > 450 && now[Math.floor(now.length * 0.1)] > 1.8 * was[Math.floor(was.length * 0.1)], `${was[was.length >> 1]} ${now[now.length >> 1]}`);
});

test('main: a hold that is not let go never ends in a miss, and swings right after a throw too', () => {
  let after = 0, swung = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const usual = MOVES.mixed();
    let wants = false, n = 0, slung = false, bottom = false, held = 0;
    play(numbers('Main'), seed, {
      hold: (r, off) => { // now and then someone who only wants to swing, from anywhere
        if (r.time > 3 && n++ % 7 === 0 && (seed * 31 + n * 7) % 19 === 0) { wants = true; held = r.time; slung = r.slung && r.skid <= 0 && (r.landing(0.24)?.time ?? 0) > 0.13; bottom = false; return true; }
        return usual.hold(r, off);
      },
      go: (r, t) => {
        if (!wants) return usual.go(r, t);
        if (!((r.lowest >= 0 && r.angle > 0.12 && r.hooked) || t > 1.1)) return false;
        if (slung) { after++; swung += !r.skipped; }
        wants = false;
        return true;
      },
    }, { thumb: 0.03, maxTime: 45, watch: (r) => { r.tell ??= (event) => { if (wants && r.time > held) assert.ok(!['tumble', 'scrape', 'crash'].includes(event), `seed ${seed}, ${r.time}: ${event}`); }; } });
  }
  assert.ok(after > 10 && swung > 0.8 * after, `${swung} of ${after}`);
});

test('main: a good run with a few misses gets past blue about every other time, never without a combo', () => {
  let lit = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const usual = MOVES.mixed();
    let state = seed * 7 + 3, pause = 0, top = 0;
    const chance = () => (state = (state * 16807) % 2147483647) / 2147483647;
    play(numbers('Main'), seed, { go: usual.go, hold: (r, off, free) => { // forgets one press in sixteen
      if (r.time < pause || !usual.hold(r, off, free)) return false;
      if (chance() < 0.06) pause = r.time + 0.15 + 0.2 * chance(); else return true;
      return false;
    } }, { thumb: 0.05, maxTime: 75, watch: (r) => { if (r.stage > 3 && !top) { assert.ok(r.combo.level >= 3, `level ${r.combo.level}`); top = 4; } } });
    lit += top === 4;
  }
  assert.ok(lit >= 7 && lit <= 18, `${lit} of 24`);
});

// Charge, break and the edge

const LANDS_ON = numbers('Lands');
const breaker = (when) => { // breaks through as soon as the charge is this far
  const usual = MOVES.mixed();
  return {
    hold: (r, off) => (r.charge >= when && r.vy < 0 && r.height > 1000) || usual.hold(r, off),
    go: (r, held) => !(r.breaking && r.charge >= when) && usual.go(r, held),
  };
};
const heard = (seed, thumb, options = {}) => {
  const list = [];
  const run = play(LANDS_ON, seed, thumb, { thumb: 0.02, maxTime: 60, ...options, watch: (r) => { r.tell ??= (event, strength) => list.push({ event, strength, time: r.time, held: r.time - r.heldAt, charge: r.charge, depth: r.depth, combo: r.combo.level, speed: r.speed }); options.watch?.(r); } });
  return { run, list, of: (event) => list.filter((e) => e.event === event) };
};

test('break: a full charge and a hold you never let go of goes through, within a fair time, and the fall is short', () => {
  for (let seed = 1; seed <= 8; seed++) {
    const { list, of } = heard(seed, breaker(1));
    const [first] = of('smash');
    assert.ok(first && first.time > 8 && first.time < 40, `seed ${seed}: ${first?.time}`);
    assert.equal(of('snap').length, of('smash').length); // it always tears first
    for (const smash of of('smash')) {
      const next = list.find((e) => e.time > smash.time && ['skip', 'bottom', 'tumble', 'scrape'].includes(e.event));
      if (next) assert.ok(next.time - smash.time > 0.9 && next.time - smash.time < 1.8, `${next.time - smash.time}`);
      const before = list.filter((e) => e.time < smash.time).at(-1);
      assert.equal(smash.combo, before.combo); // the combo lives on
    }
  }
});

test('break: letting go is always a throw, so it never happens to you, and the charge stays', () => {
  for (const move of ['mixed', 'skips', 'swings']) for (let seed = 1; seed <= 6; seed++) {
    const { run, of } = heard(seed, MOVES[move]());
    assert.equal(of('smash').length + of('snap').length, 0, move);
    assert.ok(run.charge <= 2);
  }
});

test('break: no tap or hurried thumb goes through, and the tear comes late enough to let go, and leaves a moment before the smash', () => {
  for (const [name, thumb] of Object.entries(SLOPPY)) for (let seed = 1; seed <= 8; seed++) assert.equal(heard(seed, thumb).of('snap').length, 0, name);
  for (let seed = 1; seed <= 8; seed++) {
    const { of } = heard(seed, breaker(1)), smashes = of('smash');
    of('snap').forEach((snap) => assert.ok(snap.held >= 0.265, `${snap.held}`));
    of('snap').forEach((snap, i) => assert.ok(!smashes[i] || (smashes[i].time - snap.time > 0.05 /* slow motion makes it longer */ && smashes[i].time - snap.time < 0.5), `${smashes[i]?.time - snap.time}`));
  }
});

test('break: a longer wait makes a bigger one, and a miss takes the whole charge', () => {
  let [soon, late] = [[], []];
  for (let seed = 1; seed <= 6; seed++) {
    soon.push(...heard(seed, breaker(1)).of('smash').map((e) => e.strength));
    late.push(...heard(seed, breaker(1.8)).of('smash').map((e) => e.strength));
  }
  const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  assert.ok(late.length > 3 && mean(late) > mean(soon) + 0.2, `${mean(late)} ${mean(soon)}`);
  const run = new Run(LANDS_ON, 1);
  for (const event of ['good', 'skip', 'good', 'skip']) run.say(event, 1);
  assert.ok(run.charge > 0);
  run.say('tumble', 1);
  assert.equal(run.charge, 0);
});

test('edge: a land you never break ends by itself, and mixing stays the best way to play', () => {
  const speed = {};
  for (const move of ['mixed', 'skips', 'swings']) {
    let x = 0, time = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const { run, of } = heard(seed, MOVES[move](), { maxTime: 75 });
      if (!run.dead) assert.ok(of('deeper').length >= 1 && of('deeper')[0].time < 65, `${move}, seed ${seed}`);
      x += run.x;
      time += run.time;
    }
    speed[move] = x / time;
  }
  assert.ok(speed.mixed > 1.1 * Math.max(speed.skips, speed.swings), JSON.stringify(speed));
});

const CHARGED = numbers('Charged');
const onStretch = (row = 0) => { // low over a stretch of charged ground, about to touch
  const run = new Run(CHARGED, 3), told = [];
  run.release();
  run.opening = run.hooked = false;
  run.land.charged = [{ from: run.x - 1000, to: run.x + 90000, row }];
  run.pace = 1;
  run.tell = (event, strength) => told.push([event, strength]);
  return { run, told, zaps: () => told.filter(([event]) => event === 'zap') };
};

test('charged ground: every skip in a row kicks harder, and off it nothing does', () => {
  const { run, zaps } = onStretch();
  let last = 0;
  for (let n = 1; n <= 7; n++) {
    run.burst = 0;
    run.say('skip', 1);
    if (n <= CHARGED.charged.most) assert.ok(run.burst > last); else assert.equal(run.burst, last);
    last = run.burst;
  }
  assert.deepEqual(zaps().map(([, strength]) => strength), [0.2, 0.4, 0.6, 0.8, 1, 1, 1]);
  run.x = run.land.charged[0].to + 10;
  run.burst = 0;
  run.say('skip', 1);
  assert.equal(run.burst, 0);
  assert.equal(zaps().length, 7);
});

test('charged ground: a miss costs more than elsewhere and starts the row again', () => {
  const left = (charged) => {
    const { run } = onStretch(3);
    if (!charged) run.land.charged = [];
    run.tumble();
    return { pace: run.pace, row: run.land.charged[0]?.row };
  };
  assert.ok(left(true).pace < 0.6 * left(false).pace);
  assert.equal(left(true).row, 0);
});

test('charged ground: it lies on the land of Lands without changing it, known well before you reach it', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const lands = [LANDS_ON, CHARGED].map((feel) => {
      const run = new Run(feel, seed);
      run.land.build(400000);
      return run.land;
    });
    assert.deepEqual(lands[1].level, lands[0].level);
    assert.equal(lands[0].charged.length, 0);
    assert.ok(lands[1].charged.length >= 2);
  }
  let met = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const seen = new Map();
    play(CHARGED, seed, MOVES.mixed(), { thumb: 0.03, maxTime: 60, watch: (r) => {
      for (const c of r.land.charged) {
        if (!seen.has(c)) seen.set(c, r.time);
        if (!c.met && r.x > c.from) { c.met = true; met++; assert.ok(r.time - seen.get(c) > 1.2, `seed ${seed}: ${r.time - seen.get(c)}`); }
      }
    } });
  }
  assert.ok(met >= 8, `${met}`);
});

test('charged ground: mixing moves is still far faster than only skipping', () => {
  const pace = (move) => {
    let far = 0, time = 0;
    for (let seed = 1; seed <= 6; seed++) { const r = play(CHARGED, seed, MOVES[move](), { thumb: 0.03, maxTime: 45 }); far += r.x; time += r.time; }
    return far / time;
  };
  assert.ok(pace('mixed') > 1.2 * pace('skips'));
});

const alone = (start) => { const f = numbers('Endless'); return { ...f, lands: { ...f.lands, start, lasts: 999 } }; }; // one land that does not end
const measured = (feel, move, runs = 5) => {
  let far = 0, time = 0, swings = 0, hard = 0;
  for (let seed = 1; seed <= runs; seed++) {
    const r = play(feel, seed, MOVES[move](), { thumb: 0.03, maxTime: 40, watch: (r) => {
      r.tell ??= (event, strength) => { if (event === 'good' && !r.skipped) swings++; if (event === 'blow' && strength > 0.7) hard++; };
    } });
    far += r.x;
    time += r.time;
  }
  return { speed: far / time, swings: swings / time, hard: hard / time };
};

test('lands: mixing moves wins in every one of them, however deep', () => {
  for (const start of [3, 4, 5, 6, 7, 14]) {
    const mixed = measured(alone(start), 'mixed').speed;
    for (const move of ['skips', 'swings']) assert.ok(mixed > 1.1 * measured(alone(start), move).speed, `land ${start}, ${move}`);
  }
});

test('lands: Basins asks for low swings more than the others', () => {
  const [hills, steps, basins] = [1, 3, 4].map((start) => measured(alone(start), 'mixed'));
  assert.ok(basins.swings > 1.2 * hills.swings && basins.swings > 1.2 * steps.swings);
  assert.ok(basins.hard < hills.hard);
});

test('lands: Steps leaves you higher above the land than the others, which is room for a hard throw', () => {
  const tops = (start) => { // how high a ball that only skips gets, in the best tenth of its time
    const high = [];
    for (let seed = 1; seed <= 5; seed++) play(alone(start), seed, MOVES.skips(), { maxTime: 40, watch: (r) => high.push(r.height) });
    return high.sort((a, b) => a - b)[Math.floor(high.length * 0.9)];
  };
  const steps = tops(3);
  for (const start of [1, 2, 4]) assert.ok(steps > 1.15 * tops(start), `land ${start}: ${steps} against ${tops(start)}`);
});

test('lands: each one deeper needs more charge and lifts a slow ball, but never a fast one', () => {
  const at = (start, pace) => { const run = new Run(alone(start), 1); run.pace = pace; return run; };
  assert.ok(at(5, 0).topSpeed > at(1, 0).topSpeed + 400);
  assert.equal(at(40, 0).topSpeed - at(1, 0).topSpeed, numbers('Endless').lands.lift.upTo);
  assert.equal(at(5, numbers('Endless').mostPace).topSpeed, at(1, numbers('Endless').mostPace).topSpeed);
  const links = (start) => { // until it is full
    const run = at(start, 1);
    let n = 0;
    while (run.charge < 1) { n++; run.time += 1.5; run.say(n % 2 ? 'skip' : 'good', 0.5); }
    return n;
  };
  assert.ok(links(1) < links(4) && links(4) < links(9));
  assert.equal(links(20), links(30));
});

test('lands: they keep coming, and every new start is in the land it names', () => {
  for (const [name, land] of [['Endless', 'hills'], ['Steps', 'steps'], ['Basins', 'basins'], ['Deep', 'shelves and basins']]) assert.equal(new Run(numbers(name), 1).land.name, land);
  const run = play(numbers('Endless'), 2, breaker(1), { thumb: 0.02, maxTime: 200 });
  assert.ok(run.depth > 6 && !run.dead, `${run.depth}`);
});

const WILD = numbers('Wild');
const overMirror = (row = 0) => {
  const run = new Run(WILD, 1);
  Object.assign(run, { opening: false, pace: 0.3 });
  run.land.mirrors = [{ from: run.x - 1000, to: run.x + 90000, row }];
  run.combo.hear = () => null; // so only the mirror pays
  return run;
};

// Close: Endless without the hover David found over crests and climbs

test('close: a falling ball never hangs over land that falls away, but comes down when it looks like it will', () => {
  const late = (name) => { // share of the falls that end over 0.12 s later than they would over straight ground
    let n = 0, bad = 0;
    for (let seed = 1; seed <= 6; seed++) for (const move of ['skips', 'mixed']) {
      let ready = true;
      play(numbers(name), seed, MOVES[move](), { thumb: 0.03, maxTime: 60, watch: (r) => {
        const gap = r.height - BALL, fall = r.pull * r.feel.fallWeight;
        if (r.opening || r.hooked || r.held || r.skid > 0 || r.armed || r.vy >= 0) { ready = true; return; }
        if (!ready || gap < 5 || gap > 600 || (r.climb + Math.sqrt(r.climb ** 2 + 2 * fall * gap)) / fall > 0.45) return;
        ready = false;
        n++;
        bad += (r.landing(1.4)?.time ?? 1.4) - (r.climb + Math.sqrt(r.climb ** 2 + 2 * fall * gap)) / fall > 0.12;
      } });
    }
    return bad / n;
  };
  const [was, now] = [late('Endless'), late('Close')];
  assert.ok(was > 0.03 && now < 0.005, `${was} ${now}`);
});

test('close: following the land only turns the path, down close to it, and never while the ball rises', () => {
  let turned = 0;
  play(numbers('Close'), 3, MOVES.mixed(), { thumb: 0.03, maxTime: 40, watch: (r) => {
    r.follow = function (dt) {
      const { speed, vy, height } = this;
      Object.getPrototypeOf(r).follow.call(this, dt);
      if (this.vy === vy) return;
      turned++;
      assert.ok(this.vy < vy && vy < 0 && height - BALL < this.feel.near.from);
      assert.ok(Math.abs(this.speed - speed) < 1e-6);
    };
  } });
  assert.ok(turned > 20, String(turned));
});

test('close: a quick tap a little early skips, one more tap changes nothing', () => {
  const tries = (name, held, again) => { // taps 0.18 s before the touch, over and over: share that skips
    let n = 0, skips = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const usual = MOVES.mixed();
      let now = null, next = 5;
      play(numbers(name), seed, {
        hold: (r, off) => {
          if (!now) {
            if (r.time < next || r.vy >= 0 || r.slung || r.skid > 0 || !r.landing(0.184) || r.landing(0.16)) return usual.hold(r, off);
            now = { at: r.time, taps: 1, event: '' };
            r.tell = (event) => { if (now && ['skip', 'good', 'cut', 'tumble', 'scrape'].includes(event)) now.event ||= event; };
            return true;
          }
          if (now.event || r.time - now.at > 1) {
            n++;
            skips += now.event === 'skip';
            next = r.time + 2;
            now = null;
          } else if (again && now.taps < 2 && r.time - now.at > 0.13) return Boolean(now.taps++);
          return false;
        },
        go: (r, t) => (now ? t >= held : usual.go(r, t)),
      }, { thumb: 0.03, maxTime: 60 });
    }
    assert.ok(n > 40, `${n}`);
    return skips / n;
  };
  assert.ok(tries('Endless', 0.08) < 0.6);
  assert.ok(tries('Close', 0.08) > 0.85);
  assert.ok(tries('Close', 0.08, true) > 0.85);
});

test('close: at a landing you see late, out of the clouds or through the ground, an earlier tap skips too', async () => {
  Object.assign(globalThis, { document: { createElement: () => ({ getContext() {} }), fonts: { add() {} } }, FontFace: class { load() {} } }); // its drawing needs a page
  const { enter } = await import('../game/dive.js');
  delete globalThis.document;
  delete globalThis.FontFace;
  // A skip out of a hard fall used to graze the land once more as it left, and that counted as a miss a moment later.
  const lands = (name, fall, lead) => { // one tap this many seconds before the touch, and what comes of it
    let skips = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const start = () => {
        const r = new Run(numbers(name), seed);
        enter(r, 0.3, false);
        if (fall === 'break') { for (let i = 0; i < 60; i++) r.step(); r.charge = 1.2; r.pace = 1.2; r.vx = 6500; r.vy = -3500; smash(r); }
        return r;
      };
      const ahead = start(), run = start(), events = [];
      while (ahead.skid <= 0) ahead.step();
      const touch = ahead.time;
      run.tell = (event) => events.push(event);
      while (run.time < touch - lead) run.step();
      run.press();
      while (run.time < touch - lead + 0.08) run.step();
      run.release();
      while (run.time < touch + 0.35) run.step();
      skips += events.includes('skip') && !events.includes('tumble');
    }
    return skips;
  };
  for (const fall of ['opening', 'break']) {
    assert.ok(lands('Endless', fall, 0.15) < 8);
    assert.equal(lands('Endless', fall, 0.35), 0);
    for (const lead of [0.45, 0.35, 0.2, 0.15, 0.1, 0.05, 0, -0.05]) assert.equal(lands('Close', fall, lead), 10, `${fall} ${lead}`);
  }
});

test('close: a hold that swings is step for step what it was', () => {
  let n = 0;
  play(numbers('Close'), 4, MOVES.mixed(), { thumb: 0.03, maxTime: 40, watch: (r) => {
    if (r.opening || r.held || r.hooked || r.armed || r.skid > 0 || r.vy >= 0 || Math.round(r.time / STEP) % 20) return;
    const copy = (near) => Object.assign(Object.create(Run.prototype), r, { feel: { ...r.feel, near }, tell: null, combo: null, swing: r.swing && { ...r.swing }, apart: [...r.apart] });
    const [now, was] = [copy(r.feel.near), copy(null)];
    now.press();
    was.press();
    if (now.armed) return; // so close that it waits for the touch
    for (let i = 0; i < 0.24 / STEP && now.hooked; i++) { now.step(); was.step(); }
    assert.deepEqual([now.x, now.y, now.vx, now.vy, now.pace], [was.x, was.y, was.vx, was.vy, was.pace]);
    n++;
  } });
  assert.ok(n > 30, String(n));
});

test('close: it plays like Endless: mixing moves wins, and drumming on the screen does not pay', () => {
  const pace = (name, thumb) => { let x = 0, time = 0; for (let seed = 1; seed <= 8; seed++) { const r = play(numbers(name), seed, thumb(), { thumb: 0.03, maxTime: 45 }); x += r.x; time += r.time; } return x / time; };
  const mixed = pace('Close', MOVES.mixed);
  for (const one of [MOVES.skips, MOVES.swings, () => SLOPPY.mashing]) assert.ok(mixed > 1.1 * pace('Close', one));
  assert.ok(Math.abs(mixed / pace('Endless', MOVES.mixed) - 1) < 0.1);
});

// Loose: Close, where a landing that looks right never costs speed

// One press this long before the touch, held this long, from falls in simulated play: share that ends as `good`.
const landings = (name, lead, held, good) => {
  const f = numbers(name), copy = (r) => Object.assign(Object.create(Run.prototype), r, { swing: { ...r.swing }, apart: [...r.apart], combo: null, tell: null });
  let n = 0, fine = 0;
  for (let seed = 1; seed <= 4; seed++) {
    let ready = true;
    play(f, seed, MOVES.mixed(), { thumb: 0.03, maxTime: 40, watch: (r) => {
      if (r.opening || r.hooked || r.held || r.skid > 0 || r.armed || r.bending) { ready = true; return; }
      const time = ready && !r.first && r.landing(1.4)?.time;
      ready = false;
      if (!time || time < lead) return;
      const run = copy(r), at = r.time + time - lead, events = [];
      run.tell = (event) => events.push(event);
      while (run.time < at) run.step();
      run.press();
      while (run.time < at + held) run.step();
      run.release();
      while (run.time < at + lead + 0.15) run.step();
      n++;
      fine += good(events);
    } });
  }
  assert.ok(n > 60, String(n));
  return fine / n;
};

test('loose: a skip stays a skip when the thumb is slow to let go', () => {
  const kept = (events) => events.includes('skip') && !events.includes('slip');
  assert.ok(landings('Close', 0.05, 0.4, kept) < 0.4);
  assert.ok(landings('Loose', 0.05, 0.4, kept) > 0.95);
});

test('loose: an early tap also skips right after a throw or another skip', () => {
  const skips = (events) => events.includes('skip');
  assert.ok(landings('Close', 0.26, 0.08, skips) < 0.85);
  assert.ok(landings('Loose', 0.26, 0.08, skips) > 0.95);
});

test('loose: taps in a hurry while the ball floats low are no swings, and end in a skip', () => {
  const skips = (name) => { // from low flights that last, tapping all the time: share that skips before anything else happens
    let n = 0, good = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let from = null, low = 0;
      play(numbers(name), seed, MOVES.mixed(), { thumb: 0.04, maxTime: 40, watch: (r) => {
        if (!r.held && !r.hooked && !(r.skid > 0) && !r.opening && !r.first && r.height < 420 + BALL) {
          low += STEP;
          from ??= Object.assign(Object.create(Run.prototype), r, { swing: { ...r.swing }, apart: [...r.apart], combo: null, tell: null });
          return;
        }
        if (low > 0.55) {
          let first = '', next = from.time + 0.15;
          from.tell = (event) => { if (['skip', 'good', 'cut', 'tumble', 'scrape'].includes(event)) first ||= event; };
          for (let i = 0; i < 1.8 / STEP && !first; i++) {
            if (from.time >= next) { if (from.held) from.release(); else from.press(); next = from.time + (from.held ? 0.06 : 0.12); }
            from.step();
          }
          n++;
          good += first === 'skip';
        }
        from = null;
        low = 0;
      } });
    }
    assert.ok(n > 10, String(n));
    return good / n;
  };
  assert.ok(skips('Close') < 0.4);
  assert.ok(skips('Loose') > 0.9);
});

test('loose: holding on through a break, or again in the fall, swings clear of the next land', () => {
  const touches = (name, at) => {
    let n = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const r = new Run(numbers(name), seed);
      Object.assign(r, { opening: false, x: 4000, y: r.land.ground(4000) + 300, vx: 6000, vy: -3500, charge: 1.2, pace: 1.2, held: at === 0 });
      smash(r);
      const from = r.time;
      while (r.time - from < 2.5 && !(r.lowest >= 0 && r.hooked && r.angle > 0.15)) {
        if (at && !r.held && r.time - from >= at) r.press();
        r.step();
        if (r.height <= BALL + 0.5) { n++; break; }
      }
    }
    return n;
  };
  assert.equal(touches('Close', 0), 8);
  for (const at of [0, 0.3, 0.8]) assert.equal(touches('Loose', at), 0, String(at));
});

test('loose: never letting go still costs, and drumming on the screen does not pay', () => {
  const pace = (name, thumb) => { let x = 0, time = 0; for (let seed = 1; seed <= 6; seed++) { const r = play(numbers(name), seed, thumb, { thumb: 0.03, maxTime: 40 }); x += r.x; time += r.time; } return x / time; };
  for (const name of ['mashing', 'quick taps', 'never lets go', 'holds right through']) assert.ok(pace('Loose', SLOPPY[name]) < 1.05 * pace('Close', SLOPPY[name]), name);
});

// Events, on a page of their own
const during = (name, seed, thumb, watch, options) => play(numbers(name), seed, thumb, { thumb: 0.03, maxTime: 30, ...options, watch: (r) => { const e = r.land.event; if (e?.on && !e.over) watch(r, e); } });

test('events: the main game is the version David likes with the three events, and nothing else', () => {
  assert.deepEqual(SHOWN, ['Events']);
  const { events, ...rest } = numbers('Events'), { events: none, ...loose } = numbers('Loose');
  assert.deepEqual(rest, loose);
  assert.deepEqual(events, SAVED_EVENTS);
});

test('events: at most one in a land, never the same twice in a row, and none lands on charged ground', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const seen = [], lands = new Map();
    play(numbers('Events'), seed, MOVES.mixed(), { thumb: 0.03, maxTime: 110, watch: (r) => {
      const { event } = r.land;
      if (!event || seen.includes(event)) return;
      assert.ok(event.from - r.x > 1.2 * r.dash, 'it is far ahead when it is decided');
      for (const c of r.land.charged) assert.ok(c.to <= event.from);
      seen.push(event);
      lands.set(r.depth, (lands.get(r.depth) || 0) + 1);
    } });
    assert.ok(seen.length >= 2, String(seen.length));
    seen.slice(1).forEach((e, i) => assert.notEqual(e.kind, seen[i].kind));
    for (const n of lands.values()) assert.equal(n, 1);
  }
});

test('low roof: the ball stays under it, and a hit is no miss: a little pace, never a stage, the combo or the run', () => {
  let bumps = 0, squeezes = 0;
  for (const thumb of [0.03, 0.08]) for (let seed = 1; seed <= 5; seed++) {
    let told = false, was = null, hit = null;
    during('Roof', seed, MOVES.skips(), (r) => {
      if (!told) { told = true; const { tell } = r; r.tell = (event, v) => { tell?.(event, v); if (event === 'squeeze') squeezes++; if (event === 'bump') hit = r.time; }; }
      assert.ok(r.y + BALL <= roofAt(r, r.x) + 1);
      assert.ok(!r.dead, 'nothing in here ends a run');
      if (hit && was) {
        bumps++;
        assert.ok(r.pace >= was.pace - 0.07 && r.stage >= was.stage, `${was.pace} ${r.pace}`);
        assert.ok(r.combo.sum >= was.sum && r.speed > 0.9 * was.speed);
      }
      hit = null;
      was = { pace: r.pace, stage: r.stage, sum: r.combo.sum, speed: r.speed };
    }, { thumb });
  }
  assert.ok(bumps > 10 && squeezes > 10, `${bumps} ${squeezes}`);
});

test('low roof: there is always room at the low places, arches between them, and flying with it pays more than skipping on', () => {
  const paid = (thumb) => {
    let low = 0, squeezes = 0;
    for (let seed = 1; seed <= 5; seed++) {
      let told = false, been = 0;
      during('Roof', seed, thumb(), (r, e) => {
        if (!told) { told = true; const { tell } = r; r.tell = (event, v) => { tell?.(event, v); if (event === 'squeeze') squeezes++; }; }
        if (e.under === been) return;
        been = e.under;
        const at = e.necks[been - 1], next = e.necks[been], hangs = (x) => roofAt(r, x) - r.land.ground(x);
        if (next === undefined) return;
        low++;
        assert.ok(hangs(at) >= 699, `${hangs(at)}`);
        assert.ok(roofAt(r, (at + next) / 2) - (roofAt(r, at) + roofAt(r, next)) / 2 > 500, 'an arch');
        assert.ok(next - at > 0.9 * numbers('Roof').events.least, 'never a beat too quick to fly');
      });
    }
    return squeezes / low;
  };
  assert.ok(paid(MOVES.mixed) > 1.15 * paid(MOVES.skips));
});

test('low roof: David likes it, so it keeps its numbers and plays as it did', () => {
  assert.deepEqual(numbers('Roof').events.roof, SAVED_ROOF);
  const paths = [1, 2, 3].map((seed) => Math.round(play(numbers('Roof'), seed, MOVES.mixed(), { thumb: 0.03, maxTime: 25 }).x));
  assert.deepEqual(paths, [217209, 194812, 213320]);
});

// A thumb that follows the wind: it skips on, and throws where it would fly out above the way down.
const follow = () => {
  const skip = MOVES.skips();
  let throwing = false;
  return {
    hold: (r, off, free) => {
      const e = r.land.event;
      if (e?.kind === 'wind' && r.x > e.bends[0].from && r.x < e.to && !throwing && r.height > 350 && r.skid <= 0 && r.vy < 1500) {
        const t = 0.2 + off, x = r.x + r.dash * t, y = r.y + r.vy * t - 0.5 * r.pull * t * t;
        if (middle(r, x) < middle(r, r.x) + 60 && y > middle(r, x) + 0.75 * room(r, x)) return (throwing = true);
      }
      const now = skip.hold(r, off, free);
      if (now) throwing = false;
      return now;
    },
    go: (r, held) => (throwing && r.hooked && r.lowest < 0 ? held > 0.15 : skip.go(r, held)),
  };
};

test('high wind: it never pushes up or down, a flight in it lasts as long as anywhere and only goes further', () => {
  const fly = (on, vy) => {
    const r = new Run(numbers('Wind'), 3), x = 40000;
    r.land.build(x + 60000);
    Object.assign(r, { opening: false, x, y: r.land.levelAt(x) + 1500, vx: 5000, vy, eventAt: Infinity });
    if (on) r.land.event = { kind: 'wind', from: x - 20000, to: x + 60000, pace: 6000, told: true, on: 1, last: true, flow: 1, inside: 0, steps: 3, air: true, bends: [{ kind: 'mouth', from: x - 20000, to: x - 10000, goal: { to: x - 10000 } }, { kind: 'fly', from: x - 10000, to: x + 60000, tall: 2000, top: 0.5, goal: {} }] };
    const speeds = [];
    for (let i = 0; i < 0.3 / STEP; i++) { r.step(); speeds.push(r.dash); }
    return { vy: r.vy, y: r.y, x: r.x - x, jump: Math.max(...speeds.slice(1).map((v, i) => Math.abs(v - speeds[i]))) };
  };
  for (const vy of [800, 0, -500]) {
    const wind = fly(true, vy), still = fly(false, vy);
    assert.ok(Math.abs(wind.vy - still.vy) < 10 && Math.abs(wind.y - still.y) < 5, `only the weight of a higher pace: ${wind.vy - still.vy}`);
    assert.ok(wind.x > 1.15 * still.x, `${wind.x} ${still.x}`);
    assert.ok(wind.jump < 200, `no jerk: ${wind.jump}`);
  }
});

test('high wind: the tunnel is over the land, comes down to it between the bends, and all its bends come', () => {
  const kinds = new Set();
  for (let seed = 1; seed <= 4; seed++) during('Wind', seed, MOVES.mixed(), (r, e) => {
    e.bends.forEach((b, i) => {
      kinds.add(b.kind);
      if (i) assert.ok(Math.abs(b.from - e.bends[i - 1].to) < 1 && b.to > b.from, 'one goes on where the last one ends');
    });
    for (const x of [r.x, r.x + 3000, r.x + 8000]) if (x < e.to) assert.ok(middle(r, x) > r.land.ground(x));
    const { to } = e.bends.at(-2);
    assert.ok(middle(r, to) - room(r, to) < r.land.ground(to), 'at a dip it reaches the land');
  });
  for (const kind of ['fly', 'throw', 'quick']) assert.ok(kinds.has(kind), kind);
});

test('high wind: it is the fastest part of a run, following it drives you on, only skipping falls out of it', () => {
  const ride = (thumb) => {
    let flow = 0, n = 0, gained = 0, dash = 0, other = 0, m = 0;
    for (let seed = 1; seed <= 8; seed++) {
      let first = null, last = 0;
      play(numbers('Wind'), seed, thumb(), { thumb: 0.03, maxTime: 40, watch: (r) => {
        const e = r.land.event;
        if (!e?.on || e.over) { other += r.dash; m++; return; }
        first ??= r.pace;
        last = r.pace;
        flow += e.flow;
        dash += r.dash;
        n++;
      } });
      gained += last - first;
    }
    return { flow: flow / n, gained: gained / 8, faster: dash / n / (other / m) };
  };
  const good = ride(follow), skips = ride(MOVES.skips);
  assert.ok(good.flow > 0.5 && good.flow > 1.4 * skips.flow, `${good.flow} ${skips.flow}`);
  assert.ok(good.gained > 1.5 * skips.gained, `${good.gained} ${skips.gained}`);
  assert.ok(good.faster > 1.5, `${good.faster}`);
});

test('high wind: David likes how it plays, so it keeps its numbers and plays as it did', () => {
  assert.deepEqual(numbers('Wind').events.wind, SAVED_WIND);
  const paths = [1, 2, 3].map((seed) => Math.round(play(numbers('Wind'), seed, MOVES.mixed(), { thumb: 0.03, maxTime: 25 }).x));
  assert.deepEqual(paths, [223447, 286904, 256252]);
});

test('high wind: a throw out of the way down can turn into a swing or a skip, and the ride goes on', () => {
  for (const out of ['swings', 'skips']) {
    let n = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const usual = MOVES.mixed(), then = MOVES[out]();
      let at = 0, event = null, before = 0, letGo = false, missed = false, back = false, end = 0;
      const busy = (r) => at && r.time - at < 2;
      play(numbers('Wind'), seed, {
        hold: (r, off, free) => {
          const e = r.land.event;
          if (!at && e?.on && !e.over && e.flow > 0.3 && r.vy < 600 && r.height > 800 && windAt(r, r.x, r.y) > 0.2) {
            const b = e.bends.find((b) => r.x < b.to);
            if (b?.kind === 'throw' && (r.x - b.from) / (b.to - b.from) > b.top - 0.1) { at = r.time; event = e; before = e.flow; return true; }
          }
          return (busy(r) ? then : usual).hold(r, off, free);
        },
        go: (r, held) => {
          if (at && !letGo) return (letGo = r.lowest >= 0 || held > 0.15);
          return (busy(r) ? then : usual).go(r, held);
        },
      }, { thumb: 0.02, maxTime: 40, watch: (r) => {
        if (!busy(r) || r.land.event !== event || event.over) return;
        if (r.skid > 0.1) missed = true;
        if (r.time - at > 0.7 && windAt(r, r.x, r.y) > 0.2) back = true;
        end = event.flow;
      } });
      if (!at || missed) continue;
      n++;
      assert.ok(back && end > before - 0.15, `${out} ${seed}: ${before} ${end}`);
    }
    assert.ok(n >= 3, `${out} ${n}`);
  }
});

test('collapse: a miss lets it catch you, which costs a stage and not the run, and reaching solid land pays', () => {
  let caught = 0, clear = 0, missed = 0;
  for (let seed = 1; seed <= 8; seed++) {
    let told = false;
    const r = during('Collapse', seed, MOVES.mixed(), (r, e) => {
      if (!told) { told = true; const { tell } = r; r.tell = (event, ...rest) => { if (event === 'caught') caught++; if (event === 'clear') clear++; tell?.(event, ...rest); }; }
      assert.ok(e.front <= r.x, 'never ahead of the ball');
      if (seed % 2 && !e.done && r.time - e.on > 4 && !r.held && r.height < 100) { e.done = 1; missed++; const { bare } = r; r.tumble(); assert.ok(!bare && !r.dead); }
    });
    assert.ok(!r.dead);
  }
  assert.ok(missed >= 3 && caught >= 2 && clear >= 4, `${missed} ${caught} ${clear}`);
});

test('events: mixing moves is still the best way to play', () => {
  const far = (move) => { let sum = 0; for (let seed = 1; seed <= 8; seed++) { const r = play(numbers('Events'), seed, MOVES[move](), { thumb: 0.03, maxTime: 60 }); sum += r.x / r.time; } return sum / 8; };
  const mixed = far('mixed');
  assert.ok(mixed > 1.1 * far('swings') && mixed > 1.2 * far('skips'));
});

test('mirrors: every low swing in a row pays more, and the lower it is, the more', () => {
  let last = 0;
  for (let n = 1; n <= 7; n++) {
    const run = overMirror(n - 1);
    run.say('good', 1);
    if (n <= WILD.mirror.most) assert.ok(run.burst > last); else assert.equal(run.burst, last);
    last = run.burst;
  }
  const [high, low] = [0, 1].map((strength) => { const run = overMirror(2); run.say('good', strength); return run.burst; });
  assert.ok(high > 0 && low > 2 * high);
  const off = overMirror(2);
  off.x = off.land.mirrors[0].to + 10;
  off.say('good', 1);
  assert.equal(off.burst, overMirror().burst);
});

test('mirrors: any touch starts the row again, and a skip pays nothing extra', () => {
  for (const touch of ['skip', 'tumble', 'scrape']) {
    const run = overMirror(3), { burst, pace } = run;
    run.say(touch, 0.5);
    assert.equal(run.land.mirrors[0].row, 0);
    assert.deepEqual([run.burst, run.pace], [burst, pace]);
  }
});

test('mirrors: hammering over one counts as one swing', () => {
  const run = overMirror();
  for (let i = 0; i < 10; i++) { run.say('good', 1); run.time += 0.03; }
  assert.equal(run.land.mirrors[0].row, 1);
  run.time += WILD.mirror.apart;
  run.say('good', 1);
  assert.equal(run.land.mirrors[0].row, 2);
});

test('mirrors: never on charged ground, and only where the land suits low swings', () => {
  for (let start = 1; start <= 12; start++) {
    const run = new Run({ ...WILD, lands: { ...WILD.lands, start } }, start);
    run.land.build(500000);
    for (const m of run.land.mirrors) assert.ok(run.land.charged.every((c) => c.to <= m.from || c.from >= m.to), `land ${start}`);
  }
});

test('bold lands: they are far wilder than the others, and no way up is a wall', () => {
  const shape = (start, stretch) => {
    const run = new Run({ ...WILD, lands: { ...WILD.lands, start } }, 3), { land } = run;
    land.stretch = stretch;
    land.build(400000);
    let up = 0, down = 0;
    for (let x = 0; x < 390000; x += 100) {
      const rise = (land.ground(x + 100) - land.ground(x)) / 100;
      up = Math.max(up, rise);
      down = Math.min(down, land.ground(x + 10000) - land.ground(x));
    }
    return { up, down };
  };
  for (const stretch of [1, 1.6, 2.6]) for (let start = 5; start <= 12; start++) assert.ok(shape(start, stretch).up < 0.75, `land ${start}, ${stretch}: ${shape(start, stretch).up}`);
  assert.ok(shape(5, 1.6).down < 2 * shape(3, 1.6).down * 0.8, 'the cliffs fall much further than the steps');
});

test('bold lands: a good thumb never has to miss, and mixing moves beats any one of them', () => {
  for (const start of [5, 6, 7, 8]) {
    const feel = { ...WILD, lands: { ...WILD.lands, start, lasts: 999 } }, pace = {};
    for (const move of ['mixed', 'skips', 'swings']) {
      let far = 0, time = 0, misses = 0;
      for (let seed = 1; seed <= 4; seed++) {
        const run = play(feel, seed, MOVES[move](), { thumb: 0.02, maxTime: 40, watch: (r) => { r.tell ??= (e) => { if (e === 'tumble') misses++; }; } });
        far += run.x;
        time += run.time;
        assert.ok(!run.dead);
      }
      pace[move] = far / time;
      assert.ok(misses <= (move === 'swings' && start === 6 ? 4 /* between ridges a low swing is the hard way */ : 1), `land ${start}, ${move}: ${misses}`);
    }
    assert.ok(pace.mixed > 1.1 * Math.max(pace.skips, pace.swings), `land ${start}: ${JSON.stringify(pace)}`);
  }
});

test('bold lands: the random ones differ from run to run, and never repeat a land right away', () => {
  const names = [];
  let last = '';
  for (let depth = 8; depth < 60; depth++) {
    const { name } = planOf(depth, 'wild', depth * 7919 + 13, last);
    if (last) for (const one of name.split(' and ')) assert.ok(!last.split(' and ').includes(one), `${last}, then ${name}`);
    names.push(last = name);
  }
  assert.ok(new Set(names).size > 12);
  for (const [name, land] of [['Wild', 'hills'], ['Cliffs', 'cliffs'], ['Ridges', 'ridges'], ['Chutes', 'chutes']]) assert.equal(new Run(numbers(name), 1).land.name, land);
});

test('the space look changes nothing but the picture', () => {
  const { space, ...numbers } = VERSIONS.Space, { space: none, ...main } = VERSIONS.Endless;
  assert.equal(space, true);
  assert.ok(!none);
  assert.deepEqual(numbers, main);
});

// Items

const ITEMS = numbers('Items');
const tapped = (name, seed, seconds, see) => { // skips at every touch, and throws whenever that starts something
  let throwing = false;
  const touch = (r, off) => (r.skid > 0 ? r.window.late - r.skid >= off - 0.01 : (r.landing(0.2)?.time ?? 1) <= 0.01 - off);
  return play(numbers(name), seed, {
    hold: (r, off) => {
      if (!throwing && r.vy < 0 && r.height > 700 && !r.low) return (throwing = true);
      if (!touch(r, off)) return false;
      throwing = false;
      return true;
    },
    go: (r, held) => (throwing && r.hooked && r.lowest < 0 ? held > 0.14 : r.skipped ? held > 0.07 : r.lowest >= 0 && r.angle > 0.12),
  }, { thumb: 0.02, maxTime: seconds, watch: see });
};

test('items: one lies ahead, touching it swaps it for the one you have, and looking ahead takes none', () => {
  let took = 0;
  const seen = new Set();
  for (let seed = 1; seed <= 3; seed++) {
    let ahead = null, had = '';
    tapped('Items', seed, 40, (r) => {
      if (r.thing && r.thing !== ahead) { ahead = r.thing; assert.ok(ahead.x > r.x + 0.45 * r.dash && ahead.kind !== r.item); }
      if (r.item !== had) { assert.equal(r.item, ahead.kind); assert.ok(!r.low && !r.row); assert.ok(Math.abs(r.x - ahead.x) < 700); had = r.item; seen.add(had); took++; }
      if (!r.item) assert.equal(r.feel.gravity, ITEMS.gravity);
    });
  }
  assert.ok(took >= 6 && seen.size === 2, `${took}`);
  const run = new Run(ITEMS, 1);
  run.thing = { kind: 'heavy', x: run.x, y: run.y, land: run.land };
  run.opening = false;
  run.landing(1);
  assert.equal(run.item, '');
});

test('items: heavy bounces back up out of a throw, and each item changes its one move only', () => {
  let slams = 0, high = 0;
  for (let seed = 1; seed <= 3; seed++) {
    let last = null, peak = 0, from = false;
    tapped('Heavy', seed, 30, (r) => {
      if (r.skips !== last) { if (from) { slams++; high += peak; } last = r.skips; peak = 0; from = r.item === 'heavy' && r.kick > 1.3; }
      peak = Math.max(peak, r.height);
    });
  }
  assert.ok(slams > 15 && high / slams > 700, `${slams} ${high / slams}`);
  assert.deepEqual(Object.keys(ITEMS.items.heavy), ['throwFall', 'slam']);
  assert.deepEqual(Object.keys(ITEMS.items.light), ['flat']);
  const bare = (name, thumb) => { const { x, y, pace } = play(numbers(name), 3, thumb(), { thumb: 0.02, maxTime: 20 }); return { x, y, pace }; };
  assert.deepEqual(bare('Heavy', MOVES.skips), bare('Events', MOVES.skips));
});

// Stores up to `most`, then swings it out. Off by `thumb` seconds.
const stores = { Light: (most) => { const m = MOVES.mixed(); let out = false; return {
  hold(r, off, free) {
    if (!r.low) return m.hold(r, off, free);
    if (r.row >= most && r.climb > 150 && r.skid <= 0 && free > 0.03) return out = true;
    return r.skid > 0 ? r.window.late - r.skid >= off - 0.01 : r.climb < 0 && (r.landing(0.3)?.time ?? 1) <= 0.03 - off;
  },
  go(r, held, ...a) { if (!out) return r.low ? held > 0.06 : m.go(r, held, ...a); if ((r.lowest >= 0 && r.angle > 0.12) || held > 1.5) { out = false; return true; } return false; },
}; }, Heavy: (most) => { let mode = ''; return {
  hold(r, off, free) {
    if (r.hooked) return false;
    if (r.skid > 0 ? r.window.late - r.skid >= off - 0.01 : (r.landing(0.25)?.time ?? 1) <= 0.02 - off) { mode = 'skip'; return true; }
    if (r.vy < 0 && r.height > 650 && mode !== 'throw' && free > 0.05) { mode = r.row >= most ? 'swing' : 'throw'; return true; }
    return false;
  },
  go: (r, held) => (mode === 'throw' ? held > 0.14 : mode === 'swing' ? r.lowest >= 0 && r.angle > 0.12 : held > 0.06),
}; } };
const paceOf = (name, thumb, off) => { let x = 0, t = 0; for (let seed = 1; seed <= 5; seed++) { const r = play(numbers(name), seed, thumb(), { thumb: off, maxTime: 40 }); x += r.x; t += r.time; } return x / t; };
test('items: storing more pays a careful thumb, a loose one loses it, and neither item is a must', () => {
  const none = paceOf('Events', MOVES.mixed, 0.015);
  for (const [name, few, many] of [['Light', 1, 8], ['Heavy', 1, 4]]) {
    const most = paceOf(name, () => stores[name](many), 0.015), least = paceOf(name, () => stores[name](few), 0.015), loose = paceOf(name, () => stores[name](many), 0.08);
    assert.ok(most > 1.03 * least && most > 1.08 * loose && most < 1.12 * none && most > 0.9 * none, `${name}: ${most} ${least} ${loose} ${none}`);
  }
});

// A press low over the land, replayed from every moment of a flight, held short and long.
// Do this for every new item.
const copyOf = (run) => {
  const like = (o) => Object.assign(Object.create(Object.getPrototypeOf(o)), Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? [...v] : v])));
  return Object.assign(like(run), { swing: { ...run.swing }, combo: like(run.combo), land: Object.assign(like(run.land), run.land.event && { event: structuredClone(run.land.event) }), tell: null });
};
test('items: after a low skip a hold going up is a swing at once, and a press coming down is always a skip', () => {
  let ups = 0, downs = 0, lost = 0;
  for (let seed = 1; seed <= 3; seed++) {
    let n = 0;
    tapped('Light', seed, 20, (r) => {
      if (!r.low || r.held || r.armed || r.skid > 0 || ++n % 12) return;
      const up = r.climb > 0;
      for (const hold of [0.05, 0.12, 0.25, 0.4, 2]) {
        const o = copyOf(r), free = copyOf(r), was = o.skips, near = o.landing(o.window.early);
        o.press();
        if (up) { ups++; assert.ok(o.hooked && !o.armed, `going up at ${r.height}`); continue; }
        downs++;
        assert.equal(o.row, near ? r.row : 0); // too early loses what was stored
        lost += !near;
        for (let t = 0; t < 2 && o.skips === was; t += STEP) {
          if (o.held && t >= hold) o.release();
          o.step(); free.step();
          if (o.skips === was && free.low) assert.ok(Math.hypot(o.x - free.x, o.y - free.y) < (r.land.event?.kind === 'wind' ? 60 : 1) /* the wind lays out its bends once no thumb is down, and they set how hard it blows */ && !o.hooked, `${o.x}, ${o.y} and ${free.x}, ${free.y}`);
        }
        assert.ok(o.skips > was, `pressed at ${r.height}, held ${hold}`);
      }
      if (!up || r.height > 500) return;
      const o = copyOf(r), was = o.row; // a tap going up does nothing: the next skip still counts
      o.press();
      for (let t = 0; t < 0.04; t += STEP) o.step();
      o.release();
      assert.ok(o.low && o.row === was, `a tap going up at ${r.height}`);
    });
  }
  assert.ok(ups > 100 && downs > 100 && lost > 40, `${ups} ${downs} ${lost}`);
});

test('items: a low skip not pressed ends the chain and nothing else', () => {
  let all = 0;
  for (let seed = 1; seed <= 4; seed++) tapped('Light', seed, 20, (r) => {
    if (!r.low || r.held || r.armed || r.skid > 0 || r.row < 2 || r.climb > 0 || !r.landing(0.05)) return;
    const o = copyOf(r), { pace } = o;
    for (let t = 0; t < 0.5 && o.low; t += STEP) o.step();
    if (o.low) return;
    for (let t = 0; t < 0.1; t += STEP) o.step();
    all++;
    assert.ok(o.row === 0 && o.pace > 0.97 * pace && o.climb > 0, `${o.row} ${o.pace} ${pace} ${o.climb}`);
  });
  assert.ok(all > 5, `${all}`);
});

// Quick thumbs of all kinds, near the land and anywhere.
const RESTLESS = {
  'taps when low': (r, free) => free > 0.03 && (r.skid > 0 || (r.height < 400 && r.climb < 0)),
  'taps when low, also on the way up': (r, free) => free > 0.03 && (r.skid > 0 || r.height < 500),
  drumming: (r, free) => free > 0.06,
};
// In a recording of an earlier light, skips 0.32 to 0.37 seconds apart that rose half the
// ball's own height looked like a ball gone mad.
test('items: however fast the thumb, low skips are real hops, and the ball never trembles over the land', () => {
  for (const name of ['Events', 'Heavy', 'Light', 'Items']) for (const [thumb, hold] of Object.entries(RESTLESS)) {
    let steps = 0, bad = 0, hops = 0, small = 0;
    for (const start of [1, 3, 5]) for (let seed = 1; seed <= 2; seed++) {
      const f = numbers(name);
      f.lands = { ...f.lands, start };
      let ends = null, up = 0, turns = [], land = null, skips = 0, at = 0, top = 0, row = false;
      play(f, seed, { hold: (r, off, free) => hold(r, free), go: (r, held) => held > 0.05 }, { maxTime: 25, watch: (r) => {
        const h = r.height;
        if (r.skips !== skips) { if (row) { hops++; if (r.time - at < 0.5 || top < 62) small++; } skips = r.skips; at = r.time; top = 0; row = r.low; }
        top = Math.max(top, h - 62);
        if (r.land !== land) { land = r.land; ends = h; up = 0; turns = []; }
        if (up >= 0 && h < ends - 12) { if (up) turns.push(r.time); up = -1; ends = h; } else if (up <= 0 && h > ends + 12) { if (up) turns.push(r.time); up = 1; ends = h; }
        ends = up > 0 ? Math.max(ends, h) : Math.min(ends, h);
        while (turns[0] < r.time - 0.5) turns.shift();
        steps++;
        if (turns.length >= 5) bad++;
      } });
    }
    assert.ok(bad < 0.003 * steps, `${name}, ${thumb}: ${bad} of ${steps}`);
    assert.ok(name !== 'Light' || (hops > 25 && small === 0), `${name}, ${thumb}: ${small} of ${hops}`);
  }
});

test('items: light keeps up with the tunnel of wind, where its skips are as high as any', () => {
  const under = (name) => {
    let on = 0, below = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const f = numbers(name);
      f.events = { ...f.events, kinds: ['wind'], wait: [1.5, 3], again: 3 };
      if (f.items) f.items = { ...f.items, start: 'light', first: 99 };
      play(f, seed, MOVES.mixed(), { thumb: 0.02, maxTime: 30, watch: (r) => { const e = r.land.event; if (e?.kind === 'wind' && e.on && !e.over) { on++; below += r.lofted < 0.2; } } });
    }
    return below / on;
  };
  assert.ok(under('Light') < under('Events') + 0.08, `${under('Light')} ${under('Events')}`);
});
