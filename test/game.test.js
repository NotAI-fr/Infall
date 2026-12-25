import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEL } from '../game/feel.js';
import { Run } from '../game/run.js';
import { Fire, FIRE } from '../game/fire.js';
import { Land } from '../game/land.js';
import { makeFloor } from '../game/floors.js';
import { play, lastEscape } from '../sim/bots.js';

const start = (seed = 1) => new Run({ ...FEEL }, seed);
// Past the opening dive, flying level with nothing going on.
const flying = (seed) => { const run = start(seed); Object.assign(run, { opening: false, x: 4000, y: run.land.ground(4000) + 800, vx: 1600, vy: -860 }); return run; };
const until = (run, done, limit = 2400) => { for (let i = 0; i < limit && !run.dead && !done(run); i++) run.step(); };

test('it hooks wherever the ball is, without losing speed', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const run = start(seed);
    for (let i = 0; i < seed; i++) run.step();
    const before = run.speed;
    run.press();
    run.step();
    assert.ok(run.hooked);
    assert.ok(Math.abs(run.speed / before - 1) < 0.02);
  }
});

test('letting go just past the bottom goes low and fast, late goes high', () => {
  const swing = (angle) => {
    const run = flying();
    until(run, (r) => r.trace(r.reach) < 200);
    run.press();
    until(run, (r) => r.grip === angle);
    const { speed } = run;
    run.release();
    const after = run.speed;
    let top = 0;
    until(run, (r) => { top = Math.max(top, r.height); return r.vy < 0; });
    return { gain: after - speed, top, streak: run.streak, launched: run.launched };
  };
  const early = swing('cut');
  const late = swing('launch');
  assert.ok(early.gain > 50 && early.streak === 1);
  assert.ok(late.gain < 1 && late.launched);
  assert.ok(late.top > early.top + 200);
});

test('height comes from speed, and dragging the ball up the arc does not pay', () => {
  const top = (speed, grip) => {
    const run = flying();
    Object.assign(run, { hooked: true, held: true, lowest: 100, rope: 2500 });
    const angle = { launch: 0.6, late: 1 }[grip];
    Object.assign(run, { vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed });
    run.swing = { ...run.begin(2500), angle };
    assert.equal(run.grip, grip);
    run.release();
    const from = run.y;
    until(run, (r) => r.vy < 0);
    return run.y - from;
  };
  assert.ok(top(2600, 'launch') < 700);
  assert.ok(top(5200, 'launch') > 2000);
  assert.ok(top(5200, 'late') < top(5200, 'launch'));
});

test('holding on never goes round in circles', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const run = flying(seed);
    run.press();
    until(run, (r) => r.angle > 1.3);
    assert.ok(run.angle < 1.3);
  }
});

test('touching the land ends the run', () => {
  const run = start();
  until(run, () => false);
  assert.ok(run.dead);
});

test('low cuts light the fire: two perfect or a few good, okay ones hardly', () => {
  const cuts = (heat) => { const f = new Fire(); let n = 0; while (!f.level) { heat(f); n++; } return n; };
  assert.equal(cuts((f) => f.cut(1)), 2);
  assert.equal(cuts((f) => f.cut(0.5)), 3);
  assert.ok(cuts((f) => f.add(FIRE.okay)) > 10);
});

test('a hanging swing never gives heat, and only costs some', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const run = flying(seed);
    run.fire.warmth = 0.6;
    until(run, (r) => r.trace(r.reach) < 200);
    run.press();
    until(run, (r) => !r.hooked);
    assert.equal(run.word, 'Held too long');
    assert.ok(run.fire.warmth < 0.4 && run.fire.warmth > 0.2);
    run.release();
    const { warmth } = run.fire;
    run.peak = run.floor.line + 500; // even when it drifts over the high line
    run.bottom(100);
    assert.ok(run.fire.warmth <= warmth);
  }
});

test('fire chains: good cuts make it stronger, it burns down level by level', () => {
  const fire = new Fire();
  const seen = [];
  for (let i = 0; i < 20; i++) { seen.push(fire.cut(1)); fire.pass(1.3); }
  assert.equal(fire.level, 3);
  assert.deepEqual(seen.filter(Boolean), ['ignite', 'stronger', 'stronger']);
  const down = [];
  for (let t = 0; t < 30; t += 0.1) down.push(fire.pass(0.1));
  assert.deepEqual(down.filter(Boolean), ['weaker', 'weaker', 'out']);
});

test('fire is faster and pays more, and saves one touch of the land', () => {
  const run = flying();
  const cold = run.topSpeed;
  run.fire.warmth = 1;
  run.fire.add(0.1);
  assert.ok(run.topSpeed > cold + 900);
  run.earn(5);
  assert.equal(run.gained, 10);
  until(run, (r) => !r.heat);
  assert.equal(run.dead, false);
  until(run, () => false);
  assert.ok(run.dead);
});

