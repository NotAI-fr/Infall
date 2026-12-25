// Floors are not hand-made. Each one is worked out from its number and the
// seed of the run, using the settings below, so they never run out.

export const FLOORS = {
  speed: 0.07, speedMax: 1.8, // cruising speed added per floor, and its limit
  weight: [0.85, 1.25], // gravity of a floor lies somewhere in this range
  wave: [10000, 15000], // length of its hills
  tall: [380, 600], tallGrow: 0.05, // height of its hills, and growth per floor
  slope: [-0.09, -0.03], // how much it runs downhill
  window: 1.2, windowMin: 14, // degrees of cut window lost per floor, and the least left
  ceiling: 3400, ceilingGrow: 0.03, // height to break through, and extra per floor
  crust: 260, // thickness of the ground between two floors
};

export function rng(seed) { // mulberry32
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// number starts at 1. The first floor always has normal weight.
export function makeFloor(seed, number, feel) {
  const r = rng(Math.imul(seed ^ (number * 0x9e3779b1), 0x85ebca6b));
  const pick = ([a, b]) => a + (b - a) * r();
  const f = FLOORS;
  const up = number - 1;
  const speed = Math.min(f.speedMax, 1 + f.speed * up);
  const weight = number === 1 ? 1 : pick(f.weight);
  const jump = (speed * speed) / weight; // how much higher the same launch goes here
  const kind = Math.floor(r() * 3);
  return {
    number,
    seed: Math.floor(r() * 2 ** 32),
    speed,
    weight,
    wave: pick(f.wave) * speed,
    tall: pick(f.tall) * (1 + f.tallGrow * up),
    slope: pick(f.slope),
    points: number,
    window: -Math.min(f.window * up, feel.cutWindow - f.windowMin),
    line: feel.highLine * jump,
    ceiling: f.ceiling * jump * (1 + f.ceilingGrow * up),
    // Look: every floor turns the colour wheel well away from the one below.
    hue: (rng(seed)() * 360 + 137.5 * up) % 360,
    night: number > 1 && r() < 0.4,
    shape: [0, 1, 2].map((i) => (i === kind ? 1 : 0)),
    sun: [0.3 + 0.45 * r(), 0.2 + 0.28 * r(), 0.08 + 0.13 * r()],
  };
}
