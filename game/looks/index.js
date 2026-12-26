// The looks, how each is earned, and which one is on. What is earned stays on
// this phone. A look never changes how the game plays.
import { echo } from './echo.js';
import { invert } from './invert.js';
import { exposure } from './exposure.js';
import { storm } from './storm.js';
import { grid } from './grid.js';

export const PLAIN = 'dusk';
// Each rewards something else. In the order most people will earn them.
export const LOOKS = [
  { id: PLAIN, name: 'Dusk', look: null },
  { ...echo, look: echo, how: 'Skip 3 times in a row', earned: (run) => run.skips >= 3 },
  { ...storm, look: storm, how: 'Reach a new place', earned: (run) => run.floor > 1 || run.land.zones.indexOf(run.land.zoneAt(run.x)) > 0 },
  { ...exposure, look: exposure, how: 'Reach the hottest fire', earned: (run) => run.stage >= 3 },
  { ...grid, look: grid, how: 'Score 5000 in one run', earned: (run) => run.score >= 5000 },
  { ...invert, look: invert, how: 'Skip 6 times in a row', earned: (run) => run.skips >= 6 },
].map(({ id, name, look, how, earned }) => ({ id, name, look, how, earned }));

export class Wardrobe {
  // read and write keep one short text; they may fail silently.
  constructor(read, write) {
    this.write = write;
    let saved = {};
    try { saved = JSON.parse(read()) || {}; } catch { /* nothing saved, or not readable */ }
    this.open = new Set([PLAIN, ...(Array.isArray(saved.open) ? saved.open : [])]);
    this.on = this.has(saved.on) ? saved.on : PLAIN;
    this.fresh = new Set(); // earned and not worn yet
  }

  has(id) { return this.open.has(id) && LOOKS.some((l) => l.id === id); }
  get look() { return LOOKS.find((l) => l.id === this.on).look; } // null: the plain one
  save() { this.write(JSON.stringify({ open: [...this.open], on: this.on })); }

  // Called while playing. Returns true when something new was earned.
  check(run) {
    let any = false;
    for (const { id, earned } of LOOKS) {
      if (this.open.has(id) || !earned(run)) continue;
      this.open.add(id);
      this.fresh.add(id);
      any = true;
    }
    if (any) this.save();
    return any;
  }

  wear(id) {
    if (!this.has(id)) return false;
    this.on = id;
    this.fresh.delete(id);
    this.save();
    return true;
  }
}
