// Every number that decides how Swing feels lives in this file.
// Distances are in world units: a phone screen shows 1900 to 4400 units across.

export const FEEL = {
  // Gravity
  gravity: 2700, // downward pull, units per second squared
  fallWeight: 1.8, // gravity multiplier on the way down

  // Rope
  ropeGrip: 6200, // how hard the rope turns you; higher gives tighter swings
  ropeLoad: 0.2, // seconds the rope takes to load up before it pulls fully
  ropeMin: 420, // shortest and longest rope
  ropeMax: 3200,
  ropeTight: 0.3, // a late hook may tighten the rope to this share to skim the land
  letGoAngle: 65, // degrees upward where the rope lets go by itself
  cutWindow: 26, // degrees past the bottom where letting go still cuts the upward arc
  cutAngle: 13, // the low forward angle, over the land, that a cut sends you off at
  close: 500, // the bottom of a swing must be this near the land to add speed

  // Speed
  startSpeed: 1800,
  topSpeed: 2600, // cruising speed; anything above it fades
  fallSpeed: 1.35, // launches and falls may carry this many times the cruising speed
  fade: 1.6, // share of the extra speed that fades per second
  surge: 1350, // burst of speed from a good move, which then fades
  chainSpeed: 80, // each good move in a row raises the cruising speed this much
  chainMax: 8, // good moves in a row that still add cruising speed
  gameSpeed: 1, // speed of time itself

  // Heat: a streak of good moves sets the ball on fire
  heatAt: 4, // good moves in a row that light it
  heatSpeed: 900, // extra cruising speed while it burns
  heatWindow: 10, // extra degrees of cut window

  // Sky
  highLine: 1700, // height of the high line above the valleys
  skySlow: 0.92, // speed of time above the high line
};

// The numbers shown as sliders in the hidden panel.
export const SLIDERS = [
  { key: 'gravity', name: 'Gravity', min: 1000, max: 5000, step: 50 },
  { key: 'fallWeight', name: 'Fall weight', min: 1, max: 3, step: 0.1 },
  { key: 'ropeGrip', name: 'Rope grip', min: 3000, max: 12000, step: 250 },
  { key: 'ropeLoad', name: 'Rope stretch', min: 0.02, max: 0.5, step: 0.02 },
  { key: 'topSpeed', name: 'Cruising speed', min: 1200, max: 4000, step: 50 },
  { key: 'surge', name: 'Surge', min: 0, max: 2500, step: 50 },
  { key: 'heatSpeed', name: 'Heat speed', min: 0, max: 2500, step: 50 },
  { key: 'gameSpeed', name: 'Game speed', min: 0.6, max: 1.6, step: 0.05 },
];
