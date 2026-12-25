// Saved feel: 0.4.0, 2026-12-25. David: "it feels better", and after playing it next to 0.11.0: "Earlier is good and it has something", "u can actually tell what's happening". Full code: commit 854a337.
// Distances are in world units: a phone screen shows 1950 to 3000 units across.

export const FEEL = {
  // Gravity
  gravity: 2400, // downward pull, units per second squared
  fallWeight: 1.8, // gravity multiplier on the way down

  // Rope
  ropeGrip: 7000, // how hard the rope turns you; higher gives tighter swings
  ropeLoad: 0.2, // seconds the rope takes to load up before it pulls fully
  ropeMin: 420, // shortest and longest rope
  ropeMax: 2400,
  ropeTight: 0.3, // a late hook may tighten the rope to this share to skim the land
  letGoAngle: 65, // degrees upward where the rope lets go by itself
  cutWindow: 26, // degrees past the bottom where letting go still cuts the upward arc
  cutAngle: 15, // the low forward angle, over the land, that a cut sends you off at
  lateAngle: 45, // letting go later than this ends the chain
  close: 500, // the bottom of a swing must be this near the land to add speed

  // Speed
  startSpeed: 1800,
  topSpeed: 2200, // cruising speed; anything above it fades, except in a dive
  fade: 1.5, // share of the extra speed that fades per second
  surge: 900, // burst of speed from a good cut, which then fades
  chainSpeed: 80, // each good cut in a row raises the cruising speed this much
  chainMax: 8, // good cuts in a row that still add cruising speed
  gameSpeed: 1, // speed of time itself

  // Sky
  highLine: 1900, // height of the high line above the valleys
  skySlow: 0.85, // speed of time above the high line
};

// The numbers shown as sliders in the hidden panel.
export const SLIDERS = [
  { key: 'gravity', name: 'Gravity', min: 1000, max: 5000, step: 50 },
  { key: 'fallWeight', name: 'Fall weight', min: 1, max: 3, step: 0.1 },
  { key: 'ropeGrip', name: 'Rope grip', min: 3000, max: 12000, step: 250 },
  { key: 'ropeLoad', name: 'Rope stretch', min: 0.02, max: 0.5, step: 0.02 },
  { key: 'topSpeed', name: 'Cruising speed', min: 1200, max: 4000, step: 50 },
  { key: 'surge', name: 'Surge', min: 0, max: 2000, step: 50 },
  { key: 'gameSpeed', name: 'Game speed', min: 0.6, max: 1.6, step: 0.05 },
];

// From game/land.js
export const ZONES = [
  { name: 'dunes', slope: -0.05, wave: 7000, tall: 480 },
  { name: 'canyon', slope: -0.04, wave: 9000, tall: 760 },
  { name: 'peaks', slope: -0.04, wave: 6000, tall: 460 },
  { name: 'descent', slope: -0.13, wave: 8000, tall: 440 },
];
