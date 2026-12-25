import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEL } from '../game/feel.js';
import { newRun, BALL } from '../game/run.js';
import { play, lastEscape } from '../sim/bots.js';

const MODES = ['rope', 'slopes'];
const start = (mode, change = {}, seed = 1) => newRun(mode, { ...FEEL[mode], ...change }, seed);
const until = (run, done, limit = 2400) => { for (let i = 0; i < limit && !run.dead && !done(run); i++) run.step(); };

test('rope: it hooks wherever the ball is, without losing speed', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const run = start('rope', {}, seed);
    for (let i = 0; i < seed; i++) run.step();
    const before = run.speed;
    run.press();
    run.step();
    assert.ok(run.hooked);
    assert.ok(Math.abs(run.speed / before - 1) < 0.02);
  }
});

test('rope: letting go just past the bottom goes low and fast, late goes high', () => {
  const swing = (angle) => {
    const run = start('rope');
    until(run, (r) => r.gap(r.reach) < 200);
    run.press();
    until(run, (r) => r.lowest >= 0 && r.angle > angle);
    const { speed } = run;
    run.release();
    const after = run.speed;
    let top = 0;
    until(run, (r) => { top = Math.max(top, r.height); return r.vy < 0; });
    return { gain: after - speed, top, streak: run.streak };
  };
  const early = swing(0.05);
  const late = swing(0.95);
  assert.ok(early.gain > 50 && early.streak === 1);
  assert.ok(late.gain < 1 && late.streak === 0);
  assert.ok(late.top > early.top + 200);
});

test('rope: holding on never goes round in circles', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const run = start('rope', {}, seed);
    run.press();
    until(run, (r) => r.angle > 1.3);
    assert.ok(run.angle < 1.3);
  }
});

test('rope: touching the land ends the run', () => {
  const run = start('rope');
  until(run, () => false);
  assert.ok(run.dead);
});

test('slopes: holding down a hill gains more speed than rolling', () => {
  const after = (hold) => {
    const run = start('slopes');
    if (hold) run.press();
    until(run, (r) => r.land.slopeAt(r.x) > 0 && r.grounded);
    return run.speed;
  };
  assert.ok(after(true) > after(false) + 200);
});

test('slopes: a smooth landing keeps speed, a rough one does not, a head-on one ends the run', () => {
  const land = (turn, speed = 2400) => {
    const run = start('slopes', { gravity: 1 });
    const a = Math.atan(run.land.slopeAt(run.x + 400)) - turn;
    Object.assign(run, { grounded: false, airTime: 1, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed });
    run.x += 400;
    run.y = run.land.ground(run.x) + BALL + 1;
    until(run, (r) => r.grounded, 60);
    return run;
  };
  assert.ok(land(0.15).speed > 2400 && land(0.15).streak === 1);
  assert.ok(land(0.8).speed < 2200 && !land(0.8).dead);
  assert.ok(land(1.4).dead);
});

test('good moves in a row raise the top speed, a bad one resets it', () => {
  for (const mode of MODES) {
    const run = start(mode);
    for (let i = 0; i < 12; i++) run.judge(true);
    assert.equal(run.topSpeed, run.feel.topSpeed + run.feel.chainMax * run.feel.chainSpeed);
    run.judge(false);
    assert.equal(run.topSpeed, run.feel.topSpeed);
  }
});

test('the land is smooth, endless and changes along the way', () => {
  for (const mode of MODES) {
    for (let seed = 1; seed <= 20; seed++) {
      const { land } = start(mode, {}, seed);
      for (let x = 0; x < 120000; x += 90) assert.ok(Math.abs(land.slopeAt(x)) < 1.25, `${mode} seed ${seed} x ${x}`);
      assert.ok(new Set(land.zones.map((z) => z.zone)).size >= 3);
    }
  }
});

for (const mode of MODES) {
  test(`${mode}: good timing goes further than bad, and no crash is a trap`, () => {
    const total = (timing) => {
      let time = 0;
      for (let seed = 1; seed <= 30; seed++) time += play(mode, FEEL[mode], seed, { timing, maxTime: 60 }).time;
      return time / 30;
    };
    assert.ok(total(0.03) > 40);
    assert.ok(total(0.2) < total(0.03) * 0.8);
    for (let seed = 1; seed <= 20; seed++) assert.notEqual(lastEscape(mode, FEEL[mode], seed, { timing: 0.2, maxTime: 40 }), null);
  });
}
