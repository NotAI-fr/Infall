// Endless, seeded land. It is built hill by hill, each running smoothly from
// one valley to the next, in sets of similar hills, and in zones with their own kind of hills and colours.

import { lay } from './charged.js';
import { lay as pool } from './skim.js';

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

// Places: stretches between the hills that each suit one move. A shelf climbs
// towards the ball, steeper and steeper, so it touches down again sooner every
// time: skips in quick succession. A drop leaves you high above the land: a throw. A slide falls
// gently away from the ball, so a skip flies long: low swings. long grows with speed, so a place always takes about as
// much time, and tall does not, so its touches come in the same beat at any speed.
// The bold ones have a form: their height all along, from 0 at the start, times
// tall. by: how much they lengthen with speed, as a power. Never steeper going
// up than an ordinary hill, or a fast ball runs into a wall.
const ease = (p) => 0.5 - 0.5 * Math.cos(Math.PI * p), wave = (p) => ease(2 * p);
export const PLACES = {
  shelf: { tall: 2300, long: 11000, bend: 0 },
  drop: { tall: 2300, long: 5500 },
  slide: { tall: -2400, long: 11000, bend: 0 },
  step: { tall: 3000, long: 3600 }, // a drop, shorter and steeper
  basin: { tall: 0, long: 19000, dip: 1700, foot: 0.36 }, // down fast and up slowly: the longest way low over the land. foot: where it is deepest
  plunge: { tall: 14000, long: 15000, by: 0.5, form: (p) => -ease(p) }, // four times as deep as any drop
  ramp: { tall: 1400, long: 17000, by: 0.75, form: (p) => (p < 0.6 ? (p / 0.6) ** 2 : 1 - 4 * ease((p - 0.6) / 0.4)) }, // up to a lip, and then nothing
  ridges: { tall: 560, long: 22000, by: 1, form: (p) => wave(5 * p) }, // tight and even: throw, skip, throw, skip
  chute: { tall: 16000, long: 30000, by: 1, form: (p) => -(p - Math.sin(2 * Math.PI * p) / (2 * Math.PI)) + 0.07 * wave(4 * p) }, // a long rush downhill, rolling
  ravine: { tall: 5000, long: 34000, by: 0.75, form: (p) => -(p < 0.35 ? ease(p / 0.35) : 1 - ease((p - 0.35) / 0.65)) }, // a basin three times as deep
};
const FALLS = ['drop', 'step', 'plunge', 'ramp']; // these leave you high above the land

// What each land is made of: the places in a round, and the hills between them
// (at first, later on). Without one, a round is one of each.
export const LANDS = [
  { name: 'hills', round: null, often: [2, 1] },
  { name: 'shelves', round: ['shelf', 'shelf', 'slide', 'shelf', 'drop'], often: [1, 0] },
];
// With feel.lands.endless these two follow, and then every land mixes the
// places of two of them. hills: what lies between the places. every: how many climbs to one with charged ground.
const STEPS = { name: 'steps', round: ['step', 'step', 'step', 'shelf', 'step', 'step'], often: [1, 0], hills: { name: 'treads', wave: 0.75, tall: 0.35, every: 0 }, every: 1 };
const BASINS = { name: 'basins', round: ['basin', 'basin', 'drop', 'basin', 'shelf'], often: [0, 0], hills: { name: 'rims', wave: 0.9, tall: 0.45, every: 0 }, every: 1 };
const ALL = [...LANDS, STEPS, BASINS];
const MIXES = [[2, 1], [3, 2], [1, 3]]; // steps with shelves, basins with steps, shelves with basins

