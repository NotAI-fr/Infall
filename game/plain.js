// The bare view. The scale and the place of the ball never change, so the land
// passes exactly as fast as the ball flies and arrives when it looks like it will.
// Only Wave is seen from closer by, and opens up as far as speed and height need.
import { BALL } from './run.js';
import { ZONES, BLEND } from './land.js';
import { shatter, clear, drawShatter } from './shatter.js';
import { HEAT, CORE } from './heat.js';
import { drawBall, drawScorch, resetBall, flare, douse } from './ball.js';

const TALL = 0.88; // units that fit down a screen on its side, as a share of those across an upright one
const BALL_AT = 0.17; // place of the ball, as a share of the width
const BAND = 1100; // width of a light and a dark band in the land

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// Sky, distant hills, land, bands in the land, stones at the camera.
const COLORS = {
  dunes: ['#e2734f', '#c65a45', '#3a1426', '#56213a', '#1c0812'],
  canyon: ['#2f7f86', '#256a72', '#33140f', '#522319', '#190806'],
  peaks: ['#7a4a86', '#653a74', '#1d1033', '#33204f', '#0c0619'],
  descent: ['#1b4f68', '#153f56', '#040c1a', '#10263c', '#010409'],
};
for (const name in COLORS) COLORS[name] = COLORS[name].map(rgb);
const WHITE = '#fff';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d', { alpha: false });
let w = 0, h = 0, k = 1; // size in CSS pixels, and pixels per world unit
let detail = Math.min(2, window.devicePixelRatio || 1);
let glow = 0; // 1 after a release on the edge, then fading
let gale = 0; // 1 after a hard throw into a skip, then fading: the wind shows it
let climb = 0; // world units the view still has to catch up with after breaking through
let zoom = 1; // Wave: how far the view has opened, 1 being closest
let ballX = 0, ballY = 0; // on screen
let key = '';
let color = [];
export const seen = { wide: 0, ahead: 0 };

// Earth thrown up by a close swing, reused so nothing is created during play.
const bits = Array.from({ length: 70 }, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0 }));
let bitAt = 0;

export function resize() {
  w = canvas.clientWidth;
  h = canvas.clientHeight;
  canvas.width = Math.round(w * detail);
  canvas.height = Math.round(h * detail);
}
export function lowerDetail() {
  if (detail <= 1) return false;
  detail = Math.max(1, detail * 0.75);
  resize();
  return true;
}
export function resetView() {
  zoom = 1;
  glow = climb = gale = 0;
  wave.life = 0;
  clear();
  resetBall();
  for (const b of bits) b.life = 0;
}
export function jolt() { /* the view stands still */ }
export function glint(run, edge) { glow = 0.5 + 0.5 * edge; }
function throwEarth(run, count, up) {
  for (let i = 0; i < count; i++) {
    const b = bits[bitAt];
    bitAt = (bitAt + 1) % bits.length;
    Object.assign(b, { x: run.x, y: run.y - run.height + 10, vx: run.dash * (0.2 + 0.6 * Math.random()), vy: 300 + up * Math.random(), life: 0.5 });
  }
}
export function razor(run, edge) { throwEarth(run, 8 + 10 * edge, 1300 * edge); }
export function lift(run) { throwEarth(run, 6, 500); }
export function scrape(run) { throwEarth(run, 40, 3200); }
export function tumble(run) { // dull and dark: only earth, and the ball loses its light
  throwEarth(run, 40, 2600);
  if (!run.feel.signs) return;
  wave.life = gale = glow = 0;
  douse();
}
export function skip(run, hard) { // light runs along the land from the touch
  throwEarth(run, 6 + 26 * hard, 500 + 2600 * hard);
  if (run.feel.signs) Object.assign(wave, { life: 1, size: 0.6, color: WHITE });
}
export function blow(run, hard) { // a throw pays off: a far wider light in the colour of the fire, and the wind tears
  throwEarth(run, 20 + 40 * hard, 1500 + 3000 * hard);
  Object.assign(wave, { life: 1, size: 0.9 + 0.6 * hard, color: HEAT[Math.max(0, run.stage - 1)] });
  glow = 1;
  gale = 0.5 + 0.5 * hard;
  flare();
}
// How a touch went, on the land itself: light shoots ahead along it, short and
// white for a skip, far, thick and hot for a throw into one. None for a miss.
const wave = { life: 0, size: 0, color: WHITE };
function drawWave(land, x, dt, sx, sy) {
  if (wave.life <= 0) return;
  wave.life -= dt / (0.22 + 0.2 * wave.size);
  const left = Math.max(0, wave.life), out = 1 - left * left, reach = 2700 * wave.size;
  const from = x + reach * (out - 0.55 * left), to = x + reach * (0.35 + 0.65 * out);
  g.strokeStyle = wave.color;
  g.globalAlpha = Math.min(1, left * 2.5);
  g.lineWidth = 4 + 7 * wave.size * left;
  g.beginPath();
  for (let i = 0; i <= 12; i++) {
    const wx = from + ((to - from) * i) / 12;
    g[i ? 'lineTo' : 'moveTo'](sx(wx), sy(land.ground(wx)) + 1);
  }
  g.stroke();
  g.globalAlpha = 1;
}
export function slam(run, hard) { throwEarth(run, 30 * hard, 2400 * hard); }

