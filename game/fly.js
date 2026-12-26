// The swing without a rope. The ball falls, and holding turns its path upward.
// Three forces do everything, so whatever they allow is allowed:
//   weight: the same on the way up and down. Falling gives speed, climbing costs it.
//   lift: only while held. It pushes square to the path, so it bends it without
//     slowing the ball, and it needs speed: slow balls hardly curve.
//   air: near the land it is thick. It carries part of a fast ball's weight,
//     takes the edge off a fall and gives lift more to push against. High up it
//     is thin, so holding on cannot climb for ever.
import { BALL } from './run.js';

const share = (v) => Math.min(1, Math.max(0, v));

export function fly(run, dt) {
  const f = run.feel, c = f.curve;
  const slope = run.slope(run.x), gap = Math.max(0, run.height - BALL), was = run.vy - run.vx * slope;
  const thick = Math.exp(-gap / c.deep) * f.airCushion;
  const grow = run.pull / f.gravity; // weight and lift grow alike with your cruising speed
  const flow = share((run.speed / run.topSpeed) ** 2 * Math.exp(-Math.max(0, gap - c.thin) / c.thin)); // high up the air is thin

  // The lift comes on and goes off over a few hundredths of a second.
  run.load += ((run.held || run.opening ? 1 : 0) - run.load) * share(dt / c.ease);
  let angle = Math.atan2(run.vy, run.vx);
  const steep = angle - Math.atan(slope);
  const lift = run.load * f.curveLift * grow * flow * (1 + c.grip * thick) * share((c.steepest - steep) / 0.4);
  let speed = run.speed * (1 - c.drag * run.load * share(steep / 0.3) * dt); // hanging on while climbing costs speed
  angle += (lift / speed) * dt;
  run.vx = Math.cos(angle) * speed;
  run.vy = Math.sin(angle) * speed;

  const weight = run.pull * c.weight;
  run.vy += (thick * (c.carry * weight * flow + c.damp * (was < 0 ? -was : -was / 2)) - weight) * dt;
  if (run.vx < run.topSpeed && !run.held) run.vx += (run.topSpeed - run.vx) * share(c.drive * dt);
  run.x += run.dash * dt;
  run.y += run.vy * dt;
  run.swing.angle = Math.atan2(run.vy, run.vx);

  const now = run.vy - run.vx * run.slope(run.x);
  run.sank = Math.max(run.sank, -now); // the fastest fall since the last bottom
  if (now >= 0 && was < 0) turned(run);
  if (run.opening && steep > 0.2) run.opening = false; // from here it is yours
  if (run.height <= BALL) land(run, now);
}

// The bottom of a curve: the lower it is and the harder the fall it came out of,
// the more speed it gives, right there.
function turned(run) {
  const f = run.feel, { sank } = run;
  run.sank = 0;
  if (run.load < 0.3) return;
  run.lowest = run.height;
  const low = share(1 - (run.height - BALL - 25) / (f.close - BALL));
  run.edge = low ** 1.4 * share(sank / (f.curve.full * Math.sqrt(run.pull / f.gravity)));
  if (run.opening) run.tell?.('bottom', 1);
  else if (sank > f.curve.least) {
    run.tell?.('bottom', share(run.speed / 6000) * share(sank / 2000));
    if (low > 0) {
      run.judge(true);
      run.tell?.('good', run.edge);
      if (run.edge >= f.razor) run.tell?.('razor', run.edge);
    }
  }
}

// A steep landing ends the run. A shallow one, or one you were already pulling
// out of, scrapes: it costs speed, and a second one too soon ends the run.
function land(run, sink) {
  const f = run.feel;
  if (run.bare || (!run.held && -sink > f.curve.hard)) return run.end();
  run.tell?.('scrape', run.pace / f.mostPace);
  run.pace *= f.scrape;
  run.bare = run.pace < f.hitPace;
  run.skimmedAt = run.time;
  run.streak = run.sank = 0;
  run.vx *= f.hitSpeed;
  run.y = run.land.ground(run.x) + BALL + 1;
  run.vy = run.vx * run.slope(run.x) + f.curve.bounce; // the land throws it back a little
}
