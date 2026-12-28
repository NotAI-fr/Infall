import test from 'node:test';
import assert from 'node:assert/strict';
import { Glass, colour } from '../game/glass.js';

// A chip that only remembers what it was sent.
globalThis.window = { anyGlass: true };
function pen() {
  const sent = { jobs: [] };
  let now = {};
  const gl = new Proxy({
    getContextAttributes: () => ({ stencil: true }), getProgramParameter: () => true, getAttribLocation: () => 0,
    bufferData: (_, data) => { sent.data = data; },
    enable: (what) => { if (what === 'STENCIL_TEST') now.stencil = true; }, disable: (what) => { if (what === 'STENCIL_TEST') now.stencil = false; },
    colorMask: (on) => { now.seen = on; }, stencilFunc: (how) => { now.how = how; },
    drawArrays: (_, from, many) => sent.jobs.push({ from, many, ...now }),
  }, { get: (o, name) => o[name] ?? (/^[A-Z_0-9]+$/.test(name) ? name : () => ({})) });
  const canvas = { width: 400, height: 300, getContext: () => gl, addEventListener: () => {} };
  const g = Glass.on(canvas);
  // What one flush sends: triangles as three corners, each with its place and its colour.
  g.sent = () => {
    sent.jobs = []; sent.data = new Float32Array(0); now = { seen: true };
    g.flush();
    const ints = new Uint32Array(sent.data.buffer, sent.data.byteOffset, sent.data.length), corner = (i) => ({ x: sent.data[i * 5], y: sent.data[i * 5 + 1], c: [0, 8, 16, 24].map((b) => (ints[i * 5 + 4] >>> b) & 255) });
    return sent.jobs.map((j) => ({ ...j, tris: Array.from({ length: j.many / 3 }, (_, t) => [0, 1, 2].map((n) => corner(j.from + t * 3 + n))) }));
  };
  return g;
}
const area = (tris) => tris.reduce((sum, [a, b, c]) => sum + Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2, 0);
const close = (a, b, off = 0.5) => assert.ok(Math.abs(a - b) <= off, `${a} instead of ${b}`);
const path = (g, points) => { g.beginPath(); for (const [x, y] of points) g.lineTo(x, y); };

test('colours are read in every way the game writes them', () => {
  assert.deepEqual(colour('#fff'), [1, 1, 1, 1]);
  assert.deepEqual(colour('#0000'), [0, 0, 0, 0]);
  assert.deepEqual(colour('#ff000080').map((v) => Math.round(v * 255)), [255, 0, 0, 128]);
  assert.deepEqual(colour('rgb(255,0,51)').map((v) => Math.round(v * 255)), [255, 0, 51, 255]);
  assert.deepEqual(colour('rgba(0, 0, 0, 0.5)'), [0, 0, 0, 0.5]);
});

test('a shape is filled exactly once, whatever its outline', () => {
  const g = pen(), hills = [[0, 300], ...Array.from({ length: 41 }, (_, i) => [i * 10, 150 + 60 * Math.sin(i / 3)]), [400, 300]];
  path(g, hills); g.fill();
  const [land, ...none] = g.sent();
  let under = 0;
  for (let i = 1; i < 41; i++) under += (10 * (300 - hills[i][1] + 300 - hills[i + 1][1])) / 2;
  close(area(land.tris), under);
  assert.equal(none.length, 0);
  assert.equal(land.stencil, false);

  g.setTransform(2, 0, 0, 2, 10, 10); // half as big, and moved
  g.beginPath(); g.arc(50, 50, 40, 0, Math.PI * 2); g.fill();
  const [disc] = g.sent();
  close(area(disc.tris), Math.PI * 80 ** 2, 60);
  close(Math.min(...disc.tris.flat().map((p) => p.x)), 10 + 100 - 80);
});

test('holes and shapes that turn back on themselves are counted first', () => {
  const g = pen();
  g.beginPath(); g.rect(0, 0, 100, 100); g.arc(50, 50, 20, 0, Math.PI * 2, true); g.fill();
  const jobs = g.sent();
  assert.deepEqual(jobs.map((j) => [j.stencil, j.seen]), [[true, false], [true, true]]);
  close(area(jobs[1].tris), 100 * 100);
});

