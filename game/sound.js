// The sound of a run in one key and on one pulse, and you are the drummer.
// Speed is a driving pulse with air tearing past on its beats. Every hit is a
// punch and restarts the pulse, so it always lands on the one. Every combo link
// is a chime a step higher than the last. A loss drains all of it.
// The recordings are in sounds.json, made by sound/build.py. Also the vibration.

import { under } from './skim.js';
import { DRAG, OPENS_AT } from './depth.js';

export const VOLUMES = [
  { id: 'volume', name: 'Volume', start: 50 },
  { id: 'effects', name: 'Effects', start: 100 },
  { id: 'wind', name: 'Wind', start: 100 },
];
const volume = Object.fromEntries(VOLUMES.map(({ id, start }) => [id, start]));
const LOUDEST = 0.95, RATE = 44100;
// How big the hit just now looks on screen, 0 to 1: the same curve the picture uses.
const size = () => 1 - Math.exp(-0.95 * (run?.combo?.shock ?? 0.6));
const ROOTS = { skip: 50, swing: 47, throw: 43 }; // D, B minor and G: the last move decides the chord the pulse runs on
const STEPS = [0, 2, 4, 7, 9]; // the scale everything uses, in half tones above D
const scale = (n) => STEPS[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5);
const ACCENT = [1, 0.42, 0.62, 0.5, 0.85, 0.42, 0.66, 0.58];
const RIFF = [[0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 12, 0, 0, 0, 12, 0], [0, 12, 0, 12, 0, 12, 7, 12], [0, 12, 7, 12, 0, 19, 12, 24], [0, 24, 12, 19, 12, 24, 19, 24]]; // one for each speed stage

const ready = {}; // the sounds by name, as they finish loading
let ctx, out, hits, top, flow, air, dark; // top: what still sounds when everything else is hushed
let run = null, skipped = -9, last = 0, falling = 0, late = 0, gone = 0, strain = 0; // late: until when a loss is still draining; gone: until when the pulse is away after a smash; strain: how long a rope has been about to break through
let root = 50, step = 0, next = 0, climb = 0, quick = 0; // the pulse: chord, sixteenth, when the next one is due, steps climbed by the rope, speed: 1 is fast, up to 1.4 beyond
let queue = []; // notes of the pulse that have not sounded yet
let rung = 0; // links since the last level
const loops = {}; // air and tear: { source, tone, gain }
const gainOf = (id) => (volume[id] / 100) ** 2;
const semi = (n) => 2 ** (n / 12), share = (v) => Math.min(1, Math.max(0, v));
const loose = (by) => 1 + (Math.random() * 2 - 1) * by;
const slide = (param, to, tau, t = ctx.currentTime) => param.setTargetAtTime(to, t, tau);
const buzz = (ms) => { try { navigator.vibrate?.(ms); } catch { /* not available */ } };

export function setVolume(id, level) {
  volume[id] = level;
  if (!ctx) return;
  slide(out.gain, LOUDEST * gainOf('volume'), 0.02);
  for (const bus of [hits, top]) slide(bus.gain, gainOf('effects'), 0.02);
}
// Browsers only allow sound after a touch, so this runs on every touch.
export function wake() {
  load();
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      out = ctx.createGain();
      const limit = ctx.createDynamicsCompressor();
      limit.threshold.value = -6; limit.knee.value = 4; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.1;
      limit.connect(out).connect(ctx.destination);
      [hits, top, flow, air] = [0, 0, 0, 0].map(() => ctx.createGain());
      dark = ctx.createBiquadFilter(); // open, until a loss closes it
      dark.frequency.value = 18000;
      air.connect(flow).connect(dark).connect(limit);
      hits.connect(limit);
      top.connect(limit);
      for (const id in volume) setVolume(id, volume[id]);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  } catch { ctx = undefined; }
}

