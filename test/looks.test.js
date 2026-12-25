import test from 'node:test';
import assert from 'node:assert/strict';
import { Wardrobe, LOOKS } from '../game/looks/index.js';

const run = (floor, level) => ({ floor: { number: floor }, fire: { level } });
const closet = (saved = null) => {
  const box = { text: saved };
  box.make = () => new Wardrobe(() => box.text, (text) => { box.text = text; });
  return box;
};

test('Dusk is on at first, Echo is free and the others are locked', () => {
  const w = closet().make();
  assert.equal(w.look.id, 'dusk');
  assert.equal(w.wear('invert'), false);
  assert.equal(w.wear('exposure'), false);
  assert.equal(w.look.id, 'dusk');
  assert.equal(w.wear('echo'), true);
});

test('floor 3 earns Invert, full fire earns Exposure, each once', () => {
  const w = closet().make();
  assert.equal(w.check(run(2, 2)), false);
  assert.equal(w.check(run(3, 0)), true);
  assert.equal(w.check(run(3, 0)), false);
  assert.ok(w.has('invert') && !w.has('exposure'));
  assert.equal(w.check(run(1, 3)), true);
  assert.ok(w.has('exposure'));
  assert.equal(w.look.id, 'dusk', 'earning a look does not switch to it');
});

test('what was earned and chosen is still there next time', () => {
  const box = closet(), w = box.make();
  w.check(run(3, 0));
  w.wear('invert');
  assert.equal(box.make().look.id, 'invert');
});

test('a damaged save falls back to Dusk', () => {
  for (const bad of ['{', 'null', '{"open":5,"on":"gone"}', '{"open":["gone"],"on":"gone"}', '{"on":"exposure"}']) {
    assert.equal(closet(bad).make().look.id, 'dusk');
  }
});

test('every look has every drawing step', () => {
  for (const { look } of LOOKS) for (const step of ['back', 'roof', 'land', 'trail', 'edge', 'rope', 'ball', 'glass', 'ink']) assert.equal(typeof look[step], 'function', `${look.id}.${step}`);
});
