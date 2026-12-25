// Endless, seeded land and hook points.
// A run passes through zones. Each has its own land and its own way of placing
// points, in short phrases, so no two stretches play alike.

export const GRID = 60; // distance between two samples of the ground

// slope: rise per unit forward. wave: length of one hill. tall: its height.
// shape: how much the hills look like [dunes, mesas, ridges].
// gap and up: distance between points, and their height above the land.
export const ZONES = [
  { name: 'dunes', slope: -0.05, wave: 2600, tall: 240, shape: [1, 0, 0], gap: 1020, up: 930, phrases: ['steady', 'wide', 'fall'] },
  { name: 'canyon', slope: 0, wave: 3300, tall: 540, shape: [0, 1, 0], gap: 1080, up: 860, phrases: ['pairs', 'wide', 'steady'] },
  { name: 'peaks', slope: 0.03, wave: 2100, tall: 520, shape: [0, 0, 1], gap: 960, up: 900, phrases: ['climb', 'fall', 'pairs'] },
  { name: 'descent', slope: -0.26, wave: 3000, tall: 170, shape: [0.7, 0, 0.3], gap: 1200, up: 960, phrases: ['wide', 'steady', 'fall'] },
];

// Each step: [gap multiplier, height added].
const PHRASES = {
  steady: [[1, 0], [1, 40], [1, 0]],
  wide: [[0.85, -40], [1.4, 160], [0.9, 0]],
  pairs: [[0.72, 0], [1.25, 80], [0.72, 60], [1.25, 0]],
  climb: [[0.9, 90], [0.9, 180], [0.9, 270], [1.15, 60]],
  fall: [[1, 220], [1.05, 110], [1.1, 0], [1.15, -70]],
};

const FIRST = 420;
const HARD_AT = 120000; // distance over which most of the difficulty arrives
export const difficulty = (x) => 1 - Math.exp((-2 * Math.max(0, x)) / HARD_AT);

export const SHAPES = [
  (p) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (p + 0.09 * Math.sin(2 * Math.PI * p))),
  (p) => 1 / (1 + Math.exp(-9 * (Math.sin(2 * Math.PI * p) + 0.25))),
  (p) => { const t = Math.abs((p % 1) * 2 - 1); return 0.85 * t + 0.15 * t * t; },
];

export class Course {
  constructor(seed) {
    this.state = seed >>> 0;
    this.land = []; // ground height at every GRID, starting at x = -20 * GRID
    this.level = []; // the same without the hills
    this.from = -20 * GRID;
    const start = Math.floor(this.random() * 3); // never the descent, it is too fast to begin with
    this.now = { ...ZONES[start], shape: [...ZONES[start].shape] };
    this.phase = 0.8;
    this.zones = [{ x: this.from, zone: start }];
    this.zoneEnd = 11000;
    this.xs = [];
    this.ys = [];
    this.ropes = []; // longest rope that swings clear of the ground
    this.steps = [];
    this.place(FIRST, Math.max(this.levelAt(FIRST) + 930, this.highest(-600, FIRST + 700) + 800));
  }

  random() { // mulberry32
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Builds the ground up to x.
  build(x) {
    while (this.from + (this.land.length - 1) * GRID < x) {
      const at = this.from + this.land.length * GRID;
      if (at > this.zoneEnd) {
        const old = this.zones.at(-1).zone;
        const zone = (old + 1 + Math.floor(this.random() * (ZONES.length - 1))) % ZONES.length;
        this.zones.push({ x: at, zone });
        this.zoneEnd = at + 12000 + this.random() * 5000;
        this.steps.length = 0;
      }
      const goal = ZONES[this.zones.at(-1).zone];
      const n = this.now;
      for (const key of ['slope', 'wave', 'tall', 'gap', 'up']) n[key] += (goal[key] - n[key]) * 0.05;
      let h = 0;
      for (let i = 0; i < 3; i++) {
        n.shape[i] += (goal.shape[i] - n.shape[i]) * 0.05;
        h += n.shape[i] * SHAPES[i](this.phase);
      }
      const whole = Math.floor(this.phase);
      if (whole !== this.hill) { this.hill = whole; this.size = 0.7 + 0.6 * this.random(); this.stretch = 0.8 + 0.45 * this.random(); }
      this.eased = (this.eased ?? this.size) + (this.size - (this.eased ?? this.size)) * 0.12;
      this.phase += GRID / (n.wave * this.stretch);
      const last = this.level.at(-1) ?? 0;
      this.level.push(last + n.slope * GRID);
      this.land.push(this.level.at(-1) + (h - 0.5) * n.tall * this.eased);
    }
  }

  read(list, x) {
    this.build(x + GRID * 2);
    const p = Math.max(0, (x - this.from) / GRID);
    const i = Math.floor(p);
    return list[i] + (list[i + 1] - list[i]) * (p - i);
  }
  ground(x) { return this.read(this.land, x); }
  levelAt(x) { return this.read(this.level, x); }

  highest(a, b) {
    let top = -Infinity;
    for (let x = a; x <= b; x += GRID) top = Math.max(top, this.ground(x));
    return top;
  }

  zoneAt(x) {
    let i = this.zones.length - 1;
    while (i > 0 && this.zones[i].x > x) i--;
    return this.zones[i];
  }

  // Makes sure point i exists.
  need(i) { while (this.xs.length <= i) this.add(); }

  add() {
    const x0 = this.xs.at(-1);
    const y0 = this.ys.at(-1);
    this.build(x0 + 4000);
    const zone = ZONES[this.zoneAt(x0 + 600).zone];
    if (!this.steps.length) {
      const name = zone.phrases[Math.floor(this.random() * zone.phrases.length)];
      this.steps = PHRASES[name].slice();
    }
    const [far, lift] = this.steps.shift();
    const d = difficulty(x0);
    const gap = zone.gap * far * (1 + 0.16 * d) * (0.92 + 0.16 * this.random());
    const x = x0 + gap;
    const land = Math.max(this.levelAt(x), this.highest(x - 420, x + 420) - 60);
    let y = land + zone.up - 90 * d + lift + (this.random() - 0.5) * 90;
    // Never out of reach of a ball that has lost all its speed at the last point.
    y = Math.max(y, this.highest(x0, x) + 720);
    y = Math.min(Math.max(y, y0 - 700), y0 + 520);
    y = Math.max(y, land + 520);
    this.place(x, y);
  }

  place(x, y) {
    let rope = 1500;
    for (; rope > 300; rope -= 20) {
      let clear = true;
      for (let a = -1.2; a <= 1.2 && clear; a += 0.1) {
        clear = y - rope * Math.cos(a) - this.ground(x + rope * Math.sin(a)) > 95;
      }
      if (clear) break;
    }
    this.xs.push(x);
    this.ys.push(y);
    this.ropes.push(rope);
  }
}