// Runs in the background from the moment the page opens. The game never waits
// for it: until a sound is there, it stays silent.
let loading;
export const load = () => loading ??= (async () => {
  const pack = await (await fetch(new URL('sounds.json', import.meta.url))).json(), reader = new OfflineAudioContext(2, 1, RATE);
  for (const name in pack) {
    const [samples, mp3] = pack[name], buffer = await reader.decodeAudioData(Uint8Array.from(atob(mp3), (c) => c.charCodeAt(0)).buffer);
    const secs = samples / RATE; // some decoders leave the silence that MP3 puts in front
    ready[name] = { buffer, secs, from: buffer.duration > secs + 0.02 ? Math.min(buffer.duration - secs, 1105 / RATE) : 0 };
  }
})().catch(() => { loading = undefined; }); // the next touch tries again

function play(name, { gain = 1, rate = 1, at = 0, into = hits } = {}) {
  const got = ready[name];
  if (!got || !ctx || ctx.state !== 'running' || gain < 0.01) return null;
  const source = ctx.createBufferSource(), level = ctx.createGain();
  source.buffer = got.buffer;
  source.playbackRate.value = rate;
  level.gain.value = gain;
  source.connect(level).connect(into);
  const from = Math.max(at, ctx.currentTime);
  source.start(from, got.from);
  return { source, level, at: from };
}
// The nearest rendered note, brought to pitch. Every fourth half tone exists.
function note(kind, midi, how) {
  const [low, high] = kind === 'chime' ? [62, 106] : [43, 79];
  if (midi > high + 2) return null;
  const near = Math.min(high, Math.max(low, low + 4 * Math.round((midi - low) / 4)));
  return play(`${kind}${near}`, { ...how, rate: semi(midi - near) });
}

function ripple() { // everything drops away under a hit, then swells as the shock crosses the screen
  if (!ctx) return;
  const t = ctx.currentTime, big = size();
  flow.gain.cancelScheduledValues(t);
  flow.gain.setTargetAtTime(0.5 - 0.42 * big, t, 0.005);
  flow.gain.setTargetAtTime(1 + 0.35 * big, t + 0.04, 0.05 + 0.04 * big);
  flow.gain.setTargetAtTime(1, t + 0.4, 0.2);
}
function silence() { for (const n of queue) if (n && n.at > ctx.currentTime + 0.002) try { n.source.stop(); } catch { /* already over */ } queue = []; }
const length = () => 60 / (128 + 46 * quick + 90 * strain) / 4; // seconds for a sixteenth
function strike(move) { // the pulse starts over on a hit: you play the first beat, it plays the rest
  if (move) root = ROOTS[move];
  if (!ctx) return;
  gone = 0;
  silence();
  step = 1; climb = 0;
  next = ctx.currentTime + length();
}

