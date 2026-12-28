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

test('one late picture never makes the ball jump, and changes nothing after it', () => {
  for (const [gap, most] of [[1000 / 120, 25], [1000 / 90, 25], [1000 / 60, 37]]) {
    const [c, now] = running(gap);
    assert.ok(c.frame(now + 150) <= most / 1000, `${gap}`);
    near(c.frame(now + 150 + gap), gap / 1000);
  }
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
