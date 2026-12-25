// Every number that decides how Swing feels lives in this file.
// Distances are in world units: a phone screen is about 1150 units wide.

export const FEEL = {
  // Gravity
  gravity: 2300, // downward pull, units per second squared
  dive: 1.8, // gravity multiplier while holding above the next point

  // Rope
  ropePull: 120, // how fast the rope shortens while held, units per second
  ropeMin: 200, // the rope never pulls shorter than this
  ropeRescue: 450, // faster shortening when the swing would scrape the ground
  cleanAngle: 28, // degrees between movement and swing arc that still count as clean
  badCatchLoss: 0.45, // share of speed lost in the worst possible catch
  catchTime: 0.09, // seconds a catch takes to bend the path onto the arc

  // Speed
  startSpeed: 1050,
  topSpeed: 2000, // above this, extra speed bleeds off gently
  gameSpeed: 1, // speed of time itself

  // Sky
  highLine: 1220, // height of the high line
  skySlow: 0.72, // speed of time above the high line
};

// The numbers shown as sliders in the hidden panel.
export const SLIDERS = [
  { key: 'gravity', name: 'Gravity', min: 800, max: 3200, step: 50 },
  { key: 'dive', name: 'Dive weight', min: 1, max: 3, step: 0.1 },
  { key: 'ropePull', name: 'Rope pull', min: 0, max: 400, step: 10 },
  { key: 'cleanAngle', name: 'Clean catch angle', min: 10, max: 60, step: 1 },
  { key: 'badCatchLoss', name: 'Bad catch loss', min: 0, max: 0.9, step: 0.05 },
  { key: 'topSpeed', name: 'Top speed', min: 1000, max: 3000, step: 50 },
  { key: 'gameSpeed', name: 'Game speed', min: 0.6, max: 1.6, step: 0.05 },
];
