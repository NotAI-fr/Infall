// npm run simulate [runs]   Plays many runs and reports whether the game is fair.
import { FEEL } from '../game/feel.js';
import { play, deadHangHop, lastEscape } from './bots.js';

const runs = Number(process.argv[2] || 1000);
const LIMIT = 300;
const at = (list, p) => list[Math.min(list.length - 1, Math.floor(list.length * p))];
const PLAYERS = { sharp: 0.03, steady: 0.07, casual: 0.12, clumsy: 0.2 };

console.log(`${runs} runs per player, each stopped after ${LIMIT} s\n`);
for (const [name, timing] of Object.entries(PLAYERS)) {
  const times = [];
  const scores = [];
  const alive = [0, 0, 0, 0, 0]; // minutes played within minute 1, 2, ...
  const lost = [0, 0, 0, 0, 0];
  let time = 0, distance = 0, sky = 0, clean = 0, catches = 0;
  for (let seed = 1; seed <= runs; seed++) {
    let seen = 0;
    const run = play(FEEL, seed, { timing, maxTime: LIMIT, watch: (r) => {
      if (r.y > FEEL.highLine) sky++;
      if (r.catches > seen) { seen = r.catches; if (r.quality === 1) clean++; }
    } });
    times.push(run.time);
    scores.push(run.score);
    time += run.time;
    distance += run.far;
    catches += run.catches;
    alive.forEach((_, m) => { alive[m] += Math.max(0, Math.min(60, run.time - 60 * m)) / 60; });
    if (run.dead) lost[Math.min(4, Math.floor(run.time / 60))]++;
  }
  times.sort((a, b) => a - b);
  scores.sort((a, b) => a - b);
  console.log(`${name}: thumb error about ${timing * 1000} ms
  survives ${[0.1, 0.5, 0.9].map((p) => at(times, p).toFixed(0)).join(' / ')} s (worst tenth / middle / best tenth), middle score ${at(scores, 0.5)}
  speed ${(distance / time).toFixed(0)}, clean catches ${((100 * clean) / catches).toFixed(0)}%, ${(catches / time).toFixed(2)} catches per s, ${((100 * sky) / 240 / time).toFixed(0)}% of time above the high line
  crashes per minute, by minute: ${lost.map((n, m) => (alive[m] > 5 ? (n / alive[m]).toFixed(2) : '-')).join('  ')}`);
}

let hops = 0;
let failed = 0;
for (let seed = 1; seed <= runs; seed++) {
  for (const i of [0, 1, 5, 20, 60, 150, 400]) {
    hops++;
    if (!deadHangHop(FEEL, seed, i)) failed++;
  }
}
console.log(`\nGaps crossed from a dead stop: ${hops - failed} of ${hops}`);

const escapes = [];
let trapped = 0;
const crashes = Math.min(runs, 200);
for (let seed = 1; seed <= crashes; seed++) {
  const t = lastEscape(FEEL, seed, { timing: 0.2, maxTime: LIMIT });
  if (t === null) trapped++; else escapes.push(t);
}
escapes.sort((a, b) => a - b);
console.log(`Crashes replayed: ${crashes}. No way out in the last 3 s: ${trapped}. The rest could be saved until ${at(escapes, 0.5).toFixed(1)} s before the crash (middle), ${at(escapes, 0.95).toFixed(1)} s (worst 5%).`);