export function burst(run) { // the old picture flies apart, the new floor is behind it
  shatter(canvas, w, h, ballX, ballY, HEAT[run.asks - 1]);
  climb = -run.feel.breaks.roof;
}
export function dig(run) { // earth comes down from a ceiling that holds
  for (let i = 0; i < 20; i++) {
    const b = bits[bitAt];
    bitAt = (bitAt + 1) % bits.length;
    Object.assign(b, { x: run.x, y: run.y + BALL, vx: run.dash * (0.4 + 0.8 * Math.random()), vy: -600 * Math.random(), life: 0.5 });
  }
}

// The way out. From far off it is a shaft of light on the horizon, in the
// colour the ball must burn in to get through: faint until it does, then
// bright. Over the bowl it is the cracks in the ceiling.
const CRUST = 520, SIGHT = 7; // thickness of the ceiling, and seconds the light shows ahead
function wayOut(run, x, bx, level, sx, sy) {
  const { bowl } = run.land, far = bowl.from - x, { ready } = run;
  const near = 1 - far / (SIGHT * Math.max(5000, run.dash));
  if (near <= 0 || far < 0) return;
  const at = bx + (w - bx) * 0.95 * (far / (far + 22000)), wide = 5 + 34 * near ** 3;
  for (const [share, much, of] of [[2.4, 0.3, HEAT], [1, 1, HEAT], [0.3, 1, CORE]]) {
    g.fillStyle = of[run.asks - 1];
    g.globalAlpha = Math.min(1, near * 4) * much * (ready ? 0.75 : 0.22);
    g.fillRect(at - (wide * share) / 2, 0, wide * share, sy(level));
  }
  g.globalAlpha = 1;
}
function ceiling(run, left, right, sx, sy) {
  const { bowl } = run.land, { ready, dents, land } = run;
  if (!bowl.to || bowl.from > right || bowl.to + 9000 < left) return;
  const from = Math.max(left, bowl.from), to = Math.min(right, bowl.to + 9000), step = 180;
  const under = (wx) => land.levelAt(wx) + run.feel.breaks.roof + 40 * Math.sin(wx / 210) + 25 * Math.sin(wx / 83);
  g.fillStyle = color[2];
  g.beginPath();
  g.moveTo(sx(from), 0);
  for (let wx = from; ; wx = Math.min(to, wx + step)) {
    g.lineTo(sx(wx), sy(under(wx)));
    if (wx >= to) break;
  }
  g.lineTo(sx(to), 0);
  g.fill();
  // Light in the cracks, and falling through them.
  const gap = 760, cracks = [];
  for (let n = Math.ceil(from / gap); n * gap < to; n++) cracks.push([n, n * gap + 300 * hash(n)]);
  g.fillStyle = HEAT[run.asks - 1];
  if (ready) {
    g.globalAlpha = 0.16;
    for (const [n, wx] of cracks) {
      const wide = 60 + 90 * hash(n + 2), low = land.ground(wx);
      g.beginPath();
      g.moveTo(sx(wx - wide), sy(under(wx)));
      g.lineTo(sx(wx + wide), sy(under(wx)));
      g.lineTo(sx(wx + wide * 3), sy(low));
      g.lineTo(sx(wx - wide * 3), sy(low));
      g.fill();
    }
  }
  g.strokeStyle = HEAT[run.asks - 1];
  g.globalAlpha = ready ? 1 : 0.4;
  g.lineWidth = (ready ? 3 : 1.5) + dents;
  g.beginPath();
  for (const [n, wx] of cracks) {
    let cx = wx, cy = under(wx);
    g.moveTo(sx(cx), sy(cy));
    for (let i = 1; i <= 4; i++) {
      cx += 190 * (hash(n + i * 0.31) - 0.5) * 2;
      cy += CRUST * 0.5;
      g.lineTo(sx(cx), sy(cy));
    }
  }
  g.stroke();
  g.globalAlpha = 1;
}

