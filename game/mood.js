// One set of colours for the whole scene, led by the ball. Sky, hills, land and
// the light in the ground all take the colour of its stage, so the world always
// shows how fast you are. It is calm and cool while the ball sleeps, and darker
// and stronger with every stage. A miss drains it to ash, and it comes back.
import { HEAT, CORE } from './heat.js';

// Sky top, sky bottom, sun, far hills, near hills, land, lines in the land, accent.
// The sky stays darker than the light of the ball, so the ball always stands out.
const numbers = (s) => s.map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
const SCENES = [
  ['#2c3350', '#8b8199', '#ecdccf', '#6a6685', '#474764', '#171624', '#34324c', '#ffe3c4'], // asleep
  ['#2a0c1d', '#96322d', '#f29a68', '#6d2229', '#451424', '#16070f', '#4a1820', HEAT[0]], // orange
  ['#35100f', '#b06a14', '#ffd675', '#84400f', '#521f0d', '#160807', '#502509', HEAT[1]], // gold
  ['#030a24', '#134a86', '#a3d3ee', '#0d376b', '#082248', '#020816', '#113762', HEAT[2]], // blue
  ['#040109', '#3c1072', '#c6a2ea', '#2c0b55', '#19062f', '#060209', '#34105c', HEAT[3]], // violet
].map(numbers);
// The same in space, where all light comes from the ball: glow over the horizon in
// place of the sky's lower end, and the lit side of the planet in place of the sun.
const SPACE = [
  ['#04050a', '#2f3856', '#c9d0e6', '#121729', '#090c16', '#030409', '#39425f', '#ffe3c4'],
  ['#0a0305', '#7c2a1e', '#ff9a68', '#2a0c10', '#160608', '#070203', '#8a3320', HEAT[0]],
  ['#0a0304', '#9a4a0c', '#ffd27a', '#35130a', '#1b0906', '#070302', '#8a500f', HEAT[1]],
  ['#02020f', '#17479c', '#a6dbff', '#071d3f', '#031026', '#01030a', '#185596', HEAT[2]],
  ['#05010c', '#5a1aa6', '#d3aaff', '#1b0739', '#0d031f', '#030107', '#562094', HEAT[3]],
].map(numbers);
const EMBER = ['#ff8a4a', '#ffe2c0']; // the light in the ground while the ball sleeps: what it will wake to
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

let at = 0; // the stage, eased
let ash = 0; // 1 after a miss, then fading
let key = '';
const now = { color: [], light: EMBER[0], core: EMBER[1], night: 0, star: 0 };

export function resetMood() { at = ash = 0; }
export function drain(lost) { ash = Math.max(ash, 0.55 + 0.45 * lost); }

export function mood(run, dt) {
  at += (run.stage - at) * (1 - Math.exp(-dt * (run.stage > at ? 9 : 3.5)));
  ash *= Math.exp(-dt * 1.3);
  const t = Math.round(clamp(at, 0, SCENES.length - 1) * 24) / 24, grey = Math.round(ash * 16) / 16;
  const scenes = run.feel.space ? SPACE : SCENES;
  const next = `${t} ${grey} ${run.feel.space}`;
  if (next !== key) {
    key = next;
    const low = Math.min(SCENES.length - 2, Math.floor(t)), part = t - low;
    now.color = scenes[low].map((c, i) => {
      const mixed = c.map((v, j) => v + (scenes[low + 1][i][j] - v) * part);
      const flat = (mixed[0] * 0.3 + mixed[1] * 0.55 + mixed[2] * 0.15) * 0.8;
      return `rgb(${mixed.map((v) => Math.round(v + (flat - v) * grey * 0.9))})`;
    });
    now.night = clamp(t - 2);
  }
  now.star = at;
  now.light = run.stage ? HEAT[run.stage - 1] : EMBER[0];
  now.core = run.stage ? CORE[run.stage - 1] : EMBER[1];
  return now;
}