// ---- speed
function loopOf(name) {
  const got = ready[name];
  if (loops[name]) return loops[name];
  if (!got) return null;
  const source = ctx.createBufferSource(), tone = ctx.createBiquadFilter(), gain = ctx.createGain();
  Object.assign(source, { buffer: got.buffer, loop: true, loopStart: got.from, loopEnd: got.from + got.secs });
  gain.gain.value = 0;
  tone.frequency.value = 400;
  source.connect(tone).connect(gain).connect(air);
  source.start(0, got.from);
  return loops[name] = { source, tone, gain };
}
function set(name, gain, cutoff, rate, tau = 0.06) {
  const l = loopOf(name);
  if (!l) return;
  slide(l.gain.gain, gain, tau); slide(l.tone.frequency, Math.min(18000, cutoff), tau); slide(l.source.playbackRate, rate, tau);
}
function beat(at, r, pull, fade) { // one sixteenth of the pulse
  const w = gainOf('wind'), stage = Math.min(4, r.stage || 0), odd = step % 2;
  const fill = odd ? share((quick - 0.12) / 0.3) : 1; // eighths when slow, sixteenths at speed
  const loud = w * fade * ACCENT[step % 8] * fill * (1.35 + 0.6 * quick) * (1 + 0.8 * strain);
  if (loud > 0.02) {
    const bite = share(0.15 + 0.7 * quick + 0.12 * stage + 0.3 * pull); // clean when slow, torn at speed
    let midi = root + 12 * (root < 47) + RIFF[stage][step % 8];
    if (pull > 0) { // the rope: a climb that never arrives, one voice leaving at the top as another comes in below
      const up = climb++ % 10, high = up / 10;
      midi = 50 + scale(up);
      queue.push(note('hard', midi + 12, { at, gain: loud * 0.9 * (1 - high) * (0.5 + pull), into: flow }));
      queue.push(note('hard', midi, { at, gain: loud * 0.9 * (0.35 + high) * (0.5 + pull), into: flow }));
    } else {
      queue.push(note('soft', midi, { at, gain: loud * 1.15 * (1 - bite), into: flow }));
      queue.push(note('hard', midi, { at, gain: loud * 1.05 * bite, into: flow }));
    }
  }
  // Air whips past on the beats: on every other one, then on each, then between them too.
  const by = quick > 0.75 ? step % 2 === 0 : quick > 0.42 ? step % 4 === 0 : step % 8 === 4;
  if (by && quick > 0.16) queue.push(play(`pass${quick > 0.7 ? 3 : quick > 0.4 ? 2 : 1}`, { at: at + length() - 0.11, gain: w * fade * (0.5 + 1.2 * quick) * (step % 4 ? 0.65 : 1), rate: loose(0.12) * (0.85 + 0.4 * quick), into: flow }));
}
export function live(r) { // every frame of a run
  const fresh = run !== r;
  run = r;
  if (fresh) { skipped = -9; late = gone = strain = 0; root = 50; rung = 0; if (ctx) { silence(); slide(dark.frequency, 18000, 0.02); } }
  if (!ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime, gap = t - last;
  if (gap < 0.02 && gap >= 0) return;
  last = t;
  const want = Math.min(1.4, Math.max(0, (r.dash - 3000) / 8500));
  quick = fresh ? want : quick + (want - quick) * Math.min(1, (want > quick ? 9 : 4) * gap);
  strain = r.breaking ? share(strain + gap / 0.25) : 0;
  const low = share(1 - r.height / 450), stage = (r.stage || 0) / 3, w = gainOf('wind') * (t < late ? 0.12 : 1);
  const pull = r.held && r.hooked ? 0.4 + 0.6 * quick : 0, soon = r.vy < 0 ? r.height / -r.vy : 9, fall = pull ? 0 : share((-r.vy - 1400) / 2800);
  // In the tunnel the wind is all around you, louder and higher the longer you ride. Out of it, it is gone at once.
  const e = r.land?.event, ride = e?.kind === 'wind' && !e.over ? r.lofted * (0.35 + 0.65 * e.flow) : 0;
  set('air', w * (0.4 + 0.8 * quick + 0.25 * fall + 0.5 * ride), 1500 + 5500 * quick ** 1.3 + 3000 * fall + 4000 * ride, 0.75 + 0.5 * quick + 0.3 * fall + 0.35 * ride, 0.07);
  set('tear', w * (1.2 * Math.max(0, (quick - 0.3) / 0.7) ** 1.3 * (0.45 + 0.55 * low) + 0.12 * stage + 2 * strain + 0.5 * ride), 2500 + 9000 * quick + 5000 * strain + 3000 * ride, 0.8 + 0.45 * quick + 0.7 * strain + 0.3 * ride, 0.05);
  if (t < late || t < gone) { next = Math.max(late, gone); return; } // only air
  if (next < t - 0.1) { next = t + 0.02; step = 0; } // after a wait
  // A fall holds its breath, so the hit lands in a gap.
  if (fall > 0.45 && soon < 0.075 && t - falling > 0.4) { falling = t; silence(); next = Math.max(next, t + 0.16); flow.gain.cancelScheduledValues(t); slide(flow.gain, 0.25, 0.012); flow.gain.setTargetAtTime(1, t + 0.16, 0.07); }
  const back = share((t - late) / 1.6); // it comes back slowly after a loss
  queue = queue.filter((n) => n && n.at > t);
  for (let i = 0; next < t + 0.1 && i < 4; i++) { beat(Math.max(next, t), r, pull, (1 - 0.65 * fall) * (late ? back : 1)); next += length(); step++; }
}
export function quiet() { // a run ends or waits
  if (!ctx) return;
  silence();
  for (const n in loops) slide(loops[n].gain.gain, 0, 0.05);
}
// ---- the hits
let turn = 0, plain; // plain: the last skip

export function skip(strength) {
  skipped = run?.time ?? 0;
  const thrown = share((run?.kick ?? 1) - 1); // then the throw is the hit, and this only its edge
  if (!thrown) { strike('skip'); ripple(); }
  plain = play(`skip${1 + (turn++ % 2)}`, { rate: loose(0.012), gain: (0.95 + 0.7 * size()) * (1 - 0.7 * thrown) });
  buzz([35, 20, 20 + 30 * strength]);
}
export function zap(strength) { // charged ground under a skip: 0.2 for the first in a row, 1 for the fifth
  const thrown = share((run?.kick ?? 1) - 1); // a throw is already the biggest hit there is
  if (plain) plain.level.gain.value *= 1 - 0.35 * strength; // the skip gives way, so every step is heard
  play(`zap${Math.min(5, Math.max(1, Math.round(strength * 5)))}`, { rate: loose(0.008), gain: 1 - 0.5 * thrown });
  buzz([30 + 25 * strength, 15, 20 + 45 * strength, 12, 10 + 40 * strength]);
}
export function skim(strength) { // a low swing over a mirror: every one in a row a step higher, the lower the clearer
  play(`skim${Math.min(5, under(run)?.row || 1)}`, { gain: 0.65 + 0.7 * Math.sqrt(strength) });
  buzz([15, 25, 10 + 15 * strength, 25, 10 + 20 * strength]);
}
export function blow(hard) { // a throw into a skip
  strike('throw');
  play('throw', { rate: loose(0.01), gain: 0.5 + 0.4 * hard + 0.4 * size() });
  ripple();
  buzz([25 + 45 * hard, 15, 30 + 50 * hard]);
}
export function good(edge) { // a low swing
  if ((run?.time ?? 9) - skipped < 0.3) return; // letting go of a skip also ends as a good swing: one tap, one hit
  strike('swing');
  play(`swing${1 + (turn++ % 2)}`, { rate: loose(0.012), gain: 0.75 + 0.7 * edge + 0.45 * size() });
  ripple();
  buzz(15);
}
export function take(which) { play('charged', { rate: which ? 1.35 : 0.8 }); play('throw', { rate: which ? 1.3 : 0.75, gain: 0.7 }); buzz(which ? [12, 30, 12] : [70, 30, 40]); } // an item closes around the ball: heavy, light
export function stone(strength) { play(`skim${Math.max(1, Math.round(strength * 5))}`, { gain: 0.5 + 0.4 * strength }); buzz([10 + 25 * strength]); } // a skip of the light one, a step higher each
export function razor(edge) { play('skip1', { rate: 0.8, gain: 0.5 }); buzz([20, 15, 25 + 35 * edge]); }
export function hook() { climb = 0; play('hook', { gain: 0.8 }); buzz(12); }
export function hurl(wound) { play('hurl', { rate: 0.95 + 0.12 * wound, gain: 0.6 + 0.6 * wound }); buzz(20 + 35 * wound); } // letting go of a wound-up throw
// Breaking through the ground: the rope tears, nothing at all, the hit, and a
// fall with only air and pieces. The pulse is back on the landing.
const hush = (until) => { gone = until; silence(); flow.gain.cancelScheduledValues(ctx.currentTime); };
export function charged() { play('charged'); buzz([20, 40, 60]); }
export function snap() {
  strain = 0;
  if (ctx) { hush(ctx.currentTime + 0.5); slide(flow.gain, 0, 0.012); flow.gain.setTargetAtTime(1, ctx.currentTime + 0.5, 0.2); slide(hits.gain, 0, 0.02); hits.gain.setTargetAtTime(gainOf('effects'), ctx.currentTime + 0.5, 0.05); } // back by themselves, in case no hit follows
  play('tearing', { into: top });
  buzz(12);
}
export function smash(hard) {
  strain = 0;
  if (ctx) { hush(ctx.currentTime + 1.7); slide(flow.gain, 0, 0.005); flow.gain.setTargetAtTime(1, ctx.currentTime + 0.35, 0.35); }
  play('smash', { gain: 1.1 + 0.35 * hard, into: top });
  buzz([90, 20, 60, 25, 40, 30, 25, 40, 15]);
}
// The same in space: the rope tears and everything is drawn in, quieter and quieter, until it lets go.
export function drawn() {
  snap();
  const t = ctx?.currentTime ?? 0;
  if (ctx) { hush(t + DRAG + 0.3); slide(top.gain, 0.05 * gainOf('effects'), DRAG * 0.5, t + DRAG * 0.45); top.gain.setTargetAtTime(gainOf('effects'), t + DRAG + 0.3, 0.05); }
  play('smash', { gain: 0.55, rate: 0.55, into: top });
  buzz([12, 90, 14, 70, 16, 50, 18, 35, 20, 20, 24]);
}
export function through(hard) {
  strain = 0;
  const t = ctx?.currentTime ?? 0;
  if (ctx) {
    hush(t + 1.7); slide(flow.gain, 0, 0.005); flow.gain.setTargetAtTime(1, t + 0.35, 0.3);
    top.gain.cancelScheduledValues(t); top.gain.setTargetAtTime(gainOf('effects'), t, 0.004);
  }
  play('smash', { gain: 1.2 + 0.35 * hard, at: t + OPENS_AT, into: top });
  play('smash', { gain: 0.8, rate: 0.6, at: t + OPENS_AT, into: top });
  buzz([110, 20, 60, 25, 40, 30, 25]);
}
export function deeper() { play('deeper'); buzz(35); }
export function cash(strength) { play('level', { gain: 0.5 + 0.5 * strength }); buzz([30 + 50 * strength]); } // what an item stored, let go
export function fizzle(strength) { play('miss', { rate: 1.3, gain: 0.3 + 0.3 * strength }); } // or lost
export function slip() { play('hook', { rate: 0.6, gain: 0.7 }); }
export function tumble(lost) { drain(0.35 + 0.65 * lost); play('miss', { gain: 0.7 + 0.4 * lost }); buzz([80, 30, 50]); }
export function scrape() { drain(0.4); play('miss', { rate: 1.15, gain: 0.7 }); buzz(60); }
export function crash() { quiet(); play('crash'); buzz(90); }
export function ignite(level) { // speed breaks through to the next stage
  const stage = Math.min(4, Math.max(1, Math.round(level * 3)));
  play(`stage${stage}`, { gain: 0.75 + 0.08 * stage });
  ripple();
  buzz(stage === 1 ? [30, 30, 70] : stage === 2 ? [30, 25, 40, 25, 90] : stage === 3 ? [30, 20, 40, 20, 50, 20, 130] : [40, 15, 50, 15, 60, 15, 70, 15, 200]);
}

// ---- events: 0 for the roof, 0.5 for the wind, 1 for the collapse
export function omen(which) { play('charged', { rate: which ? 0.8 : 0.67, gain: 0.7 }); buzz([15, 60, 25]); } // one is on its way
export function omenOn(which) { if (which === 1) { play('smash', { rate: 0.5, gain: 0.7 }); buzz([60, 30, 40, 30, 25]); } }
export function squeeze(strength) { play(`skim${Math.min(5, Math.max(1, Math.round(strength * 5)))}`, { gain: 0.7 + 0.4 * strength }); buzz([15, 20, 15 + 20 * strength]); }
export function gust() { play('pass3', { rate: 0.7, gain: 1 }); play('pass3', { rate: 1.15, gain: 0.7 }); buzz([10, 10, 20]); }
export function gather(much) { play(`skim${[1, 3, 5][Math.round(much * 3) - 1] ?? 1}`, { rate: 0.8, gain: 0.45 + 0.35 * much }); buzz([10 + 25 * much]); } // the wind winds itself round the ball, a step higher the longer you ride it
export function spill() { play('loss', { gain: 0.5 }); buzz([30]); } // and is gone
export function bump(lost) { play('miss', { rate: 1.7, gain: 0.35 + 0.15 * lost }); buzz([35]); } // a knock, no miss
export function caught() { drain(0.6); play('smash', { rate: 0.8, gain: 0.8 }); buzz([100, 20, 60, 20, 40]); }
export function clear() { play('level', { gain: 0.9 }); play('throw', { gain: 0.8 }); ripple(); buzz([40, 20, 100]); }

// ---- the combo
export function link(hit, combo) {
  if (combo.links <= 1) rung = 0;
  const { level, rose } = combo;
  // Every link climbs. Within a level the climb goes round in three steps, and a new level lands above all of them.
  const at = rose ? 2 * level + 4 : level ? 2 * level + 2 + rung % 3 : rung < 4 ? rung : 1 + (rung - 1) % 3;
  rung = rose ? 0 : rung + 1;
  if (!ctx) return;
  const t = ctx.currentTime, loud = 0.35 + 0.65 * Math.max(hit, 0.6 * size());
  if (rose) { play('level', { gain: 0.66 + 0.07 * level }); buzz(70 + 15 * level); }
  note('chime', 62 + scale(at), { gain: loud * (rose ? 0.6 : 1) });
  if (hit <= 0.25) return;
  note('chime', 62 + scale(at + 3), { at: t + 0.06, gain: loud * 0.85 }); // the flick upwards that makes it a reward
  for (let i = 1; i < Math.min(4, level); i++) note('chime', 62 + scale(at + 3 + 2 * i), { at: t + 0.06 + i * length(), gain: loud * 0.5 * 0.62 ** (i - 1) }); // and it keeps sparkling on the pulse
}
function drain(much) { // the pulse slows and sinks, everything closes, and then there is nothing for a moment
  if (!ctx) return;
  const t = ctx.currentTime;
  if (t < late - 0.3) return;
  silence();
  late = t + 0.45 + 0.65 * much;
  flow.gain.cancelScheduledValues(t); slide(flow.gain, 1, 0.01);
  dark.frequency.cancelScheduledValues(t);
  dark.frequency.setTargetAtTime(260, t, 0.09);
  dark.frequency.setTargetAtTime(18000, late, 0.35);
  let at = t + 0.05, wait = length() * 1.5;
  for (let i = 0; at < late - 0.2 && i < 6; i++) { note('soft', root - 2 * i, { at, gain: gainOf('wind') * 0.8 * 0.72 ** i, into: flow }); at += wait; wait *= 1.4; }
}
export function broke(lost) { // what you were holding sinks away
  rung = 0;
  drain(0.35 + 0.65 * lost);
  play('loss', { gain: 0.35 + 0.45 * lost, rate: 1.1 - 0.1 * lost });
}

// Moves that only versions off the page have, in the sounds there are.
const none = () => {};
export { none as cool, none as cut, none as bottom, none as heavy, none as hop, none as short };
export const launch = (power) => { strike('swing'); play('swing1', { gain: 0.4 + 0.5 * power }); buzz(20 + 30 * power); };
export const slam = (hard) => { play('miss', { gain: 0.4 + 0.6 * hard }); if (hard > 0.3) buzz(25 + 45 * hard); };
export const burst = () => { play('level'); ripple(); buzz([60, 20, 30, 20, 120]); };
export const near = (danger) => { play('miss', { rate: 0.8, gain: 0.3 + 0.5 * danger }); if (danger > 0.35) buzz(10 + 30 * danger); };
export const dig = () => { play('miss'); buzz([70]); };
export const plunge = (fell) => { strike('throw'); play('throw', { gain: 0.5 + 0.5 * fell }); ripple(); buzz([20, 15, 40 + 50 * fell]); };
export const lift = () => { play('hook'); buzz(8); };
