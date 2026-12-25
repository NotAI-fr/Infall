// The heat of the ball: how it is earned, how it burns and how it is lost.
// Cold (0) to white hot (1), then on fire in three levels. Nothing here is
// hidden from the player: the ball itself shows every step.

export const FIRE = {
  // Before it catches fire: share of the way to fire
  good: 0.24, perfect: 0.55, // a low cut, from just good enough to perfect
  okay: 0.08, // cut in time, but not low
  hang: 0.25, // lost by holding until the rope lets go by itself
  waste: 0.12, // lost by letting go before the bottom
  cool: 0.04, // lost per second

  // While it burns: share of a full tank of fuel
  levels: 3,
  burn: [0.1, 0.13, 0.17], // used per second, by level
  refuel: 0.9, // fuel from a cut, as a multiple of the heat it would give
  spill: 1.4, // how much of the fuel beyond a full tank pushes to the next level
  after: 0.45, // heat left when a fire goes out
};

export class Fire {
  constructor() {
    this.warmth = 0; // 0 to 1, before the fire
    this.level = 0; // 0 is not burning
    this.fuel = 0; // 0 to 1, of this level
    this.stoke = 0; // 0 to 1, on the way to the next level
  }

  // Each returns what happened: 'ignite', 'stronger', 'weaker', 'out' or null.
  add(heat) {
    if (!this.level) {
      this.warmth = Math.min(1, this.warmth + heat);
      if (this.warmth < 1) return null;
      this.level = 1;
      this.fuel = 1;
      this.stoke = 0;
      return 'ignite';
    }
    const fuel = this.fuel + heat * FIRE.refuel;
    this.fuel = Math.min(1, fuel);
    if (this.level === FIRE.levels) return null;
    this.stoke += Math.max(0, fuel - 1) * FIRE.spill;
    if (this.stoke < 1) return null;
    this.level++;
    this.stoke = 0;
    return 'stronger';
  }

  lose(heat) {
    if (!this.level) {
      this.warmth = Math.max(0, this.warmth - heat);
      return null;
    }
    this.fuel -= heat;
    if (this.fuel > 0) return null;
    this.stoke = 0;
    this.level--;
    this.fuel = this.level ? 0.6 : 0;
    this.warmth = FIRE.after;
    return this.level ? 'weaker' : 'out';
  }

  // quality 0 to 1: how low and how well timed the cut was.
  cut(quality) { return this.add(FIRE.good + (FIRE.perfect - FIRE.good) * quality); }

  // A launch takes a while, so the fire burns slower in the air.
  pass(dt, flying) {
    return this.lose((this.level ? FIRE.burn[this.level - 1] * (flying ? 0.35 : 1) : FIRE.cool) * dt);
  }

  // Breaking through a ceiling fills it up and pushes it on.
  smash() {
    this.fuel = 1;
    if (this.level < FIRE.levels) this.stoke = Math.min(0.9, this.stoke + 0.5);
  }

  // Touching the land while burning: the weakest fire goes out, a stronger one drops to it.
  touch() {
    this.level = this.level > 1 ? 1 : 0;
    this.fuel = this.level ? 0.6 : 0;
    this.stoke = 0;
    this.warmth = this.level ? 1 : FIRE.after;
  }
}
