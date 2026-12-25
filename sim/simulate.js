// npm run simulate [runs]   Plays many runs of both versions and reports whether they are fair and fast.
import { FEEL } from '../game/feel.js';
import { play, lastEscape } from './bots.js';

const runs = Number(process.argv[2] || 300);
const LIMIT = 180;
const at = (list, p) => list[Math.min(list.length - 1, Math.floor(list.length * p))];
const PLAYERS = { sharp: 0.03, steady: 0.07, casual: 0.12, clumsy: 0.2 };

for (const mode of process.argv[3] ? [process.argv[3]] : ['rope', 'slopes']) {
  const feel = FEEL[mode];
  console.log(`\n${mode.toUpperCase()}: ${runs} runs per player, each stopped after ${LIMIT} s`);
  for (const [name, timing] of Object.entries(PLAYERS)) {
    const times = [];
    let time = 0, distance = 0, sky = 0, good = 0, moves = 0, fastest = 0, low = 0;
    for (let seed = 1; seed <= runs; seed++) {
      const run = play(mode, feel, seed, { timing, maxTime: LIMIT, watch: (r) => {
        if (r.high) sky++;
        if (r.vx < 1000) low++;
        fastest = Math.max(fastest, r.speed);
      } });
      times.push(run.time);
      time += run.time;
      distance += run.far;
      good += run.good;
      moves += run.moves;
    }
    times.sort((a, b) => a - b);
    const share = (n) => `${((100 * n) / 240 / time).toFixed(0)}%`;
    console.log(`${name.padEnd(7)} survives ${[0.1, 0.5, 0.9].map((p) => at(times, p).toFixed(0)).join(' / ')} s, `
      + `forward speed ${(distance / time).toFixed(0)}, fastest ${fastest.toFixed(0)}, good moves ${((100 * good) / moves).toFixed(0)}%, `
      + `${(moves / time).toFixed(2)} moves per s, slow ${share(low)}, above the line ${share(sky)}`);
  }
  let trapped = 0;
  let crashes = 0;
  for (let seed = 1; crashes < 100 && seed <= 300; seed++) {
    if (!play(mode, feel, seed, { timing: 0.2, maxTime: 60 }).dead) continue;
    crashes++;
    if (lastEscape(mode, feel, seed, { timing: 0.2, maxTime: 60 }) === null) trapped++;
  }
  console.log(`crashes replayed: ${crashes}, no way out in the last 3 s: ${trapped}`);
}
