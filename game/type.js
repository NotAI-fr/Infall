// The game's writing: one clean sans, Outfit, in white.
import { OUTFIT } from './font.js';

const probe = document.createElement('canvas').getContext('2d');
export const FACE = 'Outfit, system-ui, sans-serif';
const font = new FontFace('Outfit', `url(${OUTFIT})`, { weight: '100 900' });
document.fonts.add(font);
font.load();
const set = (g, size, weight, space) => { g.font = `${weight} ${size}px ${FACE}`; g.letterSpacing = `${(space * size).toFixed(2)}px`; };
export function widthOf(text, size, { weight = 400, space = 0 } = {}) { set(probe, size, weight, space); return probe.measureText(text).width; }
// x: the left, middle or right of the text. y: its foot.
export function write(g, text, x, y, size, { align = 'center', weight = 400, space = 0, color = '#fff' } = {}) {
  set(g, size, weight, space);
  g.textAlign = align;
  g.fillStyle = color;
  g.fillText(text, align === 'center' ? x + (space * size) / 2 : x, y); // the space after the last letter does not count
  g.letterSpacing = '0px';
}
// A line that glows: the one thing on the screen with a colour.
export function glow(g, color, width, much = 1) { // strokes the path that is there
  const alpha = g.globalAlpha;
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = color;
  for (const [wide, a] of [[7, 0.1], [4, 0.16], [2.2, 0.3]]) { g.globalAlpha = alpha * a * much; g.lineWidth = width * wide; g.stroke(); }
  g.globalAlpha = alpha; g.lineWidth = width; g.stroke();
}
