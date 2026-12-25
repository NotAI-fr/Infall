// A simulated player that only knows what a person could know. It sees the
// land through the game's own camera, a moment late, judges time roughly,
// and its thumb is early or late by a random amount.
import { Run, STEP } from '../game/run.js';
import { Camera } from '../game/camera.js';

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x9e3779b9) >>> 0;
    let t = Math.imul(s ^ (s >>> 16), 0x21f0aaad);
    t = Math.imul(t ^ (t >>> 15), 0x735a2d97);
    return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}

const EYES = 0.25; // seconds between seeing something and acting on it

// thumb: usual timing error in seconds. lead: how long before the ground this
// player likes to hold. climb: how often it goes for height when on fire.
export function playAsPerson(feel, seed, { thumb = 0.09, lead = 0.42, climb = 0.3, maxTime = 90, w = 360, h = 760, watch }) {
  const run = new Run(feel, seed);
  const r = rng(seed * 7919 + 13);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const camera = new Camera(run, w, h);
  let seen = 0; // seconds the coming landing has been in view
  let error = gauss() * thumb;
  let up = false;
  let n = 0;
  run.press();
  while (!run.dead && run.time < maxTime) {
    if (n++ % 4 === 0) {
      camera.update(run, run.x, STEP * 4, w, h);
      if (run.held && !run.hooked) { run.release(); error = gauss() * thumb; seen = 0; }
      if (run.held) {
        const aim = up ? run.window + feel.launchWindow * 0.4 : run.window * 0.35;
        const turning = run.speed / (run.rope || run.reach);
        const angle = run.angle - Math.atan(run.land.slopeAt(run.x));
        if (run.slack < 0 && angle >= aim / 57.3 + error * turning) { run.release(); error = gauss() * thumb; seen = 0; }
      } else if (!run.emerging) {
        const spot = run.landing();
        const visible = camera.sx(spot.x) < w * 0.97 && camera.sy(run.land.ground(spot.x)) < h;
        seen = visible ? seen + STEP * 4 : 0;
        // Without sight of the landing it is a guess, and a far worse one.
        const off = seen > EYES ? error : error * 3;
        if (run.vy < 0 && spot.time <= lead + off) { run.press(); error = gauss() * thumb; up = run.heat && r() < climb; }
        watch?.(run, camera, { spot, visible });
      }
    }
    run.step(STEP);
    watch?.(run, camera, null);
  }
  return run;
}
