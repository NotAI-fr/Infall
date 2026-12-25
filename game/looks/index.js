// The looks, how each is earned, and which one is on. What is earned stays on
// this phone. A look never changes how the game plays.
import { dusk } from './dusk.js';
import { echo } from './echo.js';
import { invert } from './invert.js';
import { exposure } from './exposure.js';

export const LOOKS = [
  { look: dusk },
  { look: echo },
  { look: invert, how: 'Reach floor 3', earned: (run) => run.floor.number >= 3 },
  { look: exposure, how: 'Reach full fire', earned: (run) => run.fire.level >= 3 },
];

export class Wardrobe {
  // read and write keep one short text; they may fail silently.
  constructor(read, write) {
    this.write = write;
    let saved = {};
    try { saved = JSON.parse(read()) || {}; } catch { /* nothing saved, or not readable */ }
    this.open = new Set([...LOOKS.filter((l) => !l.how).map((l) => l.look.id), ...(Array.isArray(saved.open) ? saved.open : [])]);
    this.on = this.has(saved.on) ? saved.on : LOOKS[0].look.id;
    this.fresh = new Set(); // earned and not worn yet
  }

  has(id) { return this.open.has(id) && LOOKS.some((l) => l.look.id === id); }
  get look() { return LOOKS.find((l) => l.look.id === this.on).look; }
  save() { this.write(JSON.stringify({ open: [...this.open], on: this.on })); }

  // Called while playing. Returns true when something new was earned.
  check(run) {
    let any = false;
    for (const { look, earned } of LOOKS) {
      if (this.open.has(look.id) || !earned?.(run)) continue;
      this.open.add(look.id);
      this.fresh.add(look.id);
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
