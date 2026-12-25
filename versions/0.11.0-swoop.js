// Saved feel: Swoop from 0.11.0, 2026-12-25. David: "2 is also good". Full code: commit 441438c.
// Distances are in world units: a phone screen shows 2500 to 3700 units across, more in a launch.

export const FEEL = {
  // Gravity
  gravity: 2700, // downward pull, units per second squared; the rest multiplies it
  launchRise: 1.6, // going up after a launch
  fallWeight: 2.6, // falling after a launch

  // Rope
  ropeTime: 0.35, // length of the longest rope, in seconds of travel; shorter turns you harder
  ropeUp: 0.5, // the same on the way up, after the bottom
  ropeLow: 90, // the rope picks its length so the ball passes this far above the land
  slackTime: 0.4, // seconds an early hold may first fall on a slack rope,
  slackWeight: 4, // and how heavy the ball is meanwhile: a hold is a plunge
  ropeLoad: 0.08, // seconds the rope takes to load up before it pulls fully
  grace: 0.14, // seconds the ball slides over the land before it counts, so a hold a blink late still saves it
  letGoAngle: 65, // degrees upward where the rope lets go by itself
  cutEarly: 10, // degrees before the bottom where letting go already counts as a cut
  cutWindow: 26, // degrees past the bottom where letting go still cuts the upward arc
  glide: 1.8, // going up after a cut
  glideFall: 2.6, // coming down after a cut
  steer: 0.14, // seconds a release takes to turn the ball to its new path, so there is no kink
  cutAngle: 14, // the low forward angle, over the land, that a cut sends you off at
  cutRise: 0, // extra degrees of a cut at full power, so your arcs grow with speed
  launchWindow: 24, // degrees after the cut window where letting go sends you up
  launchAngle: [30, 60], // the angle it sends you up at, from no power to full power
  powerFrom: 2700, // speed where launches start to gain power,
  powerFull: 4500, // and where they have it all
  close: 500, // the bottom of a swing must be this near the land to add speed

  // Speed
  startSpeed: 3800, // every run opens in a dive at this speed,
  startAngle: 55, // this many degrees down a mountainside
  topSpeed: 2600, // cruising speed; anything above it fades
  fallSpeed: 1.35, // launches and falls may carry this many times the cruising speed
  fade: 1.6, // share of the extra speed that fades per second
  surge: 1200, // burst of speed from a perfect cut, which then fades
  warmSpeed: 500, // extra cruising speed of a white-hot ball
  gameSpeed: 1, // speed of time itself

  // Fire (how it is earned and lost is in fire.js)
  fireSpeed: [500, 950, 1400], // extra cruising speed while burning, by level
  fireSurge: 1.8, // surge at the moment the fire goes up a level, as a multiple
  fireWindow: 4, // extra degrees of cut window

  // View
  near: 2500, // world units across an upright screen at low speed,
  far: 3500, // and at full speed; less shows more weight and speed, more shows further ahead
  ahead: 0.5, // seconds of travel that always fit in front of the ball

  // Sky
  highLine: 1700, // height of the high line above the valleys
  skySlow: 0.92, // speed of time above the high line
};

// What Swoop changes in the numbers above.
export const SWOOP = { ropeTime: 0.5, cutAngle: 30, glide: 2, glideFall: 3, near: 2600, far: 3700 };
