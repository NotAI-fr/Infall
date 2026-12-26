// Weight: hold and the ball is heavy, let go and it is light, tap as it touches
// the land and it skips. Holding in the air throws the ball down, and letting go
// as it hits skips it off, just as a tap does. Holding on through the touch
// rides the land, letting go on the way up a slope launches off it.
import { BALL } from './run.js';

const share = (v) => Math.min(1, Math.max(0, v));

export function weigh(run, dt) {
  const f = run.feel, w = f.heavy;
  if (run.skid > 0) { // touched while light: a moment in which a tap still skips
    run.skid -= dt;
    follow(run, run.speed, dt);
    if (run.skid <= 0) run.tumble();
    return;
  }
  // The weight comes and goes over a few hundredths of a second. Right after a
  // skip it waits a little, so the end of a tap is not a throw.
  // After a miss it stays light until it lands, so a hasty press costs nothing.
  const down = run.held && !run.armed && !run.dazed && run.time > run.lightTo;
  if (down && !run.thrownAt) {
    run.thrownAt = run.time;
    if (!run.riding) run.tell?.('heavy', 0.5);
  }
  run.load += ((down ? 1 : 0) - run.load) * share(dt / w.ease);
  if (run.riding) return ride(run, dt);

  const angle = Math.atan2(run.vy, run.vx);
  run.vy -= run.pull * (run.vy < 0 ? f.fallWeight : 1) * dt;
  run.vy -= run.load * run.pull * f.heaviness * share((angle + w.steepest) / 0.25) * dt;
  run.x += run.vx * dt;
  run.y += run.vy * dt;
  run.swing.angle = Math.atan2(run.vy, run.vx);
  if (run.height <= BALL) run.touch();
}

function follow(run, speed, dt) {
  const land = Math.atan(run.slope(run.x));
  run.vx = Math.cos(land) * speed;
  run.vy = Math.sin(land) * speed;
  run.x += run.vx * dt;
  run.y = run.land.ground(run.x) + BALL;
  run.swing.angle = land;
}

// Heavy on the land: it follows every shape, faster downhill, slower on the rest.
function ride(run, dt) {
  if (run.slam >= 0 && run.time - run.rideAt > run.window.late) settle(run);
  if (run.dead) return;
  const f = run.feel, w = f.heavy, fall = -Math.sin(Math.atan(run.slope(run.x)));
  const speed = Math.max(w.slowest, run.speed + (run.pull * f.heaviness * w.slide * fall - w.rub * run.speed) * dt);
  run.pace = Math.min(f.mostPace, Math.max(0, run.pace + (w.gain * fall - w.lose) * dt));
  run.bonus += Math.max(0, fall) * speed * w.pay * (1 + 4 * run.pace) * dt;
  follow(run, speed, dt);
}

// Still down when the skip is over: now a hard landing costs what it costs.
function settle(run) {
  const f = run.feel, w = f.heavy, flop = run.slam;
  run.slam = -1;
  if (run.bare && flop > 0.6) return run.end();
  if (flop > 0.3) run.skips = 0;
  run.pace *= 1 - w.flop * flop;
  if (flop > 0.6) run.bare = run.pace < f.hitPace;
}

// Leaves the land at this angle, or as much steeper or flatter as it takes to
// be in the air for a time a thumb can follow.
function leave(run, speed, up, least, most) {
  const land = Math.atan(run.slope(run.x)), go = (angle) => {
    run.vx = Math.cos(angle) * speed;
    run.vy = Math.sin(angle) * speed;
  };
  const { held } = run;
  run.riding = run.held = false; // judged as a free flight
  go(up);
  while (up < land + 0.6 && run.landing(least)) go(up += 0.03);
  while (up > land + 0.1 && !run.landing(most)) go(up -= 0.03);
  run.held = held;
}

export function press(run) {
  run.thrownAt = 0;
  if (run.armed) return; // the skip is coming already
  run.quiet = Math.max(run.time - run.pressed[0], run.pressed[0] - run.pressed[1]); // a throw and its tap may be close, drumming always is
  run.pressed = [run.time, run.pressed[0]];
  if (run.skid > 0) leap(run);
  else if (!run.riding && run.landing(run.slung ? run.feel.slingEarly : run.window.early)) {
    run.armed = true;
    run.tell?.('hook', 0.5);
  }
}

export function letGo(run) {
  const w = run.feel.heavy, thrown = run.load > 0.5 && run.time - run.thrownAt >= w.throwLeast;
  if (thrown && !run.riding) run.slung = true;
  if (thrown && run.riding && run.slam >= 0) return leap(run);
  if (thrown && !run.riding && run.landing(run.window.early * w.letGo)) {
    run.armed = true;
    return;
  }
  if (!run.riding) return;
  if (run.slam >= 0) settle(run);
  if (run.dead) return;
  const land = Math.atan(run.slope(run.x));
  run.load = 0;
  leave(run, run.speed, land + w.hop, w.air[1], w.air[2]);
  if (land > 0.05) run.tell?.('launch', share(land / 0.35));
}

export function touch(run) {
  const f = run.feel, w = f.heavy;
  run.into = run.incidence;
  run.hit = run.speed * Math.sin(Math.max(0, run.into) * Math.PI / 180); // how hard it hits
  run.y = run.land.ground(run.x) + BALL;
  if (run.armed || run.opening) return leap(run); // every run opens with one
  if (run.held && (run.load > 0.2 || run.dazed)) {
    const flop = share((run.hit - w.soft) / w.hard);
    run.riding = true;
    run.rideAt = run.time;
    run.slung = false;
    run.slam = run.dazed ? 0 : flop;
    run.dazed = false;
    run.tell?.('slam', flop);
    return follow(run, run.speed * Math.cos(Math.max(0, run.into) * Math.PI / 180), 0);
  }
  run.skid = run.window.late;
  follow(run, run.speed, 0);
}

// The skip: a kick right at the touch, harder the harder it came in.
function leap(run) {
  const f = run.feel, w = f.heavy;
  const hard = share((run.hit - w.soft) / w.hard);
  const speed = Math.max(w.slowest, run.riding ? run.speed : Math.sqrt(Math.max(1, run.speed ** 2 - run.hit ** 2))); // what went into the land comes back as the kick
  const up = Math.atan(run.slope(run.x)) + Math.min(0.35, f.skipUp / speed);
  const calm = run.opening || run.quiet > w.quiet; // drumming on the screen only hops
  run.opening = run.armed = run.dazed = run.slung = false;
  run.slam = -1;
  run.skid = run.load = run.fell = 0;
  run.lightTo = run.time + w.light;
  run.thrownAt = 0;
  leave(run, speed, up, w.air[0], w.air[2]);
  if (!calm) {
    run.skips = 0;
    run.tell?.('hop', 0.3);
    return;
  }
  run.skips++;
  run.mostSkips = Math.max(run.mostSkips, run.skips);
  run.skipped = true;
  run.edge = 1;
  run.kick = w.kick[0] + (w.kick[1] - w.kick[0]) * hard;
  run.burst += f.skipKick * run.kick;
  const had = run.pace, most = w.most[0] + (w.most[1] - w.most[0]) * hard;
  run.judge(true, Math.max(had, most)); // soft skips are safe, but only hard ones lead to the top
  run.tell?.('skip', Math.min(1, 0.25 + 0.75 * hard));
}
