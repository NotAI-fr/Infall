// The streak you are holding. Each clean link tears a stone from the land, and
// it follows the ball. At a new level they all fly to the hills and become a
// slab that slams down there and stays. A miss shatters everything.
// They keep above and behind the ball, away from the landing.
import * as backdrop from './backdrop.js';

const MOST = 9, FLIGHT = 0.14, SLAM = 0.22; // seconds after the link: at the hills, and when the slab lands
const EDGE = '#fff';
const hash = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

const held = []; // { x, y, vx, vy, size, seed, age }, in pixels on screen
const flying = []; // the same, with the place they left from
const shards = Array.from({ length: 48 }, () => ({ life: 0 }));
let shardAt = 0, count = 0, pull = 0, goal = 0, wait = 0;
let ballX = 0, ballY = 0, wide = 0;

function shatter(x, y, many, force) {
  for (let i = 0; i < many; i++) {
    const s = shards[shardAt = (shardAt + 1) % shards.length], a = Math.random() * 6.2832, v = force * (0.3 + 0.7 * Math.random());
    Object.assign(s, { life: 1, x, y, vx: Math.cos(a) * v - 60, vy: Math.sin(a) * v - force * 0.5, size: 2 + 4 * Math.random(), turn: a });
  }
}

export function link(run, hit) {
  backdrop.link(run, hit);
  if (run.combo.fresh && held.length < MOST) {
    held.push({ x: ballX, y: ballY + 8, vx: -120, vy: -420 - 240 * hit, size: 6 + 4 * hit, seed: ++count, age: 0 });
    shatter(ballX, ballY + 8, 3, 200);
  }
  pull = 1;
  if (!run.combo.rose) return;
  goal = run.combo.level;
  wait = SLAM;
  for (const s of held.splice(0)) flying.push({ ...s, fromX: s.x, fromY: s.y, age: 0 });
  backdrop.drop(goal, FLIGHT);
}

export function broke(run, lost) {
  for (const s of [...held.splice(0), ...flying.splice(0)]) shatter(s.x, s.y, 5, 330);
  wait = 0;
  backdrop.broke(run, lost);
}

export function resetStones() {
  held.length = flying.length = 0;
  wait = pull = 0;
  for (const s of shards) s.life = 0;
  backdrop.resetBackdrop();
}

function stone(g, x, y, size, seed, turn) {
  for (let n = 0; n < 5; n++) {
    const a = turn + n * 1.2566, d = size * (0.65 + 0.65 * hash(seed * 7 + n));
    g[n ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d * 1.15, y + Math.sin(a) * d);
  }
  g.closePath();
}

// Before the ball, after the land. color: of the stones.
export function drawStones(g, { w, h, bx, by, dt, clock, color }) {
  ballX = bx; ballY = by; wide = w;
  pull *= Math.exp(-dt * 6);
  if (!held.length && !flying.length && !shards.some((s) => s.life > 0)) return;
  const t = Math.min(dt, 1 / 30);

  g.beginPath();
  held.forEach((s, i) => { // rows of three, the first ones closest. Each is a little slower to follow than the one before
    const firm = 260 - 14 * i, slack = 17 - 0.5 * i;
    const toX = bx - 20 - 25 * Math.floor(i / 3) - 9 * (i % 3) + 8 * pull, toY = by - 26 - 20 * (i % 3) + 3 * Math.sin(clock * 5 + i * 1.7);
    s.vx += ((toX - s.x) * firm - s.vx * slack) * t;
    s.vy += ((toY - s.y) * firm - s.vy * slack) * t;
    s.x += s.vx * t;
    s.y += s.vy * t;
    s.age += dt;
    stone(g, s.x, s.y, s.size * Math.min(1, 0.5 + s.age * 5) * (1 + 0.45 * pull), s.seed, clock * (hash(s.seed) - 0.5) * 5);
  });
  const [aimX, aimY] = backdrop.slabAt(goal, wide, h);
  for (const s of flying) {
    if ((s.age += dt) > FLIGHT) continue;
    const p = Math.min(1, s.age / FLIGHT), q = p * p;
    s.x = s.fromX + (aimX - s.fromX) * q;
    s.y = s.fromY + (aimY - s.fromY) * q - 60 * Math.sin(p * 3.1416);
    stone(g, s.x, s.y, s.size * (1 + 0.8 * p), s.seed, clock * 9 + s.seed);
  }
  g.fillStyle = color;
  g.strokeStyle = EDGE;
  g.lineWidth = 1.5;
  g.lineJoin = 'round';
  g.fill();
  g.stroke();
  if (wait > 0 && (wait -= dt) <= 0) {
    flying.length = 0;
    shatter(aimX, h * 0.64, 16, 480); // the slab hits the hills
  }

  g.beginPath();
  for (const s of shards) {
    if (s.life <= 0) continue;
    s.life -= dt * 1.5;
    s.vy += 1300 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const r = s.size * Math.min(1, s.life * 2), c = Math.cos(s.turn + s.x * 0.05) * r, d = Math.sin(s.turn + s.x * 0.05) * r;
    if (r <= 0) continue;
    g.moveTo(s.x + c, s.y + d);
    g.lineTo(s.x - d, s.y + c);
    g.lineTo(s.x - c * 0.7, s.y - d);
    g.closePath();
  }
  g.fill();
  g.globalAlpha = 0.6;
  g.lineWidth = 1;
  g.stroke();
  g.globalAlpha = 1;
}
