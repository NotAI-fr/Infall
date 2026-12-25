// Simulated players. They decide like a person: they see the ball, pick a
// moment, and their thumb lands early or late by a random amount.
import { Run, STEP } from '../game/physics.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x9e3779b9) >>> 0;
    let t = Math.imul(s ^ (s >>> 16), 0x21f0aaad);
    t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

// Would the ball be too low to be saved soon?
const sinking = (run) => run.vy < 0 && run.height + run.vy * 0.15 < 420;

// timing: typical thumb error in seconds. aim: how far past the point to let go, degrees.
export function play(feel, seed, { timing, aim = 45, maxTime = 600, watch }) {
  const run = new Run(feel, seed);
  run.press(); // the tap that starts a run also hooks the first point
  const r = rng(seed * 7919 + 13);
  let act = -1; // when the decided action happens
  let error = 0;
  let decided = false;
  const plan = () => { decided = false; error = Math.abs(gauss(r)) * timing; };
  plan();
  let target = aim + gauss(r) * timing * 60;
  while (!run.dead && run.time < maxTime) {
    if (!decided) {
      let go = false;
      if (!run.held) {
        go = (run.canHook() && run.catchAngle() < feel.cleanAngle * 0.8) || sinking(run);
      } else if (run.hook >= 0 && run.catchLeft <= 0) {
        const dx = run.x - run.course.xs[run.hook];
        const dy = run.course.ys[run.hook] - run.y;
        const past = (Math.atan2(dx, dy) * 180) / Math.PI;
        go = run.vx > 0 && past > target;
      }
      if (go) { decided = true; act = run.time + error; }
    }
    if (decided && run.time >= act) {
      if (run.held) { run.release(); target = aim + gauss(r) * timing * 60; } else run.press();
      plan();
    }
    run.step(STEP);
    if (watch) watch(run);
  }
  return run;
}

// Hangs at rest under point i, lets go, and tries to catch the next one.
export function deadHangHop(feel, seed, i) {
  const run = new Run(feel, seed);
  run.course.need(i + 4);
  run.next = i;
  run.x = run.course.xs[i];
  run.y = run.course.ys[i] - Math.min(feel.ropeRest, run.course.ropes[i]);
  run.vx = run.vy = 0;
  run.press();
  let t = 0;
  while (!run.dead && t < 6) {
    run.step(STEP);
    t += STEP;
    if (run.x > run.course.xs[i + 1]) return true;
  }
  return false;
}

const copy = (run) => Object.assign(Object.create(Run.prototype), run);

// Replays a lost run and asks: how long before the crash could one release
// and one new hold still have carried the ball past it? Returns seconds, or null if never.
export function lastEscape(feel, seed, player) {
  const past = [];
  let n = 0;
  play(feel, seed, { ...player, watch: (r) => {
    if (n++ % 24 === 0) { past.push(copy(r)); if (past.length > 31) past.shift(); }
  } });
  const end = past.at(-1).time;
  for (const start of past.reverse()) {
    const lets = start.held ? [0, 0.1, 0.2, 0.3, 0.45, 0.6, 99] : [0];
    for (const letGo of lets) {
      for (let wait = 0; wait <= 1; wait += 0.1) {
        const run = copy(start);
        const t0 = run.time;
        let stage = start.held ? 0 : 1;
        while (!run.dead && run.time < end + 1) {
          if (stage === 0 && run.time >= t0 + letGo) { run.release(); stage = 1; }
          if (stage === 1 && run.time >= t0 + (start.held ? letGo : 0) + wait) { run.press(); stage = 2; }
          run.step(STEP);
        }
        if (!run.dead) return end - t0;
        if (letGo === 99) break;
      }
    }
  }
  return null;
}
