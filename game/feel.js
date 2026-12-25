// Every number that decides how Swing feels lives in this file.
// Distances are in world units: a phone screen shows 1950 to 3000 units across, more in a launch.
// The base is 0.4.0 (versions/0.4.0.js); compare with it before changing these.

export const FEEL = {
  // Gravity
  gravity: 2400, // downward pull, units per second squared
  fallWeight: 2.2, // gravity multiplier on the way down
  cutRise: 1.4, // the same going up after a low cut, so the next swing comes soon
  launchRise: 1.15, // the same going up after a launch

  // Rope
  ropeGrip: 8000, // how hard the rope turns you; higher gives tighter swings
  ropeLoad: 0.15, // seconds the rope takes to load up before it pulls fully
  ropeMin: 420, // shortest and longest rope
  ropeMax: 3200,
  ropeTight: 0.3, // a late hook may tighten the rope to this share to skim the land; any later scrapes
  grace: 0.13, // seconds the ball slides over the land before it counts, so a hold a blink late still saves it
  letGoAngle: 65, // degrees upward where the rope lets go by itself
  cutEarly: 8, // degrees before the bottom where letting go already counts as a cut
  cutWindow: 26, // degrees past the bottom where letting go still cuts the upward arc
  cutAngle: 14, // the low forward angle, over the land, that a cut sends you off at
  steer: 0.1, // seconds a release takes to turn the ball to its new path, so there is no kink
  launchWindow: 24, // degrees after the cut window where letting go sends you up
  launchAngle: [30, 60], // the angle it sends you up at, from no power to full power
  powerFrom: 2500, // speed where launches start to gain power,
  powerFull: 3900, // and where they have it all
  close: 500, // the bottom of a swing must be this near the land to add speed

  // Speed
  startSpeed: 3000, // every run opens in a dive at this speed,
  startAngle: 55, // this many degrees down a mountainside
  topSpeed: 2200, // cruising speed; anything above it fades, except in a dive
  launchSpeed: 1.3, // a launch may carry this many times the cruising speed
  fade: 1.5, // share of the extra speed that fades per second
  surge: 1300, // burst of speed from a perfect cut, which then fades
  warmSpeed: 250, // extra cruising speed just before the ball catches fire
  gameSpeed: 1, // speed of time itself

  // Fire (how it is earned and lost is in fire.js)
  fireSpeed: [450, 800, 1200], // extra cruising speed while burning, by level
  fireSurge: 1.4, // surge at the moment the fire goes up a level, as a multiple
  fireWindow: 4, // extra degrees of cut window

  // Sky
  highLine: 1300, // height of the high line above the valleys
  skySlow: 0.88, // speed of time above the high line
};

// The numbers shown as sliders in the hidden panel.
export const SLIDERS = [
  { key: 'gravity', name: 'Gravity', min: 1000, max: 5000, step: 50 },
  { key: 'fallWeight', name: 'Fall weight', min: 1, max: 3.5, step: 0.1 },
  { key: 'ropeGrip', name: 'Rope grip', min: 3000, max: 12000, step: 250 },
  { key: 'ropeLoad', name: 'Rope stretch', min: 0.02, max: 0.5, step: 0.02 },
  { key: 'topSpeed', name: 'Cruising speed', min: 1200, max: 4000, step: 50 },
  { key: 'surge', name: 'Surge', min: 0, max: 2500, step: 50 },
  { key: 'gameSpeed', name: 'Game speed', min: 0.6, max: 1.6, step: 0.05 },
];