test('see-through shapes over each other are painted once, solid ones straight on', () => {
  const g = pen(), two = () => { g.beginPath(); g.rect(0, 0, 50, 50); g.rect(25, 25, 50, 50); g.fill(); };
  two();
  assert.equal(g.sent()[0].stencil, false);
  g.globalAlpha = 0.5; two();
  const [once] = g.sent();
  assert.equal(once.stencil, true);
  assert.equal(once.how, 'NOTEQUAL');
});

test('everything that can go together goes in one piece', () => {
  const g = pen();
  for (let i = 0; i < 50; i++) { g.fillStyle = i % 2 ? '#123' : '#fed'; g.globalAlpha = (i + 1) / 50; g.fillRect(i, i, 10, 10); }
  g.globalCompositeOperation = 'lighter'; g.fillRect(0, 0, 9, 9);
  const jobs = g.sent();
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].tris.at(-1)[0].c[3], 0); // covers nothing, only adds
});

test('a line has its width, also around corners and where it is dashed', () => {
  const g = pen();
  g.lineWidth = 4;
  path(g, [[10, 10], [110, 10]]); g.stroke();
  close(area(g.sent()[0].tris), 400);
  path(g, [[10, 10], [110, 10], [110, 110]]); g.stroke();
  const p = g.sent()[0].tris.flat();
  close(Math.max(...p.map((v) => v.x)), 112); close(Math.min(...p.map((v) => v.y)), 8);
  g.setLineDash([5, 15]);
  path(g, [[0, 10], [100, 10]]); g.stroke();
  close(area(g.sent()[0].tris), 5 * 5 * 4);
  g.setLineDash([]);
  g.lineWidth = 0.5; g.strokeStyle = '#fff';
  path(g, [[0, 10], [100, 10]]); g.stroke();
  const [thin] = g.sent();
  close(area(thin.tris), 100); // a pixel wide,
  close(thin.tris[0][0].c[3], 128, 1); // but half as strong
});

test('a fade has the right colour at every stop and stays even outside them', () => {
  const g = pen(), f = g.createLinearGradient(0, 100, 0, 200);
  f.addColorStop(0, '#000'); f.addColorStop(0.5, '#ff0000'); f.addColorStop(1, '#ff000000');
  g.fillStyle = f; g.fillRect(0, 0, 50, 300);
  const tris = g.sent()[0].tris, at = (y) => tris.flat().filter((p) => Math.abs(p.y - y) < 0.01);
  close(area(tris), 50 * 300);
  assert.ok(at(150).length > 0 && at(150).every((p) => p.c[0] === 255 && p.c[3] === 255));
  assert.ok(at(0).every((p) => p.c[0] === 0 && p.c[3] === 255));
  assert.ok(at(300).every((p) => p.c[3] === 0));
});

test('a clip cuts what follows, until it is taken back', () => {
  const g = pen();
  g.save();
  path(g, [[0, 0], [100, 0], [0, 100]]); g.closePath(); g.clip();
  g.fillRect(0, 0, 100, 100);
  g.restore();
  g.fillRect(200, 0, 10, 10);
  close(area(g.sent()[0].tris), 5000 + 100);
});

test('a white picture takes on a colour, and the next one does not', () => {
  const g = pen(), white = { width: 10, height: 10, alone: true };
  g.globalAlpha = 0.5;
  g.tinted(white, '#ff0000', 0, 0, 10, 10);
  g.drawImage(white, 20, 0, 10, 10);
  const all = g.sent().flatMap((job) => job.tris).flat(), at = (left) => all.filter((p) => (p.x < 15) === left);
  assert.ok(at(true).length && at(true).every((p) => p.c[0] === 128 && p.c[1] === 0 && p.c[3] === 128));
  assert.ok(at(false).length && at(false).every((p) => p.c[0] === 128 && p.c[1] === 128 && p.c[3] === 128));
});
