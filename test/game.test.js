import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEL } from '../game/feel.js';
import { Run } from '../game/physics.js';
import { play, deadHangHop, lastEscape } from '../sim/bots.js';

const hold = (vx, vy) => { // ball below and left of the first point
  const run = new Run({ ...FEEL, gravity: 0, ropePull: 0 }, 1);
  Object.assign(run, { vx, vy });
  run.press();
  for (let i = 0; i < 120 && (run.hook < 0 || run.catchLeft > 0); i++) run.step();
  return run;
};

test('a clean catch keeps all speed', () => {
  const run = hold(838, -545);
  assert.equal(run.quality, 1);
  assert.ok(Math.abs(run.speed - 1000) < 2);
});

test('a bad catch loses speed, but never more than the setting', () => {
  const run = hold(545, 838);
  assert.ok(run.speed < 700 && run.speed >= 1000 * (1 - FEEL.badCatchLoss) - 2);
});

test('the tap that starts a run is a clean catch', () => {
  const run = new Run({ ...FEEL }, 1);
  run.press();
  run.step();
  assert.equal(run.quality, 1);
  assert.ok(run.hook === 0);
});

test('swinging without rope pull neither gains nor loses energy', () => {
  const run = new Run({ ...FEEL, ropePull: 0 }, 1);
  run.press();
  while (run.catchLeft > 0 || run.hook < 0) run.step();
  const energy = () => run.speed ** 2 / 2 + FEEL.gravity * run.y;
  const before = energy();
  for (let i = 0; i < 240; i++) run.step();
  assert.ok(Math.abs(energy() / before - 1) < 0.02);
});

test('time slows and points rise above the high line', () => {
  const run = new Run({ ...FEEL }, 1);
  run.y = FEEL.highLine + 900;
  run.vy = 0;
  for (let i = 0; i < 120; i++) run.step();
  const half = run.skyPoints;
  assert.ok(run.slow < 0.8 && half > 0);
  for (let i = 0; i < 60; i++) run.step();
  assert.ok((run.skyPoints - half) * 2 > half);
});

test('touching the ground ends the run', () => {
  const run = new Run({ ...FEEL }, 1);
  for (let i = 0; i < 480; i++) run.step();
  assert.ok(run.dead);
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
