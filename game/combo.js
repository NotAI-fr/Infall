// The combo: how well you link moves. It only counts; what it pays in speed is
// in run.js, and without a combo nothing about a run changes.
// Three moves count: a good low swing, a skip, and a throw into a skip. A move
// that is not one of the last two builds it most, and going back and forth
// between two of them half as much. The same move again builds it a little, and
// less each time, plain tapping hardly at all. Skips in quick succession, which
// only happen low over the land, build it too. No timer: only a miss breaks it.

export const STEPS = [3, 7, 12, 19, 28]; // what it takes to reach each level
const AGAIN = { swing: 0.3, skip: 0.1, throw: 0.5 }; // the same move once more, against 1 for another one
const BACK = 0.5; // going back and forth between two moves
const QUICK = [0.7, 1.15]; // seconds between two touches that count as quickest, and as not quick at all

const MISSES = ['tumble', 'scrape', 'crash'];
const share = (v) => Math.min(1, Math.max(0, v));

// hard: how well a throw or swing was done. Every hit counts for something, and speed adds a little.
const force = (run, hard) => 0.15 + 0.2 * share((run.pace || 0) / 1.4) + 0.65 * hard;

export class Combo {
  constructor(steps = STEPS) {
    this.steps = steps;
    this.links = 0; // in a row
    this.best = 0; // highest level so far
    this.most = 0; // most links in a row so far
    this.reset();
  }

  reset() {
    this.sum = 0;
    this.links = 0;
    this.level = 0; // 0 to 5
    this.fill = 0; // 0 to 1, on the way to the next level
    this.rose = false; // the last link reached a new level
    this.force = 0; // how hard the last hit was by itself, 0 to 1, repeated or not
    this.move = ''; // swing, skip or throw
    this.same = 0; // times in a row it came again
    this.before = ''; // and the one before it
    this.touched = -9; // when the last skip was
    this.quick = 0; // quick skips in a row
  }

  // How much the world and the sound should make of the last hit: its force,
  // times what the combo makes of it. 0.15 for the lightest without a combo, up to 4.
  get shock() { return this.force * (1 + 0.5 * (this.level + this.fill)); }

  // Takes what a run reports. Returns { hit: 0 to 1 } for a link,
  // { lost: 0 to 1 } when something broke, and otherwise null.
  hear(event, strength, run) {
    if (MISSES.includes(event)) {
      const { level, fill } = this;
      this.reset();
      return level || fill ? { lost: (level + fill) / (this.steps.length + 1) } : null;
    }
    if (event === 'skip') {
      const blow = share(run.kick - 1), move = blow > 0 ? 'throw' : 'skip';
      const quick = run.feel?.dull ? 0 : share((QUICK[1] - (run.time - this.touched)) / (QUICK[1] - QUICK[0]));
      this.quick = quick > 0 ? this.quick + quick : 0;
      this.touched = run.time;
      this.force = force(run, blow);
      return this.link(move, 0.45 * blow + 0.4 * Math.min(3, this.quick), quick);
    }
    if (event === 'good' && !run.skipped) {
      this.force = force(run, share((strength - 0.2) / 0.7));
      return this.link('swing', 0.5 * strength, 0);
    }
    return null;
  }

  link(move, power, quick) {
    this.same = move === this.move ? this.same + 1 : 0;
    const fresh = this.move ? Math.max(this.same ? AGAIN[move] * 0.7 ** (this.same - 1) : move === this.before ? BACK : 1, quick) : 0.5;
    const worth = fresh * (1 + power);
    this.before = this.move;
    this.move = move;
    this.links++;
    this.most = Math.max(this.most, this.links);
    this.sum += worth;
    const was = this.level;
    while (this.level < this.steps.length && this.sum >= this.steps[this.level]) this.level++;
    this.rose = this.level > was;
    this.best = Math.max(this.best, this.level);
    const from = this.level ? this.steps[this.level - 1] : 0, to = this.steps[this.level];
    this.fill = to ? (this.sum - from) / (to - from) : 1;
    return { hit: share(fresh * (0.4 + power)) };
  }
}
