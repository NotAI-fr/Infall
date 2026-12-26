// Endless, seeded land. It is built hill by hill, each running smoothly from
// one valley to the next, in sets of similar hills, and in zones with their own kind of hills and colours.

export const GRID = 60; // distance between two samples of the ground

// slope: rise per unit forward. wave: length of a hill. tall: its height.
export const ZONES = [
  { name: 'dunes', slope: -0.05, wave: 7000, tall: 480 },
  { name: 'canyon', slope: -0.04, wave: 9000, tall: 760 },
  { name: 'peaks', slope: -0.04, wave: 6000, tall: 460 },
  { name: 'descent', slope: -0.13, wave: 8000, tall: 440 },
];
export const BLEND = 14000; // distance over which one zone turns into the next
const SET = 5; // hills in a row that are nearly alike, so a rhythm can settle

// Hills grow longer with the speed of the run (stretch), so they keep coming at
// the pace of 0.4.0 and a slope never jumps out at you.

const HARD_AT = 500000; // distance over which most of the difficulty arrives
export const difficulty = (x) => 1 - Math.exp((-2 * Math.max(0, x)) / HARD_AT);

// What sets the floors apart. every: hills between two big drops.
export const KINDS = [
  { name: 'mixed', wave: 1, tall: 1, every: SET },
  { name: 'quick', wave: 0.7, tall: 0.75, every: 0 }, // short even hills, made for skipping
  { name: 'falls', wave: 0.9, tall: 0.9, every: 2 }, // one drop after another
  { name: 'long', wave: 1.7, tall: 1.9, every: 0 }, // long heavy hills, made for swinging
];

export class Land {
  constructor(seed) {
    this.state = seed >>> 0;
    this.from = -40 * GRID;
    this.level = [0]; // height of the valleys at every GRID
    this.hills = [0]; // height of the hill on top of that
    this.slope = 0;
    const zone = Math.floor(this.random() * 3); // never start in the descent
    this.zones = [{ x: this.from, zone }];
    this.zoneEnd = 60000;
    this.slope = ZONES[zone].slope;
    this.stretch = 1;
    this.kind = KINDS[0];
    this.ceiling = 0; // height of the next floor over the valleys, 0 for none
    this.roof = []; // height of that floor at every GRID
    this.count = 0; // hills so far
    this.drops = null; // big drops between the sets: [height at no stretch, added per stretch, length]
    this.fall = null; // the one being built
    this.falls = []; // all so far, { from, to, tall }
    this.part = 0; // progress through the current hill, 0 to 1
    this.newHill(this.from);
  }

  // The land of the next floor, with its surface at (x, y).
  static above(old, x, y, kind) {
    const land = new Land(Math.floor(old.random() * 2 ** 32));
    land.from = x - 40 * GRID;
    land.kind = kind;
    land.stretch = old.stretch;
    // Its colours grow out of those of the old place.
    const was = old.zoneAt(x).zone;
    let { zone } = land.zones[0];
    if (zone === was) zone = (was + 1) % ZONES.length;
    land.zones = [{ x: land.from, zone: was }, { x: x + 500, zone }];
    land.zoneEnd = x + 65000;
    land.wave = land.tall = land.count = 0;
    land.slope = ZONES[zone].slope;
    land.newHill(land.from);
    const lift = y - land.ground(x);
    land.level = land.level.map((v) => v + lift);
    return land;
  }

  // The ceiling follows the valleys slowly, so it stays far up over a big drop.
  roofAt(x) {
    this.locate(x);
    while (this.roof.length < this.level.length) {
      const i = this.roof.length, goal = this.level[i] + this.ceiling;
      this.roof.push(i ? this.roof[i - 1] + (this.level[i] - this.level[i - 1]) * 0.1 + (goal - this.roof[i - 1]) * 0.006 : goal);
    }
    return this.roof[this.i] + (this.roof[this.i + 1] - this.roof[this.i]) * this.t;
  }

  random() { // mulberry32
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  newHill(x) {
    if (x > this.zoneEnd) {
      const old = this.zones.at(-1).zone;
      const zone = (old + 1 + Math.floor(this.random() * (ZONES.length - 1))) % ZONES.length;
      this.zones.push({ x, zone });
      this.zoneEnd = x + 65000 + this.random() * 20000;
    }
    if (this.count % SET === 0) { // a new set, a little different from the last
      const vary = 0.1 + 0.15 * difficulty(x);
      this.size = 1 + (this.random() * 2 - 1) * vary;
    }
    this.count++;
    const { wave, tall } = ZONES[this.zones.at(-1).zone];
    const near = (now, goal) => (now ? now + (goal - now) * 0.25 : goal); // no sudden jumps
    this.wave = near(this.wave, wave * this.kind.wave * this.size * this.stretch);
    this.tall = near(this.tall, tall * this.kind.tall * this.size);
  }

  build(x) {
    while (this.from + (this.level.length - 3) * GRID < x) {
      if (this.fall) { // from one valley straight down to the next, flat at both ends
        const { long, tall } = this.fall, was = this.fall.at / long;
        this.fall.at += GRID;
        const now = Math.min(1, this.fall.at / long), ease = (p) => 0.5 - 0.5 * Math.cos(Math.PI * p);
        this.level.push(this.level.at(-1) + this.slope * GRID - tall * (ease(now) - ease(was)));
        this.hills.push(0);
        if (now === 1) this.fall = null;
        continue;
      }
      this.part += GRID / this.wave;
      const at = this.from + this.level.length * GRID;
      if (this.part >= 1) {
        const over = (this.part - 1) * this.wave;
        this.newHill(at);
        this.part = over / this.wave;
        if (this.drops && this.kind.every && this.count % this.kind.every === 1 % this.kind.every) { // before every new set
          this.part = 0;
          this.fall = { at: 0, tall: this.drops[0] + this.drops[1] * (this.stretch - 1), long: this.drops[2] * Math.sqrt(this.stretch) };
          this.falls.push({ from: at, to: at + this.fall.long, tall: this.fall.tall });
        }
      }
      this.slope += (ZONES[this.zones.at(-1).zone].slope - this.slope) * 0.01;
      this.level.push(this.level.at(-1) + this.slope * GRID);
      this.hills.push(this.tall * (0.5 - 0.5 * Math.cos(2 * Math.PI * this.part)));
    }
  }

  height(i) { return this.level[i] + this.hills[i]; }

  locate(x) {
    this.build(x + GRID * 3);
    const p = Math.max(1, (x - this.from) / GRID);
    this.i = Math.floor(p);
    this.t = p - this.i;
  }
  levelAt(x) {
    this.locate(x);
    return this.level[this.i] + (this.level[this.i + 1] - this.level[this.i]) * this.t;
  }
  hillAt(x) {
    this.locate(x);
    return this.hills[this.i] + (this.hills[this.i + 1] - this.hills[this.i]) * this.t;
  }
  // A smooth curve through the samples, so the ball never feels their corners.
  ground(x) {
    this.locate(x);
    const { i, t } = this;
    const a = this.height(i - 1), b = this.height(i), c = this.height(i + 1), d = this.height(i + 2);
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  }
  slopeAt(x) {
    this.locate(x);
    const { i, t } = this;
    const a = this.height(i - 1), b = this.height(i), c = this.height(i + 1), d = this.height(i + 2);
    return (0.5 * (c - a + t * (2 * (2 * a - 5 * b + 4 * c - d) + t * 3 * (3 * (b - c) + d - a)))) / GRID;
  }

  zoneAt(x) {
    let i = this.zones.length - 1;
    while (i > 0 && this.zones[i].x > x) i--;
    return this.zones[i];
  }
}