test('a run opens fast and steep, and any first tap or hold swings low out of it', () => {
  for (let seed = 1; seed <= 100; seed++) {
    for (const hold of [0.05, 0.3, 99]) {
      const run = start(seed);
      assert.ok(run.speed > 3500 && run.vy < -run.vx);
      run.press();
      until(run, (r) => { if (r.held && r.time > hold) r.release(); return r.lowest >= 0; });
      assert.ok(!run.dead && run.lowest < FEEL.close && run.speed > 3500 && run.time < 1.2, `seed ${seed}: ${run.lowest} ${run.speed} ${run.time}`);
      if (hold < 99) assert.ok(!run.hooked && run.score < 3);
    }
  }
});

test('going up pays: a launch over the high line, once caught, beats a low cut', () => {
  const run = start();
  Object.assign(run, { launched: true, peak: run.floor.line + 1500 });
  run.bottom(100);
  assert.ok(run.gained >= 10 && run.fire.warmth === 0);
  const rate = (climb) => {
    let points = 0, time = 0;
    for (let seed = 1; seed <= 12; seed++) { const r = play(FEEL, seed, { timing: 0.03, climb, maxTime: 60 }); points += r.score; time += r.time; }
    return points / time;
  };
  assert.ok(rate(0.5) > 1.3 * rate(0));
});

test('the land is calm on every floor: gentle slopes, hills in a row alike', () => {
  for (let seed = 1; seed <= 10; seed++) {
    for (const number of [1, 2, 5, 12, 30]) {
      const land = new Land(makeFloor(seed, number, FEEL), 5000, 700);
      assert.ok(Math.abs(land.ground(5000) - 700) < 1);
      const crests = [];
      for (let x = 5000; x < 200000; x += 60) {
        assert.ok(Math.abs(land.slopeAt(x)) < 0.4, `seed ${seed} floor ${number}`);
        if (land.hillAt(x) > land.hillAt(x - 60) && land.hillAt(x) >= land.hillAt(x + 60)) crests.push(x);
      }
      const gaps = crests.slice(1).map((x, i) => x - crests[i]);
      for (let i = 1; i < gaps.length; i++) assert.ok(Math.abs(gaps[i] / gaps[i - 1] - 1) < 0.2);
    }
  }
});

test('floors are endless: each is faster, pays more and looks different', () => {
  let last = makeFloor(7, 1, FEEL);
  assert.deepEqual(last, makeFloor(7, 1, FEEL));
  for (let n = 2; n <= 40; n++) {
    const floor = makeFloor(7, n, FEEL);
    assert.ok(floor.speed >= last.speed && floor.points > last.points);
    assert.ok(FEEL.cutWindow + floor.window >= 13.9);
    const turn = Math.abs(floor.hue - last.hue);
    assert.ok(Math.min(turn, 360 - turn) > 60);
    last = floor;
  }
});

test('the ceiling holds without fire', () => {
  const run = flying();
  Object.assign(run, { launched: true, vx: 2500, vy: 6500 });
  until(run, (r) => r.word === 'Needs fire');
  assert.ok(run.vy < 0 && run.floor.number === 1);
});

test('a launch on fire breaks through, refuels and comes out above the next land', () => {
  const run = flying();
  Object.assign(run.fire, { level: 1, fuel: 0.8 });
  Object.assign(run, { launched: true, vx: 2500, vy: 5200 });
  until(run, (r) => r.floor.number === 2);
  assert.equal(run.floor.number, 2);
  assert.equal(run.fire.fuel, 1);
  until(run, (r) => !r.emerging);
  until(run, (r) => r.vy < 0);
  assert.ok(!run.dead && run.height > 600);
});

test('good players climb; how high depends on timing', () => {
  const middle = (timing) => {
    const floors = [];
    for (let seed = 1; seed <= 15; seed++) floors.push(play(FEEL, seed, { timing, climb: 0.5, maxTime: 90 }).floor.number);
    return floors.sort((a, b) => a - b)[7];
  };
  const sharp = middle(0.03);
  assert.ok(sharp >= 4 && sharp > middle(0.2));
});

test('speed comes in surges: every good cycle has a clear fast and slow part', () => {
  const speeds = [];
  play(FEEL, 2, { timing: 0.03, maxTime: 30, watch: (r) => { if (r.time > 10) speeds.push(r.speed); } });
  speeds.sort((a, b) => a - b);
  assert.ok(speeds[Math.floor(speeds.length * 0.95)] > 1.25 * speeds[Math.floor(speeds.length * 0.05)]);
});

test('good timing goes further than bad, and no crash is a trap', () => {
  const total = (timing) => {
    let time = 0;
    for (let seed = 1; seed <= 30; seed++) time += play(FEEL, seed, { timing, maxTime: 60 }).time;
    return time / 30;
  };
  assert.ok(total(0.03) > 45);
  assert.ok(total(0.2) < total(0.03) * 0.6);
  for (let seed = 1; seed <= 20; seed++) assert.notEqual(lastEscape(FEEL, seed, { timing: 0.2, maxTime: 40 }), null);
});