const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
// Everything here stands still in the world and is drawn as long as it moves
// in one exposure, so it shows the true speed at any frame rate.
const EXPOSURE = 0.012; // seconds
const NEAR = 2.1; // how much faster than the land the shapes right at the camera pass
function posts(run, left, right, sx, sy) {
  const gap = 3700, smear = run.dash * EXPOSURE;
  g.fillStyle = color[2];
  g.globalAlpha = 0.4; // behind the ball, not in its way
  for (let n = Math.ceil((left - 300) / gap); n * gap < right; n++) {
    const x = n * gap, tall = 520 + 260 * hash(n), y = run.land.ground(x) - 30;
    g.fillRect(sx(x), sy(y + tall), (34 + smear) * k, tall * k);
  }
  g.globalAlpha = 1;
}
function air(run, left, right, level, sx, sy) {
  const much = Math.min(1, Math.max(0, ((run.dash * 15000) / run.feel.windFull - 6500) / 8000 + gale)); // none until you are fast
  if (!much) return;
  const cell = 420, long = run.dash * 0.035;
  g.strokeStyle = WHITE;
  g.lineWidth = 1 + much;
  g.globalAlpha = 0.18 + 0.35 * much;
  g.beginPath();
  for (let n = Math.floor((left - long) / cell); n * cell < right; n++) {
    if (hash(n) > much) continue;
    const x = (n + hash(n + 0.3)) * cell, y = sy(level + 250 + 3300 * hash(n + 0.7));
    g.moveTo(sx(x), y);
    g.lineTo(sx(x + long * (0.5 + hash(n + 0.9))), y);
  }
  g.stroke();
  g.globalAlpha = 1;
}
// Dark stones along the lower edge, closer than the land.
function closeBy(run, left) {
  const gap = 620, shift = left * k * NEAR, smear = run.dash * k * NEAR * EXPOSURE;
  g.fillStyle = color[4];
  for (let n = Math.floor((shift - 200) / gap); n * gap - shift < w; n++) {
    const x = (n + 0.5 * hash(n)) * gap - shift, tall = h * (0.05 + 0.07 * hash(n + 0.4)), wide = 50 + 60 * hash(n + 0.8);
    g.beginPath();
    g.moveTo(x, h);
    g.quadraticCurveTo(x + wide * 0.2, h - tall, x + wide * 0.45, h - tall);
    g.lineTo(x + wide * 0.55 + smear, h - tall);
    g.quadraticCurveTo(x + wide * 0.9 + smear, h - tall, x + wide + smear, h);
    g.fill();
  }
}

function setColors(land, x) {
  const at = land.zoneAt(x), before = land.zones[land.zones.indexOf(at) - 1] || at;
  const t = Math.round(Math.min(1, Math.max(0, (x - at.x) / BLEND)) * 100) / 100;
  if (key === `${before.zone} ${at.zone} ${t}`) return;
  key = `${before.zone} ${at.zone} ${t}`;
  const a = COLORS[ZONES[before.zone].name], b = COLORS[ZONES[at.zone].name];
  color = a.map((c, i) => `rgb(${c.map((v, j) => Math.round(v + (b[i][j] - v) * t))})`);
}

const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };

// Height of the land around here, without its hills.
function middle(land, x) {
  let sum = 0, all = 0;
  for (let i = -8; i <= 12; i++) {
    const much = 1 - Math.abs(i - 2) / 11;
    sum += much * land.ground(Math.max(land.from + 60, x + i * 260));
    all += much;
  }
  return sum / all;
}

