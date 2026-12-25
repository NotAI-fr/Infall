// Every number that decides how Swing feels lives in this file.
// Distances are in world units: a phone screen shows 1400 to 4200 units across.
// The swing is that of 0.4.0 (first/), which David prefers. What is marked "fix"
// takes out its faults: jerks, stalls and unwanted trips into the sky.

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
  letGoAngle: 33, // degrees upward where the rope lets go by itself (fix, was 65)
  diveTo: 230, // fix: a hold that would swing higher than this over the land dives first
  diveWeight: 4, // how sharply it dives, as a multiple of gravity; it adds no extra speed
  payOut: 0.28, // fix: past the bottom the rope pays out, so the cut window lasts this many seconds at any speed
  cutWindow: 26, // degrees past the bottom where letting go still cuts the upward arc
  cutAngle: 15, // the low forward angle, over the land, that a cut sends you off at
  bend: 1.3, // fix: letting go bends the path at this multiple of the turn the rope had, never at once
  spill: -15, // fix: letting go before the bottom levels the path to this many degrees, so a tap is no nosedive
  lift: [120, 900], // fix: a late release rises about this far at most, at no pace and at full pace
  close: 500, // the bottom of a swing must be this near the land to add speed

  // Speed
  startSpeed: 3500, // every run opens in a dive at this speed,
  startAngle: 42, // this many degrees down
  topSpeed: 2200, // cruising speed at no pace; anything above it fades, except in a dive
  paceSpeed: 2800, // full pace adds this much cruising speed
  fade: 1.5, // share of the extra speed that fades per second
  surge: 600, // burst of speed from a good cut, which then fades
  edgeSurge: 1700, // extra burst from a swing on the very edge

  // Edge: 0 for a swing that only just counts as low, 0.4 for one that skims
  // the land on a full rope, up to 1 for the latest hold that still saves you
  paceSafe: 0.4, // the pace that cuts with no edge can build up to; edge 1 leads to full pace
  paceStep: 0.3, // share of the way there that one good cut takes you
  paceHigh: 0.05, // pace lost by a swing that does not count as low
  paceBad: 0.5, // share of the pace lost by hanging on too long
  rest: 1.1, // seconds between two cuts for the full reward; faster ones earn a smaller share
  razor: 0.6, // from this much edge on, the game reacts: sparks, a hit, a sound of its own

  gameSpeed: 1, // speed of time itself

  // Sky
  highLine: 1300, // height of the high line above the valleys

  // View
  viewLow: 1950, // world units across the screen, at the least, in flight
  viewHigh: 4200, // and high up
  ahead: 0.45, // seconds of travel that always show in front of the ball in flight
  dive: 0.7, // the view closes in to this share of that at the bottom of a swing
};

// Two strengths of the same game, to play next to each other.
export const VERSIONS = {
  Razor: {},
  Wild: { paceSpeed: 4200, paceStep: 0.35, surge: 700, edgeSurge: 2300, dive: 0.56, ahead: 0.42 },
};

// The numbers shown as sliders in the hidden panel.
export const SLIDERS = [
  { key: 'gravity', name: 'Gravity', min: 1000, max: 5000, step: 50 },
  { key: 'fallWeight', name: 'Fall weight', min: 1, max: 3, step: 0.1 },
  { key: 'ropeGrip', name: 'Rope grip', min: 3000, max: 12000, step: 250 },
  { key: 'ropeLoad', name: 'Rope stretch', min: 0.02, max: 0.5, step: 0.02 },
  { key: 'paceSpeed', name: 'Speed to build', min: 0, max: 6000, step: 100 },
  { key: 'edgeSurge', name: 'Edge surge', min: 0, max: 3000, step: 50 },
  { key: 'dive', name: 'Zoom at the bottom', min: 0.4, max: 1, step: 0.02 },
  { key: 'gameSpeed', name: 'Game speed', min: 0.6, max: 1.6, step: 0.05 },
];
