// Wave: the movement of Tiny Wings. The ball slides over the hills without
// sticking to them, flies off the crests, and gets about ten times heavier while
// you hold. The numbers come from a published tutorial that rebuilds it, see the README.
//
// Two moves are ours. A tap as it touches the land skips it off, and a hold that
// would slam it into the land gets a rope that swings it onto the slope instead.
import { BALL } from './run.js';

const share = (v) => Math.min(1, Math.max(0, v));

export function step(run, dt) {
  const f = run.feel, w = f.waves, { unit, clock } = w;
  const g = w.gravity * unit * clock ** 2, dive = w.dive * unit * clock ** 2, v = unit * clock; // v: one of their metres per second
  run.time += dt;
  if (run.skid > 0) run.skid -= dt;

  const heavy = run.held && !run.armed && !run.spent;
  run.falls = heavy && !run.riding; // the lines above the ball show the weight
  const damp = 1 - w.drag * clock * dt;
  run.vx = Math.max(w.slowest * v, run.vx * damp + (heavy ? dive * w.forward * dt : 0));
  run.vy = Math.max(-w.fastestFall * v, run.vy * damp - g * dt);
  run.roped = false;
  if (heavy) {
    if (run.riding || !round(run, w, dt)) run.vy = Math.max(-w.fastestFall * v, run.vy - dive * dt);
  }
  run.x += run.vx * dt;
  run.y += run.vy * dt;

  const under = run.land.ground(run.x) + BALL;
  if (run.y > under) {
    if (run.y > under + 25) {
      if (run.riding) run.flewAt = run.time;
      run.riding = false;
    }
  } else land(run, w, v, under);

  const s = run.speed / v; // in their metres per second
  const goal = share((s - w.calm) / (w.full - w.calm)) * f.mostPace;
  run.pace += (goal - run.pace) * Math.min(1, dt * (goal > run.pace ? 1.8 : 0.2));
  burn(run);
  if (run.pace > f.hitPace) run.bare = false;
  run.land.stretch = 1 + w.stretch * Math.min(1, run.pace);
  if (run.x > run.far) {
    run.miles += ((run.x - run.far) / 100) * (0.25 + run.pace);
    run.far = run.x;
  }
}

// Fire follows the speed, one stage at a time.
function burn(run) {
  const f = run.feel;
  if (run.pace >= (f.fire[run.stage] ?? Infinity)) {
    run.stage++;
    run.tell?.('ignite', run.stage / f.fire.length);
  } else if (run.stage && run.pace < f.fire[run.stage - 1] - f.fireHold) {
    run.stage--;
    run.tell?.('cool', run.stage / f.fire.length);
  }
}

// How fast the ball closes in on the land under it, square to its surface.
function closing(run, x = run.x) {
  const slope = run.land.slopeAt(x), n = Math.hypot(1, slope);
  return (run.vx * slope - run.vy) / n;
}

// The rope: only while a held ball is about to hit the land hard. It turns the
// path along the land and keeps the speed, as far as its strength goes.
function round(run, w, dt) {
  const v = w.unit * w.clock, gap = Math.max(1, run.height - BALL), hit = closing(run, run.x + run.vx * 0.05);
  if (hit < w.soft * v) return false;
  const need = hit ** 2 / (2 * gap), most = w.rope * w.unit * w.clock ** 2;
  if (need < most * 0.55 && !run.wasRoped) return false;
  const turn = (Math.min(need, most) / run.speed) * dt, c = Math.cos(turn), s = Math.sin(turn), { vx, vy } = run;
  run.vx = vx * c - vy * s;
  run.vy = vy * c + vx * s;
  if (!run.wasRoped) run.tell?.('hook', 0.5);
  run.roped = run.wasRoped = true;
  run.rope = Math.min(2600, run.speed ** 2 / Math.min(need, most));
  const a = Math.atan2(run.vy, run.vx);
  run.cx = run.x - Math.sin(a) * run.rope;
  run.cy = run.y + Math.cos(a) * run.rope;
  return true;
}

// On the land: what goes into it is lost, the rest slides on. Nothing holds it there.
function land(run, w, v, under) {
  const f = run.feel, hit = closing(run), slope = run.land.slopeAt(run.x), n = Math.hypot(1, slope), tx = 1 / n, ty = slope / n;
  run.y = under;
  if (run.armed) return skip(run, w, v, Math.max(0, hit));
  if (hit <= 0) return;
  const fresh = !run.riding, was = run.speed;
  const along = Math.max(w.slowest * v, run.vx * tx + run.vy * ty - w.rub * hit);
  run.vx = tx * along;
  run.vy = ty * along;
  run.wasRoped = false;
  run.riding = true;
  if (!fresh) return;
  run.hit = hit;
  run.touchedAt = run.time;
  run.skid = f.skipLate;
  const lost = 1 - along / was, flown = run.time - run.flewAt;
  if (flown < 0.12) return;
  run.moves++;
  if (lost > w.slam && hit > w.hard * v) {
    run.tell?.('tumble', run.pace / f.mostPace);
    run.skips = run.smooth = 0;
    run.pace *= w.slamPace;
    if (run.bare) return run.end();
    run.bare = run.pace < f.hitPace;
    run.skid = 0;
  } else if (lost < w.clean && flown > 0.25) {
    run.good++;
    run.smooth++;
    run.edge = share(hit / (w.hard * v));
    run.bonus += Math.round(10 * Math.min(10, run.smooth) * (1 + 2 * run.pace));
    run.tell?.('good', run.edge);
  }
}

// Off the land at once. What would have gone into the land comes back as speed.
function skip(run, w, v, hit) {
  const f = run.feel, slope = Math.atan(run.land.slopeAt(run.x)), calm = run.quiet > w.quiet;
  const hard = share(hit / (w.hardest * v)), kick = calm ? (w.kick[0] + (w.kick[1] - w.kick[0]) * hard) * v : 0;
  const speed = Math.max(w.slowest * v, run.vx * Math.cos(slope) + run.vy * Math.sin(slope)) + kick;
  const up = slope + Math.min(0.5, (w.hop * v) / speed);
  run.vx = Math.cos(up) * speed;
  run.vy = Math.sin(up) * speed;
  run.armed = run.riding = run.wasRoped = false;
  run.spent = run.held;
  run.skid = 0;
  run.flewAt = run.time;
  if (!calm) return run.tell?.('hop', 0.3);
  run.skips++;
  run.good++;
  run.mostSkips = Math.max(run.mostSkips, run.skips);
  run.bonus += Math.round((10 + 40 * hard) * (1 + 2 * run.pace));
  run.tell?.('skip', hard);
  if (hard > w.blow) run.tell?.('blow', hard);
}

export function press(run) {
  run.held = true;
  run.spent = false;
  run.quiet = run.time - run.heldAt;
  run.heldAt = run.time;
  const w = run.feel.waves, v = w.unit * w.clock;
  if (run.riding && run.skid > 0) skip(run, w, v, run.hit);
  else if (!run.riding) {
    const hit = closing(run, run.x + run.vx * run.feel.skipEarly * 0.7);
    if (hit > 0 && (run.height - BALL) / hit < run.feel.skipEarly) run.armed = true;
  }
}

export function release(run) {
  run.held = run.spent = run.wasRoped = false;
}