export function draw(run, x, y, dt, state, best) {
  const { land } = run;
  glow *= Math.exp(-dt * 2.5);
  gale *= Math.exp(-dt * 2.2);
  setColors(land, x + 500);
  k = Math.min(w, h / TALL) / run.feel.viewWide;
  const level = run.feel.waves ? middle(land, x) : land.levelAt(x);
  if (run.feel.waves) {
    const { fast, high, most } = run.feel.waves.view, up = y - level;
    const goal = Math.min(most, Math.max(1 + fast * Math.min(1, run.speed / 7000), (up * high * k) / (h * 0.64 - 60)));
    zoom += (goal - zoom) * (1 - Math.exp(-dt * (goal > zoom ? 3 : 1.2)));
    k /= zoom;
  }
  const left = x - (w / k) * (run.feel.waves ? 0.125 : BALL_AT), right = left + w / k;
  // The valleys stay at one height on screen. Only a ball about to leave the
  // top moves the view, and then by exactly as much as it needs.
  const base = h * (run.feel.waves ? 0.64 : 0.72);
  const down = Math.max(0, (y - level) * k - (base - 110));
  const sx = (wx) => (wx - left) * k;
  climb *= Math.exp(-dt * 7);
  const sy = (wy) => base + down - (wy - level - climb) * k;
  seen.wide = w / k;
  seen.ahead = (right - x) / Math.max(300, run.dash);
  g.setTransform(detail, 0, 0, detail, 0, 0);

  g.fillStyle = color[0];
  g.fillRect(0, 0, w, h);
  g.fillStyle = color[1];
  g.beginPath();
  g.moveTo(0, h);
  for (let px = 0; px < w + 12; px += 12) {
    const p = (px + left * k * 0.12) / 95;
    g.lineTo(px, h * 0.6 + down * 0.2 - 26 * Math.sin(p) - 14 * Math.sin(p * 0.43 + 2));
  }
  g.lineTo(w + 12, h);
  g.fill();

  const { rush } = run.feel;
  if (rush) {
    air(run, left, right, level, sx, sy);
    posts(run, left, right, sx, sy);
  }
  const { breaks } = run.feel;
  if (breaks) wayOut(run, x, w * BALL_AT, level, sx, sy);

  // The land: even bands that follow its surface show how fast it passes.
  land.build(right + 600);
  const step = 6 / k;
  const strip = (from, to, deep) => {
    g.beginPath();
    g.moveTo(sx(from), h);
    for (let wx = from; ; wx = Math.min(to, wx + step)) {
      g.lineTo(sx(wx), sy(land.ground(wx) - deep));
      if (wx >= to) break;
    }
    g.lineTo(sx(to), h);
    g.fill();
  };
  g.fillStyle = color[2];
  strip(left, right + step, 0);
  g.fillStyle = color[3];
  const band = rush ? 1.7 * BAND : BAND;
  for (let n = Math.floor(left / (2 * band)); n * 2 * band < right; n++) strip(n * 2 * band, (n * 2 + 1) * band, 70);
  if (rush) closeBy(run, left);

  if (breaks) ceiling(run, left, right, sx, sy);

  drawScorch(g, k, sx, sy, (wx) => land.ground(wx));
  drawWave(land, x, dt, sx, sy);

  const bx = ballX = sx(x), by = ballY = sy(y), r = BALL * k * 1.45; // a little larger than it plays, to be seen
  const gap = Math.max(0, y - land.ground(x) - BALL);
  // The shadow says how far the land is. It is always straight under the ball
  // and only follows its height, so no hold can move it. With spot it is wide
  // and faint from high up, and closes in to the size of the ball as they meet.
  const { spot } = run.feel, far = spot ? Math.sqrt(Math.min(1, gap / 1600)) : Math.min(1, gap / 900);
  g.fillStyle = WHITE;
  g.globalAlpha = spot ? 1 - 0.55 * far : 0.75 - 0.5 * far;
  g.beginPath();
  g.ellipse(bx, sy(land.ground(x)) + 1, r * (spot ? 1.1 + 2.6 * far : 1.5 - 0.7 * far), Math.max(1.5, r * (spot ? 0.45 - 0.2 * far : 0.25)), -Math.atan(land.slopeAt(x)), 0, 6.2832);
  g.fill();
  g.globalAlpha = 1;

  // Skimming tears up the land, more the closer and faster you are.
  if (rush && state === 'play' && gap < (run.gliding ? 90 : 160)) throwEarth(run, 1 + Math.round((run.dash / 5000) * (1 - gap / 160)), 200 + run.dash * 0.12);
  g.fillStyle = color[3];
  for (const b of bits) {
    if (b.life <= 0) continue;
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vy -= 4500 * dt;
    dot(sx(b.x), sy(b.y), 3.5 * Math.max(0, Math.min(1, b.life * 4)));
  }

  const { signs } = run.feel;
  if (run.roped) {
    g.strokeStyle = WHITE;
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(sx(run.cx + x - run.x), sy(run.cy + y - run.y));
    g.stroke();
  }
  if (run.hooked && !(signs && run.diving)) { // thicker the harder it pulls; not there while it does not
    const load = run.diving ? 0 : Math.min(1, run.swing.since / run.swing.load);
    g.strokeStyle = WHITE;
    g.lineWidth = 1.5 + 2.5 * load;
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(sx(run.cx + x - run.x), sy(run.cy + y - run.y));
    g.stroke();
  }
  if (run.pushing > 0 && run.gliding) { // a tap: a short pull on the rope
    g.strokeStyle = WHITE;
    g.lineWidth = 2;
    g.globalAlpha = Math.min(1, run.pushing / 0.1);
    g.beginPath();
    g.moveTo(bx, by);
    g.lineTo(bx + 46, by - 92);
    g.stroke();
    g.globalAlpha = 1;
  }
  if (run.feel.curve && run.load > 0.05) { // the air the ball leans on while its path bends
    const under = Math.PI / 2 - run.angle;
    g.strokeStyle = WHITE;
    g.lineWidth = 3;
    g.globalAlpha = 0.8 * run.load;
    g.beginPath();
    g.arc(bx, by, r * 1.7, under - 0.75, under + 0.75);
    g.stroke();
    g.globalAlpha = 1;
  }
  const heavy = run.feel.heavy && state === 'play' ? run.load : 0;
  const thrown = signs && state === 'play' && run.skid <= 0 && (run.diving || run.slung || run.falls || (run.threw && !run.hooked)); // on its way down: a tap at the touch pays
  if (thrown || (heavy > 0.05 && !run.riding)) { // it falls through the air above it
    g.strokeStyle = WHITE;
    g.lineWidth = 2.5;
    const long = thrown ? 1 : heavy;
    g.globalAlpha = 0.85 * long;
    g.beginPath();
    for (const i of [-1, 0, 1]) {
      g.moveTo(bx + i * r * 0.8, by - r * (1.5 - 0.3 * Math.abs(i)));
      g.lineTo(bx + i * r * 0.8, by - r * (1.5 + (3.4 - 1.4 * Math.abs(i)) * long));
    }
    g.stroke();
    g.globalAlpha = 1;
  }
  drawBall(g, { run, x, y, bx, by, r, dt, playing: state === 'play', sx, sy, flash: glow });
  if (heavy > 0.05) { // a heavy ball is solid, a light one dark
    g.fillStyle = WHITE;
    g.globalAlpha = Math.min(1, heavy * 1.2);
    dot(bx, by, r * 0.8);
    g.globalAlpha = 1;
  }
  if (breaks) drawShatter(g, dt);
  text(run, state, best);
}

