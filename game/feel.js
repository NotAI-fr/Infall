// Every number that decides how the two versions feel lives in this file.
// Distances are in world units: a phone screen shows 1900 to 3000 units across.

const SHARED = {
  startSpeed: 1700,
  topSpeed: 2300, // above this, extra speed bleeds off gently
  chainSpeed: 150, // each good move in a row raises the top speed this much
  chainKick: 110, // speed given at once by a good move
  chainMax: 8, // good moves in a row that still add speed
  gameSpeed: 1, // speed of time itself
  highLine: 1500, // height of the high line above the valleys
  skySlow: 0.85, // speed of time above the high line
};

export const FEEL = {
  // Hold: a rope hooks the sky and swings you from wherever you are.
  rope: {
    ...SHARED,
    gravity: 2600, // downward pull, units per second squared
    fallWeight: 1.6, // gravity multiplier on the way down
    ropeGrip: 9000, // how hard the rope turns you; higher gives tighter swings
    ropeMin: 420, // shortest and longest rope
    ropeMax: 1700,
    ropeTight: 0.3, // a late hook may tighten the rope to this share to skim the land
    letGoAngle: 65, // degrees upward where the rope lets go by itself
    cutWindow: 26, // degrees past the bottom where letting go still cuts the upward arc
    cutAngle: 11, // the low forward angle, over the land, that a cut sends you off at
    lateAngle: 45, // letting go later than this ends the chain
    close: 450, // the bottom of a swing must be this near the land to add speed
  },
  // Hold: get heavy. Dive into valleys, let go to fly off crests.
  slopes: {
    ...SHARED,
    topSpeed: 2700,
    gravity: 2300,
    holdWeight: 2.4, // gravity multiplier while holding
    cleanAngle: 17, // degrees between path and slope that still count as a smooth landing
    crashAngle: 70, // a hard landing steeper than this ends the run
    crashSpeed: 1400, // slower impacts than this never end the run
    landingLoss: 0.6, // share of the speed into the ground that is lost
  },
};

const slider = (key, name, min, max, step) => ({ key, name, min, max, step });
const SPEED = [
  slider('topSpeed', 'Top speed', 1200, 4000, 50),
  slider('chainSpeed', 'Speed per good move', 0, 400, 10),
  slider('gameSpeed', 'Game speed', 0.6, 1.6, 0.05),
];
// The numbers shown in the hidden panel.
export const SLIDERS = {
  rope: [
    slider('gravity', 'Gravity', 1000, 5000, 50),
    slider('fallWeight', 'Fall weight', 1, 3, 0.1),
    slider('ropeGrip', 'Rope grip', 3000, 12000, 250),
    slider('cutWindow', 'Cut window', 8, 60, 1),
    ...SPEED,
  ],
  slopes: [
    slider('gravity', 'Gravity', 1000, 5000, 50),
    slider('holdWeight', 'Hold weight', 1, 5, 0.1),
    slider('cleanAngle', 'Smooth landing angle', 8, 40, 1),
    slider('crashAngle', 'Crash angle', 30, 90, 5),
    ...SPEED,
  ],
};
