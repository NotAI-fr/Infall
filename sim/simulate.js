// npm run simulate [runs]   Plays many runs and reports whether the game is fair and fast.
import { FEEL } from '../game/feel.js';
import { play, lastEscape } from './bots.js';

const runs = Number(process.argv[2] || 300);
const LIMIT = 180;
const at = (list, p) => list[Math.min(list.length - 1, Math.floor(list.length * p))];
const PLAYERS = {
  sharp: { timing: 0.03 },
  'sharp climber': { timing: 0.03, climb: 0.5 },
  steady: { timing: 0.07 },
  'steady climber': { timing: 0.07, climb: 0.5 },
  casual: { timing: 0.12, climb: 0.2 },
  clumsy: { timing: 0.2, climb: 0.2 },
};

console.log(`${runs} runs per player, each stopped after ${LIMIT} s`);
for (const [name, player] of Object.entries(PLAYERS)) {
  const times = [];
  let time = 0, distance = 0, sky = 0, good = 0, moves = 0, fastest = 0, hot = 0, top = 0, first = 0, fires = 0, points = 0;
  const floors = [];
  for (let seed = 1; seed <= runs; seed++) {
    let lit = false;
    const run = play(FEEL, seed, { ...player, maxTime: LIMIT, watch: (r) => {
      if (r.high) sky++;
      if (r.heat) hot++;
      if (r.fire.level === 3) top++;
      if (r.heat && !lit) { lit = true; first += r.time; fires++; }
      fastest = Math.max(fastest, r.speed);
    } });
    times.push(run.time);
    time += run.time;
    distance += run.far;
    good += run.good;
    moves += run.moves;
    points += run.score;
    floors.push(run.floor.number);
  }
  times.sort((a, b) => a - b);
  const share = (n) => `${((100 * n) / 240 / time).toFixed(0)}%`;
  console.log(`${name.padEnd(14)} survives ${[0.1, 0.5, 0.9].map((p) => at(times, p).toFixed(0)).join(' / ')} s, `
    + `forward speed ${(distance / time).toFixed(0)}, fastest ${fastest.toFixed(0)}, good moves ${((100 * good) / moves).toFixed(0)}%, `
    + `${(moves / time).toFixed(2)} moves per s, ${(points / time * 60).toFixed(0)} points per minute, on fire ${share(hot)} (level 3 ${share(top)}), first fire after ${(first / fires).toFixed(0)} s in ${((100 * fires) / runs).toFixed(0)}% of runs, above the line ${share(sky)}, floor ${[0.1, 0.5, 0.9].map((p) => at(floors.sort((a, b) => a - b), p)).join(' / ')}`);
}
let trapped = 0;
let crashes = 0;
for (let seed = 1; crashes < 100 && seed <= 300; seed++) {
  if (!play(FEEL, seed, { timing: 0.2, maxTime: 60 }).dead) continue;
  crashes++;
  if (lastEscape(FEEL, seed, { timing: 0.2, maxTime: 60 }) === null) trapped++;
}
console.log(`crashes replayed: ${crashes}, no way out in the last 3 s: ${trapped}`);
