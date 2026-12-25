import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEL } from '../game/feel.js';
import { Run } from '../game/physics.js';
import { play, deadHangHop, lastEscape } from '../sim/bots.js';

const hold = (vx, vy) => { // ball below and left of the first point
  const run = new Run({ ...FEEL, gravity: 0, ropePull: 0, topSpeed: 9000 }, 1);
  Object.assign(run, { vx, vy });
  run.press();
  for (let i = 0; i < 120 && (run.hook < 0 || run.catchLeft > 0); i++) run.step();
  return run;
};

test('a clean catch keeps all speed', () => {
  const run = hold(780, -626);
  assert.equal(run.quality, 1);
  assert.ok(Math.abs(run.speed - 1000) < 2);
});

test('a bad catch loses speed, but never more than the setting', () => {
  const run = hold(626, 780);
  assert.ok(run.speed < 700 && run.speed >= 1000 * (1 - FEEL.badCatchLoss) - 2);
});

test('the tap that starts a run is a clean catch', () => {
  const run = new Run({ ...FEEL }, 1);
  run.press();
  run.step();
  assert.equal(run.quality, 1);
  assert.ok(run.hook === 0);
});

test('swinging without hold weight or rope pull neither gains nor loses energy', () => {
  const run = new Run({ ...FEEL, ropePull: 0, holdWeight: 1, topSpeed: 9000, letGoAngle: 180 }, 1);
  run.press();
  while (run.catchLeft > 0 || run.hook < 0) run.step();
  const energy = () => run.speed ** 2 / 2 + FEEL.gravity * run.y;
  const before = energy();
  for (let i = 0; i < 100; i++) run.step();
  assert.ok(Math.abs(energy() / before - 1) < 0.02);
});

test('time slows and points rise above the high line', () => {
  const run = new Run({ ...FEEL }, 1);
  run.y = run.course.levelAt(0) + FEEL.highLine + 1200;
  run.vy = 0;
  for (let i = 0; i < 90; i++) run.step();
  const half = run.skyPoints;
  assert.ok(run.slow < 0.8 && half > 0);
  for (let i = 0; i < 45; i++) run.step();
  assert.ok((run.skyPoints - half) * 2 > half);
});

test('touching the ground ends the run', () => {
  const run = new Run({ ...FEEL }, 1);
  for (let i = 0; i < 480; i++) run.step();
  assert.ok(run.dead);
});

test('holding on never goes round in circles', () => {
  for (let seed = 1; seed <= 100; seed++) {
    const run = new Run({ ...FEEL }, seed);
    run.press();
    let above = 0;
    for (let i = 0; i < 240 * 6 && !run.dead; i++) {
      run.step();
      if (run.hook >= 0 && run.catchLeft <= 0 && run.y > run.course.ys[run.hook] + 300) above++;
    }
    assert.equal(above, 0, `seed ${seed}`);
  }
});

test('clean catches in a row build speed, a bad one resets the chain', () => {
  let fastest = 0;
  const run = play(FEEL, 3, { timing: 0.01, maxTime: 30, watch: (r) => { fastest = Math.max(fastest, r.topSpeed); } });
  assert.ok(fastest >= FEEL.topSpeed + 4 * FEEL.chainSpeed);
  run.release();
  Object.assign(run, { vx: 100, vy: 2000 });
  run.findNext();
  run.attach();
  assert.equal(run.topSpeed, FEEL.topSpeed);
});

test('a run changes: at least three kinds of land, points at uneven distances', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { course } = new Run({ ...FEEL }, seed);
    course.need(80);
    assert.ok(new Set(course.zones.map((z) => z.zone)).size >= 3);
    const gaps = course.xs.slice(1).map((x, i) => x - course.xs[i]);
    assert.ok(Math.max(...gaps) > 1.6 * Math.min(...gaps));
  }
});

test('every gap can be crossed from a dead stop', () => {
  for (let seed = 1; seed <= 200; seed++) {
    for (const i of [0, 1, 5, 20, 60, 150, 400]) assert.ok(deadHangHop(FEEL, seed, i), `seed ${seed} gap ${i}`);
  }
});

test('good timing survives, poor timing does not, and no crash is a trap', () => {
  const alive = (timing) => {
    let n = 0;
    for (let seed = 1; seed <= 40; seed++) if (!play(FEEL, seed, { timing, maxTime: 120 }).dead) n++;
    return n;
  };
  assert.equal(alive(0.03), 40);
  assert.ok(alive(0.2) < 10);
  for (let seed = 1; seed <= 40; seed++) assert.notEqual(lastEscape(FEEL, seed, { timing: 0.2, maxTime: 120 }), null);
});