// With endless: 'wild' three bold lands follow after those, and then every land
// is a round of any places at all, in sizes further apart. charge: the place
// that brings charged ground, if not a climb.
const BOLD = [
  { name: 'cliffs', round: ['plunge', 'ramp', 'plunge', 'shelf', 'ramp'], often: [1, 0], hills: STEPS.hills, every: 1 },
  { name: 'ridges', round: ['ridges', 'slide', 'ridges', 'drop', 'ridges'], often: [1, 0], hills: BASINS.hills, charge: 'ridges' },
  { name: 'chutes', round: ['chute', 'ravine', 'chute', 'shelf', 'ravine'], often: [0, 0], hills: BASINS.hills, every: 1 },
];
const WILD = [...ALL, ...BOLD].slice(1); // all but the plain hills
function wild(deep, seed, last) { // two lands, neither the last one again, and a shape from each of three others
  const random = (n) => { const v = Math.sin((seed % 9973) * 12.9898 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
  const order = WILD.map((land, i) => [random(i) + (last.includes(land.name) ? 1 : 0), land]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
  const [a, b] = order, round = [];
  for (let i = 0; i < 4; i++) round.push(a.round[i], i < 3 ? (i % 2 ? order[2 + i] : b).round[i] : b.round[0]);
  const charge = ['shelf', 'ridges'].find((kind) => round.includes(kind));
  return { name: `${a.name} and ${b.name}`, round, often: [0, 0], hills: a.hills || b.hills, every: 1, charge, hard: 1 - 0.75 ** deep, vary: 0.6 };
}

// The plan of a land. depth: 1 for the first. seed, last: any number, and the name of the land before it.
export function planOf(depth, endless, seed = 1, last = '') {
  if (endless === 'wild' && depth > ALL.length) return BOLD[depth - ALL.length - 1] ?? wild(depth - ALL.length - BOLD.length, seed, last);
  if (!endless) return LANDS[(depth - 1) % LANDS.length];
  if (depth <= ALL.length) return ALL[depth - 1];
  const deep = depth - ALL.length, [a, b] = MIXES[(deep - 1) % MIXES.length].map((i) => ALL[i]);
  const round = a.round.flatMap((kind, i) => [kind, b.round[i % b.round.length]]);
  return { name: `${a.name} and ${b.name}`, round, often: [0, 0], hills: a.hills || b.hills, every: a.every && b.every, hard: 1 - 0.75 ** deep };
}
const gentleAt = (stretch) => Math.min(1, stretch / 1.6); // never a wall at low speed
const EDGE = { tall: 4200, long: 5500 }; // where a land ends and falls away to the next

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
    this.shapely = 0; // above 0, hills that stretch also grow taller, by this power of it
    this.drops = null; // big drops between the sets: [height at no stretch, added per stretch, length]
    this.fall = null; // the one being built
    this.falls = []; // all so far, { from, to, tall }
    this.often = null; // hills between two places: [at first, later on], or none at all
    this.places = []; // all so far, { kind, from, to, tall }
    this.place = null; // the one being built
    this.wait = 3; // hills until the next one
    this.bag = []; // what comes next
    this.round = null; // the places in a round, or null for one of each
    this.every = 0; // how many climbs to one with charged ground, 0 for none
    this.after = 1; // how many hills behind the climb it goes on for
    this.each = 0; // the same for this land alone, if it has few climbs
    this.brings = 'shelf'; // the place that comes with charged ground
    this.climbs = 0; // so far
    this.still = 0; // how many places made for low swings to one with a mirror, 0 for none
    this.pools = 0; // so far
    this.mirrors = []; // all of them so far: { from, to, row: low swings over it since the last touch }
    this.vary = 0.35; // how far the sizes of its places are apart
    this.charged = []; // all of it so far: { from, to, row: skips on it since the last miss }
    this.name = LANDS[0].name;
    this.hard = 0; // 0 to 1: how much closer together its falls and basins are built
    this.event = null; // what is happening to it, or about to: see events.js,
    this.only = null; // and the kinds of places it may bring until that is over
    this.edge = null; // the end of this land, once it is coming: { next, from, to }
    this.bowl = null; // the next one, or the one you are in: { from, to, deep, long }. It knows its end once built
    this.shapes = false; // built from shapes instead of hills
    this.speed = 4000; // of the ball, which the shapes stretch with
    this.dropAngle = 0;
    this.parts = []; // what is left of the shapes being built: [seconds, slope]
    this.shape = 0; // shapes so far
    this.part = 0; // progress through the current hill, 0 to 1
    this.newHill(this.from);
  }

  // One kind of low, even hill, the same all the way. Only colours change.
  calm(wave) {
    this.kind = { name: 'calm', wave, tall: 0.6, every: 0 };
    this.wave = this.tall = this.count = 0;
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

  // The land under this one, with its surface at height y below x.
  static below(old, x, y, plan) {
    const land = Land.above(old, x, y, KINDS[0]);
    land.follow(plan);
    land.every = old.every;
    land.after = old.after;
    land.still = old.still;
    land.wait = 1;
    return land;
  }
  follow(plan) {
    this.name = plan.name;
    this.often = plan.often;
    this.round = plan.round;
    if (plan.hills) this.kind = plan.hills;
    this.hard = plan.hard || 0;
    this.each = plan.every || 0;
    this.brings = plan.charge || 'shelf';
    this.vary = plan.vary || 0.35;
  }
  // This land ends as soon as the hill being built is done, and the next begins below.
  end(next) { this.edge = { next }; this.wait = Math.min(this.wait, 0); this.bag = []; }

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
    this.tall = near(this.tall, tall * this.kind.tall * this.size * this.stretch ** this.shapely);
  }

  // Flat land to skip on, then a shape. Later on they come in rows, with less
  // flat in between.
  nextShapes() {
    const hard = difficulty(this.from + this.level.length * GRID), r = this.random();
    const flat = (skips) => this.parts.push({ time: skips, slope: 0.02 });
    const shelf = () => this.parts.push({ time: 2.4, slope: -0.2 }, { time: 0.8, slope: 0.03 }); // two touches, close together
    const drop = () => this.parts.push({ drop: true }, { time: 1.7, slope: 0.02 });
    flat(this.shape ? 0.8 + this.random() * (1.6 - 1.2 * hard) : 2);
    const row = this.shape > 3 && this.random() < 0.25 + 0.6 * hard ? 2 + (this.random() < hard ? 1 : 0) : 1;
    for (let i = 0; i < row; i++) ((this.shape + i) % 5 % 2 === (r < 0.85 ? 1 : 0) ? shelf : drop)();
    this.shape++;
  }
  buildShape() {
    if (!this.parts.length) this.nextShapes();
    const now = this.parts[0], at = this.from + this.level.length * GRID;
    if (now.left === undefined) {
      const v = this.speed * 1.1;
      if (now.drop) { // as deep as it takes to come in steep at this speed
        const tall = Math.min(7000, Math.max(1300, (v * Math.tan(this.dropAngle * Math.PI / 180)) ** 2 / 8640));
        now.slope = -1.7;
        now.left = tall / 1.7;
        this.falls.push({ from: at, to: at + now.left, tall, bare: at + now.left + 2 * v });
      } else now.left = now.time * v;
      this.ease = Math.min(0.5, GRID / (0.07 * v));
    }
    now.left -= GRID;
    if (now.left <= 0) this.parts.shift();
    this.slope += (now.slope - this.slope) * this.ease;
    this.part += GRID / 6500;
    this.level.push(this.level.at(-1) + this.slope * GRID);
    this.hills.push(35 - 35 * Math.cos(2 * Math.PI * this.part)); // barely a ripple
    if (at > this.zoneEnd) this.newHill(at); // on to the next place
  }
  // Steep land and the ground under it, where nothing grows.
  bareAt(x) { return this.shapes && this.falls.some((f) => x > f.from && x < f.bare); }

  // Every kind comes up before one comes again, and a drop likes to follow a shelf.
  nextPlace(at) {
    if (this.edge && !this.edge.to) {
      const { next } = this.edge, to = at + EDGE.long * Math.sqrt(this.stretch);
      Object.assign(this.edge, { from: at, to });
      this.place = { kind: 'edge', from: at, to, tall: EDGE.tall };
      this.places.push(this.place);
      this.falls.push(this.place);
      this.kind = KINDS[0];
      this.follow(next);
      this.wait = 1;
      this.zoneEnd = at; // and its own colours
      return;
    }
    if (!this.bag.length && this.round) this.bag = [...this.round];
    if (!this.bag.length) {
      this.bag = this.random() < 0.6 ? ['shelf', 'drop'] : ['drop', 'shelf'];
      this.bag.splice(Math.floor(this.random() * 3), 0, 'slide');
      if (this.bag[0] === this.places.at(-1)?.kind) this.bag.push(this.bag.shift());
    }
    let kind = this.bag.shift();
    if (this.only && !this.only.includes(kind)) kind = this.only[this.places.length % this.only.length];
    const falls = FALLS.includes(kind), { tall, long, dip = 0 } = PLACES[kind], size = 1.025 - this.vary / 2 + this.vary * this.random(), { form, by } = PLACES[kind];
    const gentle = falls ? 1 : gentleAt(this.stretch);
    const place = { kind, from: at, to: at + long * size * (falls ? Math.sqrt(this.stretch) : this.stretch) * (falls || dip ? 1 - 0.15 * this.hard : 1), tall: tall * size * gentle * (falls ? 1 + 0.25 * this.hard : 1) };
    if (dip) place.dip = dip * size * gentle;
    if (form) {
      place.to = at + long * size * this.stretch ** by;
      place.tall = tall * size * gentleAt(this.stretch);
    }
    this.place = place;
    this.places.push(place);
    if (this.every && !this.event) lay(this, place); // never under an event
    if (this.still) pool(this, place);
    if (falls) this.falls.push(place);
    const [early, late] = this.often;
    this.wait = kind === 'shelf' && FALLS.includes(this.bag[0]) && !this.only ? 0 : Math.round(early + (late - early) * difficulty(at) + this.random() - 0.5);
  }
  // Flat at both ends, so it runs smoothly on from one valley and into the next.
  buildPlace() {
    const { kind, from, to, tall } = this.place, at = this.from + this.level.length * GRID;
    const [was, now] = [at - GRID, at].map((x) => Math.min(1, Math.max(0, (x - from) / (to - from)))), ease = (p) => 0.5 - 0.5 * Math.cos(Math.PI * p);
    const valley = this.slope * GRID;
    let up;
    const { form } = PLACES[kind] ?? EDGE;
    if (form) up = valley + tall * (form(now) - form(was));
    else if (this.place.dip) {
      const { foot } = PLACES[kind], { dip } = this.place, down = (p) => (p < foot ? ease(p / foot) : 1 - ease((p - foot) / (1 - foot)));
      up = valley - dip * (down(now) - down(was));
    } else if (!FALLS.includes(kind) && kind !== 'edge') { // straight, with a round foot and a round edge
      // The climb steepens all the way by this much, so the skips on it come quicker and quicker.
      const { bend } = PLACES[kind], e = 0.12;
      const straight = (p) => (p < e ? (p * p) / (2 * e) : p > 1 - e ? 1 - e - ((1 - p) ** 2) / (2 * e) : p - e / 2) / (1 - e);
      const sum = (p) => (1 - bend) * straight(p) + bend * (p - Math.sin(2 * Math.PI * p) / (2 * Math.PI)) ** 2;
      up = tall * (sum(now) - sum(was)) + valley * Math.min(1, 4 * Math.abs(now - 0.5) ** 2);
    } else up = valley - tall * (ease(now) - ease(was));
    this.level.push(this.level.at(-1) + up);
    this.hills.push(0);
    if (now === 1) this.place = null;
  }

  build(x) {
    while (this.from + (this.level.length - 3) * GRID < x) {
      if (this.shapes) {
        this.buildShape();
        continue;
      }
      if (this.place) {
        this.buildPlace();
        continue;
      }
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
        if (this.often && --this.wait < 0) {
          this.part = 0;
          this.nextPlace(at);
        }
        if (this.drops && this.kind.every && this.count % this.kind.every === 1 % this.kind.every) { // before every new set
          this.part = 0;
          this.fall = { at: 0, tall: this.drops[0] + this.drops[1] * (this.stretch - 1), long: this.drops[2] * Math.sqrt(this.stretch) };
          this.falls.push({ from: at, to: at + this.fall.long, tall: this.fall.tall });
        }
      }
      this.slope += (ZONES[this.zones.at(-1).zone].slope - this.slope) * 0.01;
      this.level.push(this.level.at(-1) + this.slope * GRID);
      const hill = this.tall * (0.5 - 0.5 * Math.cos(2 * Math.PI * this.part)), { bowl } = this;
      let down = 0; // 1 at the bottom of a bowl, where the hills are gone
      if (bowl && at >= bowl.from) {
        bowl.to ||= bowl.from + bowl.long;
        if (at < bowl.to) down = Math.sin((Math.PI * (at - bowl.from)) / (bowl.to - bowl.from)) ** 2;
      }
      this.hills.push(hill * (1 - down) - (bowl ? bowl.deep * down : 0));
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
