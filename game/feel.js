// Every number that decides how Swing feels lives in this file.
// Distances are in world units: a phone screen shows 1500 to 2200 units across.

export const FEEL = {
  // Gravity
  gravity: 2900, // downward pull, units per second squared
  holdWeight: 1.5, // gravity multiplier while holding on the way down

  // Rope
  letGoAngle: 80, // degrees past the point where the rope lets go by itself
  ropeRescue: 700, // slowest speed at which a rope too long for the ground shortens
  clearBy: 0.95, // angle before the bottom, in radians, where it should be short enough
  ropePull: 260, // how fast a nearly still ball is pulled up
  ropeRest: 320, // the pull stops at this length
  cleanAngle: 32, // degrees between movement and swing arc that still count as clean
  badCatchLoss: 0.45, // share of speed lost in the worst possible catch
  catchTime: 0.1, // seconds a catch takes to bend the path onto the arc

  // Speed
  startSpeed: 1300,
  topSpeed: 1700, // above this, extra speed bleeds off gently
  chainSpeed: 120, // each clean catch in a row raises the top speed this much
  chainKick: 90, // speed given at once by a clean catch
  chainMax: 8, // clean catches in a row that still add speed
  gameSpeed: 1, // speed of time itself

  // Sky
  highLine: 1800, // height of the high line above the land
  skySlow: 0.75, // speed of time above the high line
};

// The numbers shown as sliders in the hidden panel.
export const SLIDERS = [
  { key: 'gravity', name: 'Gravity', min: 1000, max: 4500, step: 50 },
  { key: 'holdWeight', name: 'Hold weight', min: 1, max: 3, step: 0.1 },
  { key: 'letGoAngle', name: 'Rope lets go at', min: 50, max: 120, step: 5 },
  { key: 'badCatchLoss', name: 'Bad catch loss', min: 0, max: 0.9, step: 0.05 },
  { key: 'topSpeed', name: 'Top speed', min: 1000, max: 3000, step: 50 },
  { key: 'chainSpeed', name: 'Speed per clean catch', min: 0, max: 300, step: 10 },
  { key: 'gameSpeed', name: 'Game speed', min: 0.6, max: 1.6, step: 0.05 },
];
