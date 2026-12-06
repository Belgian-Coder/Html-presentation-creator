// Unit tests of the closing grid after the last slide (08-talk-end.js): which slide ends the talk (backup and skipped slides, run skips) and the grid's layout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

/** A slide stand-in: its name, and its attributes (data-skip). */
function slide(name, attributes = {}) {
  return { dataset: { name }, getAttribute: key => (key in attributes ? attributes[key] : null), hasAttribute: key => key in attributes };
}

/** A context with the slides `names` (the first `main` in the talk, the rest backup slides), `skipped` marked Skip, `left` left out for this run. */
function talk(names, main, skipped = [], left = []) {
  const scenes = names.map(name => slide(name, skipped.includes(name) ? { 'data-skip': '' } : {}));
  const runSkips = new Set(scenes.filter(scene => left.includes(scene.dataset.name)));
  return load(['parseJsonOr', 'talkRoutes', 'isSkipped', 'talkPosition', 'nextSlideIndex', 'endsTheTalk', 'endGridLayout', 'endGridPlace'], { scenes, mainSlideCount: main, runSkips });
}

test('endsTheTalk: the last slide of the talk, never a backup slide', () => {
  const { endsTheTalk } = talk(['a', 'b', 'c', 'q1', 'q2'], 3);
  assert.deepEqual([0, 1, 2, 3, 4].map(endsTheTalk), [false, false, true, false, false]);
  assert.equal(endsTheTalk(-1), false);
});

test('endsTheTalk: skipped slides at the end pass over, also those left out for this run', () => {
  assert.equal(talk(['a', 'b', 'c'], 3, ['c']).endsTheTalk(1), true);
  assert.equal(talk(['a', 'b', 'c', 'd'], 4, [], ['c', 'd']).endsTheTalk(1), true);
  assert.equal(talk(['a', 'b', 'c', 'd'], 4, [], ['c']).endsTheTalk(1), false);
});

test('endGridLayout: a square grid of 16:9 tiles that fits and is centred', () => {
  const { endGridLayout } = talk(['a'], 1);
  const layout = endGridLayout(10, 1600, 900, 24);
  assert.equal(layout.columns, 4);
  assert.equal(layout.rows, 3);
  assert.ok(Math.abs(layout.tileHeight - layout.tileWidth * 9 / 16) < 1e-9);
  assert.ok(layout.top >= 0 && layout.left >= 0);
  assert.ok(layout.rows * layout.tileHeight + (layout.rows - 1) * 24 <= 900);
  assert.ok(Math.abs(2 * layout.left + layout.columns * layout.tileWidth + (layout.columns - 1) * 24 - 1600) < 1e-9);
  assert.equal(endGridLayout(1, 1600, 900, 24).columns, 1);
});

test('endGridPlace: row by row, a last row that is not full centred', () => {
  const { endGridLayout, endGridPlace } = talk(['a'], 1);
  const layout = endGridLayout(10, 1600, 900, 24), step = layout.tileWidth + 24;
  assert.deepEqual({ ...endGridPlace(layout, 0, 10, 24) }, { left: layout.left, top: layout.top });
  assert.equal(endGridPlace(layout, 5, 10, 24).left, layout.left + step);
  assert.equal(endGridPlace(layout, 8, 10, 24).left, layout.left + step);   // (2 tiles in the last row of 4: one place in)
  assert.equal(endGridPlace(layout, 9, 10, 24).top, layout.top + 2 * (layout.tileHeight + 24));
});

test('talkTimeText: the talk time against the plan, ahead or behind', () => {
  const ui = (key, values = {}) => key + ' ' + Object.values(values).join(' ');
  const status = off => (off > 30000 ? 'behind' : off < -30000 ? 'ahead' : 'on-time');
  const text = plan => ms => Array.from(load(['formatMinutesSeconds', 'talkTimeText'], { ui, paceTracker: { plannedTotalMs: () => plan, status } }).talkTimeText(ms));   // (an array of the test's own realm)
  assert.deepEqual(text(1200000)(1122000), ['presenter.talkTimeOfPlan 18:42 20:00', 'pace.ahead 1:18']);
  assert.deepEqual(text(1200000)(1300000), ['presenter.talkTimeOfPlan 21:40 20:00', 'pace.behind 1:40']);
  assert.deepEqual(text(1200000)(1210000), ['presenter.talkTimeOfPlan 20:10 20:00', 'pace.onSchedule ']);
  assert.deepEqual(text(0)(1122000), ['presenter.talkTime 18:42']);
  assert.deepEqual(text(0)(1122900), ['presenter.talkTime 18:42']);   // (whole seconds, as the stopped clock: never a second ahead)
});
