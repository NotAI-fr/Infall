// Endless, seeded course of hook points.
// Every gap can be crossed from a dead hang: hanging under one point with the
// rope fully pulled in, letting go and hooking the next one clears the ground.

export const COURSE = {
  first: 260, // x of the first point
  gapStart: 500, gapEnd: 800, gapSpread: 0.14,
  heightStart: 900, heightEnd: 760,
  spreadStart: 30, spreadEnd: 150,
  hardAt: 60000, // distance over which most of the difficulty arrives
  clearance: 90, // room left under a dead-hang swing
};

const difficulty = (x) => 1 - Math.exp((-2 * x) / COURSE.hardAt);
const mix = (a, b, t) => a + (b - a) * t;

export class Course {
  constructor(seed, ropeMin) {
    this.state = seed >>> 0;
    this.ropeMin = ropeMin;
    this.xs = [COURSE.first];
    this.ys = [COURSE.heightStart];
  }

  random() { // mulberry32
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Makes sure point i exists.
  need(i) {
    while (this.xs.length <= i) this.add();
  }

  add() {
    const n = this.xs.length - 1;
    const x = this.xs[n];
    const y = this.ys[n];
    const d = difficulty(x);
    const spread = mix(COURSE.spreadStart, COURSE.spreadEnd, d);
    const ny = mix(COURSE.heightStart, COURSE.heightEnd, d) + (this.random() * 2 - 1) * spread;
    const wanted = mix(COURSE.gapStart, COURSE.gapEnd, d) * (1 + (this.random() * 2 - 1) * COURSE.gapSpread);
    const longest = ny - COURSE.clearance;
    const drop = ny - y + this.ropeMin;
    const reachable = Math.sqrt(longest * longest - drop * drop);
    this.xs.push(x + Math.min(wanted, reachable));
    this.ys.push(ny);
  }
}
