import test from 'node:test';
import assert from 'node:assert/strict';
import { Clock } from '../game/clock.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ${b}`);
// Pictures this many milliseconds apart. Returns the clock and the time of the last one.
const running = (gap, many = 300) => { const c = new Clock(); let now = 1000; c.start(now); for (let i = 0; i < many; i++) c.frame(now += gap); return [c, now]; };

test('even pictures count for all of their time, on a fast and on a slow phone', () => {
  for (const gap of [1000 / 120, 1000 / 90, 1000 / 60, 1000 / 30, 1000 / 22]) {
    const [c, now] = running(gap);
    near(c.frame(now + gap), gap / 1000);
  }
});

test('one late picture never makes the ball jump', () => {
  for (const [gap, most] of [[1000 / 120, 25], [1000 / 90, 25], [1000 / 60, 37]]) {
    const [c, now] = running(gap);
    assert.ok(c.frame(now + 150) <= most / 1000, `${gap}`);
  }
});

test('the time a late picture lost comes back, a little with every picture', () => {
  for (const gap of [1000 / 120, 1000 / 60, 1000 / 30]) {
    const [c, start] = running(gap);
    let now = start, played = 0;
    for (let i = 0; i < 3; i++) { // hitches close together, as before a landing
      played += c.frame(now += 60);
      for (let k = 0; k < 40; k++) {
        const dt = c.frame(now += gap);
        assert.ok(dt <= (1.3 * gap) / 1000 + 1e-9, `${gap} ${dt}`);
        played += dt;
      }
    }
    near(played, (now - start) / 1000);
    near(c.frame(now + gap), gap / 1000); // and then it runs as always
  }
});

test('nothing is owed for the time the game was put away', () => {
  const [c, now] = running(1000 / 60);
  c.frame(now + 5000);
  near(c.frame(now + 5000 + 1000 / 60), 1 / 60);
});

test('a touch pays nothing back', () => {
  const [c, now] = running(1000 / 60);
  c.frame(now + 100);
  near(c.touch(now + 110, now + 112), 0.01);
});

test('a touch counts from the moment it was made, however late the game hears of it', () => {
  const [c, now] = running(1000 / 60);
  near(c.touch(now + 45, now + 80), 0.045);
  near(c.touch(now + 60, now + 80), 0.015); // and letting go too
  near(c.frame(now + 80), 0.02); // only what is left
});

test('a touch never lies in the future or in the past, and time never runs back', () => {
  const [c, now] = running(1000 / 60);
  assert.equal(c.touch(now - 30, now + 5), 0);
  near(c.touch(now + 99, now + 5), 0.005);
  assert.equal(c.frame(now + 3), 0); // a picture is stamped a little before the touch it comes after
  near(c.frame(now + 20), 0.015);
});
