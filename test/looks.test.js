import test from 'node:test';
import assert from 'node:assert/strict';
import { Wardrobe, LOOKS } from '../game/looks/index.js';

const run = (now) => ({ skips: 0, stage: 0, score: 0, x: 0, land: { zones: [0, 1], zoneAt: () => now.place ?? 0 }, ...now });
const closet = (saved = null) => {
  const box = { text: saved };
  box.make = () => new Wardrobe(() => box.text, (text) => { box.text = text; });
  return box;
};

test('the plain look is on at first and every other one is locked', () => {
  const w = closet().make();
  assert.equal(w.look, null);
  for (const { id } of LOOKS.slice(1)) assert.equal(w.wear(id), false);
  assert.equal(w.on, 'dusk');
});

test('each look is earned by its own thing, once', () => {
  const by = { echo: { skips: 3 }, storm: { place: 1 }, exposure: { stage: 3 }, grid: { score: 5000 } };
  for (const [id, now] of Object.entries(by)) {
    const w = closet().make();
    assert.equal(w.check(run({ skips: 2, stage: 2, score: 4999 })), false);
    assert.equal(w.check(run(now)), true);
    assert.equal(w.check(run(now)), false);
    assert.deepEqual([...w.open], ['dusk', id]);
    assert.equal(w.on, 'dusk', 'earning a look does not switch to it');
  }
  const w = closet().make();
  w.check(run({ skips: 6 }));
  assert.ok(w.has('invert') && w.has('echo'));
});

test('what was earned and chosen is still there next time', () => {
  const box = closet(), w = box.make();
  w.check(run({ skips: 3 }));
  w.wear('echo');
  assert.equal(box.make().on, 'echo');
});

test('a damaged save falls back to the plain look', () => {
  for (const bad of ['{', 'null', '{"open":5,"on":"gone"}', '{"open":["gone"],"on":"gone"}', '{"on":"grid"}']) assert.equal(closet(bad).make().look, null);
});

test('every look has every drawing step', () => {
  for (const { look, id } of LOOKS.slice(1)) for (const step of ['back', 'land', 'edge', 'trail', 'colors']) assert.equal(typeof look[step], 'function', `${id}.${step}`);
});

test('looks: every stage has its colours, also the one beyond blue', async () => {
  const { HEAT, CORE } = await import('../game/heat.js');
  const { fireColor, between } = await import('../game/looks/kit.js');
  assert.equal(HEAT.length, 4);
  assert.equal(CORE.length, HEAT.length);
  HEAT.forEach((c, i) => { assert.equal(fireColor(i + 1), c); assert.equal(between(HEAT, i + 1), c); });
});
