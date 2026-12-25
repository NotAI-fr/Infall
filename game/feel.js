// Every number that decides how Swing feels lives in this file.
// Distances are in world units: a phone screen shows 1900 to 4400 units across.

export const FEEL = {
  // Gravity
  gravity: 2700, // downward pull, units per second squared
  fallWeight: 1.8, // gravity multiplier on the way down

  // Rope
  ropeTime: 0.8, // length of the longest rope, in seconds of travel; shorter turns you harder
  ropeUp: 0.6, // the same on the way up, after the bottom
  ropeLow: 90, // the rope picks its length so the ball passes this far above the land
  slackTime: 0.4, // seconds an early hold may first fall on a slack rope,
  slackWeight: 2.4, // and how heavy the ball is meanwhile
  ropeLoad: 0.2, // seconds the rope takes to load up before it pulls fully
  grace: 0.14, // seconds the ball slides over the land before it counts, so a hold a blink late still saves it
  letGoAngle: 65, // degrees upward where the rope lets go by itself
  cutEarly: 10, // degrees before the bottom where letting go already counts as a cut
  cutWindow: 26, // degrees past the bottom where letting go still cuts the upward arc
  glide: 0.5, // gravity after a cut, going up and
  glideFall: 1.8, // coming down
  cutAngle: 10, // the low forward angle, over the land, that a cut sends you off at
  cutRise: 0, // extra degrees of a cut at full power, so your arcs grow with speed
  launchWindow: 24, // degrees after the cut window where letting go sends you up
  launchAngle: [30, 60], // the angle it sends you up at, from no power to full power
  powerFrom: 3000, // speed where launches start to gain power,
  powerFull: 5000, // and where they have it all
  close: 500, // the bottom of a swing must be this near the land to add speed

  // Speed
  startSpeed: 3800, // every run opens in a dive at this speed,
  startAngle: 55, // this many degrees down a mountainside
  topSpeed: 2600, // cruising speed; anything above it fades
  fallSpeed: 1.35, // launches and falls may carry this many times the cruising speed
  fade: 1.6, // share of the extra speed that fades per second
  surge: 1500, // burst of speed from a perfect cut, which then fades
  warmSpeed: 500, // extra cruising speed of a white-hot ball
  gameSpeed: 1, // speed of time itself

  // Fire (how it is earned and lost is in fire.js)
  fireSpeed: [800, 1500, 2200], // extra cruising speed while burning, by level
  fireSurge: 1.8, // surge at the moment the fire goes up a level, as a multiple
  fireWindow: 4, // extra degrees of cut window

  // Sky
  highLine: 1700, // height of the high line above the valleys
  skySlow: 0.92, // speed of time above the high line
};

// The numbers shown as sliders in the hidden panel.
export const SLIDERS = [
  { key: 'gravity', name: 'Gravity', min: 1000, max: 5000, step: 50 },
  { key: 'fallWeight', name: 'Fall weight', min: 1, max: 3, step: 0.1 },
  { key: 'ropeLoad', name: 'Rope stretch', min: 0.02, max: 0.5, step: 0.02 },
  { key: 'topSpeed', name: 'Cruising speed', min: 1200, max: 4000, step: 50 },
  { key: 'surge', name: 'Surge', min: 0, max: 2500, step: 50 },
  { key: 'gameSpeed', name: 'Game speed', min: 0.6, max: 1.6, step: 0.05 },
];

// Two shapes of swing to play back to back. Low skims the land in long flat
// glides; Deep climbs higher after each cut and drops further into the next.
export const SHAPES = {
  Low: { cutAngle: 10, cutRise: 0, glide: 0.5 },
  Deep: { cutAngle: 13, cutRise: 9, glide: 1 },
};
