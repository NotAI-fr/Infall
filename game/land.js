// Endless, seeded land. It is built hill by hill, each running smoothly from
// one valley to the next, in zones with their own kind of hills and colours.

export const GRID = 60; // distance between two samples of the ground

// slope: rise per unit forward. wave: length of a hill. tall: its height.
// rough: how much hills differ from each other.
export const ZONES = [
  { name: 'dunes', slope: -0.05, rope: { wave: 3200, tall: 300, rough: 0.2 }, slopes: { wave: 3000, tall: 640, rough: 0.15 } },
  { name: 'canyon', slope: -0.03, rope: { wave: 4600, tall: 560, rough: 0.25 }, slopes: { wave: 4300, tall: 980, rough: 0.2 } },
  { name: 'peaks', slope: -0.04, rope: { wave: 2700, tall: 300, rough: 0.35 }, slopes: { wave: 2500, tall: 560, rough: 0.3 } },
  { name: 'descent', slope: -0.2, rope: { wave: 3800, tall: 280, rough: 0.25 }, slopes: { wave: 3600, tall: 620, rough: 0.2 } },
];

const HARD_AT = 200000; // distance over which most of the difficulty arrives
export const difficulty = (x) => 1 - Math.exp((-2 * Math.max(0, x)) / HARD_AT);

export class Land {
  constructor(seed, mode) {
    this.state = seed >>> 0;
    this.mode = mode;
    this.from = -40 * GRID;
    this.level = [0]; // height of the valleys at every GRID
    this.hills = [0]; // height of the hill on top of that
    this.slope = 0;
    const zone = Math.floor(this.random() * 3); // never start in the descent
    this.zones = [{ x: this.from, zone }];
    this.zoneEnd = 16000;
    this.slope = ZONES[zone].slope;
    this.part = 0; // progress through the current hill, 0 to 1
    this.newHill(this.from);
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
      this.zoneEnd = x + 18000 + this.random() * 8000;
    }
    const { wave, tall, rough } = ZONES[this.zones.at(-1).zone][this.mode];
    const vary = rough * (1 + difficulty(x));
    const size = 1 + (this.random() * 2 - 1) * vary;
    this.wave = wave * size * (1 + (this.random() * 2 - 1) * vary * 0.5);
    this.tall = tall * size * (1 + 0.15 * difficulty(x)); // big hills are long too, so none turns into a wall
  }

  build(x) {
    while (this.from + (this.level.length - 3) * GRID < x) {
      this.part += GRID / this.wave;
      const at = this.from + this.level.length * GRID;
      if (this.part >= 1) {
        const over = (this.part - 1) * this.wave;
        this.newHill(at);
        this.part = over / this.wave;
      }
      this.slope += (ZONES[this.zones.at(-1).zone].slope - this.slope) * 0.04;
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
