// Unit tests of two small presenter helpers: slideLabel (10-stills-print.js) and the chapter map of timeRecovery (10b-presenter-recovery.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, slideStub, plain } from './helpers.mjs';

const slides = [['intro', 'Welcome'], ['goals', 'Welcome'], ['numbers'], ['skipped', null, true]].map(([name, title, skip]) =>
  Object.assign(slideStub(name, { 'data-name': name, ...(title ? { 'data-title': title } : {}), ...(skip ? { 'data-skip': '' } : {}) }), { dataset: { name, ...(title ? { title } : {}) } }));

test('slideLabel: the slide number, a dot, and the chapter title (the name when there is no title)', () => {
  const { slideLabel } = load(['titleOf', 'slideLabel'], { scenes: slides, slideNumberText: index => String(index + 1) });
  assert.equal(slideLabel(0), '1. Welcome');
  assert.equal(slideLabel(2), '3. numbers');
});

function recovery(optional) {
  return load(['parseJsonOr', 'timeRecovery'], {
    scenes: slides, mainSlideCount: slides.length, deck: { getAttribute: () => optional }, console,
  }).timeRecovery;
}

test('timeRecovery.chapterMap: slides in a row with one title share the key of the first; skipped slides are left out', () => {
  const map = recovery('[]').chapterMap();
  assert.deepEqual(plain(map.get(slides[0])), { key: 'intro', title: 'Welcome' });
  assert.deepEqual(plain(map.get(slides[1])), { key: 'intro', title: 'Welcome' });
  assert.deepEqual(plain(map.get(slides[2])), { key: 'numbers', title: 'numbers' });
  assert.equal(map.has(slides[3]), false);
});

test('timeRecovery.isOptional: marked by the first slide name, or by a title from an older file', () => {
  const marked = recovery('["intro"]'), legacy = recovery('["Welcome"]');
  assert.equal(marked.isOptional({ key: 'intro', title: 'Welcome' }), true);
  assert.equal(marked.isOptional({ key: 'numbers', title: 'numbers' }), false);
  assert.equal(legacy.isOptional({ key: 'intro', title: 'Welcome' }), true);
  assert.equal(recovery('not json').isOptional({ key: 'intro', title: 'Welcome' }), false);
});
