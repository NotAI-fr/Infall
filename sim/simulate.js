// Plays many runs with thumbs of different skill, and with sloppy ones, and
// prints what they get and whether anything breaks the flow.
// Run: node sim/simulate.js [runs per line]
import { FEEL, VERSIONS } from '../game/feel.js';
import { STEP, BALL } from '../game/run.js';
import { play, timed, skipping, SLOPPY } from './player.js';

const runs = Number(process.argv[2]) || 40;
const at = (list, share) => list.sort((a, b) => a - b)[Math.floor((list.length - 1) * share)] ?? NaN;
const THUMBS = {
  'safe, exact': [timed(0.3), 0.03], 'safe, loose': [timed(0.3), 0.09],
  'closer, exact': [timed(0.22), 0.03], 'closer, loose': [timed(0.22), 0.06],
  'on the edge, exact': [timed(0.16), 0.03], 'on the edge, loose': [timed(0.15), 0.05],
  'skips, exact': [skipping, 0.02], 'skips, loose': [skipping, 0.05],
  ...Object.fromEntries(Object.entries(SLOPPY).map(([name, thumb]) => [name, [thumb, 0]])),
};

for (const [version, own] of Object.entries(VERSIONS)) {
  console.log(`\n${version}, ${runs} runs each, stopped after 60 s`);
  for (const [name, [thumb, error]] of Object.entries(THUMBS)) {
    const life = [], speed = [], score = [], top = [], slow = [];
    let kink = 0;
    for (let seed = 1; seed <= runs; seed++) {
      let last = null, high = 0, least = Infinity, n = 0;
      const run = play({ ...FEEL, ...own }, seed, thumb, { thumb: error, watch: (r) => {
        if (r.opening || r.height < BALL + 1 || r.time < r.sure) { last = null; return; }
        const angle = (Math.atan2(r.vy, r.vx) * 180) / Math.PI;
        if (last !== null && !r.dead) kink = Math.max(kink, Math.abs(angle - last));
        last = angle;
        high = Math.max(high, r.height);
        least = Math.min(least, r.vx);
        if (n++ % 24 === 0) speed.push(r.speed);
      } });
      life.push(run.time); score.push((run.score / run.time) * 60); top.push(high); slow.push(least);
    }
    console.log(`${name.padEnd(20)} lasts ${at(life, 0.1).toFixed(0)} / ${at(life, 0.5).toFixed(0)} s, points a minute ${at(score, 0.5).toFixed(0)}, `
      + `speed ${at(speed, 0.5).toFixed(0)} to ${at(speed, 0.95).toFixed(0)}, highest ${at(top, 0.5).toFixed(0)}, slowest ${at(slow, 0.1).toFixed(0)}, sharpest bend ${(kink / STEP).toFixed(0)} degrees a second`);
  }
}
