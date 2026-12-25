// Plays many runs as people of different skill and prints whether the game is
// fair to them: could they see the land in time, and did a hold always catch?
// Run: node sim/simulate.js [runs per player] [Skim or Swoop]
import { FEEL, SHAPES } from '../game/feel.js';
import { playAsPerson } from './person.js';

const runs = Number(process.argv[2]) || 100;
const shapes = process.argv[3] ? [process.argv[3]] : Object.keys(SHAPES);
const PLAYERS = [ // usual timing error of the thumb, in seconds
  ['sharp', { thumb: 0.07 }], ['average', { thumb: 0.13 }], ['loose', { thumb: 0.19 }], ['very loose', { thumb: 0.26 }],
];
const at = (list, share) => list.sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))] ?? NaN;
const three = (list, digits = 0) => [0.1, 0.5, 0.9].map((p) => at(list, p).toFixed(digits)).join(' / ');

console.log(`${runs} runs per player, stopped after 90 s. Three numbers are the low, middle and high of the runs.`);
for (const shape of shapes) {
  const feel = { ...FEEL, ...SHAPES[shape] };
  for (const [name, player] of PLAYERS) {
    const life = [], floors = [], first = [], ahead = [], swings = [], levels = [0, 0, 0, 0];
    let spots = 0, seen = 0, crashed = 0, holding = 0, ticks = 0;
    for (let seed = 1; seed <= runs; seed++) {
      let lit = false, was = false, from = -1, n = 0;
      const run = playAsPerson(feel, seed, { ...player, watch: (r, camera, look) => {
        if (look) {
          if (r.vy < 0 && look.spot.time > 0.5 && look.spot.time < 0.7) { spots++; if (look.visible) seen++; }
          return;
        }
        if (r.hooked && !was) { if (from >= 0) swings.push(r.time - from); from = r.time; }
        was = r.hooked;
        if (r.heat && !lit) { lit = true; first.push(r.time); }
        if (n++ % 24) return;
        ticks++;
        levels[r.fire.level]++;
        ahead.push((camera.right - r.x) / Math.max(300, r.vx));
      } });
      life.push(run.time);
      floors.push(run.floor.number);
      if (run.dead) { crashed++; if (run.hooked) holding++; }
    }
    console.log(`${shape.padEnd(6)}${name.padEnd(11)}lasts ${three(life)} s, floor ${three(floors)}, first fire ${at(first, 0.5).toFixed(0)} s, `
      + `time at fire 0 to 3: ${levels.map((v) => Math.round((100 * v) / ticks)).join(' / ')}%, a swing every ${three(swings, 1)} s, `
      + `sees ${three(ahead, 2)} s ahead, landing in view 0.6 s before: ${((100 * seen) / spots).toFixed(0)}%, crashed ${crashed}, of which on the rope ${holding}`);
  }
}
