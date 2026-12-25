import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEL, VERSIONS } from '../game/feel.js';
import { Run, BALL } from '../game/run.js';
import { Land } from '../game/land.js';
import { play, timed, untilLand, SLOPPY } from '../sim/player.js';

const feels = Object.values(VERSIONS).map((v) => ({ ...FEEL, ...v }));
const start = (seed = 1) => new Run({ ...FEEL }, seed);
// Past the opening dive, with nothing going on.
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

test('too late is the end, and the line warns before it', () => {
  const run = flying();
  const seen = [];
  until(run, (r) => { if (r.vy < 0) seen.push(r.late); return untilLand(r) < 0.03; });
  assert.ok(seen.some((v) => v === 0) && seen.some((v) => v > 0.5 && v <= 1) && seen.at(-1) > 1);
  run.press();
  until(run, () => false);
  assert.ok(run.dead);
});

test('no thumb can stall the ball, jerk it or send it into the sky', () => {
  for (const feel of feels) for (const [name, thumb] of Object.entries(SLOPPY)) for (let seed = 1; seed <= 8; seed++) {
    let last = null;
    play(feel, seed, thumb, { maxTime: 30, watch: (r) => {
      if (r.dead) return;
      const angle = (Math.atan2(r.vy, r.vx) * 180) / Math.PI;
      assert.ok(r.vx > 1400, `${name}, seed ${seed}: slowed to ${r.vx}`);
      assert.ok(r.height < 2600, `${name}, seed ${seed}: ${r.height} high`);
      if (last !== null) assert.ok(Math.abs(angle - last) < 4, `${name}, seed ${seed}: bent ${angle - last} degrees in one step`);
      last = angle;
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
    const rate = (thumb) => total(feel, thumb, { thumb: 0.02 }, (r) => r.score / r.time);
    const [edge, safe, hurried] = [timed(0.17), timed(0.32), SLOPPY['hold while rising']].map(rate);
    assert.ok(edge > safe * 1.2 && safe > hurried, `${edge} ${safe} ${hurried}`);
  }
});

test('bad timing on the edge ends runs, good timing does not have to', () => {
  const time = (error) => total(FEEL, timed(0.2), { thumb: error }, (r) => r.time);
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
