// Saved feel: Wave from 0.33.0, the movement of Tiny Wings. David: "This is js dune."
// Not the direction. Kept for its numbers; the physics are game/wave.js in commit 452a806.

export const WAVES = {
  unit: 124, // our units in one of their metres
  point: 3.875, // and in one of their points
  clock: 1.8,
  // theirs
  gravity: 7,
  dive: 63.7, // a force of 50 on a ball that weighs 0.785: what holding adds to gravity
  forward: 0.1, // share of it that pushes ahead
  drag: 0.1, // share of the speed lost per second
  rub: 0.2, // friction: share of what hits the land that is lost along it as well
  slowest: 9, // theirs is 5, which feels stuck here
  fastestFall: 40,
  steepest: 0.8, // slope of the steepest hill
  kinds: {
    rolls: { legs: 8, hills: [160, 80, 60, 40] }, // theirs: length, more length, height, more height
    swell: { legs: 6, hills: [270, 90, 110, 50] },
    chop: { legs: 6, hills: [120, 50, 36, 24] },
    falls: { legs: 4, hills: [340, 80, 60, 30], fall: 110 },
  },
  // ours
  start: { long: 5200, tall: 2500 }, // the slope a run opens on
  down: 0.03, // the land sinks this much per unit forward
  stretch: 0.6, // hills are this much bigger at full speed
  calm: 10, full: 34, // speeds at which the fire has nothing, and all of it
  rope: 90, // strongest pull of the rope
  soft: 3, // a softer hit needs no rope
  hard: 8, slam: 0.3, slamPace: 0.65, // a hit this fast that costs this share of the speed is a miss
  clean: 0.12, // a landing that costs less than this is smooth
  view: { fast: 0.35, high: 1.15, most: 1.8 }, // how far the view opens: at speed, for height, and at most
  hardest: 22, kick: [0.8, 5], hop: 5, blow: 0.45, quiet: 0.24,
};
export const WAVE = { waves: WAVES, plain: true, rush: true, spot: true, signs: true, startSpeed: 3600, startAngle: 0, skipEarly: 0.11, skipLate: 0.09, viewWide: 1950, windFull: 6500, hitPace: 0.25 };
