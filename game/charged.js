// Charged ground: a stretch of land where every skip kicks harder than the one
// before it, and a miss costs more than anywhere else. Swinging across without
// touching it is safe and pays nothing. What you do between two skips does not
// matter, only what touches the ground. It never changes the shape of the land.

const MISSES = ['tumble', 'scrape', 'crash'];

// The stretch at x, or undefined.
export const under = (run, x = run.x) => run.land.charged.find((c) => x > c.from && x < c.to);

// While you are on one, every skip on it lets pace go a little further than usual.
export const room = (run) => run.feel.charged.room * Math.min(run.feel.charged.most, under(run)?.row ?? 0);

// Called with everything a run reports.
export function hear(run, event) {
  const skip = event === 'skip';
  if (!run.combo || (!skip && !MISSES.includes(event))) return; // a run that only looks ahead shares the land
  const on = under(run);
  if (!on) return;
  const { charged: c } = run.feel;
  if (skip) {
    const n = Math.min(c.most, ++on.row);
    run.burst += c.kick * n;
    run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + c.pace * n));
    run.say('zap', n / c.most);
    run.light();
  } else if (event !== 'crash') {
    on.row = 0;
    run.pace *= c.miss; // and then the miss takes its usual share
  }
}

// Lists the stretch that a new place brings: every so many climbs, or whatever that land has instead, and on over the land behind it.
export function lay(land, place) {
  if (place.kind !== land.brings || land.climbs++ % (land.each || land.every)) return;
  land.charged.push({ from: place.from, to: place.to + land.wave * land.after, row: 0 });
}
