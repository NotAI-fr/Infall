// The heat of the ball, as one number from 0 to 4. At 1 it catches fire
// (level 1), at 2 and 3 the fire goes up a level. Low cuts add heat, bad
// swings and time take it away. The gauge around the ball shows exactly this.

export const FIRE = {
  good: 0.32, perfect: 0.6, // heat from a low cut, from just good enough to perfect
  okay: 0.03, // from a cut in time, but not low
  hang: 0.15, // lost by dragging the ball up until the rope lets go by itself
  scrape: 0.25, // lost, at most, by hooking so late that the ball drags over the land
  waste: 0.05, // lost by letting go well before the bottom, or too late
  fade: [0.012, 0.06, 0.11, 0.18], // lost per second, by level
  levels: 3,
  head: 0.3, // a new level starts this far in, so it cannot slip straight back
  smash: 0.6, // gained by breaking through a ceiling
  after: 0.7, // left when the fire goes out, so it is soon lit again
};

export class Fire {
  constructor() {
    this.heat = 0;
    this.level = 0; // 0 is not burning
  }

  get warmth() { return Math.min(1, this.heat); }
  get part() { return Math.min(1, this.heat - this.level); } // of the way to the next level

  // Each returns what happened: 'ignite', 'stronger', 'weaker', 'out' or null.
  add(heat) {
    this.heat = Math.min(FIRE.levels + 1, this.heat + heat);
    if (this.level === FIRE.levels || this.heat < this.level + 1) return null;
    this.level++;
    this.heat = Math.max(this.heat, this.level + FIRE.head);
    return this.level === 1 ? 'ignite' : 'stronger';
  }

  lose(heat) {
    this.heat = Math.max(0, this.heat - heat);
    if (this.heat >= this.level) return null;
    this.level--;
    if (this.level) return 'weaker';
    this.heat = Math.min(this.heat, FIRE.after);
    return 'out';
  }

  // quality 0 to 1: how low and how well timed the cut was.
  cut(quality) { return this.add(FIRE.good + (FIRE.perfect - FIRE.good) * quality); }

  // A launch takes a while, so the fire burns slower in the air.
  pass(dt, flying) { return this.lose(FIRE.fade[this.level] * (flying ? 0.35 : 1) * dt); }

  smash() { return this.add(FIRE.smash); }

  // Touching the land while burning costs one level.
  touch() {
    this.level--;
    this.heat = this.level ? this.level + FIRE.head : FIRE.after;
  }
}
