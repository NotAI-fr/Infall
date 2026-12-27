// Mirrors: still, shining stretches of land, made for low swings. Every low
// swing over one pays more than the one before it, and the lower, the more.
// Any touch breaks the row, so the pay lies in staying as close as you dare.
// A mirror never changes the shape of the land, and a miss costs what it always does.

const TOUCHES = ['skip', 'tumble', 'scrape', 'crash'];
const PLACES = ['slide', 'basin', 'ravine', 'chute'];

// The mirror at x, or undefined.
export const under = (run, x = run.x) => run.land.mirrors.find((c) => x > c.from && x < c.to);

// While you are over one, every low swing lets pace go a little further than usual.
export const room = (run) => run.feel.mirror.room * Math.min(run.feel.mirror.most, under(run)?.row ?? 0);

// Called with everything a run reports. strength: of a good swing, how low it was, 0 to 1.
export function hear(run, event, strength) {
  const swing = event === 'good' && !run.skipped;
  if (!run.combo || (!swing && !TOUCHES.includes(event))) return; // a run that only looks ahead shares the land
  const on = under(run);
  if (!on) return;
  if (!swing) {
    on.row = 0;
    return;
  }
  const { mirror: m } = run.feel;
  if (run.time - (on.at ?? -9) < m.apart) return; // hammering is not swinging
  on.at = run.time;
  const n = Math.min(m.most, ++on.row), low = m.least + (1 - m.least) * strength;
  run.burst += m.kick * n * low;
  run.pace = Math.max(run.pace, Math.min(run.mostPace, run.pace + m.pace * n * low));
  run.say('skim', (n / m.most) * low);
  run.light();
}

// Lists the mirror that a new place brings: the first long way low over the land, and then every so many.
export function lay(land, place) {
  if (!PLACES.includes(place.kind) || place.from < (land.charged.at(-1)?.to ?? -Infinity) || land.pools++ % land.still) return; // never on charged ground
  land.mirrors.push({ from: place.from, to: place.to, row: 0 });
}
