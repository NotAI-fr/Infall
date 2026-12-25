// Draws the game with plain shapes on one canvas.
import { BALL } from './physics.js';

const TRAIL = 28;
const canvas = document.getElementById('game');
const g = canvas.getContext('2d', { alpha: false });

let w = 0, h = 0; // size in CSS pixels
let detail = Math.min(2, window.devicePixelRatio || 1);
let color = {};
let zoom = 1100; // world units across the screen
let lift = 0; // how far the camera has moved up
let shake = 0;
let flash = 0;
const trailX = new Float32Array(TRAIL);
const trailY = new Float32Array(TRAIL);
let trailAt = 0;
let trailWait = 0;

export function readColors() {
  const css = getComputedStyle(document.documentElement);
  // light-dark() values only resolve on a real property, so read them through one.
  const probe = document.createElement('i');
  document.body.append(probe);
  for (const name of ['bg', 'ink', 'mid', 'soft', 'accent']) {
    probe.style.color = `var(--${name})`;
    color[name] = getComputedStyle(probe).color || css.color;
  }
  probe.remove();
}

export function resize() {
  w = window.innerWidth;
  h = window.innerHeight;
  canvas.width = Math.round(w * detail);
  canvas.height = Math.round(h * detail);
}

// Fewer pixels when the phone cannot keep up. Returns false at the minimum.
export function lowerDetail() {
  if (detail <= 1) return false;
  detail = Math.max(1, detail * 0.75);
  resize();
  return true;
}

export function resetView(run) {
  trailX.fill(run.x);
  trailY.fill(run.y);
  shake = flash = lift = 0;
}
export const jolt = (size) => { shake = size; };
export const glint = () => { flash = 0.3; };

const line = (x1, y1, x2, y2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
const dot = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); };

export function draw(run, x, y, dt, state, best) {
  const f = run.feel;
  const calm = 1 - Math.exp(-dt * 2.5);
  zoom += (1100 + 180 * Math.min(1, run.speed / f.topSpeed) - zoom) * calm;
  lift += (Math.max(0, y - 1400) - lift) * (1 - Math.exp(-dt * 6));
  shake *= Math.exp(-dt * 14);
  flash = Math.max(0, flash - dt);

  const k = Math.min(w / zoom, h / 1700);
  const left = x - (w / k) * 0.27;
  const right = left + w / k;
  const wobble = shake > 0.3 ? Math.sin(performance.now() * 0.09) * shake : 0;
  const base = h * 0.82 + lift * k + wobble;
  const sx = (wx) => (wx - left) * k;
  const sy = (wy) => base - wy * k;

  g.setTransform(detail, 0, 0, detail, 0, 0);
  g.fillStyle = color.bg;
  g.fillRect(0, 0, w, h);

  // Slow pillars far behind, so that speed can be seen.
  g.fillStyle = color.soft;
  const far = left * 0.45;
  for (let i = Math.floor(far / 420); i * 420 < far + w / k; i++) {
    const tall = 260 + ((i * 7919) % 5 + 5) % 5 * 90;
    g.fillRect((i * 420 - far) * k, sy(tall), 110 * k, tall * k);
  }

  g.lineWidth = 1.5;
  g.strokeStyle = color.mid;
  g.setLineDash([10, 10]);
  g.lineDashOffset = (left * k) % 20;
  line(0, sy(f.highLine), w, sy(f.highLine));
  g.setLineDash([]);

  g.fillStyle = color.ink;
  g.fillRect(0, sy(0), w, h);
  g.fillStyle = color.mid;
  for (let i = Math.floor(left / 200); i * 200 < right; i++) g.fillRect(sx(i * 200), sy(0), 3, 14 * k + 4);

  const { xs, ys } = run.course;
  let first = Math.max(0, run.next - 4);
  for (let i = first; i < xs.length && xs[i] < right + 40; i++) {
    const on = i === run.hook || (run.hook < 0 && i === run.next);
    g.fillStyle = on ? color.ink : color.mid;
    dot(sx(xs[i]), sy(ys[i]), (on ? 15 : 11) * k + 1);
  }

  const bx = sx(x);
  const by = sy(y);

  trailWait += dt;
  if (state === 'play' && trailWait > 0.016) {
    trailWait = 0;
    trailX[trailAt] = x;
    trailY[trailAt] = y;
    trailAt = (trailAt + 1) % TRAIL;
  }
  g.strokeStyle = color.mid;
  g.lineCap = 'butt';
  for (let part = 0; part < 4; part++) { // thicker towards the ball
    g.lineWidth = (part + 1) * 7 * k;
    g.globalAlpha = 0.15 + part * 0.12;
    g.beginPath();
    for (let i = part * 7; i <= part * 7 + 7; i++) {
      const j = (trailAt + i) % TRAIL;
      const px = i === TRAIL ? bx : sx(trailX[j]);
      const py = i === TRAIL ? by : sy(trailY[j]);
      if (i === part * 7) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.stroke();
  }
  g.globalAlpha = 1;

  if (run.hook >= 0) {
    g.strokeStyle = flash > 0 ? color.accent : color.ink;
    g.lineWidth = flash > 0 ? 5 : 3;
    line(bx, by, sx(xs[run.hook]), sy(ys[run.hook]));
  } else if (state === 'play') {
    // Preview: turns solid orange while a hold would be a clean catch.
    const good = run.canHook() && run.catchAngle() <= f.cleanAngle;
    g.strokeStyle = good ? color.accent : color.mid;
    g.lineWidth = good ? 2.5 : 1;
    if (run.waiting) g.setLineDash([6, 6]);
    line(bx, by, sx(xs[run.next]), sy(ys[run.next]));
    g.setLineDash([]);
  }

  g.fillStyle = color.ink;
  dot(bx, by, BALL * k);

  g.textAlign = 'center';
  g.fillStyle = color.ink;
  g.font = '700 40px system-ui, sans-serif';
  g.fillText(run.score, w / 2, 58);
  g.font = '500 17px system-ui, sans-serif';
  if (state === 'play') {
    if (run.y > f.highLine) {
      g.fillStyle = color.accent;
      g.fillText(`+${Math.round(15 + 45 * run.skyTime)} per second`, w / 2, 84);
    }
    return;
  }
  g.fillStyle = color.bg; // on the ground, where the thumb rests
  const row = Math.min(h - 40, Math.max(sy(0) + 44, h * 0.82 + 44));
  if (state === 'ready') g.fillText('Hold to swing, release to fly', w / 2, row);
  if (state === 'paused') g.fillText('Hold to continue', w / 2, row);
  if (state === 'dead') g.fillText('Tap to go again', w / 2, row);
  if (best) {
    g.fillStyle = color.mid;
    g.fillText(`Best ${best}`, w / 2, 84);
  }
}
