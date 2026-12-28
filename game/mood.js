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
  ['#200507', '#7a1216', '#f07a70', '#560d12', '#380a0e', '#140406', '#420c12', HEAT[0]], // blood red
  ['#0b0418', '#4c1c84', '#c6a2ea', '#371264', '#200a3a', '#080310', '#3e1866', HEAT[1]], // violet
  ['#030a24', '#134a86', '#a3d3ee', '#0d376b', '#082248', '#020816', '#113762', HEAT[2]], // blue
  ['#040405', '#3a3a42', '#e4e4ea', '#26262c', '#151519', '#050506', '#36363e', HEAT[3]], // white
].map(numbers);
// The same in space, where all light comes from the ball: glow over the horizon in
// place of the sky's lower end, and the lit side of the planet in place of the sun.
const SPACE = [
  ['#04050a', '#2f3856', '#c9d0e6', '#121729', '#090c16', '#030409', '#39425f', '#f3e6ea'],
  ['#080001', '#5c0508', '#ff6a60', '#220304', '#120102', '#050001', '#640a0e', HEAT[0]],
  ['#05010c', '#5a1aa6', '#d3aaff', '#1b0739', '#0d031f', '#030107', '#562094', HEAT[1]],
  ['#02020f', '#17479c', '#a6dbff', '#071d3f', '#031026', '#01030a', '#185596', HEAT[2]],
  ['#000000', '#1b1b1f', '#ffffff', '#0c0c0e', '#060607', '#010101', '#2b2b30', HEAT[3]], // nothing but light and dark
].map(numbers);
const EMBER = ['#f0443c', '#ffd9d2']; // the light in the ground while the ball sleeps: what it will wake to
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

let at = 0; // the stage, eased
let ash = 0; // 1 after a miss, then fading
let key = '';
const now = { color: [], light: EMBER[0], core: EMBER[1], night: 0, star: 0 };

// A colour without this much of its colour, 0 to 1, as bright as it was. Mixed
// here because taking the colour out of a finished picture is far too much work for a phone.
const pales = new Map();
export function pale(color, much) {
  const step = Math.round(clamp(much) * 20);
  if (!step) return color;
  const key = `${color}${step}`;
  let got = pales.get(key);
  if (!got) {
    if (pales.size > 600) pales.clear();
    const c = color[0] === '#' ? [1, 3, 5].map((i) => parseInt(color.length < 7 ? color[(i + 1) / 2].repeat(2) : color.slice(i, i + 2), 16)) : color.match(/\d+/g).map(Number);
    const grey = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
    const now = c.map((v) => Math.round(v + ((grey - v) * step) / 20));
    pales.set(key, got = color[0] === '#' ? `#${now.map((v) => v.toString(16).padStart(2, '0')).join('')}` : `rgb(${now})`); // written as it came
  }
  return got;
}

export function resetMood(stage = 0) { at = stage; ash = 0; }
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
