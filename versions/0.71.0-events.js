// Saved numbers of the events from 0.71.0, 2026-12-29, when low roof, high wind and collapse
// went into the main game. David: "Yea feels good and fast". A test holds the game to them.
// Never edit this file.

export const EVENTS = {
  kinds: [ 'roof', 'wind', 'collapse' ],
  wait: [ 5, 11 ],
  latest: 28,
  lasts: 13,
  least: 4500,
  shows: 2.2,
  roof: {
    low: [ 1250, 700 ],
    arch: 1000,
    high: 2000,
    round: 1.4,
    short: 1.05,
    long: 1.5,
    tall: 4500,
    kick: 180,
    pace: 0.03,
    most: 5,
    cost: 0.06
  },
  wind: {
    low: 200,
    wide: 420,
    fly: [ 1.5, 1000, 0.5 ],
    throw: [ 1.1, 1100, 0.65 ],
    quick: [ 0.75, 350, 0.5 ],
    falls: 0.5,
    tallest: 1700,
    least: 1.12,
    most: 1.3,
    surge: 1.25,
    grows: 5,
    fades: 1.8,
    grace: 0.5,
    pace: 0.14,
    kick: 800,
    last: 2200
  },
  collapse: { lag: 0.27, slow: 0.82, fast: 1, holds: 1.1, kick: 1800, pace: 0.3 }
};