function text(run, state, best) {
  if (state === 'play') return;
  g.textAlign = 'center';
  g.fillStyle = WHITE;
  g.font = '700 40px system-ui, sans-serif';
  g.fillText(run.score, w / 2, 118);
  g.font = '500 17px system-ui, sans-serif';
  if (best && state !== 'paused') g.fillText(`Best ${best}`, w / 2, 144);
  if (state === 'ready') {
    const lines = run.feel.waves ? ['Hold on the way down', 'Let go on the way up', 'Tap as you land to skip'] : run.feel.heavy ? ['Tap as you land to skip', 'Or hold to drop, and let go as you land'] : run.feel.spot ? run.feel.signs ? ['Tap as you touch the ground', 'Hold to swing, let go low', 'Let go on the way down to throw'] : ['Tap as you touch the ground', 'Hold to swing'] : run.feel.curve ? ['Hold to curve up, let go to fall', 'The later and lower, the faster'] : ['Hold on the way down', 'Let go at the bottom'];
    if (run.feel.breaks) lines.push('Under the cracks, keep holding');
    if (run.feel.glide) lines.push('Tap near the ground to glide');
    lines.forEach((line, i) => g.fillText(line, w / 2, h * 0.88 - 12 + 24 * i));
  } else g.fillText(state === 'dead' ? 'Tap to go again' : 'Hold to continue', w / 2, h * 0.88);
}
