// The endless ground of one floor. It is built hill by hill, each running
// smoothly from one valley to the next, in sets of similar hills.
import { rng } from './floors.js';

export const GRID = 60; // distance between two samples of the ground
const SET = 4; // hills in a row that are nearly alike, so a rhythm can settle
const START = { tall: 1350, foot: 1500, valley: 2600 }; // the opening mountainside: height at x = 0, where it ends, and the first valley
const VARY = 0.15; // how much one set may differ from the next

export class Land {
  // The surface passes through (x, y). The first land of a run opens on a
  // steep mountainside that runs out into a valley.
  constructor(floor, x = 0, y = 0, mountain = false) {
    this.floor = floor;
    this.random = rng(floor.seed);
    this.from = Math.floor(x / GRID) * GRID - 60 * GRID;
    this.level = [0]; // height of the valleys at every GRID
    this.hills = [0]; // height of the hill on top of that
    this.count = 0; // hills so far
    this.part = 0; // progress through the current hill, 0 to 1
    this.newHill();
    if (mountain) this.part = 1 - (((START.valley - this.from) / this.wave) % 1);
    this.foot = mountain ? START.foot : -Infinity;
    const shift = y - this.ground(x);
    for (let i = 0; i < this.level.length; i++) this.level[i] += shift;
  }

  newHill() {
    if (this.count % SET === 0) this.size = 1 + (this.random() * 2 - 1) * VARY;
    this.count++;
    const near = (now, goal) => (now ? now + (goal - now) * 0.25 : goal); // no sudden jumps
    this.wave = near(this.wave, this.floor.wave * this.size);
    this.tall = near(this.tall, this.floor.tall * this.size);
  }

  build(x) {
    while (this.from + (this.level.length - 3) * GRID < x) {
      this.part += GRID / this.wave;
      if (this.part >= 1) {
        const over = (this.part - 1) * this.wave;
        this.newHill();
        this.part = over / this.wave;
      }
      this.level.push(this.level.at(-1) + this.floor.slope * GRID);
      const at = this.from + (this.hills.length) * GRID;
      const side = at < this.foot ? START.tall * (1 - at / this.foot) ** 2 : 0;
      this.hills.push(side + this.tall * (0.5 - 0.5 * Math.cos(2 * Math.PI * this.part)));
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
}
